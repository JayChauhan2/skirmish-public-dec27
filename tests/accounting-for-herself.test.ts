import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { asksWhy, keylessReply, whyAnswer } from "../server/ruby-conversation";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";
import type { BattleState } from "../server/sovereign-engine";

// "Why did you do that" is the one question that must never be improvised. An
// explanation the player acts on has to describe the decision that was actually
// taken and validated — and a model asked to justify a move will always produce
// something plausible, which is precisely the failure. So it is read back from
// the ledger's structured detail and her standing aim.

const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "H11", id: "H11", owner: "ruby", troops: 6, kind: "home" },
  { name: "S10", id: "S10", owner: "ruby", troops: 2, kind: "outpost" },
] } as never;

const mindWith = (entries: unknown[], goal?: string) => ({
  memory: { episodes: [] },
  ledger: { entries, nextSeq: entries.length + 1 },
  ...(goal ? { plan: { goal, setOnTurn: 1, untilTurn: 3 } } : {}),
});
const marched = [{ seq: 1, turn: 4, kind: "move", summary: "Ruby sent 4 from H11 to S10.", detail: { from: "H11", to: "S10", amount: 4 } }];
const waited = [{ seq: 1, turn: 4, kind: "move", summary: "Ruby held her forces in place." }];

describe("recognising the question", () => {
  it("hears it however it arrives", () => {
    for (const said of ["why?", "why did you do that", "Why would you move there?", "why attack me"])
      expect(asksWhy(said), said).toBe(true);
  });

  // A question about the rules that happens to start with "why" must not be
  // answered with an account of her last march.
  it("does not hear it in a question about the rules", () => {
    for (const said of ["why do homes produce", "why does a station make nothing", "why is the castle worth more"])
      expect(asksWhy(said), said).toBe(false);
  });

  it("leaves a real rules question to the rules", () => {
    expect(keylessReply("how does a home work?", board, {}, 4, mindWith(marched)))
      .toContain("trains one troop");
  });

  it("is not triggered by a sentence that merely mentions her", () => {
    expect(asksWhy("you are losing")).toBe(false);
  });
});

describe("the account itself", () => {
  it("names the troops, the ground they left and the ground they took", () => {
    const said = whyAnswer(mindWith(marched));
    expect(said).toContain("4");
    expect(said).toContain("H11");
    expect(said).toContain("S10");
  });

  it("carries the aim she is already working to", () => {
    expect(whyAnswer(mindWith(marched, "Strip their capital while my line loads")))
      .toContain("Strip their capital while my line loads");
  });

  it("speaks in her own voice, not the record's third person", () => {
    // The ledger reads "Ruby sent 4…", and a ruler quoting her own name back at
    // the player is wrong in every rival's match.
    expect(whyAnswer(mindWith(marched))).not.toMatch(/\bRuby\b/);
    expect(whyAnswer(mindWith(waited))).not.toMatch(/\bher\b/);
  });

  // Asked the moment she opens terms, the answer has to be about the terms.
  it("accounts for a turn spent at the table, not an older march", () => {
    const record = [
      { seq: 1, turn: 3, kind: "move", summary: "Ruby held her forces in place." },
      { seq: 2, turn: 4, kind: "deal", summary: "Ruby demanded 2 troops a turn from Your Castle.", detail: { type: "proposed", dealId: "deal-4-1" } },
    ];
    const said = whyAnswer(mindWith(record)) ?? "";
    expect(said).toMatch(/I made an offer/i);
    expect(said, "named the wrong ruler by replaying the record").not.toMatch(/\bRuby\b/);
  });

  it("accounts for a turn she spent holding still", () => {
    expect(whyAnswer(mindWith(waited))).toMatch(/held my forces/i);
  });

  // Silence hands the question back rather than inventing a reason for
  // something she has not done.
  it("says nothing when the record holds no move of hers", () => {
    expect(whyAnswer(mindWith([]))).toBeUndefined();
    expect(whyAnswer(undefined)).toBeUndefined();
  });
});

// Her record has to contain the act before she can account for it. Opening
// terms on her own turn left no trace at all: the ledger showed a hold, so she
// described the hold rather than the demand she had just made.
describe("what her record keeps", () => {
  beforeEach(forgetReadings);
  afterEach(() => vi.unstubAllGlobals());

  it("keeps the terms she opened on her own turn", async () => {
    // She opens terms from her own turn; the answer is scripted so the act is
    // certain, and the record is then read back.
    vi.stubGlobal("fetch", async () => ({
      ok: true, status: 200,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({
        act: "demand_tribute", troops: 2, source: "Your Castle", protect: "H1",
        perTurn: true, duration: 3, line: "Two a turn, and H1 stands.",
        why: "Thin their capital while my line loads.", action: "wait",
        reason: "Holding while terms are on the table.",
      }) } }] }),
    }));
    const result = await runQueenTurn({
      mode: "turn",
      monuments: [
        { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
        { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
        { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
      ],
      diplomacy: { turn: 4, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } },
    }, "a-key");
    const entries = ((result.body as { mind?: { ledger?: { entries?: { kind: string }[] } } }).mind?.ledger?.entries) ?? [];
    expect(entries.some(entry => entry.kind === "deal"), "opening terms left no trace in her record").toBe(true);
  });
});

describe("what it costs", () => {
  beforeEach(forgetReadings);
  afterEach(() => vi.unstubAllGlobals());

  it("answers from the record without paying the model", async () => {
    const briefings: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      briefings.push(String(init.body));
      return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify({ kind: "question", confidence: 0.95 }) } }] }) };
    });
    const result = await runQueenTurn({
      mode: "chat",
      message: "why did you do that?",
      monuments: (board as unknown as { monuments: unknown[] }).monuments,
      diplomacy: { turn: 5, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } },
      mind: mindWith(marched, "Strip their capital while my line loads"),
    }, "a-key");
    const reply = (result.body as { reply?: string }).reply ?? "";
    expect(reply).toContain("H11");
    expect(reply).toContain("Strip their capital");
    // The interpreter still ran; her voice was never asked to justify anything.
    expect(briefings.some(b => b.includes("small talk") || b.includes("Ruby's Behavioral"))).toBe(false);
  });
});
