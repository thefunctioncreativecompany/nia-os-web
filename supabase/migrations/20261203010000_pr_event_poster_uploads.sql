-- NiaPR: members add an event's poster (Ika, 2026-12-02: "add poster button"; 519 of 653 events have
-- none). Fits TP1: members are the source, so each poster records who added it.
--
-- Someone who can see a directory event (pr_events' own read rule) and finds it without a poster
-- can upload one to the private "pr-posters" bucket as <event id>/card.jpg and <event id>/full.jpg,
-- then set it with pr_add_event_poster(). They can replace a poster they added, never one someone
-- else added or one the directory came with. Removing posters stays with the secret key.
--
-- Run in the Supabase SQL Editor (paste the file's contents). Safe to run again.

alter table public.pr_events add column if not exists poster_added_by uuid references auth.users (id) on delete set null;
alter table public.pr_events add column if not exists poster_added_at timestamptz;

-- May the signed-in person put a poster on this event? They can see it, and it has no poster or
-- one they added. Security definer so storage's rules can ask without reading pr_events' rules twice;
-- the read rule is checked here by hand.
drop function if exists public.pr_can_add_poster(uuid);
create or replace function public.pr_can_add_poster(event text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pr_events e
    where e.id::text = event
      and e.deleted_at is null
      and (
        (e.workspace_id is null and public.pr_can_read_source(e.source_id))
        or (e.workspace_id is not null and public.is_workspace_member(e.workspace_id))
      )
      and (e.poster_path is null or e.poster_added_by = (select auth.uid()))
  );
$$;
revoke all on function public.pr_can_add_poster(text) from public, anon;
grant execute on function public.pr_can_add_poster(text) to authenticated;

-- Read: as before (a poster whose event the person can see), plus the files of an event they may add
-- a poster to, so a half-finished upload can be tried again (replacing a file needs to read it).
drop policy if exists "pr-posters: read with the event" on storage.objects;
create policy "pr-posters: read with the event" on storage.objects for select to authenticated using (
  bucket_id = 'pr-posters'
  and (
    exists (
      select 1 from public.pr_events e
      where e.id::text = (storage.foldername(objects.name))[1] and e.poster_path is not null
    )
    or public.pr_can_add_poster((storage.foldername(objects.name))[1])
  )
);

-- Uploads: only the two files of an event the person may add a poster to.
drop policy if exists "pr-posters: add" on storage.objects;
create policy "pr-posters: add" on storage.objects for insert to authenticated with check (
  bucket_id = 'pr-posters'
  and (storage.filename(objects.name)) in ('card.jpg', 'full.jpg')
  and public.pr_can_add_poster((storage.foldername(objects.name))[1])
);
drop policy if exists "pr-posters: replace" on storage.objects;
create policy "pr-posters: replace" on storage.objects for update to authenticated using (
  bucket_id = 'pr-posters'
  and public.pr_can_add_poster((storage.foldername(objects.name))[1])
) with check (
  bucket_id = 'pr-posters'
  and (storage.filename(objects.name)) in ('card.jpg', 'full.jpg')
  and public.pr_can_add_poster((storage.foldername(objects.name))[1])
);

-- After uploading, the event points at its poster, credited to whoever added it.
create or replace function public.pr_add_event_poster(event uuid, width integer, height integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.pr_can_add_poster(event::text) then
    raise exception 'You can''t add a poster to this event.' using errcode = '42501';
  end if;
  if width not between 1 and 20000 or height not between 1 and 20000 then
    raise exception 'That poster''s size isn''t right.' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'pr-posters' and o.name = event::text || '/card.jpg') then
    raise exception 'Upload the poster first.' using errcode = 'P0002';
  end if;
  update public.pr_events
  set poster_path = event::text || '/card.jpg',
      poster_width = width,
      poster_height = height,
      poster_credit = null,
      poster_added_by = (select auth.uid()),
      poster_added_at = now()
  where id = event;
end;
$$;
revoke all on function public.pr_add_event_poster(uuid, integer, integer) from public, anon;
grant execute on function public.pr_add_event_poster(uuid, integer, integer) to authenticated;
