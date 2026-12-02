-- NiaPR, step P1: the directory (docs: the "NiaPR — rebuild plan" doc, sections 3, 4 and 9).
--
-- The directory works like Explore: curated rows that people read and save into their own work as
-- a link, never a copy. Each workspace's own contacts, events and notes work like Projects.
--
--   pr_sources            where directory rows come from, and who may grant access to them.
--                         "daily-reposition" (Talia Howard's licensed media and events database),
--                         "sheeets" (the community Miami Art Week sheet, through the same licence),
--                         "nia-explore" (outlets, studios, platforms and festivals already on Explore:
--                         public, every signed-in person reads them).
--   pr_access_grants      who the licence holder has let in. No plan unlocks the directory.
--   pr_organizations      outlets, PR agencies, brands, studios, platforms, festivals, venues.
--   pr_contacts           people and desks (press@, info@) at those organizations.
--   pr_contact_channels   their emails, phones, websites and RSVP forms.
--   pr_events             events, with an umbrella (Miami Art Week holds 100 side events).
--   pr_event_contacts     who handles which event, and for what ("press & credentials").
--   pr_event_deadlines    credential, RSVP and submission deadlines.
--   pr_leads              story leads publicists offer (interviews, releases, screeners, talent calls).
--   pr_lead_contacts      who to ask about a lead.
--   pr_relationships      a workspace's own state for a contact or organization: saved, status, notes.
--
-- Who can see what:
--   - directory rows (workspace_id is null): people the source's licence holder has granted, the
--     licence holder, and everyone for public sources (Explore);
--   - workspace rows: that workspace's members;
--   - only the SQL Editor or the service key writes directory rows (scripts/seed-pr-directory.mjs).
-- Nothing here exports: the app has no export for directory rows (decision D11).
--
-- Run in the Supabase SQL Editor (paste the file's contents). Safe to run again. Then run
--   node --env-file=.env.local scripts/seed-pr-directory.mjs --licence-holder=<Talia's email>

-- Sources and access ------------------------------------------------------------------------

create table if not exists public.pr_sources (
  id text primary key check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(id) <= 60),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  kind text not null check (kind in ('partner', 'nia', 'explore', 'community', 'import')),
  -- Who may grant access to this source's rows (Talia Howard for Daily Reposition).
  licence_holder_id uuid references auth.users (id) on delete set null,
  -- Public sources (Explore's outlets) are read by everyone signed in.
  public boolean not null default false,
  -- Directory rows never leave NiaPR (D11); kept as a column so a future licence can say otherwise.
  export_allowed boolean not null default false,
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.pr_access_grants (
  id uuid primary key default gen_random_uuid(),
  source_id text not null references public.pr_sources (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  note text check (note is null or char_length(note) <= 500),
  unique (source_id, user_id)
);
create index if not exists pr_access_grants_user_idx on public.pr_access_grants (user_id) where revoked_at is null;

-- Can the signed-in person read this source's rows? Security definer so policies don't recurse.
create or replace function public.pr_can_read_source(src text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pr_sources s
    where s.id = src and (
      s.public
      or s.licence_holder_id = (select auth.uid())
      or exists (
        select 1 from public.pr_access_grants g
        where g.source_id = s.id and g.user_id = (select auth.uid()) and g.revoked_at is null
      )
    )
  );
$$;

-- Does the signed-in person have the licensed directory (any non-public source)?
create or replace function public.pr_has_directory()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pr_sources s
    where not s.public and (
      s.licence_holder_id = (select auth.uid())
      or exists (
        select 1 from public.pr_access_grants g
        where g.source_id = s.id and g.user_id = (select auth.uid()) and g.revoked_at is null
      )
    )
  );
$$;

-- Organizations -----------------------------------------------------------------------------

create table if not exists public.pr_organizations (
  id uuid primary key default gen_random_uuid(),
  -- Null: a directory row (then source_id says whose). Set: the workspace's own.
  workspace_id uuid references public.workspaces (id) on delete cascade,
  source_id text references public.pr_sources (id) on delete restrict,
  -- The key in the source: a slug for Explore and the venue list.
  source_ref text check (source_ref is null or char_length(source_ref) <= 200),
  name text not null check (char_length(btrim(name)) between 1 and 200),
  kind text not null default 'other' check (kind in (
    'outlet', 'agency', 'brand', 'studio', 'platform', 'broadcaster', 'label', 'festival', 'venue', 'organizer', 'other'
  )),
  website text check (website is null or char_length(website) <= 500),
  domain text check (domain is null or char_length(domain) <= 200),
  description text check (description is null or char_length(description) <= 2000),
  address text check (address is null or char_length(address) <= 400),
  city text check (city is null or char_length(city) <= 120),
  region text check (region is null or char_length(region) <= 120),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  phone text check (phone is null or char_length(phone) <= 60),
  capacity text check (capacity is null or char_length(capacity) <= 120),
  parent_org_id uuid references public.pr_organizations (id) on delete set null,
  -- Where it came from inside the source ("Fashion Brands (BFA)", "LA Venues", "Explore press kits").
  origin text check (origin is null or char_length(origin) <= 200),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint pr_organizations_owner check (workspace_id is not null or source_id is not null),
  constraint pr_organizations_source_ref unique (source_id, source_ref)
);
create index if not exists pr_organizations_workspace_idx on public.pr_organizations (workspace_id) where deleted_at is null;
create index if not exists pr_organizations_name_idx on public.pr_organizations (lower(name));
create index if not exists pr_organizations_domain_idx on public.pr_organizations (lower(domain)) where domain is not null;
create index if not exists pr_organizations_kind_idx on public.pr_organizations (kind);

-- Contacts ----------------------------------------------------------------------------------

create table if not exists public.pr_contacts (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id) on delete cascade,
  source_id text references public.pr_sources (id) on delete restrict,
  -- The source's own ID ("443" in Talia's list), kept so every row can be traced and re-imported.
  source_ref text check (source_ref is null or char_length(source_ref) <= 200),
  organization_id uuid references public.pr_organizations (id) on delete set null,
  -- A desk is an address with no one person behind it: press@, info@, an RSVP form.
  kind text not null default 'person' check (kind in ('person', 'desk')),
  full_name text not null check (char_length(btrim(full_name)) between 1 and 200),
  job_title text check (job_title is null or char_length(job_title) <= 200),
  notes text check (notes is null or char_length(notes) <= 4000),
  city text check (city is null or char_length(city) <= 120),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  -- "Nov 2026 – NIA notes update", "Fashion Brands (BFA)".
  origin text check (origin is null or char_length(origin) <= 200),
  -- Problems found on import, for a person to check: malformed_email, possible_duplicate.
  flags text[] not null default '{}',
  -- Asked not to be contacted: no workspace can send to them.
  opted_out_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint pr_contacts_owner check (workspace_id is not null or source_id is not null),
  constraint pr_contacts_source_ref unique (source_id, source_ref)
);
create index if not exists pr_contacts_workspace_idx on public.pr_contacts (workspace_id) where deleted_at is null;
create index if not exists pr_contacts_org_idx on public.pr_contacts (organization_id);
create index if not exists pr_contacts_name_idx on public.pr_contacts (lower(full_name));

create table if not exists public.pr_contact_channels (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid not null references public.pr_contacts (id) on delete cascade,
  kind text not null check (kind in ('email', 'phone', 'website', 'form', 'instagram', 'other')),
  value text not null check (char_length(btrim(value)) between 1 and 500),
  value_normalized text generated always as (lower(btrim(value))) stored,
  -- "work", "related" (an alternate person at the same organization), "older desk".
  label text check (label is null or char_length(label) <= 60),
  is_primary boolean not null default false,
  -- malformed, outdated.
  flag text check (flag is null or flag in ('malformed', 'outdated')),
  verified_at timestamptz,
  bounced_at timestamptz,
  created_at timestamptz not null default now(),
  constraint pr_contact_channels_once unique (contact_id, kind, value_normalized)
);
create index if not exists pr_contact_channels_value_idx on public.pr_contact_channels (value_normalized);

-- Events ------------------------------------------------------------------------------------

create table if not exists public.pr_events (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id) on delete cascade,
  source_id text references public.pr_sources (id) on delete restrict,
  source_ref text check (source_ref is null or char_length(source_ref) <= 300),
  -- An umbrella such as Miami Art Week.
  parent_event_id uuid references public.pr_events (id) on delete set null,
  -- Editions of the same event across years share a key: "oscars", "grammys".
  series_key text check (series_key is null or char_length(series_key) <= 120),
  name text not null check (char_length(btrim(name)) between 1 and 300),
  -- As the source says it: "Fashion Show", "Gala / Awards", "Credential Deadline".
  event_type text check (event_type is null or char_length(event_type) <= 120),
  category text check (category is null or category in (
    'film_tv', 'music', 'fashion', 'art_design', 'tech', 'business', 'culture', 'sports', 'awards',
    'festival', 'media_industry', 'entertainment', 'holiday_awareness'
  )),
  starts_on date,
  ends_on date check (ends_on is null or starts_on is null or ends_on >= starts_on),
  -- "4:00 PM - 7:00 PM", "Various", "2:00 PM / 7:00 PM".
  time_note text check (time_note is null or char_length(time_note) <= 120),
  date_status text not null default 'confirmed' check (date_status in ('confirmed', 'tbd', 'tba', 'not_published', 'to_confirm')),
  organizer_name text check (organizer_name is null or char_length(organizer_name) <= 200),
  venue_id uuid references public.pr_organizations (id) on delete set null,
  venue_name text check (venue_name is null or char_length(venue_name) <= 300),
  address text check (address is null or char_length(address) <= 400),
  city text check (city is null or char_length(city) <= 120),
  country_code text check (country_code is null or country_code ~ '^[A-Z]{2}$'),
  -- Venues shared only on RSVP or approval stay that way: never an address here.
  venue_disclosure text not null default 'public' check (venue_disclosure in ('public', 'on_rsvp', 'on_approval', 'hidden', 'online')),
  -- The public price to attend or sponsor, as listed, beside the parsed range.
  cost_text text check (cost_text is null or char_length(cost_text) <= 120),
  cost_min numeric(12, 2) check (cost_min is null or cost_min >= 0),
  cost_max numeric(12, 2) check (cost_max is null or cost_max >= 0),
  currency text check (currency is null or currency ~ '^[A-Z]{3}$'),
  tags text[] not null default '{}',
  rsvp_url text check (rsvp_url is null or char_length(rsvp_url) <= 600),
  rsvp_status text check (rsvp_status is null or rsvp_status in ('open', 'closed', 'invite_only', 'apply', 'waitlist')),
  talent text check (talent is null or char_length(talent) <= 1000),
  summary text check (summary is null or char_length(summary) <= 4000),
  -- The contact line as the source wrote it, kept for review beside the linked contacts.
  contact_text text check (contact_text is null or char_length(contact_text) <= 1000),
  origin text check (origin is null or char_length(origin) <= 200),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint pr_events_owner check (workspace_id is not null or source_id is not null),
  constraint pr_events_source_ref unique (source_id, source_ref)
);
create index if not exists pr_events_starts_idx on public.pr_events (starts_on) where deleted_at is null;
create index if not exists pr_events_parent_idx on public.pr_events (parent_event_id);
create index if not exists pr_events_series_idx on public.pr_events (series_key) where series_key is not null;
create index if not exists pr_events_workspace_idx on public.pr_events (workspace_id) where deleted_at is null;
create index if not exists pr_events_tags_idx on public.pr_events using gin (tags);

