-- Made on Nia (Ika, 2026-12-14): teams send a finished project to Explore, Nia staff approve it,
-- and approved projects show in a Made on Nia row above Best of 2026, each with a page laid out
-- like Explore's titles (details, cast and crew, final assets, references, press, videos).
-- Run in Supabase: SQL Editor > paste the whole file > Run. Safe to run twice. Run after
-- 20261215000000_final_assets_gallery.sql and 20261128000000_more_notifications.sql.
--
-- Nothing shows on Explore until a member of Nia staff approves it. The owner can withdraw it at
-- any time. Explore reads the live project, so archiving or deleting the project, or untagging
-- its final assets, takes it down too. Only people signed in to Nia can see it (as Explore).
-- Both tables are read and written only through the functions below.
--
-- Staff are added by hand (SQL Editor): insert into public.nia_staff (user_id) values ('…');

create table if not exists public.nia_staff (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.nia_staff enable row level security;
revoke all on public.nia_staff from anon, authenticated;

create table if not exists public.explore_submissions (
  project_id uuid primary key references public.projects (id) on delete cascade,
  status text not null default 'waiting' check (status in ('waiting', 'approved', 'declined')),
  -- Links the team adds when sending it: [{ "title": "…", "url": "https://…" }], at most ten each.
  press jsonb not null default '[]' check (jsonb_typeof(press) = 'array' and jsonb_array_length(press) <= 10),
  videos jsonb not null default '[]' check (jsonb_typeof(videos) = 'array' and jsonb_array_length(videos) <= 10),
  submitted_by uuid references auth.users (id) on delete set null,
  submitted_at timestamptz not null default now(),
  decided_by uuid references auth.users (id) on delete set null,
  decided_at timestamptz,
  note text check (char_length(note) <= 500)
);
create index if not exists explore_submissions_approved on public.explore_submissions (decided_at desc) where status = 'approved';
alter table public.explore_submissions enable row level security;
revoke all on public.explore_submissions from anon, authenticated;

create or replace function public.is_nia_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.nia_staff s where s.user_id = auth.uid());
$$;

-- Keeps only well-formed links: an http(s) address, a title, at most ten.
create or replace function public.explore_links(links jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('title', left(coalesce(l->>'title', ''), 200), 'url', l->>'url')), '[]'::jsonb)
  from (
    select l from jsonb_array_elements(case when jsonb_typeof(links) = 'array' then links else '[]'::jsonb end) l
    where jsonb_typeof(l) = 'object' and (l->>'url') ~ '^https?://[^[:space:]]+$' and char_length(l->>'url') between 10 and 500
    limit 10
  ) x;
$$;

-- The owner sends the project for review (or sends it again after changes). It needs a cover and
-- at least one final asset.
create or replace function public.submit_to_explore(pid uuid, press jsonb default '[]', videos jsonb default '[]')
returns text
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_project_owner(pid) then
    raise exception 'Only the project owner can send it to Explore' using errcode = '42501';
  end if;
  if not exists (select 1 from public.projects p where p.id = pid and p.deleted_at is null and coalesce(p.cover_url, '') <> '') then
    raise exception 'Add a cover first' using errcode = '22023';
  end if;
  if not exists (select 1 from public.project_files f where f.project_id = pid and f.deleted_at is null and f.tag = 'final') then
    raise exception 'Tag at least one file as a final asset first' using errcode = '22023';
  end if;
  insert into public.explore_submissions (project_id, status, press, videos, submitted_by, submitted_at, decided_by, decided_at, note)
  values (pid, 'waiting', public.explore_links(press), public.explore_links(videos), auth.uid(), now(), null, null, null)
  on conflict (project_id) do update
    set status = 'waiting', press = excluded.press, videos = excluded.videos, submitted_by = excluded.submitted_by,
        submitted_at = now(), decided_by = null, decided_at = null, note = null;
  return 'waiting';
end;
$$;

