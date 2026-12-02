import "server-only";
import { cache } from "react";

import { getSession } from "@/lib/supabase/session";
import type { ContactDetail, ContactRow, EventRow, LeadRow, OrganizationDetail, OrganizationRow, OrgKind, PrAccess } from "./types";
import { pressByOutlet } from "./press-kits";
import { logoFor } from "./logos";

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

/** Asked once per request: the navbar's PR tab and the page share the answer. */
export const getPrAccess = cache(async (): Promise<PrAccess & { supabase: Client }> => {
  const { supabase } = await getSession();
  const { data, error } = await supabase.rpc("pr_has_directory");
  if (missing(error)) return { supabase, ready: false, directory: false };
  return { supabase, ready: !error, directory: data === true };
});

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
  // row's Call and Text buttons, and their organizations' logos: two more queries, side by side.
  const ids = data.map((r) => r.id);
  const orgIds = [...new Set(data.flatMap((r) => (r.organization_id ? [r.organization_id] : [])))];
  const [{ data: phones }, { data: orgs }] = await Promise.all([
    ids.length
      ? supabase.from("pr_contact_channels").select("contact_id, value, is_primary").eq("kind", "phone").is("flag", null).in("contact_id", ids).returns<{ contact_id: string; value: string; is_primary: boolean }[]>()
      : Promise.resolve({ data: [] as { contact_id: string; value: string; is_primary: boolean }[] }),
    // The organizations' websites, for their logos.
    orgIds.length ? supabase.from("pr_organizations").select("id, domain").in("id", orgIds).returns<{ id: string; domain: string | null }[]>() : Promise.resolve({ data: [] as { id: string; domain: string | null }[] }),
  ]);
  const logoOf = new Map((orgs ?? []).map((o) => [o.id, logoFor(o.domain)]));
  const phoneOf = new Map<string, string>();
  for (const p of (phones ?? []).toSorted((a, b) => Number(b.is_primary) - Number(a.is_primary))) if (!phoneOf.has(p.contact_id)) phoneOf.set(p.contact_id, p.value);
  const rows = data.map((r) => ({
    id: r.id,
    name: r.full_name,
    desk: r.kind === "desk",
    title: r.job_title,
    organization: r.organization_id ? { id: r.organization_id, name: r.organization_name ?? "", kind: r.organization_kind ?? "other", logo: logoOf.get(r.organization_id) ?? null } : null,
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
  organization: { id: string; name: string; kind: OrgKind; domain: string | null } | null;
  channels: { kind: ContactDetail["channels"][number]["kind"]; value: string; label: string | null; flag: string | null; is_primary: boolean }[];
  events: { event: { id: string; name: string; starts_on: string | null } | null }[];
  leads: { lead: { id: string; title: string; lead_date: string | null } | null }[];
};

export async function getContact(supabase: Client, id: string): Promise<ContactDetail | null> {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const { data } = await supabase
    .from("pr_contacts")
    .select(
      "id, full_name, kind, job_title, notes, origin, flags, organization:pr_organizations(id, name, kind, domain), channels:pr_contact_channels(kind, value, label, flag, is_primary), events:pr_event_contacts(event:pr_events(id, name, starts_on)), leads:pr_lead_contacts(lead:pr_leads(id, title, lead_date))",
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
    organization: data.organization && { id: data.organization.id, name: data.organization.name, kind: data.organization.kind, logo: logoFor(data.organization.domain) },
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
  domain: string | null;
  source_id: string | null;
  contacts: { count: number }[];
};

export async function listOrganizations(
  supabase: Client,
  { q, kind, page }: { q: string; kind: OrgKind | null; page: number },
): Promise<{ rows: OrganizationRow[]; total: number }> {
  let query = supabase
    .from("pr_organizations")
    .select("id, name, kind, website, city, description, domain, source_id, contacts:pr_contacts(count)", { count: "exact" })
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
      logo: logoFor(o.domain),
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
  domain: string | null;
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
    .select("id, name, kind, domain, description, website, phone, address, city, region, country_code, origin, contacts:pr_contacts(id, full_name, job_title, kind, deleted_at, channels:pr_contact_channels(kind, value, is_primary, flag))")
    .eq("id", id)
    .maybeSingle<OrgDetailRow>();
  if (!data) return null;
  const first = (c: OrgDetailRow["contacts"][number], kind: string) =>
    c.channels.filter((ch) => ch.kind === kind && !ch.flag).toSorted((a, b) => Number(b.is_primary) - Number(a.is_primary))[0]?.value ?? null;
  return {
    id: data.id,
    name: data.name,
    kind: data.kind,
    logo: logoFor(data.domain),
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

export type EventFilters = { q: string; category: EventRow["category"]; when: "upcoming" | "past" | "all"; within: string | null; page: number };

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
    summary: e.summary,
    contactText: e.contact_text,
    parent: within && umbrella.data ? umbrella.data : null,
    children: childCount.get(e.id) ?? 0,
    deadlines: (e.deadlines ?? []).map((d) => ({ kind: d.kind, dueAt: d.due_at })),
  }));
  return { rows, total: count ?? 0, within: umbrella.data ?? null };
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
