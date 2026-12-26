import { describe, expect, it } from "vitest";
import {
  activeProtectedMonuments,
  breachPromise,
  interpretDiplomacy,
  negotiateDiplomacy,
  playerPromisedMonuments,
  rangedAttackBlocked,
} from "../server/diplomacy-engine";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";

// Castles carry no `id`, exactly as the map builds them. A lookup that does not
// check its reference exists first matches one of these and refuses something
// nobody asked for; a fixture that gives them ids never notices.
const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  { name: "H7", id: "H7", owner: "ruby", troops: 3, kind: "home" },
  { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
] } as never;
const fresh = () => ({ turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } });
const say = (message: string, state: unknown = fresh(), cognition: unknown = initialRubyCognition()) =>
  negotiateDiplomacy(board, message, state, cognition);

// Say it, then seal it: a pledge only binds once she has taken it.
const sworn = (message = "I won't attack S7 for 3 turns", cognition: unknown = initialRubyCognition()) => {
  const offered = say(message, fresh(), cognition);
  const terms = offered.territoryTerms;
  if (!terms) throw new Error(`no terms from ${JSON.stringify(message)}: ${offered.reply}`);
  return { terms, ...say(`__deal:${terms.dealId}:accept`, offered.state, offered.cognition) };
};

describe("hearing a promise however it is phrased", () => {
  // None of these carry a verb of giving, so the land branch never sees them.
  const samePledge = [
    "I won't attack S7",
    "I will not touch S7",
    "we shall not strike S7",
    "I promise not to attack S7",
    "I vow not to raid S7",
    "I'll leave S7 alone",
  ];

  it("reads every one as swearing off the same ground", () => {
    for (const message of samePledge)
      expect(interpretDiplomacy(message, board)).toMatchObject({ type: "territory", promised: "S7" });
  });

  it("hears how long the promise runs", () => {
    expect(interpretDiplomacy("I won't attack S7 for 3 turns", board)).toMatchObject({ promised: "S7", duration: 3 });
  });

  it("hears a promise offered in exchange for ground", () => {
    expect(interpretDiplomacy("I promise not to attack S7 if you give me H7", board)).toMatchObject({
      promised: "S7", requested: "H7",
    });
  });

  it("still reads an exchange as an exchange", () => {
    // The pledge branch runs first, so this is where it would swallow one.
    expect(interpretDiplomacy("swap H1 for S7", board)).toMatchObject({ offered: "H1", requested: "S7" });
  });
});

describe("what she will take a promise about", () => {
  it("refuses a promise about ground the player already holds", () => {
    // Swearing off your own home costs nothing and concedes nothing.
    const answer = say("I won't attack H1");
    expect(answer.territoryTerms).toBeUndefined();
    expect(answer.reply).not.toMatch(/H1 is spared/);
  });

  it("refuses a promise about a place that is not on the field", () => {
    expect(say("I won't attack S99").territoryTerms).toBeUndefined();
  });

  it("names terms when the promise is about her ground", () => {
    expect(sworn().terms).toMatchObject({ youSpare: "S7", duration: 3, openedBy: "player" });
  });

  it("asks nothing of the player's ground for a promise alone", () => {
    expect(sworn().terms.youGive).toBeUndefined();
  });
});

describe("a sealed promise", () => {
  it("blocks only the promisor's volleys and hostile spells at the named site", () => {
    const { state } = sworn();
    expect(rangedAttackBlocked(state, "player", "S7")).toBe(true);
    expect(rangedAttackBlocked(state, "ruby", "S7")).toBe(false);
    expect(rangedAttackBlocked(state, "player", "H7")).toBe(false);
  });

  it("stands as the player's, and binds nothing of hers", () => {
    const { state } = sworn();
    expect(playerPromisedMonuments(state)).toEqual(["S7"]);
    // Her own move validator reads `activeProtectedMonuments`. If a promise the
    // player made appeared there, she would refuse to reinforce her own outpost.
    expect(activeProtectedMonuments(state)).not.toContain("S7");
  });

  it("can be traded for ground of hers", () => {
    const { state } = sworn("I promise not to attack S7 if you give me H7");
    expect(playerPromisedMonuments(state)).toEqual(["S7"]);
  });
});

describe("breaking it", () => {
  it("costs the same as any other broken word, and permanently", () => {
    const kept = sworn();
    const broken = breachPromise(kept.state, "S7", kept.cognition);
    expect(broken.cognition.trustCeiling).toBeLessThan(kept.cognition.trustCeiling);
    expect(broken.state.memory.playerBrokeDeals).toBe(1);
    expect(broken.events[0]).toMatchObject({ type: "breached" });
    expect(broken.events[0].summary).toContain("S7");
  });

  it("releases the ground, so it cannot be broken twice", () => {
    const kept = sworn();
    const once = breachPromise(kept.state, "S7", kept.cognition);
    expect(playerPromisedMonuments(once.state)).toEqual([]);
    const twice = breachPromise(once.state, "S7", once.cognition);
    expect(twice.events).toEqual([]);
    expect(twice.cognition.trustCeiling).toBe(once.cognition.trustCeiling);
  });

  it("does nothing when nothing was promised about that ground", () => {
    const kept = sworn();
    const other = breachPromise(kept.state, "H7", kept.cognition);
    expect(other.events).toEqual([]);
    expect(playerPromisedMonuments(other.state)).toEqual(["S7"]);
  });

  it("survives state that is not state", () => {
    expect(breachPromise(null, "S7", undefined).events).toEqual([]);
  });
});

describe("the record of it", () => {
  it("does not credit Ruby with the offer the player made", () => {
    // She names the terms and holds them until they are sealed, which is why
    // the deal is `proposedBy: "ruby"` — but the pledge was the player's idea.
    const { state } = sworn();
    expect(state.history.map(entry => entry.summary)).toEqual([
      "Player swore off S7 for 3 turns.",
      "Player accepted their own 3-turn offer.",
    ]);
  });
});
