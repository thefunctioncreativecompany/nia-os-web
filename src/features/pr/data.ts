import "server-only";
import { cache } from "react";

import { getSession } from "@/lib/supabase/session";
import type { ContactDetail, ContactRow, EventPoster, EventRow, LeadRow, OrganizationDetail, OrganizationRow, OrgKind, PrAccess } from "./types";
import { eventDetails } from "./event-details";
import { pressByOutlet } from "./press-kits";

// NiaPR's reads (20261130000000_pr_directory.sql). Everything runs as the signed-in person, so the
// database's own rules decide what comes back: the licensed directory only for people Talia has let
// in, Explore's outlets for everyone, a workspace's own rows for its members. Pages are capped
// (contacts at 50 by the database itself) and nothing here exports (decision D11).

export const CONTACTS_PAGE = 50;
export const ORGS_PAGE = 60;
export const EVENTS_PAGE = 120;

type Client = Awaited<ReturnType<typeof getSession>>["supabase"];
type DbError = { code?: string; message: string } | null;

/** The tables or functions aren't there yet: the migration hasn't been run. */
const missing = (error: DbError) => Boolean(error && ["PGRST202", "PGRST205", "42P01", "42883"].includes(error.code ?? ""));
/** Words for an `ilike` pattern: `%`, `_` and PostgREST's separators taken out. */
const term = (q: string) => q.replace(/[%_,()*\\]/g, " ").trim().slice(0, 80);

export async function getPrAccess(): Promise<PrAccess & { supabase: Client }> {
  const { supabase } = await getSession();
  const { data, error } = await supabase.rpc("pr_has_directory");
  if (missing(error)) return { supabase, ready: false, directory: false };
  return { supabase, ready: !error, directory: data === true };
}

/** Whether the signed-in person can open the licensed directory: the navbar's PR tab shows only then. */
export const hasPrDirectory = cache(async () => (await getPrAccess()).directory);

type SearchRow = {
  id: string;
  full_name: string;
  kind: "person" | "desk";
  job_title: string | null;
  flags: string[];
  organization_id: string | null;
  organization_name: string | null;
  organization_kind: OrgKind | null;
  email: string | null;
  website: string | null;
  total: number;
};

export async function searchContacts(
  supabase: Client,
  { q, kind, hasEmail, page }: { q: string; kind: OrgKind | null; hasEmail: boolean; page: number },
): Promise<{ rows: ContactRow[]; total: number }> {
  const { data: result } = await supabase.rpc("pr_search_contacts", { q: term(q), org_kind: kind, has_email: hasEmail, lim: CONTACTS_PAGE, off: (page - 1) * CONTACTS_PAGE });
  const data = (result ?? []) as unknown as SearchRow[];
  // Phone numbers for the page's contacts (the search returns email and website only), for the
  // row's Call and Text buttons: one more query for the whole page.
  const ids = data.map((r) => r.id);
  const { data: phones } = ids.length
    ? await supabase.from("pr_contact_channels").select("contact_id, value, is_primary").eq("kind", "phone").is("flag", null).in("contact_id", ids).returns<{ contact_id: string; value: string; is_primary: boolean }[]>()
    : { data: [] };
  const phoneOf = new Map<string, string>();
  for (const p of (phones ?? []).toSorted((a, b) => Number(b.is_primary) - Number(a.is_primary))) if (!phoneOf.has(p.contact_id)) phoneOf.set(p.contact_id, p.value);
  const rows = data.map((r) => ({
    id: r.id,
    name: r.full_name,
    desk: r.kind === "desk",
    title: r.job_title,
    organization: r.organization_id ? { id: r.organization_id, name: r.organization_name ?? "", kind: r.organization_kind ?? "other" } : null,
    email: r.email,
    phone: phoneOf.get(r.id) ?? null,
    website: r.website,
    flags: r.flags ?? [],
  }));
  return { rows, total: Number(data[0]?.total ?? 0) };
}