create table if not exists public.pr_event_contacts (
  event_id uuid not null references public.pr_events (id) on delete cascade,
  contact_id uuid not null references public.pr_contacts (id) on delete cascade,
  responsibility text check (responsibility is null or char_length(responsibility) <= 200),
  primary key (event_id, contact_id)
);
create index if not exists pr_event_contacts_contact_idx on public.pr_event_contacts (contact_id);

create table if not exists public.pr_event_deadlines (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.pr_events (id) on delete cascade,
  kind text not null check (kind in ('credential', 'rsvp', 'submission', 'industry_pass', 'waitlist')),
  due_at timestamptz not null,
  url text check (url is null or char_length(url) <= 600),
  notes text check (notes is null or char_length(notes) <= 2000),
  created_at timestamptz not null default now(),
  unique (event_id, kind, due_at)
);
create index if not exists pr_event_deadlines_due_idx on public.pr_event_deadlines (due_at);

-- Story leads -------------------------------------------------------------------------------

create table if not exists public.pr_leads (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid references public.workspaces (id) on delete cascade,
  source_id text references public.pr_sources (id) on delete restrict,
  source_ref text check (source_ref is null or char_length(source_ref) <= 300),
  category text check (category is null or category in ('major_awards', 'film_tv', 'music', 'brand', 'books', 'talent', 'other')),
  kind text not null default 'other' check (kind in ('interview', 'release', 'screening', 'trailer', 'talent_call', 'activation', 'award', 'other')),
  title text not null check (char_length(btrim(title)) between 1 and 300),
  status text not null default 'dated' check (status in ('dated', 'out_now', 'available', 'upcoming', 'in_production', 'tbd')),
  lead_date date,
  -- The date as written when it isn't one day: "NYC 2026-09-25 / LA 2026-10-02", "2029-2039".
  date_text text check (date_text is null or char_length(date_text) <= 120),
  embargo_at timestamptz,
  summary text check (summary is null or char_length(summary) <= 4000),
  materials_url text check (materials_url is null or char_length(materials_url) <= 600),
  contact_text text check (contact_text is null or char_length(contact_text) <= 1000),
  origin text check (origin is null or char_length(origin) <= 200),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint pr_leads_owner check (workspace_id is not null or source_id is not null),
  constraint pr_leads_source_ref unique (source_id, source_ref)
);
create index if not exists pr_leads_date_idx on public.pr_leads (lead_date) where deleted_at is null;

