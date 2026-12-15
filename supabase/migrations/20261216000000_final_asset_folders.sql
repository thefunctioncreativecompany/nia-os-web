-- Folders for a project's final assets (Ika, 2026-12-14: "user should also be able to organise
-- final assets into folders like references"; their own folders, not References'). Run in
-- Supabase: SQL Editor > paste the whole file > Run. Safe to run twice. Run after
-- 20261126000000_reference_folders.sql and 20261215000000_final_assets_gallery.sql.
--
-- Final assets get their own named folders (Selects, Retouched, Social cuts…), kept in the same
-- folders table as References' but marked as final-asset folders, so neither list shows the
-- other's. A file has a separate place for its final-asset folder, so a picture can sit in
-- "Wardrobe" on References and in "Selects" on Final assets at once. Same rules as reference
-- folders: everyone on the project sees them; people who can edit the project make, rename,
-- reorder and remove them, and move final assets in and out. Removing a folder keeps its files.
-- The gallery link shows the folders as sections. Changes no existing data: every folder made so
-- far stays a References folder.

-- Which list a folder belongs to. Set when it's made, never changed (only name and position can be).
alter table public.project_reference_folders
  add column if not exists scope text not null default 'references';
alter table public.project_reference_folders
  drop constraint if exists project_reference_folders_scope;
alter table public.project_reference_folders
  add constraint project_reference_folders_scope check (scope in ('references', 'final'));

-- One folder of each name per list (a References "Selects" and a Final assets "Selects" may both exist).
drop index if exists public.project_reference_folders_name;
create unique index if not exists project_reference_folders_name on public.project_reference_folders (project_id, scope, lower(btrim(name))) where deleted_at is null;

-- The final-asset folder each file sits in (none: no folder).
alter table public.project_files
  add column if not exists final_folder_id uuid references public.project_reference_folders (id) on delete set null;
create index if not exists project_files_final_folder on public.project_files (final_folder_id) where deleted_at is null and final_folder_id is not null;

-- Moving a final asset into a folder: editors, under the existing rules for changing a file.
grant update (final_folder_id) on public.project_files to authenticated;

-- References' folders take only References folders.
create or replace function public.reference_folder_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.folder_id is not null and not exists (
    select 1 from public.project_reference_folders f
    where f.id = new.folder_id and f.project_id = new.project_id and f.deleted_at is null and f.scope = 'references'
  ) then
    raise exception 'A reference can only go in one of this project''s own folders'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.reference_folder_guard() from public, anon, authenticated;

-- A final asset's folder must be one of this project's own final-asset folders.
create or replace function public.final_folder_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.final_folder_id is not null and not exists (
    select 1 from public.project_reference_folders f
    where f.id = new.final_folder_id and f.project_id = new.project_id and f.deleted_at is null and f.scope = 'final'
  ) then
    raise exception 'A final asset can only go in one of this project''s own final-asset folders'
      using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke execute on function public.final_folder_guard() from public, anon, authenticated;

drop trigger if exists project_files_final_folder_guard on public.project_files;
create trigger project_files_final_folder_guard
  before insert or update of final_folder_id on public.project_files
  for each row execute function public.final_folder_guard();

-- Removing a folder (soft), either list: what was in it leaves the folder; nothing is deleted.
create or replace function public.remove_reference_folder(folder_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.project_reference_folders f
    where f.id = folder_id and f.deleted_at is null and public.can_edit_project(f.project_id)
  ) then
    raise exception 'Only people who can edit this project can remove its folders' using errcode = '42501';
  end if;
  update public.project_files set folder_id = null where project_files.folder_id = remove_reference_folder.folder_id;
  update public.project_files set final_folder_id = null where project_files.final_folder_id = remove_reference_folder.folder_id;
  update public.project_references set folder_id = null where project_references.folder_id = remove_reference_folder.folder_id;
  update public.project_reference_folders set deleted_at = now(), updated_at = now() where id = remove_reference_folder.folder_id;
end;
$$;
revoke execute on function public.remove_reference_folder(uuid) from public, anon;
grant execute on function public.remove_reference_folder(uuid) to authenticated;

-- The gallery's files now say which folder each is in (its name and place in the order), so the
-- gallery can show the folders as sections. Its answer changes shape, so it's made again.
drop function if exists public.shared_gallery_files(text);
create function public.shared_gallery_files(token text)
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
  where char_length($1) >= 24 and g.token = $1
    and f.deleted_at is null and f.tag = 'final'
  order by f.position nulls last, f.created_at desc;
$$;
revoke execute on function public.shared_gallery_files(text) from public;
grant execute on function public.shared_gallery_files(text) to anon, authenticated;
