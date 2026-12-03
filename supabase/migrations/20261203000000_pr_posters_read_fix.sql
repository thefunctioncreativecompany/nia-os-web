-- NiaPR, P1.6 fix (2026-12-02): posters didn't show on the Events page.
--
-- In 20261202000000_pr_event_posters.sql the read rule wrote storage.foldername(name). Inside its
-- "select ... from public.pr_events e", "name" meant the event's name, not the picture's path, so
-- no poster ever matched its event and every private link was refused. This names the picture's
-- path (objects.name) instead. Nothing else changes: a poster still opens only for someone who can
-- see its event.
--
-- Run in the Supabase SQL Editor (paste the file's contents). Safe to run again.

drop policy if exists "pr-posters: read with the event" on storage.objects;
create policy "pr-posters: read with the event" on storage.objects for select to authenticated using (
  bucket_id = 'pr-posters'
  and exists (
    select 1 from public.pr_events e
    where e.id::text = (storage.foldername(objects.name))[1] and e.poster_path is not null
  )
);