create table if not exists public.pr_lead_contacts (
  lead_id uuid not null references public.pr_leads (id) on delete cascade,
  contact_id uuid not null references public.pr_contacts (id) on delete cascade,
  primary key (lead_id, contact_id)
);
create index if not exists pr_lead_contacts_contact_idx on public.pr_lead_contacts (contact_id);

-- A workspace's own relationship with a contact or organization --------------------------------

create table if not exists public.pr_relationships (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  contact_id uuid references public.pr_contacts (id) on delete cascade,
  organization_id uuid references public.pr_organizations (id) on delete cascade,
  owner_id uuid references auth.users (id) on delete set null,
  status text not null default 'cold' check (status in ('cold', 'contacted', 'responded', 'active', 'dormant', 'do_not_contact')),
  is_saved boolean not null default false,
  notes text check (notes is null or char_length(notes) <= 4000),
  last_contacted_at timestamptz,
  last_replied_at timestamptz,
  next_follow_up_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pr_relationships_subject check ((contact_id is null) <> (organization_id is null))
);
create unique index if not exists pr_relationships_contact_once on public.pr_relationships (workspace_id, contact_id) where contact_id is not null;
create unique index if not exists pr_relationships_org_once on public.pr_relationships (workspace_id, organization_id) where organization_id is not null;

