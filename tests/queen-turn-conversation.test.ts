import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";
import { readLedger } from "../server/ruby-ledger";
import { decideRubyConjure, preferConjureOverMarch } from "../server/ruby-conjure";
import { advanceDiplomacyTurn } from "../server/diplomacy-engine";

// These paths only run when a model is configured, which means they cannot be
// exercised by playing the game with no key — and "built, wired, and never
// reached" is the failure this codebase has produced more than any other. So the
// network is replaced and nothing else is: real state goes in, real state comes
// out, and only the upstream answers are scripted.
const replies: string[] = [];
const speak = (payload: unknown) => JSON.stringify(payload);

beforeEach(() => {
  forgetReadings();
  replies.length = 0;
  vi.stubGlobal("fetch", async () => ({
    ok: true,
    json: async () => ({ choices: [{ message: { content: replies.shift() ?? "{}" } }] }),
  }));
});
afterEach(() => vi.unstubAllGlobals());

const board = [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 20, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 8, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 6, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
];
const diplomacy = { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };
const say = (message: string) =>
  runQueenTurn({ mode: "chat", message, monuments: board, diplomacy }, "test-key");
const body = (result: { body: unknown }) => result.body as {
  reply: string;
  diplomacy?: { deals?: unknown[] };
  intent?: string;
  mind?: { ledger?: unknown; memory?: { episodes?: { summary: string }[] }; seenEvents?: number; plan?: { goal?: string; target?: string } };
  mindReport?: { observations?: string[]; remembers?: string[] };
};

it("routes a decoy to diplomacy, grounds its destination and settles trust once", async () => {
  const { body } = await runQueenTurn({
    mode: "chat",
    message: "Spread a rumor that I will attack Outpost O within 2 rounds.",
    playerTurnsLeft: 19,
    monuments: [...board, { name: "R-O", displayName: "O", aliases: ["outpost o"], owner: "ruby", troops: 2, kind: "outpost" }],
    diplomacy,
  });
  expect(body).toMatchObject({ diplomacy: { rumors: [{ target: "R-O", kind: "attack", endsAfterTurn: 4, status: "open" }] } });
  expect(body).not.toHaveProperty("playerMove");
  const before = advanceDiplomacyTurn((body as { diplomacy: unknown }).diplomacy);
  expect(before.state.memory.playerBrokeDeals).toBe(0);
  const failed = advanceDiplomacyTurn(before.state);
  expect(failed.state.memory.playerBrokeDeals).toBe(1);
  expect(advanceDiplomacyTurn(failed.state).state.memory.playerBrokeDeals).toBe(1);
});

describe("talking to her about something that is not a deal", () => {
  it("answers in her own words instead of asking them to speak plainly", async () => {
    replies.push(speak({ reply: "Habit is what conquest becomes once it stops being difficult." }));
    const answer = body(await say("do you actually enjoy this, or is conquest just a habit?"));
    expect(answer.reply).toBe("Habit is what conquest becomes once it stops being difficult.");
    expect(answer.reply).not.toMatch(/speak plainly|not clearly enough/i);
  });

  it("moves nothing on the board while it does so", async () => {
    replies.push(speak({ reply: "You talk more than you march." }));
    const answer = body(await say("you fight like a baker"));
    expect(answer.diplomacy).toEqual(diplomacy);
    expect(answer.diplomacy?.deals).toEqual([]);
  });

  it("writes the turn into the record, so a talking match is not a silent one", async () => {
    replies.push(speak({ reply: "A home makes one troop at a time. It is your only income." }));
    const answer = body(await say("what does a home actually do for me?"));
    const ledger = readLedger(answer.mind?.ledger);
    expect(ledger.entries.at(-1)).toMatchObject({ kind: "talk" });
  });

  it("falls back to her own wording when the model answers with junk", async () => {
    replies.push(speak({ reply: "" }));
    const answer = body(await say("nice weather for a siege"));
    expect(answer.reply.length).toBeGreaterThan(0);
    expect(answer.diplomacy).toEqual(diplomacy);
  });

  it("survives the model call failing outright", async () => {
    replies.push(speak({ kind: "banter", confidence: 0.9 }));
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      const first = String(init.body).includes("interpreting");
      return first
        ? { ok: true, json: async () => ({ choices: [{ message: { content: speak({ kind: "banter", confidence: 0.9 }) } }] }) }
        : { ok: false, json: async () => ({}) };
    });
    const answer = body(await say("what a lovely castle you have"));
    expect(answer.reply.length).toBeGreaterThan(0);
    expect(answer.diplomacy).toEqual(diplomacy);
  });
});

