-- Additive migration. One row per browser visit, including unfinished visits.
create table if not exists public.playtest_sessions (
  session_id uuid primary key,
  tester_id text not null,
  campaign text,
  revision bigint not null,
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);
create index if not exists playtest_session_updated on public.playtest_sessions(updated_at desc);
alter table public.playtest_sessions enable row level security;
revoke all on public.playtest_sessions from public, anon, authenticated;
grant select on public.playtest_sessions to service_role;

-- No read access for clients. A delayed retry cannot overwrite a newer snapshot.
create or replace function public.checkpoint_playtest(
  visit uuid, tester text, cohort text, seq bigint, payload jsonb
) returns void language sql security definer set search_path = '' as $$
  insert into public.playtest_sessions as s(session_id,tester_id,campaign,revision,snapshot)
  select visit,tester,cohort,seq,payload
  where seq > 0 and length(tester) between 1 and 128
    and jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 65536
  on conflict (session_id) do update
  set revision=excluded.revision, snapshot=excluded.snapshot, updated_at=now()
  where s.revision < excluded.revision and s.tester_id=excluded.tester_id
    and s.campaign is not distinct from excluded.campaign;
$$;
revoke all on function public.checkpoint_playtest(uuid,text,text,bigint,jsonb) from public;
grant execute on function public.checkpoint_playtest(uuid,text,text,bigint,jsonb) to anon, authenticated;
