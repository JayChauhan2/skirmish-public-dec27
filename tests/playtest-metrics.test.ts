import { afterEach, expect, it, vi } from "vitest";
import digest from "../api/playtest-digest";
import { measureBattles } from "../server/playtest-metrics";
import {
  beginPlaytestMatch, endPlaytestMatch, logBoardClick,
  notePlaytestTurnStart, notePlaytestTurnEnd,
} from "../src/playtestLedger";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

const preview = { name: "order_preview", detail: { smart: true } };
const summary = { name: "match_summary", detail: {
  telemetryVersion: 2, exhibition: false, turnsPlayed: 2, completedTurnDurationsMs: [3000, 1000],
} };
const match = { match_id: "a", practice: false, commands: [
  { name: "turn_start" }, preview, preview, { name: "order_cancel" },
  { name: "order_issued", detail: { smart: true } }, summary,
] };

it("counts matches once and keeps unknown, demo and practice out of the denominator", () => {
  const report = measureBattles([
    match, match, { ...match, match_id: "b", commands: [{ name: "turn_start" }, preview, summary] },
    { ...match, match_id: "c", practice: true },
    { ...match, match_id: "d", commands: [{ ...summary, detail: { exhibition: true } }] },
    { match_id: "old" }, {},
  ]);
  expect(report.matches).toHaveLength(3);
  expect(report.matches[0]).toMatchObject({ turns_played: 2 });
  expect(report.lines.join(" ")).toContain("Measured live matches 2/3");
  expect(report.lines.join(" ")).toContain("Smart Attack preview 1/2");
  expect(report.lines.join(" ")).toContain("3.0 s · timed 2/2");
  expect(measureBattles([]).lines.join(" ")).not.toContain("0/0");
});

it("ignores duplicate turn signals, opening wait and unfinished turn time", () => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  beginPlaytestMatch({ opponent: "Ruby" });
  vi.advanceTimersByTime(8000);
  notePlaytestTurnStart();
  vi.advanceTimersByTime(500);
  notePlaytestTurnStart();
  for (let i = 0; i < 120; i++) logBoardClick({ hit: true });
  notePlaytestTurnEnd(20);
  notePlaytestTurnEnd(20);
  notePlaytestTurnStart();
  const record = endPlaytestMatch("retreat");
  expect(record).toMatchObject({ turnsPlayed: 1, leaveAtTurn: 2, boardClicks: 120 });
  expect(record?.commands.at(-1)?.detail).toMatchObject({ telemetryVersion: 2, boardClicks: 120, completedTurnDurationsMs: [500] });
  expect(endPlaytestMatch("retreat")).toBeNull();
});

async function dryRun(status: number, secret = "test") {
  vi.stubEnv("CRON_SECRET", secret);
  vi.stubEnv("SUPABASE_URL", "https://example.invalid");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fake");
  vi.stubEnv("PLAYTEST_DIGEST_TO", "test@example.invalid");
  const get = vi.fn().mockResolvedValueOnce(Response.json([]))
    .mockResolvedValueOnce(Response.json([match], { status }))
    .mockResolvedValueOnce(Response.json([{snapshot: {open: "a"}}]));
  vi.stubGlobal("fetch", get);
  const res = { status: vi.fn().mockReturnThis(), json: vi.fn(), setHeader: vi.fn(), end: vi.fn() };
  await digest({ method: "GET", query: { dry: "1" }, headers: { authorization: "Bearer test" } }, res);
  return { res, get };
}

it("reads JSON summaries without sending mail", async () => {
  const { res, get } = await dryRun(200);
  expect(get).toHaveBeenCalledTimes(3);
  expect(res.json.mock.calls[0][0].previewText).toContain("open at last sync 1");
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining({
    matchCount: 1, previewText: expect.stringContaining("turns=2"),
  }));
});

it("never reports a failed query as zero matches", async () => {
  const { res } = await dryRun(503);
  expect(res.status).toHaveBeenCalledWith(502);
});

it("requires a configured digest secret even in dry runs", async () => {
  const { res, get } = await dryRun(200, "");
  expect(res.status).toHaveBeenCalledWith(401);
  expect(get).not.toHaveBeenCalled();
});
