-- A project's final assets as a gallery link (Ika, 2026-12-14: "share final assets as a complete
-- gallery, where the receiver can view or download each piece or the full collection", "without
-- viewing the rest of the project"). Run in Supabase: SQL Editor > paste the whole file > Run.
-- Safe to run twice. Run after 20261020000000_projects.sql, 20261025030000_project_files_tags.sql and
-- 20261118000000_project_references_arrange.sql.
--
-- The gallery link is separate from the project's share link: it opens the files tagged Final
-- and the project's title, nothing else. Only the owner turns it on or off; turning it off
-- deletes the link, so it stops working at once. Links are kept in their own table that nobody
-- reads directly: only the functions below. The files stay in the private store; the gallery's
-- server opens each with a link that lasts an hour, after shared_gallery_files has checked the link.

create table if not exists public.project_galleries (
  project_id uuid primary key references public.projects (id) on delete cascade,
  token text not null unique check (char_length(token) >= 24),
  created_at timestamptz not null default now()
);

alter table public.project_galleries enable row level security;
-- No policies: only the functions below (security definer) read or write it.
revoke all on public.project_galleries from anon, authenticated;

-- Turn the gallery link on (keeps an existing one) or off (deletes it). Returns the link's token.
create or replace function public.set_gallery_link(pid uuid, enabled boolean)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text;
begin
  if not public.is_project_owner(pid) then
    raise exception 'Only the project owner can change the gallery link' using errcode = '42501';
  end if;
  if not enabled then
    delete from public.project_galleries where project_id = pid;
    return null;
  end if;
  select token into t from public.project_galleries where project_id = pid;
  if t is null then
    t = translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
    insert into public.project_galleries (project_id, token) values (pid, t);
  end if;
  return t;
end;
$$;

-- The owner's gallery link, for the Share pop-up (null while it's off).
create or replace function public.project_gallery_link(pid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select g.token from public.project_galleries g
  where g.project_id = pid and public.is_project_owner(pid);
$$;

-- The link arrives as $1: the table has a column called token too, which would win over the
-- parameter's name.
-- The gallery's heading: the project's title and cover, and who shared it.
create or replace function public.shared_gallery(token text)
returns table (title text, cover_url text, production_type text, owner_name text)
language sql
stable
security definer
set search_path = ''
as $$
  select p.title, p.cover_url, p.production_type, public.display_name(p.owner_id)
  from public.project_galleries g
  join public.projects p on p.id = g.project_id
  where char_length($1) >= 24 and g.token = $1 and p.deleted_at is null;
$$;

-- The gallery's files: the project's final assets, in the team's order, then newest first.
create or replace function public.shared_gallery_files(token text)
returns table (id uuid, name text, path text, thumb_path text, mime text, size bigint, kind text)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.name, f.path, f.thumb_path, f.mime, f.size, f.kind
  from public.project_galleries g
  join public.projects p on p.id = g.project_id and p.deleted_at is null
  join public.project_files f on f.project_id = p.id
  where char_length($1) >= 24 and g.token = $1
    and f.deleted_at is null and f.tag = 'final'
  order by f.position nulls last, f.created_at desc;
$$;

revoke execute on function public.set_gallery_link(uuid, boolean) from public, anon;
revoke execute on function public.project_gallery_link(uuid) from public, anon;
revoke execute on function public.shared_gallery(text) from public;
revoke execute on function public.shared_gallery_files(text) from public;
grant execute on function public.set_gallery_link(uuid, boolean) to authenticated;
grant execute on function public.project_gallery_link(uuid) to authenticated;
grant execute on function public.shared_gallery(text) to anon, authenticated;
grant execute on function public.shared_gallery_files(text) to anon, authenticated;