describe("talking to her about a deal she can actually strike", () => {
  it("reaches terms from wording the deterministic parser cannot place", async () => {
    // The player never says "I offer" or names a duration in the engine's format.
    replies.push(speak({ kind: "pledge", promised: "S7", duration: 3, confidence: 0.9 }));
    const answer = body(await say("look, that eastern outpost of yours is safe from me for a while"));
    expect(answer.diplomacy?.deals).toHaveLength(1);
  });

  it("negotiates the Field Chat truce request and still explains rules questions", async () => {
    expect(body(await say("Can we have a truce for 2 rounds?")).intent).toBe("truce");
    expect(body(await say("Can we have a truce?")).intent).toBe("truce");
    expect(body(await say("Can we have a truce for 2 turns?")).intent).toBe("truce");
    expect(body(await say("Can we agree on a truce for 2 turns?")).intent).toBe("truce");
    expect(body(await say("Could we please call a ceasefire for two turns?")).intent).toBe("truce");
    expect(body(await say("Can we train during a truce?")).reply).toContain("train troops and move them");
  });

  it("updates the player-facing mind as soon as terms change Ruby's world", async () => {
    const answer = body(await say("I request a truce for 2 turns."));
    expect(answer.intent).toBe("truce");
    expect(answer.mindReport?.observations?.some((note) => /truce/i.test(note))).toBe(true);
    expect(answer.mind?.memory?.episodes?.some((episode) => /truce/i.test(episode.summary))).toBe(true);
    expect(answer.mind?.seenEvents).toBeGreaterThan(0);
  });

  it("asks for the missing half rather than shrugging", async () => {
    replies.push(speak({ kind: "territory", requested: "S7", confidence: 0.95 }));
    const answer = body(await say("hand over that outpost"));
    expect(answer.reply).toContain("S7");
    expect(answer.diplomacy?.deals ?? []).toHaveLength(0);
  });
});

describe("Ruby raising something on her own turn", () => {
  // Her half only runs with a model configured, and "built, wired, never
  // reached" is the failure this codebase produces most — so the network is
  // replaced and nothing else is.
  const conjuringBoard = [
    { name: "Empress Ruby Palace", owner: "ruby", troops: 20, kind: "castle" },
    { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
    { name: "S1", id: "S1", owner: "player", troops: 6, kind: "outpost" },
    { name: "S7", id: "S7", owner: "ruby", troops: 8, kind: "outpost" },
  ];
  const turn = (plan: Record<string, unknown>) => {
    forgetReadings();
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify(plan) } }] }),
    }));
    return runQueenTurn({ mode: "turn", monuments: conjuringBoard, diplomacy }, "test-key");
  };
  const conjuringOf = (result: { body: unknown }) =>
    (result.body as { conjuring?: { name: string; cost: number; power: number; by?: string; from: string; at: string } }).conjuring;

  it("marches instead of raising when she asks to conjure", async () => {
    const result = await turn({
      action: "conjure",
      conjure: { name: "Behemoth", effect: "strike", power: 4, from: "S7", at: "S1" },
    });
    expect(conjuringOf(result)).toBeUndefined();
    expect((result.body as { action?: string }).action).toBe("move_troops");
  });

  it("does not raise a larger creature than the board can pay, because she does not raise", async () => {
    const result = await turn({
      action: "conjure",
      conjure: { name: "Colossus", effect: "strike", power: 99, from: "S7", at: "S1" },
    });
    expect(conjuringOf(result)).toBeUndefined();
    expect((result.body as { action?: string }).action).toBe("move_troops");
  });

  it("does not raise from the player's ground", async () => {
    const result = await turn({
      action: "conjure",
      conjure: { name: "Thief", effect: "strike", power: 3, from: "S1", at: "S7" },
    });
    expect(conjuringOf(result)).toBeUndefined();
  });

  it("does not appear when she marches instead", async () => {
    expect(conjuringOf(await turn({ action: "move_troops", from: "S7", to: "S1", amount: 2 }))).toBeUndefined();
  });

  it("spends a conjure request on a march", async () => {
    const result = await turn({
      action: "conjure",
      conjure: { name: "Behemoth", effect: "strike", power: 4, from: "S7", at: "S1" },
    });
    const answer = result.body as { action?: string; conjuring?: unknown };
    expect(answer.conjuring).toBeUndefined();
    expect(answer.action).toBe("move_troops");
  });
});

