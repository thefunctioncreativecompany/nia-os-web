// NiaPR, step P1: fills the directory from Talia Howard's database (Daily Reposition) and from
// Explore's public organizations.
//
//   node --env-file=.env.local scripts/seed-pr-directory.mjs --dry-run
//   node --env-file=.env.local scripts/seed-pr-directory.mjs --licence-holder=<Talia's email> [--grant=<email>,<email>] [--grant-test]
//
// Run 20261130000000_pr_directory.sql first. Safe to re-run: every row is keyed by its source and
// the source's own ID (or a stable key made from the name and date), and upserted.
//
// The CSVs are confidential and licensed: they stay where Talia's export put them (--dir, default
// ~/Downloads) and never go into the repo. This script reads them and writes to Supabase with the
// secret key; the report it writes (scripts/out/pr-seed-report.txt, ignored by git) names rows by
// their ID only, never an email address.
//
// Files read from --dir: media_contacts.csv, events_catalogue.csv, content_calendar.csv,
// festivals_and_conferences.csv, future_planning_dates.csv, story_opportunities.csv, venues.csv,
// brand_rsvp_contacts.csv (checked only: every row is already in media_contacts.csv).

import { readFile, writeFile, mkdir } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, ...v] = a.replace(/^--/, "").split("=");
    return [k, v.length ? v.join("=") : true];
  }),
);
const DRY = Boolean(args["dry-run"]);
const DIR = typeof args.dir === "string" ? args.dir : join(homedir(), "Downloads");

// CSV ---------------------------------------------------------------------------------------

function parseCsv(text) {
  const rows = [];
  let row = [], field = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header, ...body] = rows.filter((r) => r.some((f) => f.trim()));
  return body.map((r) => Object.fromEntries(header.map((h, i) => [h.trim(), (r[i] ?? "").trim()])));
}
// Later exports spell a few columns differently (Dec 2 update): read either spelling.
const ALIASES = { "Purpose / Details": "Purpose / Cost · Tags", "Brand / Company / Link": "Brand / Company" };
const withAliases = (r) => {
  for (const [from, to] of Object.entries(ALIASES)) if (!(to in r) && from in r) r[to] = r[from];
  // festivals_and_conferences.csv: "Start Date" and "End Date" instead of one "Dates" column.
  if (!("Dates" in r) && "Start Date" in r) r.Dates = r["End Date"] ? `${r["Start Date"]} to ${r["End Date"]}` : r["Start Date"];
  return r;
};
const csv = async (name) => parseCsv((await readFile(join(DIR, name), "utf8")).replace(/^\ufeff/, "")).map(withAliases);

// Small helpers -----------------------------------------------------------------------------

const slug = (s) =>
  s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 90);
const norm = (s) => (s ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const nil = (s) => (s && s.trim() ? s.trim() : null);
const cap = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + "…" : s);
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const URL_RE = /\bhttps?:\/\/[^\s|;,)]+/gi;
const PHONE = /\(\d{3}\)\s?\d{3}-\d{4}(?:\s*ext\.?\s*\d+)?/g;
const emailsIn = (s) => [...new Set((s ?? "").match(EMAIL) ?? [])];
const urlsIn = (s) => [...new Set((s ?? "").match(URL_RE) ?? [])];
const FREE_MAIL = /@(gmail|yahoo|aol|hotmail|outlook|icloud|earthlink|me)\./i;
const domainOf = (s) => {
  if (!s) return null;
  const m = s.includes("@") ? s.split("@")[1] : s.replace(/^https?:\/\//, "").split("/")[0];
  return m ? m.toLowerCase().replace(/^www\./, "") : null;
};
const FORM_HOSTS = /(zkipster|partiful|jotform|airtable|docs\.google|forms\.gle|therumor|luma\.com|member\.nylon|forms\.|guestcount|tickettailor|eventbrite|dice\.fm|shotgun\.live|ra\.co|splashthat|facebook\.com\/messages)/i;
const levenshtein = (a, b) => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
};
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const iso = (y, m, d) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
const CITIES = [
  "West Hollywood", "North Hollywood", "Miami Beach", "Miami Shores", "Coral Gables", "Beverly Hills", "Santa Monica", "Los Angeles", "Hollywood",
  "Pasadena", "Inglewood", "Las Vegas", "New York", "Anaheim", "Long Beach", "Culver City", "Palm Springs", "Indio", "Irvine", "Glendale",
  "Encino", "Thousand Oaks", "Rancho Mirage", "Dubai", "Abu Dhabi", "Denver", "Cannes", "Telluride", "Nantucket", "Newport Beach", "Coronado",
  "Santa Barbara", "Costa Mesa", "Lynwood", "Topanga", "Marina Del Rey", "Cerritos", "Fort Lauderdale", "Thermal", "Studio City", "Hialeah",
  "Pinecrest", "Bel Air", "Thousand Palms", "Miami",
];
const cityIn = (...texts) => {
  const t = texts.filter(Boolean).join(" ");
  return CITIES.find((c) => new RegExp(`\\b${c}\\b`, "i").test(t)) ?? (/\bNYC\b/.test(t) ? "New York" : null);
};
const countryIn = (...texts) => {
  const t = texts.filter(Boolean).join(" ");
  if (/Dubai|Abu Dhabi/.test(t)) return "AE";
  if (/Cannes/.test(t)) return "FR";
  if (/United States|\bUSA\b|\b(CA|FL|NY|NV)\b(\s+\d{5})?|Los Angeles|Hollywood|Miami|Las Vegas|New York|NYC|Beverly Hills/.test(t)) return "US";
  return null;
};

