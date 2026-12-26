import { measureBattles } from "../server/playtest-metrics.js";
/**
 * Daily playtest digest — Vercel Cron hits this once a day.
 * Reads Supabase playtest_feedback + playtest_matches (service role) and emails
 * a summary via Brevo (no custom domain required — verify a Gmail sender).
 *
 * Env (Vercel project → Settings → Environment Variables):
 *   SUPABASE_URL                 — same project as VITE_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY    — service role (bypasses RLS for reads)
 *   BREVO_API_KEY                — https://app.brevo.com → SMTP & API → API keys
 *   PLAYTEST_DIGEST_TO           — comma-separated recipient emails
 *   PLAYTEST_DIGEST_FROM         — verified Brevo sender email
 *   CRON_SECRET                  — required for cron and dry runs
 */

type VercelRequest = {
  method?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: Record<string, string | string[] | undefined>;
};

type VercelResponse = {
  status: (code: number) => VercelResponse;
  json: (body: unknown) => void;
  setHeader: (name: string, value: string) => void;
  end: (body?: string) => void;
};

type FeedbackRow = {
  id: number;
  tester_id: string;
  match_id: string | null;
  how_much_played: string | null;
  enjoyment: number | null;
  clarity: number | null;
  stuck_where: string | null;
  play_again: number | null;
  interesting: string | null;
  responses_engaging: string | null;
  recommend: number | null;
  most_broken: string | null;
  one_change: string | null;
  follow_up: string | null;
  submitted_at: string;
};

type MatchRow = {
  match_id?: string;
  practice?: boolean;
  commands?: { name?: string; detail?: Record<string, unknown> }[];
  tester_id?: string;
  opponent?: string;
  result?: string;
  time_played_ms?: number;
  turns_played?: number;
  leave_at_turn?: number;
  started_at?: string;
  ended_at?: string;
  created_at?: string;
};

const env = () =>
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env ?? {};

const header = (
  request: VercelRequest,
  name: string,
): string | undefined => {
  const raw = request.headers?.[name] ?? request.headers?.[name.toLowerCase()];
  return Array.isArray(raw) ? raw[0] : raw;
};

const authorized = (request: VercelRequest) => {
  const secret = env().CRON_SECRET;
  if (!secret) return false;
  const auth = header(request, "authorization") || "";
  return auth === `Bearer ${secret}`;
};

const sinceIso = (hours = 24) =>
  new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

