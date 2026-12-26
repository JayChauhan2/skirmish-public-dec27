-- Paste into Supabase → SQL → New query → Run (once).
-- playtest_matches already exists on this project; this adds feedback + RLS.

create table if not exists public.playtest_feedback (
  id bigserial primary key,
  tester_id text not null,
  match_id text,
  how_much_played text,
  enjoyment smallint,
  clarity smallint,
  stuck_where text,
  play_again smallint,
  interesting text,
  responses_engaging text,
  recommend smallint,
  most_broken text,
  one_change text,
  follow_up text,
  submitted_at timestamptz not null default now()
);

create index if not exists playtest_feedback_tester_idx
  on public.playtest_feedback (tester_id);

alter table public.playtest_feedback enable row level security;

drop policy if exists playtest_feedback_insert on public.playtest_feedback;
create policy playtest_feedback_insert on public.playtest_feedback
  for insert to anon, authenticated with check (true);

-- Daily digest (api/playtest-digest.ts) reads with SUPABASE_SERVICE_ROLE_KEY,
-- which bypasses RLS. Do not open anon SELECT on feedback — that would leak
-- tester answers to anyone with the public anon key.

-- Keep match inserts allowed (idempotent if already present).
alter table public.playtest_matches enable row level security;
drop policy if exists playtest_matches_insert on public.playtest_matches;
create policy playtest_matches_insert on public.playtest_matches
  for insert to anon, authenticated with check (true);

-- Optional Adeetya columns (safe to skip — metrics also live in commands jsonb
-- as the final match_summary event).
alter table public.playtest_matches
  add column if not exists turns_played int,
  add column if not exists turns_left_when_ended int,
  add column if not exists leave_at_turn int,
  add column if not exists board_clicks int,
  add column if not exists chat_sends int,
  add column if not exists turn_durations_ms jsonb,
  add column if not exists features_used jsonb,
  add column if not exists session_events jsonb;