// What Talia's columns mean, mapped to the schema's lists --------------------------------------

const CATEGORY = {
  music: "music", fashion: "fashion", entertainment: "entertainment", industry: "business", tech: "tech", film: "film_tv",
  art: "art_design", sports: "sports", holiday: "holiday_awareness", awareness: "holiday_awareness", cultural: "culture", "media/pr": "media_industry",
};
function categoryOf({ category, type, name, section, tags }) {
  const t = `${type ?? ""} ${name ?? ""}`;
  if (/award|oscars|grammy|emmy|honors|globes|bafta|\bsag\b|actor awards|golden reel|eddie|guild awards/i.test(name ?? "") && !/party|brunch|lounge|nominations/i.test(name ?? "")) return "awards";
  if (/film festival|festival/i.test(type ?? "") && /film|screen/i.test(t)) return "festival";
  if (category && CATEGORY[category.toLowerCase()]) return CATEGORY[category.toLowerCase()];
  if (/fashion|nyfw|runway/i.test(t)) return "fashion";
  if (/concert|listening|music|dj|festival/i.test(type ?? "")) return "music";
  if (/screening|premiere|film|tv|junket|press day/i.test(t)) return "film_tv";
  if (/tech|crypto|bitcoin|eth|token|blockchain|consensus/i.test(t)) return "tech";
  if (/comedy|theater|theatre|stage|book|conversation|gala|party|pop-up/i.test(t)) return "entertainment";
  if (/miami/i.test(section ?? "") || (tags ?? []).includes("Art")) return "art_design";
  return null;
}
const seriesKey = (name) =>
  slug(name.replace(/\(.*?\)/g, "").replace(/\b\d{1,3}(st|nd|rd|th)\b|\b(19|20)\d\d\b|\bannual\b|\bthe\b/gi, " ")) || null;
function disclosureOf(text) {
  if (!text) return "public";
  if (/online|virtual/i.test(text) && !/address/i.test(text)) return "online";
  if (/approv|accepted|released to approved/i.test(text)) return "on_approval";
  if (/rsvp|confirmation|phone-verified/i.test(text)) return "on_rsvp";
  if (/hidden|not listed|disclosed/i.test(text)) return "hidden";
  return "public";
}
function rsvpStatusOf(text) {
  if (!text) return null;
  if (/rsvps? closed/i.test(text)) return "closed";
  if (/invit(e|ation)[ -]only|no public (tickets|rsvp)/i.test(text)) return "invite_only";
  if (/waitlist/i.test(text)) return "waitlist";
  if (/\bapply\b|application|request a confirmation/i.test(text)) return "apply";
  return null;
}
function costOf(text) {
  if (!text) return {};
  if (/^free/i.test(text)) return { cost_text: cap(text, 120), cost_min: 0, cost_max: 0, currency: "USD" };
  const m = text.match(/\$\s?([\d,.]+)(?:\s*[-–]\s*\$?\s?([\d,.]+))?(\+)?/);
  if (!m) return { cost_text: cap(text, 120) };
  const a = Number(m[1].replace(/,/g, "")), b = m[2] ? Number(m[2].replace(/,/g, "")) : m[3] ? null : a;
  return { cost_text: cap(text, 120), cost_min: a, cost_max: b, currency: "USD" };
}
function orgKindOf(name, origin) {
  const n = name;
  if (/^(variety|vogue|harper|ny mag|revolt|vox media|popsugar|daily front row|billboard|fashion bomb daily|schmoozd|fairchild|cision)/i.test(n)) return "outlet";
  if (/records|music group|interscope|universal music|\bume\b|epic records|bbr music/i.test(n)) return "label";
  if (/festival|coachella|vidcon|cannes lions|cinema united|\bnab\b|tribeca|telluride|screamfest|festforums|tech week|sheeets/i.test(n)) return "festival";
  if (/theatre|theater|museum|\bclub\b|dome|stadium|playhouse|lacma|center for|bookstore|vroman|mccabe|improv|largo|comedy store|blue note|amoeba|petersen|jazz|laugh factory|punk rock museum|goya studios|marionette|intuit|sofi|mission$/i.test(n)) return "venue";
  if (/\bpr\b|public relations|publicity|media group|communications|strategy|consulting|agency|promotions|marketing|collective|firm|associates|creative|partners|group$|events$|productions$|media$|sachs|42west|dkc|pmk|lede|perception|solters|apex/i.test(n)) return "agency";
  if (/academy|awards|association|council|coalition|foundation|institute|guild|cfda|naacp|hall of fame|grammy|oscars|\bdga\b|\basc\b|\bpaff\b|wga|musicares|\bbfa\b|chamber of commerce|county|city of/i.test(n)) return "organizer";
  if (/disney|netflix|apple|nbc|cbs|paramount|fox|sony|warner|wbd|a24|neon|focus features|mrc|kino lorber|dick clark|aspiretv|up entertainment|bet$|amazon/i.test(n)) return "studio";
  if (/snap|tiktok/i.test(n)) return "platform";
  if (/fashion|nyfw|grammy week/i.test(origin ?? "")) return "brand";
  return "other";
}
const DESK = /\b(desk|rsvp|press|info|inbox|team|events?|hello|contact|admin|store|creative|publicity|communications|reservations|recruiting|hiring|form|requests|main room|helpline|sign-up|program|membership|largo news)\b/i;