-- PR roles (admin · sales · analyst · subscriber), shared with the OS's workspace membership.
alter table public.workspace_members add column if not exists pr_role text
  check (pr_role is null or pr_role in ('admin', 'sales', 'analyst', 'subscriber'));

-- updated_at --------------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['pr_sources', 'pr_organizations', 'pr_contacts', 'pr_events', 'pr_leads', 'pr_relationships'] loop
    execute format('drop trigger if exists %1$s_updated_at on public.%1$s', t);
    execute format('create trigger %1$s_updated_at before update on public.%1$s for each row execute function public.set_updated_at()', t);
  end loop;
end $$;

-- Access rules ------------------------------------------------------------------------------

alter table public.pr_sources enable row level security;
alter table public.pr_access_grants enable row level security;
alter table public.pr_organizations enable row level security;
alter table public.pr_contacts enable row level security;
alter table public.pr_contact_channels enable row level security;
alter table public.pr_events enable row level security;
alter table public.pr_event_contacts enable row level security;
alter table public.pr_event_deadlines enable row level security;
alter table public.pr_leads enable row level security;
alter table public.pr_lead_contacts enable row level security;
alter table public.pr_relationships enable row level security;

drop policy if exists "pr_sources: read" on public.pr_sources;
create policy "pr_sources: read" on public.pr_sources for select to authenticated using (true);

