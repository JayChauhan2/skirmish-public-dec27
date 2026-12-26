import { describe, expect, it } from "vitest";
import { advanceDiplomacyTurn, readDiplomacyState } from "../server/diplomacy-engine";

const state = {
  turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
  effects: [{ kind: "burn", at: "S7", amount: 2, endsAfterTurn: 5, by: "player" }],
};

describe("conjured ongoing effects", () => {
  it("round-trips a legal burn through the untrusted state boundary", () => {
    expect(readDiplomacyState(state).effects).toEqual(state.effects);
  });

  it("ticks burn on each remaining turn then removes it", () => {
    const first = advanceDiplomacyTurn(state);
    expect(first.effectsDue).toEqual(state.effects);
    const last = advanceDiplomacyTurn(first.state);
    expect(last.effectsDue).toEqual(state.effects);
    const gone = advanceDiplomacyTurn(last.state);
    expect(gone.effectsDue).toBeUndefined();
    expect(gone.state.effects).toEqual([]);
  });

  it("drops malformed effects instead of trusting browser storage", () => {
    expect(readDiplomacyState({ ...state, effects: [{ kind: "burn", at: "", amount: 999 }] }).effects)
      .toBeUndefined();
  });
});
