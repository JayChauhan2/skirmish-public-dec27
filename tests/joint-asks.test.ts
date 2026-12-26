import { describe, expect, it } from "vitest";
import { droppedHalf, interpretDiplomacy, negotiateDiplomacy } from "../server/diplomacy-engine";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";

const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 6, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 14, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 12, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 5, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 2, kind: "outpost" },
] } as never;
const fresh = () => ({ turn: 4, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } });
const say = (message: string) => negotiateDiplomacy(board, message, fresh(), initialRubyCognition());
const sealable = (message: string) => {
  const answer = say(message);
  return !!(answer.territoryTerms ?? answer.tributeTerms ?? answer.truceTerms ?? answer.surrenderTerms);
};

describe("two asks in one message", () => {
  // `interpretDiplomacy` returns exactly one intent, which is right — a deal is
  // one thing. What was wrong is that the half which lost vanished in silence,
  // and she committed to the half that won. "I offer H1 for S7 and a truce for
  // 2 turns" was answered "I will grant 2 turns of peace": the player offered
  // to hand over a home and got a pause, with nothing saying the exchange had
  // not been heard.
  const both = [
    "truce for 2 turns and give me S7",
    "I offer H1 for S7 and a truce for 2 turns",
    "truce for 2 turns and I'll pay you 3 troops from H1",
    "give me S7 and a ceasefire for 2 turns",
  ];

  it("commits to neither half", () => {
    for (const message of both)
      expect({ message, sealed: sealable(message) }).toEqual({ message, sealed: false });
  });

  it("names what it heard second rather than saying nothing", () => {
    for (const message of both) {
      const reply = say(message).reply;
      expect(reply).toMatch(/one at a time/i);
      expect(reply.length).toBeGreaterThan(30);
    }
  });

  it("names the ground when the ground is what was dropped", () => {
    expect(say("truce for 2 turns and give me S7").reply).toContain("S7");
  });

  it("names the truce when the truce is what was dropped", () => {
    expect(say("I offer 3 troops from H1 for a truce and to protect H2 for 2 turns").reply).toMatch(/truce/i);
  });
});

describe("what it must not touch", () => {
  // These are single deals that happen to have two parts, all with a handler
  // that builds both. Firing on them would break working negotiation.
  const compound = [
    "truce for 2 turns",
    "truce for 2 turns and you can hold 3 troops from H1 as collateral",
    "I offer 3 troops from H1 if you protect H2 for 2 turns",
    "I offer H1 in exchange for S7",
    "I will not attack S7 for 2 turns",
    "I will not attack S7 for 2 turns if you give me H2",
    "I offer 2 troops a turn from H1 for 3 turns if you protect H2",
  ];

  it("still seals every one of them", () => {
    for (const message of compound)
      expect({ message, sealed: sealable(message) }).toEqual({ message, sealed: true });
  });

  it("reports nothing dropped for any of them", () => {
    for (const message of compound)
      expect({ message, dropped: droppedHalf(message, interpretDiplomacy(message, board), board) })
        .toEqual({ message, dropped: undefined });
  });

  it("leaves a plain truce alone even when it uses the word offer", () => {
    expect(sealable("I offer a truce for 2 turns")).toBe(true);
  });
});