-- People see their own grants; the licence holder sees every grant to their source.
drop policy if exists "pr_access_grants: read" on public.pr_access_grants;
create policy "pr_access_grants: read" on public.pr_access_grants for select to authenticated using (
  user_id = (select auth.uid())
  or exists (select 1 from public.pr_sources s where s.id = source_id and s.licence_holder_id = (select auth.uid()))
);
-- The licence holder grants and revokes; no one else (D10).
drop policy if exists "pr_access_grants: grant" on public.pr_access_grants;
create policy "pr_access_grants: grant" on public.pr_access_grants for insert to authenticated with check (
  exists (select 1 from public.pr_sources s where s.id = source_id and s.licence_holder_id = (select auth.uid()))
);
drop policy if exists "pr_access_grants: revoke" on public.pr_access_grants;
create policy "pr_access_grants: revoke" on public.pr_access_grants for update to authenticated
  using (exists (select 1 from public.pr_sources s where s.id = source_id and s.licence_holder_id = (select auth.uid())))
  with check (exists (select 1 from public.pr_sources s where s.id = source_id and s.licence_holder_id = (select auth.uid())));

-- The directory tables share one rule: a licensed or public source, or the workspace's own rows.
do $$
declare t text;
begin
  foreach t in array array['pr_organizations', 'pr_contacts', 'pr_events', 'pr_leads'] loop
    execute format('drop policy if exists "%1$s: read" on public.%1$s', t);
    execute format($p$create policy "%1$s: read" on public.%1$s for select to authenticated using (
      deleted_at is null and (
        (workspace_id is null and public.pr_can_read_source(source_id))
        or (workspace_id is not null and public.is_workspace_member(workspace_id))
      ))$p$, t);
    execute format('drop policy if exists "%1$s: add" on public.%1$s', t);
    execute format($p$create policy "%1$s: add" on public.%1$s for insert to authenticated with check (
      workspace_id is not null and source_id is null and public.is_workspace_member(workspace_id))$p$, t);
    execute format('drop policy if exists "%1$s: change" on public.%1$s', t);
    execute format($p$create policy "%1$s: change" on public.%1$s for update to authenticated
      using (workspace_id is not null and public.is_workspace_member(workspace_id))
      with check (workspace_id is not null and source_id is null and public.is_workspace_member(workspace_id))$p$, t);
  end loop;
end $$;