// The model built in memory, then written (or only counted, on --dry-run) ----------------------

const report = [];
const note = (line) => report.push(line);
const orgs = new Map(); // key → org row ({ _key, ...columns })
const orgByName = new Map();
const orgByDomain = new Map();
const contacts = new Map(); // key → contact row
const channels = []; // { contactKey, kind, value, label, is_primary, flag }
const contactByEmail = new Map(); // normalized email → contact key
const events = new Map(); // key → event row
const eventContacts = []; // { eventKey, contactKey }
const deadlines = []; // { eventKey, kind, due_at, url, notes }
const leads = new Map();
const leadContacts = [];

function addOrg(row) {
  const key = `${row.source_id}:${row.source_ref}`;
  if (orgs.has(key)) return orgs.get(key);
  const org = { _key: key, ...row };
  orgs.set(key, org);
  orgByName.set(norm(row.name), org);
  if (row.domain && !orgByDomain.has(row.domain)) orgByDomain.set(row.domain, org);
  return org;
}
function findOrg(name, domain) {
  return orgByName.get(norm(name)) ?? (domain && !FREE_MAIL.test("@" + domain) ? orgByDomain.get(domain) : null) ?? null;
}

// 1. Explore's public organizations.
const explore = JSON.parse(await readFile(new URL("../src/features/pr/explore-organizations.json", import.meta.url), "utf8")).organizations;
for (const o of explore) {
  addOrg({ source_id: "nia-explore", source_ref: o.slug, name: o.name, kind: o.kind, website: o.website, domain: o.domain, description: o.onExplore, origin: "Explore", _parent: o.parent });
}

// 2. Talia's contacts.
const contactRows = await csv("media_contacts.csv");
for (const r of contactRows) {
  const website = nil(r.Website);
  const email = nil(r.Email);
  const domain = domainOf(website && !FORM_HOSTS.test(website) ? website : email && !FREE_MAIL.test(email) ? email : null);
  let org = findOrg(r.Organization, domain);
  if (!org) {
    org = addOrg({
      source_id: "daily-reposition", source_ref: `org-${slug(r.Organization)}`, name: r.Organization, kind: orgKindOf(r.Organization, r["Source Batch"]),
      website: domain ? `https://${domain}` : null, domain, origin: r["Source Batch"],
    });
  }
  const name = nil(r["Contact Name"]) ?? "Desk";
  const key = `daily-reposition:${r.ID}`;
  const flags = [];
  const desk = DESK.test(name) || /^[A-Z][a-z]+$/.test(name) === false && !/\s/.test(name) || /,/.test(name) || (!email && Boolean(website));
  contacts.set(key, {
    _key: key, _org: org._key, source_id: "daily-reposition", source_ref: r.ID, kind: desk ? "desk" : "person", full_name: cap(name, 200),
    notes: nil(r.Notes) ? cap(r.Notes, 4000) : null, origin: nil(r["Source Batch"]), flags, city: cityIn(r.Notes), country_code: null,
  });
  // Emails.
  const malformedNote = /malformed|verify/i.test(r.Notes);
  for (const [value, primary] of [[email, true], [nil(r["Secondary Email"]), false]]) {
    if (!value) continue;
    let flag = null;
    if (primary && malformedNote) flag = "malformed";
    if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(value) || /^(manager|director|vp)-/i.test(value)) flag = "malformed";
    const emailBase = domainOf(value)?.split(".")[0]?.replace(/[^a-z0-9]/g, ""), siteBase = domain?.split(".")[0]?.replace(/[^a-z0-9]/g, "");
    if (primary && emailBase && siteBase && emailBase !== siteBase && emailBase.length > 5 && levenshtein(emailBase, siteBase) <= 2) flag = "malformed";
    if (flag && !flags.includes("malformed_email")) flags.push("malformed_email");
    channels.push({ contactKey: key, kind: "email", value, label: primary ? "work" : "related", is_primary: primary, flag });
    if (primary && !contactByEmail.has(value.toLowerCase())) contactByEmail.set(value.toLowerCase(), key);
  }
  if (website) channels.push({ contactKey: key, kind: FORM_HOSTS.test(website) || /form only/i.test(r.Notes) ? "form" : "website", value: website.startsWith("http") ? website : `https://${website}`, label: null, is_primary: !email, flag: null });
  for (const phone of r.Notes.match(PHONE) ?? []) channels.push({ contactKey: key, kind: "phone", value: phone, label: null, is_primary: false, flag: null });
  if (/older/i.test(name)) channels.filter((c) => c.contactKey === key && c.kind === "email" && c.is_primary).forEach((c) => (c.flag = "outdated"));
}
// Possible duplicates: the same person at the same organization twice.
const seenPeople = new Map();
for (const c of contacts.values()) {
  if (c.kind !== "person") continue;
  const k = `${norm(c.full_name)}|${c._org}`;
  if (seenPeople.has(k)) {
    for (const d of [c, contacts.get(seenPeople.get(k))]) if (!d.flags.includes("possible_duplicate")) d.flags.push("possible_duplicate");
  } else seenPeople.set(k, c._key);
}

