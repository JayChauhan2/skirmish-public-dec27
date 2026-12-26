import { describe, expect, it } from "vitest";
import { interpretDiplomacy } from "../server/diplomacy-engine";
import type { BattleState } from "../server/sovereign-engine";

const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", id: "R1", owner: "ruby", troops: 8, kind: "castle" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 3, kind: "home" },
  { name: "Your Castle", id: "C1", owner: "player", troops: 8, kind: "castle" },
] } as never;
const read = (message: string) => interpretDiplomacy(message, board);

describe("asking for a pause, said the many ways players say it", () => {
  for (const message of [
    "can we stop fighting",
    "let's have peace for a while",
    "hold your fire",
    "I want a ceasefire",
    "no attacks for 2 turns",
    "back off",
  ])
    it(`hears "${message}"`, () => expect(read(message).type).toBe("truce"));

  it("takes the number of turns from the sentence", () => {
    expect(read("stop attacking me for 3 turns")).toMatchObject({ type: "truce", duration: 3 });
    expect(read("lay down arms for 2 rounds")).toMatchObject({ type: "truce", duration: 2 });
  });
});

describe("conceding the battle", () => {
  for (const message of ["I surrender", "I yield", "I give up", "I concede the battle", "we surrender", "you win"])
    it(`hears "${message}"`, () => expect(read(message).type).toBe("surrender"));

  // Surrender ends the match, so it has to be meant. These are the ones that
  // would have ended it on a player who said the opposite.
  for (const message of [
    "I will never surrender",
    "I'm not giving up",
    "you win nothing",
    "you will never win this",
    "give up? never",
    "surrender is for cowards",
  ])
    it(`refuses to end the match on "${message}"`, () =>
      expect(read(message).type).not.toBe("surrender"));
});

describe("troops named makes it tribute, whatever else is said", () => {
  it("does not let a peace word swallow the troops", () => {
    // "5 troops from H1 buys H2 two turns of peace" matched the word "peace"
    // and came back a plain truce with the five troops silently gone.
    const reading = read("5 troops from H1 buys H2 two turns of peace");
    expect(reading.type).not.toBe("truce");
    expect(reading).toMatchObject({ troops: 5, source: "H1" });
  });

  it("hears an offer without a formal verb", () => {
    expect(read("here, have 3 soldiers from H1, just spare H2 for 2 turns")).toMatchObject({
      type: "tribute", troops: 3, source: "H1", requestedSpare: "H2", duration: 2,
    });
  });

  it("asks for what is missing rather than guessing at it", () => {
    // The third outcome the plan allows: a question, when the reading is short.
    expect(read("5 troops from H1 buys H2 two turns of peace").type).toBe("tribute_clarify");
  });
});

describe("a question is not an offer", () => {
  // Widening the tribute verbs to catch "here, have 3 soldiers from H1" also
  // caught "how many troops do you have", which is a question about the board.
  for (const message of [
    "how many troops do you have",
    "what will you give me for H1?",
    "can I have S7?",
    "do you want a truce?",
  ])
    it(`does not read terms out of "${message}"`, () => {
      expect(["tribute", "tribute_clarify", "territory"]).not.toContain(read(message).type);
    });
});

describe("saying no", () => {
  it("hears a bare refusal", () => {
    for (const message of ["no", "nope", "forget it", "not a chance", "no deal"])
      expect(read(message).type).toBe("withdraw");
  });

  it("does not mistake 'no attacks' for a refusal", () => {
    expect(read("no attacks for 2 turns").type).toBe("truce");
  });
});
