-- AI accounts (docs/decisions.md, 2026-12-15): a workspace connects its own Claude, OpenAI or
-- Gemini account, so Nia's AI features run on the team's own credits. The workspace owner pastes
-- an API key in Settings > Integrations; Nia checks it with the provider, encrypts it on the
-- server (AES-256-GCM, like the Google Calendar key) and stores it here. Only the server reads or
-- writes the key (with the secret key, which passes these rules). Members see which account is
-- connected, never the key. Run in Supabase: SQL Editor > paste the whole file > Run. Safe to run
-- twice.

create table if not exists public.ai_connections (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  provider text not null check (provider in ('claude', 'openai', 'gemini')),
  model text not null check (char_length(model) between 1 and 200),
  key_enc text not null check (char_length(key_enc) <= 4000),
  key_last4 text not null check (char_length(key_last4) between 1 and 8),
  connected_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ai_connections enable row level security;

drop policy if exists "Workspace people see its AI account" on public.ai_connections;
create policy "Workspace people see its AI account" on public.ai_connections
  for select to authenticated
  using (public.is_workspace_owner(workspace_id) or public.is_workspace_member(workspace_id));

revoke all on public.ai_connections from anon, authenticated;
-- Never the key itself: which provider and model, its last characters, who connected it and when.
grant select (workspace_id, provider, model, key_last4, connected_by, created_at, updated_at)
  on public.ai_connections to authenticated;