// A contact for an email that isn't in the contacts list yet (events and leads name some).
function contactForEmail(email, origin) {
  const e = email.toLowerCase();
  if (contactByEmail.has(e)) return contactByEmail.get(e);
  const domain = domainOf(e);
  const org = FREE_MAIL.test(e) ? null : findOrg("", domain);
  const key = `daily-reposition:email-${slug(e)}`;
  contacts.set(key, { _key: key, _org: org?._key ?? null, source_id: "daily-reposition", source_ref: `email-${slug(e)}`, kind: "desk", full_name: e.split("@")[0], notes: null, origin, flags: [], city: null, country_code: null });
  channels.push({ contactKey: key, kind: "email", value: email, label: "work", is_primary: true, flag: null });
  contactByEmail.set(e, key);
  note(`New contact made from an address in ${origin} (no row in media_contacts.csv): ${key}`);
  return key;
}

// 3. Venues.
for (const r of await csv("venues.csv")) {
  const miami = /miami art week/i.test(r.Section);
  const [city, region] = (r["City / State"] ?? "").split(",").map((s) => nil(s));
  const fields = {
    kind: "venue", address: nil(r.Address), city, region, country_code: countryIn(r["City / State"], r.Address), phone: nil(r.Phone),
    capacity: nil(r.Capacity), description: cap(nil(r.Description), 2000), website: nil(r.Website) ? `https://${r.Website.replace(/^https?:\/\//, "")}` : null,
    domain: domainOf(nil(r.Website) && !FORM_HOSTS.test(r.Website) ? r.Website : null),
  };
  const existing = findOrg(r["Venue Name"], null);
  if (existing && existing.source_id !== "nia-explore") Object.assign(existing, Object.fromEntries(Object.entries(fields).filter(([, v]) => v != null)));
  else if (!existing) addOrg({ source_id: miami ? "sheeets" : "daily-reposition", source_ref: `venue-${r.ID}`, name: r["Venue Name"], origin: r.Section.replace(/\s+·.*$/, "").replace(/\s+\(\d+\)$/, ""), ...fields });
}
const venueFor = (text) => {
  if (!text) return null;
  const first = norm(text.split(/[,|]/)[0]);
  for (const o of orgs.values()) if (o.kind === "venue" && (norm(o.name) === first || (first.length > 6 && norm(o.name).startsWith(first)))) return o;
  return null;
};

// 4. Events, richest list first; later lists only add what's new or fill gaps.
const tokens = (s) =>
  new Set(norm(s).split(" ").filter((w) => w.length > 2 && !["the", "and", "for", "with", "show", "event", "nyfw", "2026", "2027", "2028", "art", "basel", "miami", "beach", "week"].includes(w)).map((w) => w.replace(/s$/, "")));
const similar = (a, b) => {
  const A = tokens(a), B = tokens(b);
  const inter = [...A].filter((w) => B.has(w)).length;
  return inter / Math.max(1, Math.min(A.size, B.size));
};
// The same event in two lists merges into one; two rows of one list only when their names match
// exactly. (Dec 2: the looser rule merged different events on the same day, e.g. "Art Basel
// Awards" took in four other Art Basel events and two Coral Gables Museum events became one.)
function findEvent(name, starts_on, file) {
  for (const e of events.values()) {
    if (e.starts_on !== starts_on) continue;
    if (norm(e.name) === norm(name)) return e;
    if (file && e._file === file) continue;
    // Across lists: every word of the shorter name (two or more) is in the longer one, as in
    // "DINASTÍA Tour" and "DINASTÍA Tour — Peso Pluma".
    const [short, long] = [tokens(e.name), tokens(name)].sort((a, b) => a.size - b.size);
    if (short.size >= 2 && [...short].every((w) => long.has(w))) return e;
  }
  return null;
}
function addEvent(row, links = {}) {
  const existing = findEvent(row.name, row.starts_on, links.origin);
  if (existing) {
    for (const [k, v] of Object.entries(row)) if (existing[k] == null || (Array.isArray(existing[k]) && !existing[k].length)) existing[k] = v;
    linkEventContacts(existing._key, links);
    return { event: existing, merged: true };
  }
  const key = `${row.source_id}:${slug(row.name).slice(0, 80)}-${row.starts_on ?? "tba"}`;
  const event = { _key: key, source_ref: key.split(":")[1], _file: links.origin, ...row };
  events.set(key, event);
  linkEventContacts(key, links);
  return { event, merged: false };
}
function linkEventContacts(eventKey, { emails = [], origin }) {
  for (const e of emails) eventContacts.push({ eventKey, contactKey: contactForEmail(e, origin) });
}

