-- Made on Nia review workflow (Ika, 2026-12-15: "there should be a clear workflow for this").
-- 1. When an owner sends a project (not when they edit one already waiting), every Nia reviewer
--    gets a notification that opens its Made on Nia page, where they decide.
-- 2. A decline needs a reason, which goes to the owner; an approval's notification opens the page.
-- 3. explore_review_count(): how many are waiting, for reviewers' profile menu; null for everyone
--    else, so the menu knows not to show Review.

create or replace function public.submit_to_explore(pid uuid, press jsonb default '[]', videos jsonb default '[]')
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  was text;
  t text;
  team text;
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
  select s.status into was from public.explore_submissions s where s.project_id = pid;
  insert into public.explore_submissions (project_id, status, press, videos, submitted_by, submitted_at, decided_by, decided_at, note)
  values (pid, 'waiting', public.explore_links(press), public.explore_links(videos), auth.uid(), now(), null, null, null)
  on conflict (project_id) do update
    set status = 'waiting', press = excluded.press, videos = excluded.videos, submitted_by = excluded.submitted_by,
        submitted_at = now(), decided_by = null, decided_at = null, note = null;
  -- Newly waiting: tell the reviewers (an edit while it waits doesn't tell them again).
  if was is distinct from 'waiting' then
    select p.title, w.name into t, team from public.projects p join public.workspaces w on w.id = p.workspace_id where p.id = pid;
    insert into public.notifications (user_id, project_id, kind, event, actor_id, title, body, link)
    select n.user_id, pid, 'activity', 'explore_submitted', auth.uid(),
           left(coalesce(nullif(trim(team), ''), 'A team') || ' sent ' || coalesce(nullif(trim(t), ''), 'a project') || ' for review', 300),
           'Made on Nia', '/explore/made-on-nia/' || pid
    from public.nia_staff n
    where n.user_id <> auth.uid();
  end if;
  return 'waiting';
end;
$$;

create or replace function public.review_explore(pid uuid, approve boolean, note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner uuid;
  t text;
  reason text := nullif(left(trim(coalesce(review_explore.note, '')), 500), '');
begin
  if not public.is_nia_staff() then
    raise exception 'Only Nia staff can review projects for Explore' using errcode = '42501';
  end if;
  if not approve and reason is null then
    raise exception 'Add a reason for the team' using errcode = '22023';
  end if;
  update public.explore_submissions s
  set status = case when approve then 'approved' else 'declined' end, decided_by = auth.uid(), decided_at = now(), note = reason
  where s.project_id = pid;
  if not found then
    raise exception 'That project isn''t waiting for review' using errcode = '22023';
  end if;
  select p.owner_id, p.title into owner, t from public.projects p where p.id = pid;
  insert into public.notifications (user_id, project_id, kind, event, actor_id, title, body, link)
  values (owner, pid, 'activity', 'explore_review', auth.uid(),
          left(case when approve then t || ' is on Explore, in Made on Nia' else t || ' wasn''t added to Explore this time' end, 300),
          left(coalesce(reason, ''), 300),
          case when approve then '/explore/made-on-nia/' || pid else null end);
end;
$$;

create or replace function public.explore_review_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when public.is_nia_staff()
    then (select count(*)::integer from public.explore_submissions s join public.projects p on p.id = s.project_id and p.deleted_at is null where s.status = 'waiting')
  end;
$$;

revoke execute on function public.explore_review_count() from public, anon;
grant execute on function public.explore_review_count() to authenticated;
