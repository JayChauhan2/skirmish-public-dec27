import { describe, expect, it } from "vitest";
import {
  guessInterventionConsequence,
  rankInterventionConsequences,
} from "../server/intervention-consequence";

const board = [
  {
    name: "R-A",
    displayName: "A",
    owner: "ruby" as const,
    kind: "outpost",
    troops: 2,
    attackCount: 3,
  },
  {
    name: "R-Castle",
    displayName: "Palace",
    owner: "ruby" as const,
    kind: "castle",
    troops: 8,
  },
  {
    name: "P-A",
    displayName: "A",
    owner: "player" as const,
    kind: "outpost",
    troops: 5,
  },
];

describe("intervention consequence guess", () => {
  it("scores reinforce above a bargain when troops can move in", () => {
    const ranked = rankInterventionConsequences(board, [
      { id: "territorial_bargain", monument: "R-A" },
      { id: "reinforce_station", monument: "R-A", amount: 3 },
    ]);
    expect(ranked[0]?.id).toBe("reinforce_station");
    expect(ranked[0]?.likely.garrisonDelta).toBe(3);
    expect(ranked[0]?.summary.toLowerCase()).toContain("reinforcing");
  });

  it("predicts a likely capture when attackers outnumber the garrison", () => {
    const guess = guessInterventionConsequence(board, {
      id: "attack",
      monument: "P-A",
      amount: 7,
    });
    expect(guess.likely.likelyCapture).toBe(true);
    expect(guess.score).toBeGreaterThan(0);
  });

  it("says a bargain buys time without adding garrison", () => {
    const guess = guessInterventionConsequence(board, {
      id: "territorial_bargain",
      monument: "R-A",
    });
    expect(guess.likely.buysTime).toBe(true);
    expect(guess.likely.garrisonDelta).toBe(0);
  });
});