const MIAMI_KEY = "daily-reposition:miami-art-week-2026";
events.set(MIAMI_KEY, {
  _key: MIAMI_KEY, source_ref: "miami-art-week-2026", source_id: "daily-reposition", name: "Miami Art Week / Art Basel Miami Beach 2026",
  event_type: "Art Week", category: "art_design", starts_on: "2026-11-30", ends_on: "2026-12-06", city: "Miami", country_code: "US",
  summary: "About 100 side events across Miami and Miami Beach, from the community Art Basel Miami 2026 sheet (Sheeets / plan.wtf) plus Playboy BANNED.",
  origin: "NIA Database Clean List", tags: [], date_status: "confirmed", venue_disclosure: "public",
});

let deadlineRows = [];
for (const r of await csv("events_catalogue.csv")) {
  const miami = /miami/i.test(r.Section);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(r.Date) ? r.Date : null;
  if (/deadline/i.test(r.Type)) {
    deadlineRows.push(r);
    continue;
  }
  let costTags = {}, tags = [], summary = nil(r["Purpose / Cost · Tags"]);
  if (miami && summary) {
    const [cost, tagList, ...rest] = summary.split(" · ");
    costTags = costOf(cost);
    tags = (tagList ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    summary = nil(rest.join(" · "));
  }
  const placeText = [r["Venue / Organizer"], r.Address].filter(Boolean).join(", ");
  const venue = miami ? venueFor(r.Address) : venueFor(r["Venue / Organizer"]);
  const links = urlsIn(r["Emails / Link"]);
  addEvent(
    {
      source_id: miami ? "sheeets" : "daily-reposition", parent_event_id: miami ? MIAMI_KEY : null, name: cap(r.Event, 300), event_type: nil(r.Type),
      category: categoryOf({ type: r.Type, name: r.Event, section: r.Section, tags }), starts_on: date, ends_on: nil(r["End Date"]),
      time_note: nil(r.Time), date_status: date ? "confirmed" : "tba", organizer_name: miami ? nil(r["Venue / Organizer"]) : null,
      _venue: venue?._key ?? null, venue_name: miami ? nil(r.Address?.split(",")[0]) : nil(r["Venue / Organizer"]), address: nil(r.Address),
      city: cityIn(placeText) ?? (miami ? "Miami" : null), country_code: countryIn(placeText) ?? (miami ? "US" : null), venue_disclosure: disclosureOf(placeText),
      ...costTags, tags, rsvp_url: links[0] ?? null, rsvp_status: rsvpStatusOf(`${r["Purpose / Cost · Tags"]} ${r.Address}`), talent: nil(r.Talent),
      summary: cap(summary, 4000), contact_text: cap(nil([r.Contact, r["Emails / Link"]].filter(Boolean).join(" | ")), 1000), origin: r.Section,
    },
    { emails: emailsIn(r["Emails / Link"]), origin: "events_catalogue.csv" },
  );
}

// Future planning dates: awards and key dates through 2028 (a series per award).
const rangeOf = (text) => {
  const m = text.match(/(\d{4})-(\d{2})-(\d{2})(?:\s+to\s+(?:(\d{4})-)?(\d{2})-(\d{2}))?/);
  if (!m) return { starts_on: null, ends_on: null };
  return { starts_on: `${m[1]}-${m[2]}-${m[3]}`, ends_on: m[5] ? `${m[4] ?? m[1]}-${m[5]}-${m[6]}` : null };
};
for (const r of await csv("future_planning_dates.csv")) {
  const { starts_on, ends_on } = rangeOf(r.Date);
  const toConfirm = /confirm|likely/i.test(r.Event);
  addEvent(
    {
      source_id: "daily-reposition", name: r.Event.replace(/\s*\((notes|confirm)[^)]*\)/i, "").trim(), series_key: seriesKey(r.Event), event_type: null,
      category: categoryOf({ name: r.Event }), starts_on, ends_on, date_status: toConfirm ? "to_confirm" : "confirmed", venue_name: nil(r.Location),
      city: cityIn(r.Location), country_code: countryIn(r.Location), venue_disclosure: "public", tags: [], contact_text: cap(nil([r.Contact, r.Emails].filter(Boolean).join(" | ")), 1000),
      summary: toConfirm ? `To confirm: ${r.Event.match(/\(([^)]*)\)/)?.[1] ?? "dates"}.` : null, origin: "Future planning dates",
    },
    { emails: emailsIn(r.Emails), origin: "future_planning_dates.csv" },
  );
}

for (const r of await csv("festivals_and_conferences.csv")) {
  const { starts_on, ends_on } = rangeOf(r.Dates);
  const sheet = /plan\.wtf|sheeets/i.test(r.Contact) || /crypto|bitcoin|eth|token|consensus|blockchain|sezdubai|art basel/i.test(r.Name);
  addEvent(
    {
      source_id: sheet ? "sheeets" : "daily-reposition", name: r.Name.replace(/\s*\(dates TBA per sheet\)/i, ""), series_key: seriesKey(r.Name),
      event_type: /crypto|bitcoin|eth|token|consensus|blockchain|sezdubai/i.test(r.Name) ? "Conference" : "Festival",
      category: /crypto|bitcoin|eth|token|consensus|blockchain|sezdubai/i.test(r.Name) ? "tech" : /art basel/i.test(r.Name) ? "art_design" : "festival",
      starts_on, ends_on, date_status: /TBA/i.test(r.Name) ? "tba" : "confirmed", venue_name: null, city: cityIn(r.City) ?? nil(r.City), country_code: countryIn(r.City),
      venue_disclosure: "public", tags: [], rsvp_url: urlsIn(r.Contact)[0] ?? null, contact_text: cap(nil(r.Contact), 1000), origin: "Festivals and conferences",
    },
    { emails: emailsIn(r.Contact), origin: "festivals_and_conferences.csv" },
  );
}

