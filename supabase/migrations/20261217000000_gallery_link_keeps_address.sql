-- A gallery link keeps its address when it's turned off and on again (Ika, 2026-12-14: a link
-- switched back on still said "This link is off" to people who had the old address). Run in
-- Supabase: SQL Editor > paste the whole file > Run. Safe to run twice. Run after
-- 20261215000000_final_assets_gallery.sql and 20261216000000_final_asset_folders.sql.
--
-- Before: turning the link off deleted it, and turning it on made a new address. Now turning it
-- off pauses it (the address stops working but is kept), and turning it on brings the same
-- address back. Changes no existing data: links that are on stay on, with the same address.

alter table public.project_galleries
  add column if not exists enabled boolean not null default true;

-- Off: paused, address kept. On: the kept address, or a new one the first time.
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
  if not set_gallery_link.enabled then
    update public.project_galleries g set enabled = false where g.project_id = pid;
    return null;
  end if;
  update public.project_galleries g set enabled = true where g.project_id = pid returning g.token into t;
  if t is null then
    t = translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/=', '-_');
    insert into public.project_galleries (project_id, token) values (pid, t);
  end if;
  return t;
end;
$$;
revoke execute on function public.set_gallery_link(uuid, boolean) from public, anon;
grant execute on function public.set_gallery_link(uuid, boolean) to authenticated;

-- The owner's link, only while it's on (the Share dialog shows the switch from this).
create or replace function public.project_gallery_link(pid uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select g.token from public.project_galleries g
  where g.project_id = pid and g.enabled and public.is_project_owner(pid);
$$;
revoke execute on function public.project_gallery_link(uuid) from public, anon;
grant execute on function public.project_gallery_link(uuid) to authenticated;

-- What the link shows: nothing while it's paused.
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
  where char_length($1) >= 24 and g.token = $1 and g.enabled and p.deleted_at is null;
$$;
revoke execute on function public.shared_gallery(text) from public;
grant execute on function public.shared_gallery(text) to anon, authenticated;

create or replace function public.shared_gallery_files(token text)
returns table (id uuid, name text, path text, thumb_path text, mime text, size bigint, kind text, folder_id uuid, folder_name text, folder_position integer)
language sql
stable
security definer
set search_path = ''
as $$
  select f.id, f.name, f.path, f.thumb_path, f.mime, f.size, f.kind, d.id, d.name, d.position
  from public.project_galleries g
  join public.projects p on p.id = g.project_id and p.deleted_at is null
  join public.project_files f on f.project_id = p.id
  left join public.project_reference_folders d on d.id = f.final_folder_id and d.deleted_at is null and d.scope = 'final'
  where char_length($1) >= 24 and g.token = $1 and g.enabled
    and f.deleted_at is null and f.tag = 'final'
  order by f.position nulls last, f.created_at desc;
$$;
revoke execute on function public.shared_gallery_files(text) from public;
grant execute on function public.shared_gallery_files(text) to anon, authenticated;