type ContactDetailRow = {
  id: string;
  full_name: string;
  kind: "person" | "desk";
  job_title: string | null;
  notes: string | null;
  origin: string | null;
  flags: string[];
  organization: { id: string; name: string; kind: OrgKind } | null;
  channels: { kind: ContactDetail["channels"][number]["kind"]; value: string; label: string | null; flag: string | null; is_primary: boolean }[];
  events: { event: { id: string; name: string; starts_on: string | null } | null }[];
  leads: { lead: { id: string; title: string; lead_date: string | null } | null }[];
};

export async function getContact(supabase: Client, id: string): Promise<ContactDetail | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await supabase
    .from("pr_contacts")
    .select(
      "id, full_name, kind, job_title, notes, origin, flags, organization:pr_organizations(id, name, kind), channels:pr_contact_channels(kind, value, label, flag, is_primary), events:pr_event_contacts(event:pr_events(id, name, starts_on)), leads:pr_lead_contacts(lead:pr_leads(id, title, lead_date))",
    )
    .eq("id", id)
    .maybeSingle<ContactDetailRow>();
  if (!data) return null;
  const channels = [...data.channels].sort((a, b) => Number(b.is_primary) - Number(a.is_primary));
  return {
    id: data.id,
    name: data.full_name,
    desk: data.kind === "desk",
    title: data.job_title,
    organization: data.organization,
    email: channels.find((c) => c.kind === "email")?.value ?? null,
    phone: channels.find((c) => c.kind === "phone")?.value ?? null,
    website: channels.find((c) => c.kind === "website" || c.kind === "form")?.value ?? null,
    flags: data.flags ?? [],
    notes: data.notes,
    origin: data.origin,
    channels: channels.map(({ kind, value, label, flag }) => ({ kind, value, label, flag })),
    events: data.events
      .flatMap((e) => (e.event ? [{ id: e.event.id, name: e.event.name, startsOn: e.event.starts_on }] : []))
      .sort((a, b) => (b.startsOn ?? "").localeCompare(a.startsOn ?? "")),
    leads: data.leads.flatMap((l) => (l.lead ? [{ id: l.lead.id, title: l.lead.title, date: l.lead.lead_date }] : [])),
  };
}

type OrgRow = {
  id: string;
  name: string;
  kind: OrgKind;
  website: string | null;
  city: string | null;
  description: string | null;
  source_id: string | null;
  contacts: { count: number }[];
};

export async function listOrganizations(
  supabase: Client,
  { q, kind, page }: { q: string; kind: OrgKind | null; page: number },
): Promise<{ rows: OrganizationRow[]; total: number }> {
  let query = supabase
    .from("pr_organizations")
    .select("id, name, kind, website, city, description, source_id, contacts:pr_contacts(count)", { count: "exact" })
    .order("name")
    .range((page - 1) * ORGS_PAGE, page * ORGS_PAGE - 1);
  if (kind) query = query.eq("kind", kind);
  const words = term(q);
  if (words) query = query.ilike("name", `%${words}%`);
  const { data, count } = await query.returns<OrgRow[]>();
  return {
    rows: (data ?? []).map((o) => ({
      id: o.id,
      name: o.name,
      kind: o.kind,
      website: o.website,
      city: o.city,
      description: o.description,
      contacts: o.contacts?.[0]?.count ?? 0,
      fromExplore: o.source_id === "nia-explore",
    })),
    total: count ?? 0,
  };
}

type OrgDetailRow = {
  id: string;
  name: string;
  kind: OrgKind;
  description: string | null;
  website: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  region: string | null;
  country_code: string | null;
  origin: string | null;
  contacts: { id: string; full_name: string; job_title: string | null; kind: "person" | "desk"; deleted_at: string | null; channels: { kind: string; value: string; is_primary: boolean; flag: string | null }[] }[];
};

const countryName = (code: string | null) => {
  if (!code) return null;
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};