// The content calendar: what the other lists don't already have (holidays, awareness days, Grammy
// week, BET Awards Weekend, the LA Related newsletter).
let calendarNew = 0, calendarMerged = 0, calendarSkipped = 0;
for (const r of await csv("content_calendar.csv")) {
  if (/\(story opportunity\)/i.test(r["Event / Moment"])) {
    calendarSkipped++;
    continue;
  }
  const year = Number(r.Month.match(/\b(20\d\d)\b/)?.[1] ?? 2026);
  const parseDay = (text, baseYear, after) => {
    const m = (text ?? "").match(/([A-Za-z]{3})[a-z]*\s+(\d{1,2})/);
    if (!m) return null;
    const month = MONTHS.indexOf(m[1].toLowerCase()) + 1;
    if (!month) return null;
    let y = baseYear;
    const d = iso(y, month, Number(m[2]));
    if (after && d < after) y++;
    return iso(y, month, Number(m[2]));
  };
  const starts_on = parseDay(r.Date, year);
  const ends_on = parseDay(r["End Date"], year, starts_on);
  const sheet = /art basel/i.test(r.Source);
  const notes = nil(r["Notes / Relevance"]);
  const { merged } = addEvent(
    {
      source_id: sheet ? "sheeets" : "daily-reposition", name: cap(r["Event / Moment"], 300), series_key: /award|oscars|grammy|emmy|fashion week|festival/i.test(r["Event / Moment"]) ? seriesKey(r["Event / Moment"]) : null,
      event_type: null, category: categoryOf({ category: r.Category, name: r["Event / Moment"] }), starts_on, ends_on, date_status: starts_on ? "confirmed" : "tba",
      city: cityIn(notes), country_code: countryIn(notes), venue_disclosure: disclosureOf(notes), tags: [], rsvp_url: urlsIn(notes)[0] ?? null,
      rsvp_status: rsvpStatusOf(notes), summary: cap(notes, 4000), origin: r.Source ? `Content calendar · ${r.Source}` : "Content calendar",
    },
    { emails: emailsIn(notes), origin: "content_calendar.csv" },
  );
  if (merged) calendarMerged++;
  else calendarNew++;
  if (!merged && /NIA Database|Media Contacts|NYFW/i.test(r.Source)) note(`In the content calendar only (check it isn't a duplicate): ${r["Event / Moment"]} · ${starts_on ?? "TBA"}`);
}

// Deadlines go on the event they belong to.
for (const r of deadlineRows) {
  const due = r.Date && /^\d{4}-\d{2}-\d{2}$/.test(r.Date) ? r.Date : null;
  const target = [...events.values()]
    .filter((e) => e.starts_on && due && e.starts_on > due)
    .map((e) => ({ e, s: similar(e.name, r.Event.replace(/credential|applications?|close|media|publicist|&/gi, " ")) }))
    .sort((a, b) => b.s - a.s)[0];
  if (!target || target.s < 0.5) {
    note(`Deadline not matched to an event, kept as its own event: ${r.Event}`);
    addEvent({ source_id: "daily-reposition", name: r.Event, event_type: r.Type, starts_on: due, date_status: due ? "confirmed" : "tba", tags: [], venue_disclosure: "online", summary: r["Purpose / Cost · Tags"], origin: r.Section }, { emails: emailsIn(r["Emails / Link"]), origin: "events_catalogue.csv" });
    continue;
  }
  // "5:00 PM PT deadline" → that time in Los Angeles (PST, UTC−8, for a November date).
  const hm = r.Time.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  const hour = hm ? (Number(hm[1]) % 12) + (/pm/i.test(hm[3]) ? 12 : 0) : 23;
  const due_at = new Date(Date.UTC(...due.split("-").map((n, i) => Number(n) - (i === 1 ? 1 : 0)), hour + 8, hm ? Number(hm[2]) : 59)).toISOString();
  deadlines.push({ eventKey: target.e._key, kind: /credential/i.test(r.Event) ? "credential" : "rsvp", due_at, url: nil(r.Address) ? `https://${r.Address.replace(/^https?:\/\//, "")}` : null, notes: cap(nil(r["Purpose / Cost · Tags"]), 2000) });
  linkEventContacts(target.e._key, { emails: emailsIn(r["Emails / Link"]), origin: "events_catalogue.csv" });
  note(`Deadline "${r.Event}" attached to event ${target.e._key}`);
}

