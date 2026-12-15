-- Explore's Top 10 counts beta users only (Ika, 2026-12-15). Before this, the team's own browsing
-- and the test and demo accounts counted like anyone else's, and with few people on Explore they
-- decided much of the list (one team account had opened 96 titles in 30 days).
--
-- Left out of the ranking:
--   * every @niatechnologies.co account (the test accounts, demo1–demo5 and the team's own), and
--   * the accounts listed in public.team_accounts (team members who sign in with another email).
-- Their activity is still saved as before (Recently viewed, collections, project references); it
-- just doesn't move the Top 10.
--
-- Run in Supabase: SQL Editor > paste the whole file > Run. Safe to run twice. Changes no data the
-- app shows, and no one's access.

-- Team members who sign in with an email outside @niatechnologies.co. Only the database's own
-- functions read it: no one can read or change it from the app.
create table if not exists public.team_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
alter table public.team_accounts enable row level security;
revoke all on public.team_accounts from public, anon, authenticated;

-- Ika's personal sign-in (2026-12-15).
insert into public.team_accounts (user_id)
values ('c23b3c96-4979-4ce7-ac79-23d9365345e3')
on conflict (user_id) do nothing;

-- Whether an account's activity is left out of Explore's rankings.
create or replace function public.is_team_account(uid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.team_accounts t where t.user_id = uid)
      or exists (select 1 from auth.users u where u.id = uid and lower(u.email) like '%@niatechnologies.co')
$$;
revoke all on function public.is_team_account(uuid) from public, anon, authenticated;

-- explore_top as in 20261108000000_explore_top.sql, without the team's activity.
create or replace function public.explore_top(days integer default 30)
returns table (slug text, viewers integer, recent_viewers integer, saves integer, adds integer)
language sql
stable
security definer
set search_path = ''
as $$
  with since as (
    select now() - make_interval(days => least(greatest(days, 1), 365)) as at
  ),
  viewed as (
    select v.slug,
           count(*)::integer as viewers,
           count(*) filter (where v.viewed_at > now() - interval '7 days')::integer as recent_viewers
    from public.explore_views v, since
    where v.viewed_at > since.at and not public.is_team_account(v.user_id)
    group by v.slug
  ),
  saved as (
    select i.title_slug as slug, count(*)::integer as saves
    from public.collection_items i, since
    where i.deleted_at is null and i.created_at > since.at and not public.is_team_account(i.owner_id)
    group by i.title_slug
  ),
  added as (
    select r.title_slug as slug, count(*)::integer as adds
    from public.project_references r, since
    where r.deleted_at is null and r.created_at > since.at and not public.is_team_account(r.added_by)
    group by r.title_slug
  )
  select s.slug,
         coalesce(v.viewers, 0),
         coalesce(v.recent_viewers, 0),
         coalesce(sv.saves, 0),
         coalesce(a.adds, 0)
  from (select viewed.slug from viewed union select saved.slug from saved union select added.slug from added) s
  left join viewed v on v.slug = s.slug
  left join saved sv on sv.slug = s.slug
  left join added a on a.slug = s.slug
  -- Only people who can see Explore get its rankings.
  where public.has_explore_access()
$$;

revoke all on function public.explore_top(integer) from public, anon;
grant execute on function public.explore_top(integer) to authenticated;