/** One organization for the right-hand panel: what it is, where it's based, its people (those this
 * person may see, by the database's rules) and what it wrote for titles on Explore. */
export async function getOrganization(supabase: Client, id: string): Promise<OrganizationDetail | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await supabase
    .from("pr_organizations")
    .select("id, name, kind, description, website, phone, address, city, region, country_code, origin, contacts:pr_contacts(id, full_name, job_title, kind, deleted_at, channels:pr_contact_channels(kind, value, is_primary, flag))")
    .eq("id", id)
    .maybeSingle<OrgDetailRow>();
  if (!data) return null;
  const first = (c: OrgDetailRow["contacts"][number], kind: string) =>
    c.channels.filter((ch) => ch.kind === kind && !ch.flag).toSorted((a, b) => Number(b.is_primary) - Number(a.is_primary))[0]?.value ?? null;
  return {
    id: data.id,
    name: data.name,
    kind: data.kind,
    description: data.description,
    website: data.website,
    phone: data.phone,
    address: data.address,
    based: [data.city, data.region, countryName(data.country_code)].filter(Boolean).join(", ") || null,
    origin: data.origin,
    contacts: data.contacts
      .filter((c) => !c.deleted_at)
      .map((c) => ({ id: c.id, name: c.full_name, title: c.job_title, desk: c.kind === "desk", email: first(c, "email"), phone: first(c, "phone") }))
      .sort((a, b) => Number(a.desk) - Number(b.desk) || a.name.localeCompare(b.name)),
    press: pressByOutlet(data.name),
  };
}

type EventDbRow = {
  id: string;
  name: string;
  event_type: string | null;
  category: EventRow["category"];
  starts_on: string | null;
  ends_on: string | null;
  time_note: string | null;
  date_status: EventRow["dateStatus"];
  venue_name: string | null;
  address: string | null;
  city: string | null;
  venue_disclosure: EventRow["disclosure"];
  cost_text: string | null;
  tags: string[];
  rsvp_url: string | null;
  rsvp_status: EventRow["rsvpStatus"];
  talent: string | null;
  summary: string | null;
  contact_text: string | null;
  parent_event_id: string | null;
  deadlines: { kind: string; due_at: string }[];
};

export type EventFilters = { q: string; category: EventRow["category"]; tag: string | null; when: "upcoming" | "past" | "all"; within: string | null; page: number };

/** Events, by date. Without `within`, the events inside an umbrella (Miami Art Week's 100) fold
 * into it; with it, only that umbrella's events. */