// 5. Story leads.
for (const r of await csv("story_opportunities.csv")) {
  const text = r["Date / Status"];
  const day = text.match(/\b(\d{4}-\d{2}-\d{2})\b/)?.[1] ?? null;
  const status = day ? "dated" : /out now|streaming now/i.test(text) ? "out_now" : /available/i.test(text) ? "available" : /upcoming/i.test(text) ? "upcoming" : /in production/i.test(text) ? "in_production" : day ? "dated" : "tbd";
  const opp = `${r.Item} ${r.Opportunity}`;
  const kind = /^talent$/i.test(r.Category) ? "talent_call" : /major awards/i.test(r.Category) ? "award" : /interview/i.test(opp) ? "interview" : /trailer|first-look/i.test(opp) ? "trailer" : /activation/i.test(opp) ? "activation" : /screening|release|premiere|theatrical|album|single|ep\b|memoir|video|remix|launch/i.test(opp) ? "release" : "other";
  const category = { "major awards": "major_awards", "film/tv": "film_tv", music: "music", brand: "brand", books: "books", talent: "talent" }[r.Category.toLowerCase()] ?? "other";
  const key = `daily-reposition:${slug(r.Item).slice(0, 80)}-${day ?? slug(text) ?? "tbd"}`;
  const urls = urlsIn(r.Opportunity);
  leads.set(key, {
    _key: key, source_id: "daily-reposition", source_ref: key.split(":")[1], category, kind, title: cap(r.Item, 300), status, lead_date: day,
    date_text: day && text !== day ? text : !day ? text : null, summary: cap(r.Opportunity, 4000), materials_url: urls[0] ?? null,
    contact_text: cap(r.Contact, 1000), origin: r.New === "Yes" ? "Story opportunities (Nov 29 update)" : "Story opportunities",
  });
  for (const e of emailsIn(r.Contact)) leadContacts.push({ leadKey: key, contactKey: contactForEmail(e, "story_opportunities.csv") });
}

// 6. Brand RSVP contacts: every row should already be in media_contacts.csv.
for (const r of await csv("brand_rsvp_contacts.csv")) {
  const missing = emailsIn(r.Contact).filter((e) => !contactByEmail.has(e.toLowerCase()));
  if (missing.length) note(`brand_rsvp_contacts.csv: ${r["Brand / Company"]} has ${missing.length} address(es) not in media_contacts.csv`);
}

// Report --------------------------------------------------------------------------------------

const count = (it) => [...it].length;
const byKind = (rows, field) =>
  [...rows].reduce((acc, r) => {
    acc[r[field] ?? "none"] = (acc[r[field] ?? "none"] ?? 0) + 1;
    return acc;
  }, {});
const flagged = [...contacts.values()].filter((c) => c.flags.length);
const summary = [
  `NiaPR directory seed ${DRY ? "(dry run: nothing written)" : ""}`,
  `Organizations: ${orgs.size}  ${JSON.stringify(byKind(orgs.values(), "kind"))}`,
  `  from Explore: ${count([...orgs.values()].filter((o) => o.source_id === "nia-explore"))}`,
  `Contacts: ${contacts.size}  ${JSON.stringify(byKind(contacts.values(), "kind"))}; channels: ${channels.length}`,
  `  flagged for review: ${flagged.length} — ${flagged.map((c) => `${c.source_ref} (${c.flags.join(", ")})`).join("; ")}`,
  `Events: ${events.size}  ${JSON.stringify(byKind(events.values(), "category"))}`,
  `  content calendar: ${calendarNew} new, ${calendarMerged} already in the other lists, ${calendarSkipped} story opportunities left to the leads`,
  `  event contacts: ${eventContacts.length}; deadlines: ${deadlines.length}`,
  `Story leads: ${leads.size}  ${JSON.stringify(byKind(leads.values(), "kind"))}; lead contacts: ${leadContacts.length}`,
  "",
  ...report,
];
await mkdir(new URL("./out/", import.meta.url), { recursive: true });
await writeFile(new URL("./out/pr-seed-report.txt", import.meta.url), summary.join("\n") + "\n");
console.log(summary.slice(0, 10).join("\n"));
console.log(`Full report: scripts/out/pr-seed-report.txt (${report.length} notes)`);
if (DRY) process.exit(0);

// Write ---------------------------------------------------------------------------------------

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env.local");
  process.exit(1);
}
const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const must = ({ data, error }, what) => {
  if (error) throw new Error(`${what}: ${error.message}`);
  return data;
};
const strip = (row) => Object.fromEntries(Object.entries(row).filter(([k]) => !k.startsWith("_")));
async function upsertAll(table, rows, onConflict, select = "id, source_id, source_ref") {
  const ids = new Map();
  for (let i = 0; i < rows.length; i += 300) {
    const batch = rows.slice(i, i + 300);
    const data = must(await db.from(table).upsert(batch.map(strip), { onConflict }).select(select), `${table} rows ${i}–${i + batch.length}`);
    for (const d of data) ids.set(`${d.source_id}:${d.source_ref}`, d.id);
  }
  return ids;
}
async function userIdFor(email) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit) return hit.id;
    if (data.users.length < 1000) return null;
  }
  return null;
}

