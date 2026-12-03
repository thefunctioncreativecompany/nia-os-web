// An event's About, Contacts and links, tidied for its panel (Ika, 2026-12-02, PE1: "organise
// information on right panel … so it's easier to interact with (tags, links, contacts)").
//
// Many events came in with everything on one line, split by "|": "Art Basel | Miami Beach Convention
// Center, … | Free | Art, Panel/Talk | https://www.artbasel.com/…". The panel already shows the venue,
// price, tags and link, so About keeps only what nothing else says. Runs on the server, where the
// venue is known, so an address shared only on RSVP never reaches the page through About.

export type EventLink = { href: string; label: string };
export type EventContacts = {
  /** "Sabrina Lee - Variety (publicist / guest list)", one per person or desk. */
  people: string[];
  emails: string[];
  links: EventLink[];
  /** What was written beside the emails ("older desk: …"). */
  note: string | null;
};
export type EventDetails = { about: string | null; contacts: EventContacts | null; links: EventLink[] };

type Source = {
  summary: string | null;
  contactText: string | null;
  talent: string | null;
  tags: string[];
  cost: string | null;
  time: string | null;
  venueName: string | null;
  address: string | null;
  city: string | null;
  rsvpUrl: string | null;
};

const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;
const URL_IN_TEXT = /https?:\/\/[^\s<>"')\]]+|www\.[^\s<>"')\]]+/g;
/** A web address written without http or www: "livenation.com/pressrequests". */
const BARE_DOMAIN = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/\S*)?$/i;
const TIME = /^(\d{1,2}(:\d{2})?\s*[ap]m\b|date tbd$)/i;

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9@.]+/g, " ").trim();
const bare = (u: string) => u.replace(/^https?:\/\/(www\.)?/i, "").replace(/^www\./i, "").replace(/[?#].*$/, "").replace(/[/.,;:]+$/, "").toLowerCase();
const href = (u: string) => (/^https?:\/\//i.test(u) ? u : `https://${u}`);
const linkOf = (u: string): EventLink => ({ href: href(u), label: bare(u).split("/")[0] });
const parts = (s: string | null) => (s ?? "").split("|").map((p) => p.trim()).filter(Boolean);

/** Every web address in a piece of text, written out or bare. */
function addresses(text: string): string[] {
  const found = [...text.matchAll(URL_IN_TEXT)].map((m) => m[0].replace(/[.,;:!?]+$/, ""));
  return found.length ? found : BARE_DOMAIN.test(text) ? [text] : [];
}

export function eventDetails(e: Source): EventDetails {
  const eventPage = e.rsvpUrl ? bare(e.rsvpUrl) : null;

  // Contacts: people or desks on one side of "|", their emails and links on the other.
  const people: string[] = [];
  const emails: string[] = [];
  const contactLinks: EventLink[] = [];
  const notes: string[] = [];
  for (const p of parts(e.contactText)) {
    const mails = p.match(EMAIL) ?? [];
    const urls = addresses(p);
    if (!mails.length && !urls.length) {
      people.push(...p.split(";").map((s) => s.trim()).filter(Boolean));
      continue;
    }
    for (const m of mails) if (!emails.includes(m)) emails.push(m);
    for (const u of urls) if (bare(u) !== eventPage && !contactLinks.some((l) => bare(l.href) === bare(u))) contactLinks.push(linkOf(u));
    let rest = p.replace(EMAIL, "");
    for (const u of urls) rest = rest.replace(u, "");
    rest = rest.replace(/^[\s;,]+|[\s;,]+$/g, "").replace(/^\((.*)\)$/, "$1").replace(/[\s:]+$/, "").trim();
    if (/[a-z]{3}/i.test(rest)) notes.push(rest);
  }
  const contacts: EventContacts | null =
    people.length || emails.length || contactLinks.length ? { people, emails, links: contactLinks, note: notes.join("; ") || null } : null;

  // Links: the event's own page first, then any other address in About or Talent.
  const links: EventLink[] = e.rsvpUrl ? [{ href: href(e.rsvpUrl), label: "Event page" }] : [];
  const known = new Set([eventPage, ...contactLinks.map((l) => bare(l.href))].filter(Boolean));
  const addLink = (u: string) => {
    if (known.has(bare(u))) return;
    known.add(bare(u));
    links.push(linkOf(u));
  };
  for (const u of addresses(e.talent ?? "")) addLink(u);

  // About: what's left once the venue, time, price, tags, talent, contacts and links are taken out.
  const tags = new Set(e.tags.map(norm));
  const place = [e.venueName, e.address].map(norm).filter((s) => s.length > 3);
  const contactParts = parts(e.contactText).map(norm);
  const kept = parts(e.summary).flatMap((raw) => {
    const urls = addresses(raw);
    urls.forEach(addLink);
    if (contactParts.includes(norm(raw))) return [];
    let p = raw;
    for (const u of urls) p = p.replace(u, "");
    p = p.replace(EMAIL, "").replace(/^[\s;,·-]+|[\s;,·-]+$/g, "");
    const n = norm(p);
    if (!/[a-z]{3}/i.test(p)) return [];
    if (TIME.test(p) || n === norm(e.time) || n === norm(e.cost) || n === norm(e.city) || n === norm(e.talent)) return [];
    if (n.length > 3 && place.some((v) => n.includes(v) || v.includes(n))) return [];
    if (contactParts.includes(n)) return [];
    const items = p.split(",").map(norm).filter(Boolean);
    if (items.length && items.every((t) => tags.has(t))) return [];
    return [p];
  });
  return { about: kept.join(" · ") || null, contacts, links };
}