const supabaseGet = async <T,>(
  path: string,
): Promise<{ ok: boolean; rows: T[]; error?: string }> => {
  const e = env();
  const base = (e.SUPABASE_URL || e.VITE_SUPABASE_URL || "").replace(/\/$/, "");
  const key = e.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) {
    return { ok: false, rows: [], error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY." };
  }
  try {
    const res = await fetch(`${base}/rest/v1/${path}`, {
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      return { ok: false, rows: [], error: `Supabase ${res.status}: ${await res.text()}` };
    }
    const rows = (await res.json()) as T[];
    return { ok: true, rows: Array.isArray(rows) ? rows : [] };
  } catch (error) {
    return {
      ok: false,
      rows: [],
      error: error instanceof Error ? error.message : "Supabase fetch failed.",
    };
  }
};

const avg = (nums: number[]) =>
  nums.length
    ? Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10
    : null;

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const buildEmail = (feedback: FeedbackRow[], rows: MatchRow[], hours: number, visits: string) => {
  const { matches, lines } = measureBattles(rows.slice(0, 80));
  lines.unshift(visits, rows.length > 80 ? "Only the latest 80 recorded endings are shown." :
    "Recorded endings only. Browser exits without a result are missing.");
  const enjoy = avg(
    feedback.map((r) => r.enjoyment).filter((n): n is number => n != null),
  );
  const clarity = avg(
    feedback.map((r) => r.clarity).filter((n): n is number => n != null),
  );
  const recommend = avg(
    feedback.map((r) => r.recommend).filter((n): n is number => n != null),
  );
  const playAgain = avg(
    feedback.map((r) => r.play_again).filter((n): n is number => n != null),
  );

  const feedbackLines = feedback.length
    ? feedback
        .map((row) => {
          const bits = [
            `<b>${escapeHtml(row.tester_id)}</b>`,
            row.enjoyment != null ? `enjoy ${row.enjoyment}/10` : null,
            row.clarity != null ? `clarity ${row.clarity}/10` : null,
            row.recommend != null ? `recommend ${row.recommend}/10` : null,
            row.stuck_where ? `stuck: ${escapeHtml(row.stuck_where)}` : null,
            row.most_broken
              ? `<br/>broken: ${escapeHtml(row.most_broken.slice(0, 280))}`
              : null,
            row.one_change
              ? `<br/>change: ${escapeHtml(row.one_change.slice(0, 280))}`
              : null,
          ].filter(Boolean);
          return `<li style="margin:0 0 12px">${bits.join(" · ")}</li>`;
        })
        .join("")
    : `<li>No new feedback in the last ${hours} hours.</li>`;

  const matchLines = matches.length
    ? matches
        .slice(0, 40)
        .map((row) => {
          const id = escapeHtml(String(row.tester_id || row.match_id || "?"));
          const result = escapeHtml(String(row.result || "unknown"));
          const turns =
            row.turns_played != null ? `${row.turns_played} turns` : null;
          const leave =
            row.leave_at_turn != null ? `left @ turn ${row.leave_at_turn}` : null;
          return `<li>${id} — <b>${result}</b>${turns ? ` · ${turns}` : ""}${leave ? ` · ${leave}` : ""}</li>`;
        })
        .join("")
    : "<li>No eligible matches in this sample.</li>";

  const subject = `Skirmish playtest digest · ${feedback.length} feedback · ${matches.length} matches`;
  const html = `<!doctype html>
<html><body style="font-family:Arial,sans-serif;color:#1a2b3b;line-height:1.45">
  <h1 style="color:#8a2f42">Skirmish playtest — last ${hours} hours</h1>
  <p>
    Feedback: <b>${feedback.length}</b>
    · Matches: <b>${matches.length}</b>
    · Avg enjoy: <b>${enjoy ?? "—"}</b>
    · Avg clarity: <b>${clarity ?? "—"}</b>
    · Avg recommend: <b>${recommend ?? "—"}</b>
    · Avg play-again: <b>${playAgain ?? "—"}</b>
  </p>
  <h2>Battle analytics</h2>
  <ul>${lines.map(line => `<li>${escapeHtml(line)}</li>`).join("")}</ul>
  <h2>Feedback</h2>
  <ul>${feedbackLines}</ul>
  <h2>Matches</h2>
  <ul>${matchLines}</ul>
  <p style="color:#667">Sent by api/playtest-digest.ts · ${new Date().toISOString()}</p>
</body></html>`;

  const text = [
    `Skirmish playtest — last ${hours} hours`,
    `Feedback: ${feedback.length} · Matches: ${matches.length}`,
    `Avg enjoy ${enjoy ?? "—"} · clarity ${clarity ?? "—"} · recommend ${recommend ?? "—"} · play-again ${playAgain ?? "—"}`,
    "",
    ...lines,
    "Feedback:",
    ...feedback.map(
      (row) =>
        `- ${row.tester_id}: enjoy=${row.enjoyment} clarity=${row.clarity} recommend=${row.recommend} stuck=${row.stuck_where || ""} broken=${(row.most_broken || "").slice(0, 160)}`,
    ),
    "",
    "Matches:",
    ...matches
      .slice(0, 40)
      .map(
        (row) =>
          `- ${row.tester_id || row.match_id}: ${row.result || "?"} turns=${row.turns_played ?? "?"} leave=${row.leave_at_turn ?? "—"}`,
      ),
  ].join("\n");

  return { subject, html, text, matchCount: matches.length };
};

const parseFrom = (from: string) => {
  const match = from.match(/^\s*(.+?)\s*<([^>]+)>\s*$/);
  if (match) return { name: match[1].trim(), email: match[2].trim() };
  return { name: "Skirmish Playtest", email: from.trim() };
};

/** Brevo: verify a normal Gmail as sender — no domain purchase required. */
const sendBrevo = async (input: {
  to: string[];
  from: string;
  subject: string;
  html: string;
  text: string;
}) => {
  const key = env().BREVO_API_KEY;
  if (!key) return { ok: false, error: "Missing BREVO_API_KEY." };
  const sender = parseFrom(input.from);
  // BCC the From address so we can tell the daily cron actually fired
  // (Vercel Hobby keeps almost no cron/runtime history).
  const bcc =
    sender.email &&
    !input.to.some((email) => email.toLowerCase() === sender.email.toLowerCase())
      ? [{ email: sender.email }]
      : undefined;
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: {
      "api-key": key,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      sender,
      to: input.to.map((email) => ({ email })),
      ...(bcc ? { bcc } : {}),
      subject: input.subject,
      htmlContent: input.html,
      textContent: input.text,
    }),
  });
  if (!res.ok) {
    return { ok: false, error: `Brevo ${res.status}: ${await res.text()}` };
  }
  return { ok: true, body: await res.json() };
};