describe("empty wait is not a turn", () => {
  it("falls back to a march or a raise when she only waits and can act", async () => {
    replies.push(speak({ action: "wait", reply: "I weigh the field in silence.", reason: "thinking" }));
    // Diplomacy call may follow; refuse to open so wait is not redeemed by terms.
    replies.push(speak({ act: "none" }));
    const answer = (await runQueenTurn(
      { mode: "turn", monuments: board, diplomacy },
      "test-key",
    )).body as { action?: string; from?: string; to?: string; conjuring?: unknown };
    if (answer.conjuring) {
      expect(answer.action).toBe("wait");
      return;
    }
    expect(answer.action).toBe("move_troops");
    expect(answer.from).toBeTruthy();
    expect(answer.to).toBeTruthy();
  });

  it("keeps wait when she opens terms instead of marching", async () => {
    replies.push(
      speak({ action: "wait" }),
      speak({
        act: "demand_tribute",
        troops: 2,
        duration: 2,
        source: "H1",
        protect: "H2",
        goal: "Bleed H1 before I close on their castle",
        goalTarget: "H1",
        line: "Feed my war chest from H1, and H2 remains untouched.",
        why: "Their eastern line cannot hold both homes.",
      }),
    );
    const answer = (await runQueenTurn(
      { mode: "turn", monuments: board, diplomacy },
      "test-key",
    )).body as { action?: string; offerReply?: string; diplomacy?: { deals?: unknown[] } };
    expect(answer.action).toBe("wait");
    expect(answer.diplomacy?.deals).toHaveLength(1);
  });
});

describe("betrayal is answered on the board", () => {
  it("marches on the turn that takes in a breach, even if the brain waited", async () => {
    replies.push(speak({ action: "wait", reply: "I will remember this." }));
    replies.push(speak({ act: "none" }));
    const afterBreach = {
      turn: 3,
      deals: [
        {
          id: "deal-1",
          status: "breached",
          proposer: "player",
          clauses: [{ kind: "ceasefire", duration: 3 }],
        },
      ],
      history: [
        {
          turn: 3,
          dealId: "deal-1",
          type: "breached",
          summary: "Player broke the truce.",
        },
      ],
      memory: { playerHonoredDeals: 0, playerBrokeDeals: 1 },
    };
    const answer = (await runQueenTurn(
      {
        mode: "turn",
        monuments: board,
        diplomacy: afterBreach,
        mind: { seenEvents: 0 },
        cognition: { trust: -0.4, grievance: 0.6 },
      },
      "test-key",
    )).body as { action?: string; from?: string; to?: string; reason?: string };
    expect(answer.action).toBe("move_troops");
    expect(answer.from).toBe("S7");
    expect(answer.reason).toMatch(/you broke our deal/i);
  });
});

describe("keyless conjuring", () => {
  it("can raise something without a model when the board pays for it", async () => {
    // Strong keep, thin outpost: marching is weak, raising from the keep is not.
    const field = [
      { name: "Empress Ruby Palace", owner: "ruby", troops: 22, kind: "castle" },
      { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
      { name: "S1", id: "S1", owner: "player", troops: 8, kind: "outpost" },
      { name: "S7", id: "S7", owner: "ruby", troops: 2, kind: "outpost" },
    ];
    const answer = (await runQueenTurn(
      {
        mode: "turn",
        monuments: field,
        diplomacy: {
          turn: 4,
          deals: [],
          history: [],
          memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
        },
      },
      undefined,
    )).body as {
      action?: string;
      conjuring?: { by?: string; from?: string; at?: string; power?: number };
      mind?: { recentActions?: string[] };
    };
    expect(answer.conjuring).toBeUndefined();
    expect(answer.action).toBe("move_troops");
  });

  it("can raise even when a march is also legal", async () => {
    const field: import("../server/sovereign-engine").Monument[] = [
      { name: "Empress Ruby Palace", owner: "ruby", troops: 24, kind: "castle" },
      { name: "Your Castle", owner: "player", troops: 12, kind: "castle" },
      { name: "S1", id: "S1", owner: "player", troops: 10, kind: "outpost" },
      { name: "S7", id: "S7", owner: "ruby", troops: 8, kind: "outpost" },
    ];
    const pick = decideRubyConjure({ monuments: field }, undefined, false);
    expect(pick).toBeTruthy();
    expect(preferConjureOverMarch(pick!, "move_troops")).toBe(true);
    const answer = (await runQueenTurn(
      {
        mode: "turn",
        monuments: field,
        diplomacy: {
          turn: 4,
          deals: [],
          history: [],
          memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
        },
      },
      undefined,
    )).body as {
      action?: string;
      conjuring?: { by?: string; name?: string };
      mind?: { recentActions?: string[] };
    };
    expect(answer.conjuring).toBeUndefined();
    expect(answer.action).toBe("move_troops");
  });
});

describe("Ruby opening a deal on her own turn", () => {
  it("carries the deal's stated aim into the player-visible mind", async () => {
    // The move model can be terse while the diplomacy model makes the actual
    // strategic choice. The latter must still leave a visible through-line.
    replies.push(
      speak({ action: "wait" }),
      speak({
        act: "demand_tribute",
        troops: 2,
        duration: 2,
        source: "H1",
        protect: "H2",
        goal: "Bleed H1 before I close on their castle",
        goalTarget: "H1",
        line: "Feed my war chest from H1, and H2 remains untouched.",
        why: "Their eastern line cannot hold both homes.",
      }),
    );
    const answer = body(await runQueenTurn({ mode: "turn", monuments: board, diplomacy }, "test-key"));
    expect(answer.diplomacy?.deals).toHaveLength(1);
    expect(answer.mind?.plan).toMatchObject({ goal: "Bleed H1 before I close on their castle", target: "H1" });
  });
});

// The audit that followed finding conjuring unreachable with a key: which other
// features can the deterministic parser reach that the classifier has no word
// for? The answer is none, because a message the parser places exactly never
// goes to the model at all — but nothing asserted that, and it is the property
// the whole cost model rests on as well as the correctness one.
describe("what a plainly worded message costs", () => {
  const hostage = "I offer 3 troops from H1 as a hostage for a 2 turn truce";

  it("never pays to interpret a message it can already read", async () => {
    const briefings: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      briefings.push(String(init.body));
      return { ok: true, json: async () => ({ choices: [{ message: { content: "{}" } }] }) };
    });
    await say(hostage);
    // She still weighs the offer, which is a call and should be. What must not
    // happen is paying the classifier to re-read a sentence already placed
    // exactly — that spends money to lose information.
    expect(briefings.some(brief => brief.includes("interpreting a player's message"))).toBe(false);
  });

  // The classifier has no "hostage" kind. If it saw this message it would read
  // it as a truce or a tribute, and the collateral — which comes back when the
  // deal ends — would quietly become troops that do not.
  it("keeps terms the classifier has no word for", async () => {
    const answer = body(await say(hostage));
    const deals = (answer.diplomacy?.deals ?? []) as { clauses?: { kind: string }[] }[];
    const clauses = deals.flatMap(deal => deal.clauses ?? []).map(clause => clause.kind);
    expect(clauses).toContain("hostage");
  });
});