-- Child rows follow their parent (the subquery runs under the parent's own rules).
drop policy if exists "pr_contact_channels: read" on public.pr_contact_channels;
create policy "pr_contact_channels: read" on public.pr_contact_channels for select to authenticated using (
  exists (select 1 from public.pr_contacts c where c.id = contact_id)
);
drop policy if exists "pr_contact_channels: write" on public.pr_contact_channels;
create policy "pr_contact_channels: write" on public.pr_contact_channels for all to authenticated
  using (exists (select 1 from public.pr_contacts c where c.id = contact_id and c.workspace_id is not null and public.is_workspace_member(c.workspace_id)))
  with check (exists (select 1 from public.pr_contacts c where c.id = contact_id and c.workspace_id is not null and public.is_workspace_member(c.workspace_id)));

drop policy if exists "pr_event_contacts: read" on public.pr_event_contacts;
create policy "pr_event_contacts: read" on public.pr_event_contacts for select to authenticated using (
  exists (select 1 from public.pr_events e where e.id = event_id)
  and exists (select 1 from public.pr_contacts c where c.id = contact_id)
);
drop policy if exists "pr_event_deadlines: read" on public.pr_event_deadlines;
create policy "pr_event_deadlines: read" on public.pr_event_deadlines for select to authenticated using (
  exists (select 1 from public.pr_events e where e.id = event_id)
);
drop policy if exists "pr_lead_contacts: read" on public.pr_lead_contacts;
create policy "pr_lead_contacts: read" on public.pr_lead_contacts for select to authenticated using (
  exists (select 1 from public.pr_leads l where l.id = lead_id)
  and exists (select 1 from public.pr_contacts c where c.id = contact_id)
);

drop policy if exists "pr_relationships: read" on public.pr_relationships;
create policy "pr_relationships: read" on public.pr_relationships for select to authenticated using (public.is_workspace_member(workspace_id));
drop policy if exists "pr_relationships: add" on public.pr_relationships;
create policy "pr_relationships: add" on public.pr_relationships for insert to authenticated with check (public.is_workspace_member(workspace_id));
drop policy if exists "pr_relationships: change" on public.pr_relationships;
create policy "pr_relationships: change" on public.pr_relationships for update to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

-- Searching contacts ------------------------------------------------------------------------
--
-- One page (at most 50) of contacts the caller can read, matching words in the name, the
-- organization, an address or the notes. Runs with the caller's rights, so every rule above
-- applies; the page size cap means the directory can't be pulled whole in one call.

create or replace function public.pr_search_contacts(
  q text default '',
  org_kind text default null,
  has_email boolean default false,
  lim integer default 50,
  off integer default 0
)
returns table (
  id uuid,
  full_name text,
  kind text,
  job_title text,
  notes text,
  flags text[],
  origin text,
  source_id text,
  organization_id uuid,
  organization_name text,
  organization_kind text,
  email text,
  website text,
  total bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with term as (
    select '%' || replace(replace(replace(lower(btrim(coalesce(q, ''))), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pat,
           btrim(coalesce(q, '')) = '' as empty
  )
  select
    c.id, c.full_name, c.kind, c.job_title, c.notes, c.flags, c.origin, c.source_id,
    o.id, o.name, o.kind,
    (select ch.value from public.pr_contact_channels ch
      where ch.contact_id = c.id and ch.kind = 'email' order by ch.is_primary desc, ch.created_at limit 1),
    (select ch.value from public.pr_contact_channels ch
      where ch.contact_id = c.id and ch.kind in ('form', 'website') order by ch.kind, ch.created_at limit 1),
    count(*) over ()
  from public.pr_contacts c
  left join public.pr_organizations o on o.id = c.organization_id
  cross join term
  where c.deleted_at is null
    and (
      term.empty
      or lower(c.full_name) like term.pat
      or lower(coalesce(o.name, '')) like term.pat
      or lower(coalesce(c.notes, '')) like term.pat
      or exists (select 1 from public.pr_contact_channels ch where ch.contact_id = c.id and ch.value_normalized like term.pat)
    )
    and (org_kind is null or o.kind = org_kind)
    and (not has_email or exists (select 1 from public.pr_contact_channels ch where ch.contact_id = c.id and ch.kind = 'email' and ch.flag is null))
  order by lower(coalesce(o.name, c.full_name)), lower(c.full_name)
  limit least(greatest(coalesce(lim, 50), 1), 50)
  offset greatest(coalesce(off, 0), 0);
$$;

revoke all on function public.pr_search_contacts(text, text, boolean, integer, integer) from public, anon;
grant execute on function public.pr_search_contacts(text, text, boolean, integer, integer) to authenticated;
revoke all on function public.pr_can_read_source(text) from public, anon;
grant execute on function public.pr_can_read_source(text) to authenticated;
revoke all on function public.pr_has_directory() from public, anon;
grant execute on function public.pr_has_directory() to authenticated;
