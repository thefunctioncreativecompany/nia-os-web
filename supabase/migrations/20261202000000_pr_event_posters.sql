-- NiaPR, step P1.6: event posters (Ika, 2026-12-02: posters live in private storage, on their events).
--
-- Each directory event can carry its poster or flyer: a card-size picture and the full-size original,
-- kept in the private Storage bucket "pr-posters" as <event id>/card.jpg and <event id>/full.jpg.
-- A poster can be opened only by someone who can already see its event, so the directory's licence
-- rules (pr_can_read_source) cover the pictures too. Only the secret key writes them
-- (scripts/attach-pr-posters.mjs); nothing here lets the app upload or change a poster.
--
-- listed_on is the day an event went into the directory, as the source marks it ("NEW", "Dec 1"),
-- which is what "New this week" reads (created_at is only when the row was loaded).
--
-- Run in the Supabase SQL Editor (paste the file's contents). Safe to run again. Then run
--   node --env-file=.env.local scripts/attach-pr-posters.mjs --dry-run

alter table public.pr_events add column if not exists poster_path text
  check (poster_path is null or poster_path ~ '^[0-9a-f-]{36}/card\.jpg$');
alter table public.pr_events add column if not exists poster_width integer
  check (poster_width is null or poster_width between 1 and 20000);
alter table public.pr_events add column if not exists poster_height integer
  check (poster_height is null or poster_height between 1 and 20000);
-- "Poster: TMDB" for film posters; null for an event's own flyer.
alter table public.pr_events add column if not exists poster_credit text
  check (poster_credit is null or char_length(poster_credit) <= 120);
alter table public.pr_events add column if not exists listed_on date;

create index if not exists pr_events_poster_idx on public.pr_events (starts_on) where poster_path is not null and deleted_at is null;

-- The bucket: private, pictures only, 10 MB each.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pr-posters', 'pr-posters', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Read: only a poster whose event the person can see (pr_events' own read rule applies inside).
drop policy if exists "pr-posters: read with the event" on storage.objects;
create policy "pr-posters: read with the event" on storage.objects for select to authenticated using (
  bucket_id = 'pr-posters'
  and exists (
    select 1 from public.pr_events e
    where e.id::text = (storage.foldername(name))[1] and e.poster_path is not null
  )
);