export async function listEvents(supabase: Client, f: EventFilters, today: string): Promise<{ rows: EventRow[]; total: number; within: { id: string; name: string } | null }> {
  let query = supabase
    .from("pr_events")
    .select(
      "id, name, event_type, category, starts_on, ends_on, time_note, date_status, venue_name, address, city, venue_disclosure, cost_text, tags, rsvp_url, rsvp_status, talent, summary, contact_text, parent_event_id, deadlines:pr_event_deadlines(kind, due_at)",
      { count: "exact" },
    )
    .range((f.page - 1) * EVENTS_PAGE, f.page * EVENTS_PAGE - 1);
  const within = f.within && /^[0-9a-f-]{36}$/.test(f.within) ? f.within : null;
  query = within ? query.eq("parent_event_id", within) : query.is("parent_event_id", null);
  if (f.category) query = query.eq("category", f.category);
  if (f.tag) query = query.contains("tags", [f.tag]);
  const words = term(f.q);
  if (words) query = query.ilike("name", `%${words}%`);
  if (f.when === "upcoming") query = query.or(`starts_on.gte.${today},ends_on.gte.${today},starts_on.is.null`).order("starts_on", { ascending: true, nullsFirst: false });
  else if (f.when === "past") query = query.lt("starts_on", today).order("starts_on", { ascending: false });
  else query = query.order("starts_on", { ascending: true, nullsFirst: false });
  query = query.order("time_note", { ascending: true, nullsFirst: true });

  const [{ data, count }, children, umbrella] = await Promise.all([
    query.returns<EventDbRow[]>(),
    within ? Promise.resolve({ data: [] as { parent_event_id: string }[] }) : supabase.from("pr_events").select("parent_event_id").not("parent_event_id", "is", null).returns<{ parent_event_id: string }[]>(),
    within ? supabase.from("pr_events").select("id, name").eq("id", within).maybeSingle<{ id: string; name: string }>() : Promise.resolve({ data: null }),
  ]);
  const childCount = new Map<string, number>();
  for (const c of children.data ?? []) childCount.set(c.parent_event_id, (childCount.get(c.parent_event_id) ?? 0) + 1);

  const rows = (data ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    type: e.event_type,
    category: e.category,
    startsOn: e.starts_on,
    endsOn: e.ends_on,
    time: e.time_note,
    dateStatus: e.date_status,
    // An address shared only on RSVP or approval is never shown as one.
    place: e.venue_disclosure === "public" ? e.venue_name ?? e.address : null,
    city: e.city,
    disclosure: e.venue_disclosure,
    cost: e.cost_text,
    tags: e.tags ?? [],
    rsvpUrl: e.rsvp_url,
    rsvpStatus: e.rsvp_status,
    talent: e.talent,
    details: eventDetails({
      summary: e.summary,
      contactText: e.contact_text,
      talent: e.talent,
      tags: e.tags ?? [],
      cost: e.cost_text,
      time: e.time_note,
      venueName: e.venue_name,
      address: e.address,
      city: e.city,
      rsvpUrl: e.rsvp_url,
    }),
    parent: within && umbrella.data ? umbrella.data : null,
    children: childCount.get(e.id) ?? 0,
    deadlines: (e.deadlines ?? []).map((d) => ({ kind: d.kind, dueAt: d.due_at })),
  }));
  const posters = await postersFor(supabase, rows.map((e) => e.id));
  return {
    rows: rows.map((e) => ({ ...e, image: posters.get(e.id)?.image ?? null, aspect: posters.get(e.id)?.aspect ?? null, credit: posters.get(e.id)?.credit ?? null })),
    total: count ?? 0,
    within: umbrella.data ?? null,
  };
}

type PosterFields = { id: string; poster_path: string; poster_width: number | null; poster_height: number | null; poster_credit: string | null };

/** Private links (an hour) to the posters of these events (P1.6, 20261202000000_pr_event_posters.sql).
 * Before that migration has been run, none. */
async function signPosters(supabase: Client, rows: PosterFields[]): Promise<Map<string, { image: string; aspect: number; credit: string | null }>> {
  const out = new Map<string, { image: string; aspect: number; credit: string | null }>();
  if (!rows.length) return out;
  const { data } = await supabase.storage.from("pr-posters").createSignedUrls(rows.map((r) => r.poster_path), 60 * 60);
  const links = new Map((data ?? []).flatMap((s) => (s.signedUrl && s.path ? [[s.path, s.signedUrl] as const] : [])));
  for (const r of rows) {
    const image = links.get(r.poster_path);
    if (image) out.set(r.id, { image, aspect: r.poster_width && r.poster_height ? r.poster_width / r.poster_height : 268 / 373, credit: r.poster_credit });
  }
  return out;
}

async function postersFor(supabase: Client, ids: string[]) {
  if (!ids.length) return new Map<string, { image: string; aspect: number; credit: string | null }>();
  const { data, error } = await supabase
    .from("pr_events")
    .select("id, poster_path, poster_width, poster_height, poster_credit")
    .in("id", ids)
    .not("poster_path", "is", null)
    .returns<PosterFields[]>();
  return error ? new Map<string, { image: string; aspect: number; credit: string | null }>() : signPosters(supabase, data ?? []);
}

