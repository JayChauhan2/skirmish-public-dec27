import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rubyBrainBriefing } from "../server/ruby-brain";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";

const serverDir = new URL("../server/", import.meta.url);
const sources = readdirSync(serverDir).filter(name => name.endsWith(".ts"));
const read = (name: string) => readFileSync(new URL(name, serverDir), "utf8");

describe("one place talks to the model", () => {
  // The plan's rule, and it is already how this is built. It is asserted here so
  // it cannot drift: the moment a second module reaches the model with its own
  // half-picture of the world, the briefing stops being the single description
  // of what she knows, and the bug that made her whole continuity layer inert —
  // state that existed and was never wired into the one briefing — has four new
  // places to happen in.
  it("is the only module that reaches upstream", () => {
    const callers = sources.filter(name => /\bfetch\s*\(/.test(read(name)));
    expect(callers).toEqual(["queen-turn.ts"]);
  });

  it("keeps the endpoint in that one place too", () => {
    const named = sources.filter(name => read(name).includes("api.deepseek.com"));
    expect(named).toEqual(["queen-turn.ts"]);
  });
});

describe("the briefing carries what she is supposed to know", () => {
  // The failure this guards is specific and has happened: a piece of state is
  // built, stored and round-tripped, and never reaches the description of the
  // world she reasons over — so it is live everywhere except where it matters.
  //
  // Every value below is unique to one source. That is the whole trick: the
  // first version of this test used "Player broke the truce." for the
  // diplomatic record, which also appears in her episodes, so deleting the
  // record from the briefing changed nothing and the test still passed. A test
  // that cannot fail is worse than no test, because it is counted as cover.
  const battle: BattleState = { monuments: [
    { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
    { name: "H1", id: "H1", owner: "player", troops: 7717, kind: "home" },
    { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  ] } as never;
  const cognition = { ...initialRubyCognition(), grievance: 0.61803 };
  const diplomacy = {
    turn: 9,
    deals: [],
    history: [{ turn: 8, type: "breached", summary: "Player reneged at the ford." }],
    memory: { playerHonoredDeals: 3, playerBrokeDeals: 1 },
  };
  const mind = {
    memory: { episodes: [{ turn: 7, kind: "betrayal", summary: "Player burned the eastern mill." }] },
    plan: { goal: "Retake the salt road", target: "S7", setOnTurn: 8, untilTurn: 11 },
    ledger: { entries: [{ seq: 1, turn: 6, kind: "move", summary: "Ruby marched on the quarry." }], nextSeq: 2 },
    budget: { turn: 9, used: 1 },
    voice: { spent: 2 },
    seenEvents: 4,
    player: { turns: Array.from({ length: 6 }, (_, i) => ({ turn: i + 1, took: 2, spoke: false, underTruce: false, truceEnded: false })) },
  };
  const briefing = rubyBrainBriefing(battle, cognition, diplomacy, false, undefined, mind as never);

  const carries = (what: string, unique: string) =>
    it(`shows her ${what}`, () => expect(briefing).toContain(unique));

  carries("the board", "7717");
  carries("her own state", "0.61803");
  carries("what has passed at the table", "Player reneged at the ford.");
  carries("what she remembers of this match", "Player burned the eastern mill.");
  carries("the running record, which is the only way her own moves reach her", "Ruby marched on the quarry.");
  carries("the goal she is carrying", "Retake the salt road");
  carries("the troop roster she can reason about", "Pikeman");
  carries("the building roster she can reason about", "Treasury");

  it("does not quietly shrink when a piece of state is absent", () => {
    // A briefing built with nothing must still be a briefing, not an empty
    // string that reasons over nothing.
    const bare = rubyBrainBriefing(battle, undefined, undefined, false);
    expect(bare.length).toBeGreaterThan(400);
    expect(bare).toContain("7717");
  });
});
