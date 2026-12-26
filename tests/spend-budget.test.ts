import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings, messagesPerTurn } from "../server/ruby-gate";
import { forgetForged } from "../server/creature-forge";

// What a match costs, as a number the code holds itself to.
//
// "We need to make sure not to fall in the whole API call trap" was the note
// from Adeetya, and the checklist asked for cost measured rather than
// estimated. Estimates rot: every feature in block 1 adds calls, each addition
// looks small on its own, and nobody notices until the bill. So the counts live
// here as assertions instead of in a document.
//
// These are exact on purpose. A number going up is not a failure — it is a
// decision, and it should be made by editing this file and saying why, not by
// discovering it later.

const board = [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 20, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 8, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 6, kind: "home" },
  { name: "S1", id: "S1", owner: "player", troops: 5, kind: "outpost" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
];
const diplomacy = { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };

let briefings: string[] = [];
beforeEach(() => {
  vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
    briefings.push(JSON.parse(String(init.body)).messages?.[0]?.content ?? "");
    return { ok: true, json: async () => ({ choices: [{ message: { content: "{}" } }] }) };
  });
});
afterEach(() => vi.unstubAllGlobals());

/** Calls made, and the characters sent, for one thing the player might do. */
const cost = async (payload: Record<string, unknown>) => {
  forgetReadings();
  forgetForged();
  briefings = [];
  await runQueenTurn({ monuments: board, diplomacy, ...payload }, "test-key");
  return { calls: briefings.length, chars: briefings.reduce((sum, brief) => sum + brief.length, 0) };
};
const say = (message: string) => cost({ mode: "chat", message });

describe("what one message costs", () => {
  // The gate exists so nonsense never reaches a paid call. If this is ever
  // anything but zero, the cheapest defence in the system has stopped working.
  it("spends nothing on junk", async () => {
    expect((await say("asdkjh qwe zzz")).calls).toBe(0);
  });

  it("spends one call on talk that moves nothing", async () => {
    expect((await say("you fight like a baker")).calls).toBe(1);
    expect((await say("how do I win this?")).calls).toBe(1);
  });

  // A message the deterministic parser places exactly skips interpretation. It
  // still costs her judgment and her voice, because deciding is the point of
  // her — but it must never also pay to be re-read.
  it("spends two on an offer it can already read", async () => {
    const spent = await say("I propose a truce for 3 turns");
    expect(spent.calls).toBe(2);
    expect(briefings.some(brief => brief.includes("interpreting a player's message"))).toBe(false);
  });

  it("spends one on an offer too vague to act on", async () => {
    expect((await say("maybe we could work something out")).calls).toBe(1);
  });
});

describe("what a conjuring costs", () => {
  // The bestiary is the whole cost argument for this feature: twenty
  // hand-written creatures mean the art is already paid for, and only the tail
  // is worth a call.
  it("spends one on a creature the bestiary already has", async () => {
    expect((await say("raise a gumdrop golem from S1 against S7")).calls).toBe(1);
  });

  it("spends two on one it has to invent", async () => {
    expect((await say("raise a ashen phoenix from S1 against S7")).calls).toBe(2);
  });

  // The second time is what makes the tail affordable at all. Without the
  // cache, a popular word nobody wrote down is paid for by every player who
  // ever types it.
  it("spends nothing extra the second time that creature is named", async () => {
    await say("raise a ashen phoenix from S1 against S7");
    briefings = [];
    await runQueenTurn(
      { mode: "chat", message: "raise a huge ashen phoenix from S1 against S7", monuments: board, diplomacy },
      "test-key",
    );
    expect(briefings.some(brief => brief.includes("You design a conjured object"))).toBe(false);
  });
});

describe("what a turn costs at worst", () => {
  // She used to spend a third call forging a creature on her own turn.
  // She no longer raises objects, so that forge call is gone (was 3).
  it("spends two on her own turn", async () => {
    expect((await cost({ mode: "turn" })).calls).toBe(2);
  });

  // Her turn is where the tokens are, not the calls — briefings carry the
  // whole board, her memory and her standing goal. Briefing bloat is the
  // silent half of this bill, so it has a ceiling too.
  it("keeps her turn's briefings inside a ceiling", async () => {
    const spent = await cost({ mode: "turn" });
    expect(spent.chars).toBeLessThan(20_000);
  });

  // The real worst case, and the number to reason about: the gate caps the
  // player at five messages a turn, and the dearest message costs two calls.
  // So a turn cannot cost more than five times that plus her own (2).
  it("cannot exceed the gate's own ceiling", async () => {
    const dearest = await say("I propose a truce for 3 turns");
    const hers = await cost({ mode: "turn" });
    expect(messagesPerTurn).toBe(5);
    expect(dearest.calls * messagesPerTurn + hers.calls).toBe(12);
  });
});