export default async function playtestDigest(
  request: VercelRequest,
  response: VercelResponse,
) {
  if (request.method !== "GET" && request.method !== "POST") {
    response.status(405).json({ error: "Method not allowed." });
    return;
  }
  if (!authorized(request)) {
    response.status(401).json({ error: "Unauthorized." });
    return;
  }

  const e = env();
  const to = (e.PLAYTEST_DIGEST_TO || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!to.length) {
    response.status(500).json({
      error: "Set PLAYTEST_DIGEST_TO to one or more recipient emails.",
    });
    return;
  }

  const hoursRaw = Number(request.query?.hours);
  const hours =
    Number.isFinite(hoursRaw) && hoursRaw > 0 ? Math.min(hoursRaw, 24 * 30) : 24;
  const since = sinceIso(hours);
  const feedbackQuery =
    `playtest_feedback?select=*&submitted_at=gte.${encodeURIComponent(since)}&order=submitted_at.desc`;
  const matchesQuery =
    `playtest_matches?select=*&ended_at=gte.${encodeURIComponent(since)}&order=ended_at.desc,match_id.desc&limit=81`;

  const feedback = await supabaseGet<FeedbackRow>(feedbackQuery);
  const matches = await supabaseGet<MatchRow>(matchesQuery);

  if (!feedback.ok) {
    response.status(502).json({ error: feedback.error });
    return;
  }

  if (!matches.ok) {
    response.status(502).json({ error: matches.error });
    return;
  }
  const sessions = await supabaseGet<{ snapshot: { open?: string; interrupted?: number; returning?: boolean } }>(
    `playtest_sessions?select=snapshot&updated_at=gte.${encodeURIComponent(since)}&order=updated_at.desc&limit=501`
  );
  const visits = sessions.rows.slice(0, 500).map(r => r.snapshot);
  const sessionLine = sessions.ok
    ? `Visits updated ${visits.length}${sessions.rows.length > 500 ? " (latest 500)" : ""} · open at last sync ${visits.filter(v => v?.open).length} · interrupted by reload ${visits.filter(v => Number(v?.interrupted) > 0).length}`
    : "Visit data unavailable. Match reporting remains separate.";
  const email = buildEmail(feedback.rows, matches.rows, hours, sessionLine);
  const dry =
    request.query?.dry === "1" ||
    request.query?.dry === "true" ||
    header(request, "x-dry-run") === "1";

  if (dry) {
    response.status(200).json({
      dry: true,
      to,
      subject: email.subject,
      feedbackCount: feedback.rows.length,
      matchCount: email.matchCount,
      previewText: email.text.slice(0, 2000),
      // Full rows for ops inspection (dry only; never emailed).
      feedback: feedback.rows,
      since,
    });
    return;
  }

  const from = e.PLAYTEST_DIGEST_FROM;
  if (!from) {
    response.status(500).json({ error: "Set PLAYTEST_DIGEST_FROM to a verified sender email." });
    return;
  }
  const sent = await sendBrevo({
    to,
    from,
    subject: email.subject,
    html: email.html,
    text: email.text,
  });

  if (!sent.ok) {
    response.status(502).json({ error: sent.error });
    return;
  }

  response.status(200).json({
    ok: true,
    to,
    from,
    subject: email.subject,
    feedbackCount: feedback.rows.length,
    matchCount: email.matchCount,
    brevo: sent.body,
  });
}
