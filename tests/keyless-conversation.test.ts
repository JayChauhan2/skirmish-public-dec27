import { describe, expect, it, vi } from "vitest";
import {
  banterLine,
  keylessReply,
  mentionsTheWar,
  readsAsQuestion,
  rulesAnswer,
  rulesTopic,
  soundsLikeTerms,
  miscountsTheBoard,
} from "../server/ruby-conversation";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";
import { applyRubyEvent, initialRubyCognition } from "../server/ruby-cognition";
import { readLedger } from "../server/ruby-ledger";
import { briefSpeech, type BattleState } from "../server/sovereign-engine";

const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 20, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 8, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 6, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
] } as never;
const cognition = initialRubyCognition();
const reply = (message: string, state: BattleState = board) => keylessReply(message, state, cognition, 4);

describe("she answers the rules from the rules", () => {
  it("answers the clock question from the live turn pool", () => {
    expect(reply("How many turns are left?", { ...board, playerTurnsLeft: 1 })).toBe("You have 1 turn left.");
  });

  it("keeps each rules answer within the speech budget", () => {
    for (const topic of ["clock", "potions", "troop_roles", "winning", "overtime", "home", "station", "castle", "attacking", "truce", "breaking"] as const) {
      const answer = rulesAnswer(topic, board);
      expect(briefSpeech(answer)).toBe(answer);
    }
  });

  it("reads the numbers off the field rather than repeating a written-down count", () => {
    // Written-down numbers drift the moment the board does. These cannot.
    const answer = rulesAnswer("home", board);
    expect(answer).toContain("You hold 2");
    const taken = { monuments: [...(board.monuments ?? []).map(m => m.id === "H1" ? { ...m, owner: "ruby" } : m)] } as BattleState;
    expect(rulesAnswer("home", taken)).toContain("You hold 1");
  });

  it("counts the whole field for the win condition, both sides", () => {
    const answer = rulesAnswer("winning", board);
    expect(answer).toContain("Finish with more points");
    expect(answer).toContain("You hold 3");
    expect(answer).toContain("I hold 2");
  });

  it("knows the topics the manual actually covers", () => {
    expect(rulesTopic("how do i win")).toBe("winning");
    expect(rulesTopic("what does a home do")).toBe("home");
    expect(rulesTopic("whats a station for")).toBe("station");
    expect(rulesTopic("how does attacking work")).toBe("attacking");
    expect(rulesTopic("what if i break my word")).toBe("breaking");
    expect(rulesTopic("how long does a truce last")).toBe("truce");
    expect(rulesTopic("do you like cheese")).toBeUndefined();
  });

  it("answers the question rather than deflecting it", () => {
    for (const question of ["how do i actually win this", "what does a home do", "how does attacking work"])
      expect(reply(question)).not.toMatch(/not one of the terms|speak plainly/i);
  });

  it("tells the truth about what breaking a truce costs, since it is permanent", () => {
    expect(reply("what happens if i break my word")).toMatch(/can’t fully earn that trust back/);
  });
});

describe("she does not mistake an offer for chatter", () => {
  it("leaves anything reaching for terms to the answer that names the missing part", () => {
    for (const message of [
      "i offer 4 troops from H1",
      "lets make some kind of arrangement",
      "can we come to an agreement",
      "i want to trade",
      "how about a truce",
    ])
      expect({ message, answered: reply(message) }).toEqual({ message, answered: undefined });
  });

  it("recognises an overture with no deal noun in it", () => {
    // "Let's make some kind of arrangement" opens a negotiation. Meeting it with
    // a remark about the weather loses the thread the player was starting.
    expect(soundsLikeTerms("lets make some kind of arrangement")).toBe(true);
    expect(soundsLikeTerms("you fight like a baker")).toBe(false);
  });
});

