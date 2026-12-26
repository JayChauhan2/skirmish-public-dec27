# Temporary Skirmish court

Use Node 22.22 or later. From the repository root run `npm ci --prefix services/court`.
Download both GGUF files from the pinned URLs in `server/court-models.ts`. Set
`READER_PATH` and `WRITER_PATH` to absolute paths. Generate a fresh random
`COURT_SECRET` of at least 32 bytes for each test. Keep it outside source control.

Run `npm start --prefix services/court`. The process checks both hashes and warms both
models before listening on 127.0.0.1 port 5310. Forward only that port via HTTPS.
Set server-side Vercel runtime variables `COURT_URL`, `COURT_SECRET` and
`COURT_UNTIL` (expiration as Unix milliseconds). Never use a VITE_ variable.
Stop the tunnel and process at expiry. Discard the secret. A fresh tunnel needs a new deployment.

GET /api/court reports readiness. POST requires same-origin JSON. Until each local worker
is ready, the relay forwards normalized input or a short prompt with recent correspondence
and battle context. No conversation store runs on the Mini. Avoid logging request bodies.
The browser retains game state and applies reply checks. The process accepts one embedding
and eight independent generations at once. Excess requests receive 503.
The per-instance relay limit is best effort. Use a shared rate limiter for a public release.

For the Chromium handoff test, run the relay on loopback, serve both pinned weights with CORS,
and set SKIRMISH_RELAY, SKIRMISH_QWEN_MIRROR and SKIRMISH_WRITER_MIRROR to those URLs.
Run `npx playwright test court-hybrid --workers=1 --trace off`.