-- The owner takes it off Explore, or out of review.
create or replace function public.withdraw_from_explore(pid uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_project_owner(pid) then
    raise exception 'Only the project owner can take it off Explore' using errcode = '42501';
  end if;
  delete from public.explore_submissions where project_id = pid;
end;
$$;

-- Where the project stands, for the people on it.
create or replace function public.explore_submission(pid uuid)
returns table (status text, note text, submitted_at timestamptz, decided_at timestamptz, press jsonb, videos jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select s.status, s.note, s.submitted_at, s.decided_at, s.press, s.videos
  from public.explore_submissions s
  where s.project_id = pid and public.can_view_project(pid);
$$;

-- Staff: the projects waiting, then the latest decisions.
create or replace function public.explore_review_queue()
returns table (project_id uuid, title text, cover_url text, production_type text, team text, status text, submitted_at timestamptz, decided_at timestamptz, finals bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select s.project_id, p.title, p.cover_url, p.production_type, w.name, s.status, s.submitted_at, s.decided_at,
         (select count(*) from public.project_files f where f.project_id = p.id and f.deleted_at is null and f.tag = 'final')
  from public.explore_submissions s
  join public.projects p on p.id = s.project_id and p.deleted_at is null
  join public.workspaces w on w.id = p.workspace_id
  where public.is_nia_staff()
  order by (s.status = 'waiting') desc, coalesce(s.decided_at, s.submitted_at) desc
  limit 100;
$$;

-- Staff approve or decline; the owner hears back in their notifications.
create or replace function public.review_explore(pid uuid, approve boolean, note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  t text;
begin
  if not public.is_nia_staff() then
    raise exception 'Only Nia staff can review projects for Explore' using errcode = '42501';
  end if;
  update public.explore_submissions s
  set status = case when approve then 'approved' else 'declined' end, decided_by = auth.uid(), decided_at = now(), note = nullif(left(trim(coalesce(review_explore.note, '')), 500), '')
  where s.project_id = pid;
  if not found then
    raise exception 'That project isn''t waiting for review' using errcode = '22023';
  end if;
  select p.owner_id, p.title into owner, t from public.projects p where p.id = pid;
  insert into public.notifications (user_id, project_id, kind, event, actor_id, title, body)
  values (owner, pid, 'activity', 'explore_review', auth.uid(),
          left(case when approve then t || ' is on Explore, in Made on Nia' else t || ' wasn''t added to Explore this time' end, 300),
          left(coalesce(nullif(trim(coalesce(review_explore.note, '')), ''), ''), 300));
end;
$$;

-- Explore's Made on Nia row: approved projects, newest first.
create or replace function public.made_on_nia()
returns table (project_id uuid, title text, cover_url text, production_type text, team text, approved_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.title, p.cover_url, p.production_type, w.name, s.decided_at
  from public.explore_submissions s
  join public.projects p on p.id = s.project_id and p.deleted_at is null
  join public.workspaces w on w.id = p.workspace_id
  where s.status = 'approved' and coalesce(p.cover_url, '') <> ''
  order by s.decided_at desc
  limit 200;
$$;

-- A Made on Nia page: the project's details, crew list, and the team's press and video links.
-- Approved projects for everyone signed in; staff also see ones waiting, to review them.
create or replace function public.made_on_nia_project(pid uuid)
returns table (project_id uuid, title text, description text, cover_url text, production_type text, production_date text,
               duration text, genres text, client text, agency text, shoot_start date, shoot_end date, logline text,
               crew jsonb, team text, status text, press jsonb, videos jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.title, p.description, p.cover_url, p.production_type, p.production_date, p.duration, p.genres,
         p.client, p.agency, p.shoot_start, p.shoot_end, p.logline, coalesce(p.crew, '[]'::jsonb), w.name, s.status, s.press, s.videos
  from public.explore_submissions s
  join public.projects p on p.id = s.project_id and p.deleted_at is null
  join public.workspaces w on w.id = p.workspace_id
  where s.project_id = pid and (s.status = 'approved' or public.is_nia_staff());
$$;

-- Its final assets and reference stills (the files stay private; the server opens each with a
-- link that lasts an hour after this check).
create or replace function public.made_on_nia_files(pid uuid)
returns table (id uuid, name text, path text, thumb_path text, mime text, size bigint, kind text, tag text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.name, f.path, f.thumb_path, f.mime, f.size, f.kind, f.tag
  from public.explore_submissions s
  join public.projects p on p.id = s.project_id and p.deleted_at is null
  join public.project_files f on f.project_id = p.id
  where s.project_id = pid and (s.status = 'approved' or public.is_nia_staff())
    and f.deleted_at is null and f.tag in ('final', 'reference')
  order by f.tag, f.position nulls last, f.created_at desc;
$$;

-- Its Explore references (titles), newest first.
create or replace function public.made_on_nia_references(pid uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select r.title_slug
  from public.explore_submissions s
  join public.projects p on p.id = s.project_id and p.deleted_at is null
  join public.project_references r on r.project_id = p.id
  where s.project_id = pid and (s.status = 'approved' or public.is_nia_staff()) and r.deleted_at is null
  order by r.created_at desc;
$$;

revoke execute on function public.is_nia_staff() from public, anon;
revoke execute on function public.explore_links(jsonb) from public, anon;
revoke execute on function public.submit_to_explore(uuid, jsonb, jsonb) from public, anon;
revoke execute on function public.withdraw_from_explore(uuid) from public, anon;
revoke execute on function public.explore_submission(uuid) from public, anon;
revoke execute on function public.explore_review_queue() from public, anon;
revoke execute on function public.review_explore(uuid, boolean, text) from public, anon;
revoke execute on function public.made_on_nia() from public, anon;
revoke execute on function public.made_on_nia_project(uuid) from public, anon;
revoke execute on function public.made_on_nia_files(uuid) from public, anon;
revoke execute on function public.made_on_nia_references(uuid) from public, anon;
grant execute on function public.is_nia_staff() to authenticated;
grant execute on function public.submit_to_explore(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.withdraw_from_explore(uuid) to authenticated;
grant execute on function public.explore_submission(uuid) to authenticated;
grant execute on function public.explore_review_queue() to authenticated;
grant execute on function public.review_explore(uuid, boolean, text) to authenticated;
grant execute on function public.made_on_nia() to authenticated;
grant execute on function public.made_on_nia_project(uuid) to authenticated;
grant execute on function public.made_on_nia_files(uuid) to authenticated;
grant execute on function public.made_on_nia_references(uuid) to authenticated;