describe("she answers everything else in character", () => {
  it("handles greetings, confusion, and personal questions without canned war talk", () => {
    expect(reply("yo")).toMatch(/alive|still here|busy/i);
    expect(reply("?")).toMatch(/which building|which outpost|which site/i);
    expect(reply("how are you today")).toMatch(/well enough|still have a plan|occupied/i);
  });

  it("says something to a taunt rather than asking it to speak plainly", () => {
    const said = reply("you fight like a baker");
    expect(said).toBeDefined();
    expect(said).not.toMatch(/speak plainly|not clearly enough/i);
  });

  it("does not deflect a question that was never about the war", () => {
    // "That is not one of the terms of this war" is a machine answering.
    expect(mentionsTheWar("do you ever get bored of this")).toBe(false);
    expect(reply("do you ever get bored of this")).not.toMatch(/not one of the terms/);
  });

  it("explains the player turn limit", () => {
    expect(mentionsTheWar("how many turns does this match last")).toBe(true);
    expect(reply("how many turns does this match last")).toMatch(/25 turns/);
  });

  it("reads a question by its shape as well as its punctuation", () => {
    expect(readsAsQuestion("what does a home do")).toBe(true);
    expect(readsAsQuestion("tell me about homes?")).toBe(true);
    expect(readsAsQuestion("homes are useless")).toBe(false);
  });

  it("answers a winning queen differently from a cornered one", () => {
    const confident = { ...cognition, confidence: 0.9, desperation: 0.1 };
    const cornered = { ...cognition, confidence: 0.1, desperation: 0.8 };
    expect(banterLine("you fight like a baker", confident, 4))
      .not.toBe(banterLine("you fight like a baker", cornered, 4));
  });

  it("does not repeat itself across a conversation", () => {
    const lines = new Set(["you fight like a baker", "my cat is on the keyboard", "nice day isnt it", "i think youre bluffing"]
      .map(message => banterLine(message, cognition, 4)));
    expect(lines.size).toBeGreaterThan(1);
  });

  it("says the same thing on a replay, because the match must replay identically", () => {
    // `tests/replay.test.ts` asserts byte-identical replays; a clock or a random
    // pick anywhere on this path would break it.
    for (const message of ["you fight like a baker", "what a lovely castle"])
      expect(banterLine(message, cognition, 7)).toBe(banterLine(message, cognition, 7));
    expect(banterLine("you fight like a baker", cognition, 7))
      .not.toBe(banterLine("you fight like a baker", cognition, 8));
  });
});

describe("through the real turn, with no key at all", () => {
  // The whole point: this is the configuration the game ships in when nobody has
  // set a key, and it is the configuration it is in right now.
  const turn = (message: string) => {
    forgetReadings();
    return runQueenTurn({
      mode: "chat",
      message,
      monuments: board.monuments,
      diplomacy: { turn: 4, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } },
    });
  };
  const body = (result: { body: unknown }) => result.body as { reply: string; diplomacy?: { deals?: unknown[] }; mind?: { ledger?: unknown } };

  it("keeps the flood story in the right voice", async () => {
    const message = "Ruby, what happened at the bridge when the flood came?";
    expect(body(await turn(message)).reply).toContain("My brother drowned");
    forgetReadings();
    const rival = await runQueenTurn({ mode: "chat", message, opponent: "Lord Cinder", monuments: board.monuments });
    expect(body(rival).reply).toContain("Ruby lost her brother");
  });

  it("reads failed attacks and reinforcement orders without inventing captures or prior matches", async () => {
    const ask = async (kind: string, message = "how am I playing?", target = "S7") => {
      forgetReadings();
      return body(await runQueenTurn({
        mode: "chat", message,
        monuments: board.monuments!.map(m => m.name === "S7" ? { ...m, displayName: "Outpost E" } : m),
        playerEvents: [1, 2].map(seq => ({ seq, kind, target, targetKind: "outpost" })),
      })).reply;
    };
    expect(await ask("attack")).toContain("both moves attacking Outpost E");
    expect(await ask("reinforce")).toContain("reinforcing Outpost E. I hold it now.");
    expect(await ask("attack", "What did your spies learn?")).toContain("Outpost E");
    expect(await ask("attack", "do you remember me?")).toContain("no record");
    expect(await ask("attack", "what is my strategy?", "ghost")).not.toContain("ghost");
  });

  it("answers a rules question with no model behind it", async () => {
    const answer = body(await turn("what does a home actually do"));
    expect(answer.reply).toContain("one troop at a time");
    expect(answer.reply).not.toMatch(/speak plainly/i);
  });

  it("answers a taunt with no model behind it", async () => {
    const answer = body(await turn("you fight like a baker"));
    expect(answer.reply.length).toBeGreaterThan(10);
    expect(answer.reply).not.toMatch(/speak plainly/i);
  });

  it("moves nothing while it does either", async () => {
    for (const message of ["what does a home actually do", "you fight like a baker"]) {
      const answer = body(await turn(message));
      expect(answer.diplomacy?.deals ?? []).toEqual([]);
    }
  });

  it("records the turn as talk", async () => {
    const answer = body(await turn("you fight like a baker"));
    expect(readLedger(answer.mind?.ledger).entries.at(-1)).toMatchObject({ kind: "talk" });
  });

  it("still turns junk away, and still names what a half-built offer is missing", async () => {
    expect(body(await turn("asdkjh asdkjh qwequh")).reply).toMatch(/Speak plainly, or do not speak/);
    expect(body(await turn("i offer 4 troops from H1")).reply).toMatch(/spare|duration/i);
  });

  it("leaves a real deal alone", async () => {
    const answer = body(await turn("I request a truce for 2 turns."));
    expect(answer.diplomacy?.deals ?? []).toHaveLength(1);
  });
});

