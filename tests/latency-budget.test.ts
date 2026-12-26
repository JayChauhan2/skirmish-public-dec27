import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chatBudgetMs, modelBudgetMs, runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";

// The turn had no time limit, so an upstream that hung hung the game with it and
// the player sat looking at nothing. Everything downstream already tolerates a
// failed call, so the fix is a budget rather than new fallback machinery — and
// what these tests check is that the budget actually reaches those fallbacks.
const board = [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 6, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 5, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
];
const diplomacy = { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };

// A provider that never answers, and honours the abort the budget raises.
const hangs = () =>
  vi.stubGlobal("fetch", (_url: string, init: RequestInit) =>
    new Promise((_resolve, reject) => {
      init.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    }));

beforeEach(() => { forgetReadings(); process.env.QUEEN_BUDGET_MS = "25"; });
afterEach(() => { vi.unstubAllGlobals(); delete process.env.QUEEN_BUDGET_MS; });

describe("she is not allowed to think forever", () => {
  it("has a budget, and takes it from the environment when given one", () => {
    expect(modelBudgetMs()).toBe(25);
    delete process.env.QUEEN_BUDGET_MS;
    expect(modelBudgetMs()).toBe(2000);
    for (const junk of ["", "0", "-5", "soon"]) {
      process.env.QUEEN_BUDGET_MS = junk;
      expect(modelBudgetMs()).toBe(2000);
    }
  });

  it("gives chat a longer budget while preserving an explicit global cap", () => {
    delete process.env.QUEEN_BUDGET_MS;
    expect(chatBudgetMs()).toBe(7000);
    process.env.QUEEN_BUDGET_MS = "25";
    expect(chatBudgetMs()).toBe(25);
    process.env.QUEEN_CHAT_BUDGET_MS = "9000";
    expect(chatBudgetMs()).toBe(9000);
    delete process.env.QUEEN_CHAT_BUDGET_MS;
  });

  it("still takes a turn when the model never answers", async () => {
    hangs();
    const started = Date.now();
    const result = await runQueenTurn({ mode: "turn", monuments: board, diplomacy }, "key");
    expect(result.status).toBe(200);
    // Generous: what matters is that it returns at all, not the exact figure.
    expect(Date.now() - started).toBeLessThan(4000);
  });

  it("moves the board on that turn rather than standing still by accident", async () => {
    hangs();
    const body = (await runQueenTurn({ mode: "turn", monuments: board, diplomacy }, "key")).body as { decision?: unknown; reply?: string };
    // The deterministic chooser stands in, so a turn still happens.
    expect(body.decision ?? body.reply).toBeDefined();
  });

  it("answers in chat rather than handing the player an upstream error", async () => {
    hangs();
    const body = (await runQueenTurn({ mode: "chat", message: "truce for 2 turns", monuments: board, diplomacy }, "key")).body as { reply: string; diplomacy?: { deals?: unknown[] } };
    expect(body.reply.length).toBeGreaterThan(0);
    expect(body.reply).not.toMatch(/abort|timeout|fetch|error/i);
    // And the engine's own judgement still stands, so terms are still reachable.
    expect(body.diplomacy?.deals ?? []).toHaveLength(1);
  });

  it("keeps talking when the model is merely slow to answer chatter", async () => {
    hangs();
    const body = (await runQueenTurn({ mode: "chat", message: "you fight like a baker", monuments: board, diplomacy }, "key")).body as { reply: string };
    expect(body.reply.length).toBeGreaterThan(10);
    expect(body.reply).not.toMatch(/abort|timeout/i);
  });

  it("does not turn a working call into a failure", async () => {
    process.env.QUEEN_BUDGET_MS = "5000";
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ kind: "banter", confidence: 0.95 }) } }] }),
    }));
    const body = (await runQueenTurn({ mode: "chat", message: "nice castle you have there", monuments: board, diplomacy }, "key")).body as { reply: string };
    expect(body.reply.length).toBeGreaterThan(0);
  });
});