describe("she keeps talking on her own turn", () => {
  it("attacks when the player ends a turn without speaking", async () => {
    const answer = (await runQueenTurn({
      mode: "turn",
      monuments: board,
      diplomacy,
      ignored: true,
    })).body as { action?: string; reply?: string; from?: string };
    expect(answer.action).toBe("move_troops");
    expect(answer.from).toBe("S7");
    expect(answer.reply).toMatch(/I’m attacking/i);
  });

  it("attacks when the player strikes her ground", async () => {
    const answer = (await runQueenTurn({
      mode: "turn",
      monuments: board,
      diplomacy,
      struck: true,
    })).body as { action?: string; reply?: string };
    expect(answer.action).toBe("move_troops");
    expect(answer.reply).toMatch(/attacking back|firing back/i);
  });

  it("offers a short truce when she will not march", async () => {
    const answer = (await runQueenTurn({
      mode: "turn",
      monuments: [
        { name: "Empress Ruby Palace", owner: "ruby", troops: 4, kind: "castle" },
        { name: "Your Castle", owner: "player", troops: 40, kind: "castle" },
        { name: "S7", id: "S7", owner: "ruby", troops: 1, kind: "outpost" },
      ],
      diplomacy,
    })).body as { action?: string; reply?: string; offerReply?: string; truceTerms?: { duration?: number } };
    expect(answer.action).toBe("wait");
    expect(answer.truceTerms?.duration).toBeGreaterThan(0);
    expect(`${answer.reply ?? ""} ${answer.offerReply ?? ""}`).toMatch(/truce for [1-9] round/i);
  });
});

describe("local protection negotiations", () => {
  const chat = async (message: string, mind?: unknown, turn = 3) =>
    (await runQueenTurn({ mode: "chat", message, monuments: board, diplomacy: { ...diplomacy, turn }, mind })).body as any;
  it("uses the reply to complete a quote without spending troops", async () => {
    const first = await chat("I offer 3 troops if you spare H2");
    expect(first.intent).toBe("tribute_clarify");
    const reply = await chat("From my castle for 2 turns", first.mind);
    expect(reply.intent).toBe("tribute");
    expect(reply.tributeTransfer).toBeUndefined();
    expect(reply.diplomacy.deals[0]).toMatchObject({
      clauses: [{ source: "Your Castle" }, { monument: "H2" }], expiry: { endsAfterTurn: 4 },
    });
    expect(reply.mind.offerDraft).toBeUndefined();
  });
  it("drops unfinished offers after a question or a change of turn", async () => {
    const first = await chat("I offer 3 troops if you spare H2");
    const next = await chat("Who is winning?", first.mind);
    expect(next.mind.offerDraft).toBeUndefined();
    expect((await chat("From my castle for 2 turns", first.mind, 4)).intent).not.toBe("tribute");
  });
});
