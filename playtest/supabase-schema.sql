-- Run once in Supabase SQL editor. Public insert for anon key (playtest only).
create table if not exists playtest_matches (
  id bigint generated always as identity primary key,
  match_id text not null,
  tester_id text not null,
  opponent text,
  practice boolean default false,
  started_at timestamptz,
  ended_at timestamptz,
  time_played_ms bigint,
  result text,
  command_count int,
  unique_commands jsonb,
  avg_gap_ms int,
  commands jsonb,
  inserted_at timestamptz default now()
);

create index if not exists playtest_matches_tester_idx on playtest_matches (tester_id);

alter table playtest_matches enable row level security;

create policy "playtest insert"
  on playtest_matches for insert
  to anon
  with check (true);

revoke select on public.playtest_matches from public, anon, authenticated;
