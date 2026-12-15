-- Made on Nia preview (Ika, 2026-12-15): a project's owner can open its Made on Nia page before
-- sending it, to see it as it would appear on Explore. Everyone signed in still sees approved
-- projects only; Nia staff see projects that were sent (waiting or declined), never unsent ones.
-- The three page functions now start from the project, so one never sent is found too (status
-- comes back null). Same columns as before, so `create or replace` keeps their grants.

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
  from public.projects p
  join public.workspaces w on w.id = p.workspace_id
  left join public.explore_submissions s on s.project_id = p.id
  where p.id = $1 and p.deleted_at is null
    and (s.status = 'approved' or (s.project_id is not null and public.is_nia_staff()) or public.is_project_owner(p.id));
$$;

create or replace function public.made_on_nia_files(pid uuid)
returns table (id uuid, name text, path text, thumb_path text, mime text, size bigint, kind text, tag text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.name, f.path, f.thumb_path, f.mime, f.size, f.kind, f.tag
  from public.projects p
  left join public.explore_submissions s on s.project_id = p.id
  join public.project_files f on f.project_id = p.id
  where p.id = $1 and p.deleted_at is null
    and (s.status = 'approved' or (s.project_id is not null and public.is_nia_staff()) or public.is_project_owner(p.id))
    and f.deleted_at is null and f.tag in ('final', 'reference')
  order by f.tag, f.position nulls last, f.created_at desc;
$$;

create or replace function public.made_on_nia_references(pid uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select r.title_slug
  from public.projects p
  left join public.explore_submissions s on s.project_id = p.id
  join public.project_references r on r.project_id = p.id
  where p.id = $1 and p.deleted_at is null
    and (s.status = 'approved' or (s.project_id is not null and public.is_nia_staff()) or public.is_project_owner(p.id))
    and r.deleted_at is null
  order by r.created_at desc;
$$;