// Sources and who holds the licence.
const holderEmail = typeof args["licence-holder"] === "string" ? args["licence-holder"] : null;
const holderId = holderEmail ? await userIdFor(holderEmail) : null;
if (holderEmail && !holderId) throw new Error(`No Nia account for the licence holder's address given in --licence-holder`);
if (!holderEmail) console.warn("No --licence-holder: the licensed sources will have no one who can grant access yet.");
must(
  await db.from("pr_sources").upsert(
    [
      { id: "daily-reposition", name: "Daily Reposition", kind: "partner", public: false, export_allowed: false, notes: "Talia Howard's media and events database. Licensed: no exports.", ...(holderId ? { licence_holder_id: holderId } : {}) },
      { id: "sheeets", name: "Community event sheets (Sheeets / plan.wtf)", kind: "community", public: false, export_allowed: false, notes: "The community Art Basel Miami 2026 sheet and conference tabs, through Daily Reposition's licence. Terms to check (open question 12).", ...(holderId ? { licence_holder_id: holderId } : {}) },
      { id: "nia-explore", name: "Explore", kind: "explore", public: true, export_allowed: false, notes: "Outlets, studios, platforms and festivals already on Explore." },
    ],
    { onConflict: "id" },
  ),
  "sources",
);

// Organizations, then the parent links (Explore's studio groups).
const orgIds = await upsertAll("pr_organizations", [...orgs.values()], "source_id,source_ref");
for (const o of orgs.values()) {
  if (!o._parent) continue;
  const parentId = orgIds.get(`nia-explore:${o._parent}`);
  if (parentId) must(await db.from("pr_organizations").update({ parent_org_id: parentId }).eq("id", orgIds.get(o._key)), "parent link");
}
// Contacts and their channels.
const contactIds = await upsertAll("pr_contacts", [...contacts.values()].map((c) => ({ ...c, organization_id: c._org ? orgIds.get(c._org) ?? null : null })), "source_id,source_ref");
const channelRows = channels.map((c) => ({ contact_id: contactIds.get(c.contactKey), kind: c.kind, value: c.value, label: c.label, is_primary: c.is_primary, flag: c.flag })).filter((c) => c.contact_id);
for (let i = 0; i < channelRows.length; i += 500) must(await db.from("pr_contact_channels").upsert(channelRows.slice(i, i + 500), { onConflict: "contact_id,kind,value_normalized", ignoreDuplicates: true }), "channels");
// Events: umbrellas first, then the rest with their parent and venue.
const eventRows = [...events.values()];
const umbrellaIds = await upsertAll("pr_events", eventRows.filter((e) => !e.parent_event_id), "source_id,source_ref");
const childIds = await upsertAll("pr_events", eventRows.filter((e) => e.parent_event_id).map((e) => ({ ...e, parent_event_id: umbrellaIds.get(e.parent_event_id) ?? null })), "source_id,source_ref");
const eventIds = new Map([...umbrellaIds, ...childIds]);
for (const e of eventRows) if (e._venue && orgIds.get(e._venue)) must(await db.from("pr_events").update({ venue_id: orgIds.get(e._venue) }).eq("id", eventIds.get(e._key)), "event venue");
const ec = [...new Map(eventContacts.map((l) => [`${l.eventKey}|${l.contactKey}`, l])).values()].map((l) => ({ event_id: eventIds.get(l.eventKey), contact_id: contactIds.get(l.contactKey) })).filter((l) => l.event_id && l.contact_id);
if (ec.length) must(await db.from("pr_event_contacts").upsert(ec, { onConflict: "event_id,contact_id", ignoreDuplicates: true }), "event contacts");
const dl = deadlines.map((d) => ({ event_id: eventIds.get(d.eventKey), kind: d.kind, due_at: d.due_at, url: d.url, notes: d.notes })).filter((d) => d.event_id);
if (dl.length) must(await db.from("pr_event_deadlines").upsert(dl, { onConflict: "event_id,kind,due_at", ignoreDuplicates: true }), "deadlines");
// Leads.
const leadIds = await upsertAll("pr_leads", [...leads.values()], "source_id,source_ref");
const lc = [...new Map(leadContacts.map((l) => [`${l.leadKey}|${l.contactKey}`, l])).values()].map((l) => ({ lead_id: leadIds.get(l.leadKey), contact_id: contactIds.get(l.contactKey) })).filter((l) => l.lead_id && l.contact_id);
if (lc.length) must(await db.from("pr_lead_contacts").upsert(lc, { onConflict: "lead_id,contact_id", ignoreDuplicates: true }), "lead contacts");

// Access: the people the licence holder named on the command line, and the test account.
const grantEmails = [
  ...(typeof args.grant === "string" ? args.grant.split(",").map((s) => s.trim()).filter(Boolean) : []),
  ...(args["grant-test"] && process.env.TEST_USER_EMAIL ? [process.env.TEST_USER_EMAIL] : []),
];
for (const email of grantEmails) {
  const id = await userIdFor(email);
  if (!id) {
    console.warn("No Nia account for one of the --grant addresses; skipped.");
    continue;
  }
  for (const source_id of ["daily-reposition", "sheeets"]) {
    must(await db.from("pr_access_grants").upsert({ source_id, user_id: id, granted_by: holderId, revoked_at: null }, { onConflict: "source_id,user_id" }), "grant");
  }
}
console.log(`Written: ${orgIds.size} organizations, ${contactIds.size} contacts, ${channelRows.length} channels, ${eventIds.size} events, ${leadIds.size} leads, ${grantEmails.length} grant(s).`);