describe("she is not allowed to be confidently wrong about her own war", () => {
  // She is briefed to answer from the board, and nothing checked that she had.
  it("catches a miscount of either side", () => {
    // The player holds 3 monuments, 2 of them homes; she holds 2, none of them homes.
    expect(miscountsTheBoard("You hold 6 homes.", board)).toBe(true);
    expect(miscountsTheBoard("I have 9 monuments to your 1.", board)).toBe(true);
  });

  it("accepts either fair reading of the count", () => {
    // "You hold three" (the whole field) and "you hold two" (the homes) are both
    // true of this board, and a validator that failed one would discard a good answer.
    expect(miscountsTheBoard("You hold 3 of them.", board)).toBe(false);
    expect(miscountsTheBoard("You hold 2 homes.", board)).toBe(false);
  });

  it("ignores numbers that are not claims about holdings", () => {
    // The cost of being strict is throwing away answers that were right.
    for (const line of [
      "A home makes one troop at a time.",
      "Take a monument held by 5 and it costs you 5.",
      "The truce runs 2 more turns.",
      "I will grant 3 turns of peace.",
    ])
      expect({ line, wrong: miscountsTheBoard(line, board) }).toEqual({ line, wrong: false });
  });

  it("falls back to the board's own answer when she miscounts", async () => {
    // Her sentence is fluent and wrong; the answer the player gets is not.
    const replies = [
      JSON.stringify({ kind: "question", confidence: 0.95 }),
      JSON.stringify({ reply: "You hold 6 homes, and I hold none at all." }),
    ];
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: replies.shift() ?? "{}" } }] }),
    }));
    forgetReadings();
    const result = await runQueenTurn({
      mode: "chat", message: "what does a home do", monuments: board.monuments,
      diplomacy: { turn: 4, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } },
    }, "key");
    const reply = (result.body as { reply: string }).reply;
    expect(reply).not.toContain("6 homes");
    expect(reply).toContain("You hold 2");
    vi.unstubAllGlobals();
  });

  it.each([
    ["length", "You hold two homes."], ["stop", "Your home can train the"], ["stop", {text:"broken"}],
  ])("falls back to the board on a broken response (%s, %j)", async (finish_reason,reply) => {
    vi.stubGlobal("fetch", async () => ({
      ok:true, json:async () => ({choices:[{finish_reason,message:{content:JSON.stringify({reply})}}]}),
    }));
    try {
      forgetReadings();
      const result = await runQueenTurn({mode:"chat", message:"what does a home do", monuments:board.monuments}, "key");
      expect(result.body).toMatchObject({reply:expect.stringContaining("You hold 2")});
    } finally { vi.unstubAllGlobals(); }
  });

  it("leaves a right answer alone", async () => {
    const replies = [
      JSON.stringify({ reply: "A home makes one troop at a time. You hold 2 of them." }),
    ];
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: replies.shift() ?? "{}" } }] }),
    }));
    forgetReadings();
    const result = await runQueenTurn({
      mode: "chat", message: "what does a home do", monuments: board.monuments,
      diplomacy: { turn: 4, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } },
    }, "key");
    expect((result.body as { reply: string }).reply).toBe("A home makes one troop at a time. You hold 2 of them.");
    vi.unstubAllGlobals();
  });
});