/** "7:30 PM - 10 PM" → 1170: minutes after midnight, 1440 when there's no time. */
function startMinutes(time: string | null): number {
  const m = time?.match(/(\d{1,2})(?::(\d{2}))?\s*([AP]M)/i);
  if (!m) return 1440;
  return ((Number(m[1]) % 12) + (m[3].toUpperCase() === "PM" ? 12 : 0)) * 60 + Number(m[2] ?? 0);
}

type PosterDbRow = PosterFields & {
  name: string;
  starts_on: string;
  ends_on: string | null;
  time_note: string | null;
  venue_name: string | null;
  address: string | null;
  city: string | null;
  venue_disclosure: EventRow["disclosure"];
  rsvp_url: string | null;
  parent_event_id: string | null;
  listed_on: string | null;
};

/** Upcoming events with a poster, soonest first, for the poster rows (P1.6). Empty before the
 * migration has been run or when nothing has a poster yet. */
export async function listEventPosters(supabase: Client, today: string): Promise<EventPoster[]> {
  const { data, error } = await supabase
    .from("pr_events")
    .select("id, name, starts_on, ends_on, time_note, venue_name, address, city, venue_disclosure, rsvp_url, parent_event_id, poster_path, poster_width, poster_height, poster_credit, listed_on")
    .not("poster_path", "is", null)
    .or(`starts_on.gte.${today},ends_on.gte.${today}`)
    .order("starts_on", { ascending: true })
    .limit(300)
    .returns<PosterDbRow[]>();
  if (error || !data?.length) return [];

  const parentIds = [...new Set(data.flatMap((e) => (e.parent_event_id ? [e.parent_event_id] : [])))];
  const [signed, parents] = await Promise.all([
    signPosters(supabase, data),
    parentIds.length
      ? supabase.from("pr_events").select("id, name").in("id", parentIds).returns<{ id: string; name: string }[]>()
      : Promise.resolve({ data: [] as { id: string; name: string }[] }),
  ]);
  const parentOf = new Map((parents.data ?? []).map((p) => [p.id, p]));

  return data.flatMap((e) => {
    const poster = signed.get(e.id);
    if (!poster) return [];
    return [
      {
        id: e.id,
        name: e.name,
        startsOn: e.starts_on,
        endsOn: e.ends_on,
        time: e.time_note,
        start: startMinutes(e.time_note),
        place: e.venue_disclosure === "public" ? e.venue_name ?? e.address : null,
        city: e.city,
        href: e.rsvp_url,
        image: poster.image,
        aspect: poster.aspect,
        credit: poster.credit,
        listedOn: e.listed_on,
        parent: e.parent_event_id ? parentOf.get(e.parent_event_id) ?? null : null,
      },
    ];
  });
}

type LeadDbRow = {
  id: string;
  title: string;
  category: string | null;
  kind: LeadRow["kind"];
  status: LeadRow["status"];
  lead_date: string | null;
  date_text: string | null;
  summary: string | null;
  materials_url: string | null;
  contact_text: string | null;
};

export async function listLeads(supabase: Client, { q, kind }: { q: string; kind: LeadRow["kind"] | null }): Promise<LeadRow[]> {
  let query = supabase
    .from("pr_leads")
    .select("id, title, category, kind, status, lead_date, date_text, summary, materials_url, contact_text")
    .order("lead_date", { ascending: false, nullsFirst: true })
    .limit(200);
  if (kind) query = query.eq("kind", kind);
  const words = term(q);
  if (words) query = query.or(`title.ilike.%${words}%,summary.ilike.%${words}%`);
  const { data } = await query.returns<LeadDbRow[]>();
  return (data ?? []).map((l) => ({
    id: l.id,
    title: l.title,
    category: l.category,
    kind: l.kind,
    status: l.status,
    date: l.lead_date,
    dateText: l.date_text,
    summary: l.summary,
    materialsUrl: l.materials_url,
    contactText: l.contact_text,
  }));
}
