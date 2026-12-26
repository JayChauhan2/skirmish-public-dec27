import { describe, expect, it } from "vitest";
import { negotiateDiplomacy, proposeRubyDealFromBrain } from "../server/diplomacy-engine";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";

// The map assigns ids to homes and stations only, so a real castle arrives with
// no id at all. Every fixture that gives its castles an id hides this whole
// class of bug: `find(m => m.id === reference)` with nothing named matches the
// castle, and an optional field silently resolves to it.
const board: BattleState = { monuments: [
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 12, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 4, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 3, kind: "outpost" },
] } as never;
const fresh = () => ({ turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } });
const put = (message: string, state: unknown = fresh()) =>
  negotiateDiplomacy(board, message, state, initialRubyCognition());

describe("a lookup with nothing named finds nothing", () => {
  it("does not read an unnamed protection as a castle", () => {
    const offered = put("trade H1 for S7");
    expect(offered.reply).not.toMatch(/for Ruby to protect/i);
    expect(offered.territoryTerms).toMatchObject({ youGive: "H1", rubyGives: "S7" });
  });

  it("does not let Ruby demand tribute from ground she never named", () => {
    // `owned(undefined)` resolved to the player's castle, so an act naming no
    // source produced a demand against the castle.
    expect(proposeRubyDealFromBrain(board, fresh(), initialRubyCognition(), { act: "demand_tribute" })).toBeUndefined();
    expect(proposeRubyDealFromBrain(board, fresh(), initialRubyCognition(), { act: "demand_tribute", source: "H1" })).toBeUndefined();
  });

  it("still builds the demand when she names both parts", () => {
    const named = proposeRubyDealFromBrain(board, fresh(), initialRubyCognition(), {
      act: "demand_tribute", source: "H1", protect: "H2", troops: 2, duration: 2,
    });
    expect(named?.tributeTerms).toMatchObject({ source: "H1" });
  });

  it("never takes troops from a monument the player did not offer", () => {
    // The sealed-tribute path looked its source up the same way. A clause with
    // no source would have moved troops out of the castle.
    const offered = put("I offer 8 troops from H1 if you spare H2 for 2 turns");
    expect(offered.tributeTerms?.source).toBe("H1");
    const sealed = put(`__deal:${offered.tributeTerms!.dealId}:accept`, offered.state);
    expect(sealed.tributeTransfer?.from).toBe("H1");
  });
});
