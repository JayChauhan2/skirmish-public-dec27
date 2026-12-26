# Skirmish

[Play Skirmish](https://skirmish-preview.vercel.app/)

Skirmish is a strategy game with 14 rival rulers, an explorable world map, multiple battle formats, and diplomacy. Supported browsers can run the diplomacy model on-device after its first download.

## Run locally

Use Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Run `npm test` for the test suite, `npm run typecheck` for TypeScript validation, and `npm run build` for the production build.

## Feedback

The game offers a feedback form after a battle and can reopen it when a player cancels closing the tab. If you host a copy and want to collect feedback, run `playtest/supabase-schema.sql` followed by `supabase/playtest.sql` in your Supabase SQL editor, then set `VITE_FEEDBACK_SUPABASE_URL` and `VITE_FEEDBACK_SUPABASE_ANON_KEY` before building. Use a Supabase anonymous key with row-level security enabled. Local play works without Supabase. Players can download their feedback when the service is unconfigured.
