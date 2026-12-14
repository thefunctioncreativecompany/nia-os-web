-- Home's Recent activity reads quickly as Nia grows (performance audit 2026-11-24). Run in
-- Supabase: SQL Editor > paste the whole file > Run. Safe to run twice. Changes no data and no
-- access rules.
--
-- Before: Home asks for the five newest activity rows across every project the person can see.
-- The only index on activity starts with the project, so the database read every activity row on
-- Nia, checked each one against the person's access, then sorted them all to keep five. That cost
-- grows with everyone's activity, not just theirs (already the slowest read on Home). With this
-- index it walks from the newest row back and stops once it has five the person can see.

create index if not exists activity_created_idx on public.activity (created_at desc);
