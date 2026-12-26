-- Existing projects may still grant public reads through older policies.
-- Game clients only submit rows. The server digest uses service_role.
revoke select on public.playtest_matches, public.playtest_feedback from public, anon, authenticated;
grant select on public.playtest_matches, public.playtest_feedback to service_role;
