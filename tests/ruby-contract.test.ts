import { describe, expect, it } from "vitest";
import {
  buildRubyObservation,
  listRubyActionSpace,
  listRubyLegalActions,
} from "../server/ruby-contract";

const board = {
  monuments: [
    {
      name: "R-A",
      displayName: "A",
      owner: "ruby" as const,
      origin: "ruby" as const,
      kind: "outpost",
      troops: 5,
    },
    {
      name: "P-A",
      displayName: "A",
      owner: "player" as const,
      origin: "player" as const,
      kind: "outpost",
      troops: 3,
    },
    {
      name: "R-Castle",
      displayName: "Palace",
      owner: "ruby" as const,
      origin: "ruby" as const,
      kind: "castle",
      troops: 4,
    },
  ],
  playerTurnsLeft: 12,
};

describe("ruby observation and action contract", () => {
  it("names only visible board facts Ruby is allowed to see", () => {
    const observation = buildRubyObservation({
      state: {
        ...board,
        monuments: board.monuments.map((row) =>
          row.name === "R-A" ? { ...row, attackCount: 3, heldCount: 2 } : row,
        ),
      },
      cognition: { aggression: 0.97 },
      diplomacy: {},
      attacksBlocked: false,
    });
    expect(observation.monuments.map((row) => row.name).sort()).toEqual([
      "P-A",
      "R-A",
      "R-Castle",
    ]);
    expect(observation.monuments.find((row) => row.name === "R-A")).toMatchObject({
      attackCount: 3,
      heldCount: 2,
    });
    expect(observation.playerTurnsLeft).toBe(12);
    expect(observation.attacksBlocked).toBe(false);
    expect(observation.cognition.aggression).toBeCloseTo(0.97);
  });

  it("lists legal marches, wait, conjures, and diplomatic acts", () => {
    const space = listRubyActionSpace({
      state: board,
      cognition: { aggression: 0.97 },
      attacksBlocked: false,
    });
    expect(space.wait).toBe(true);
    expect(space.diplomaticActs).toContain("propose_truce");
    expect(space.marches.some((march) => march.kind === "attack")).toBe(true);
    const actions = listRubyLegalActions(space);
    expect(actions.some((action) => action.kind === "wait")).toBe(true);
    expect(actions.some((action) => action.kind === "move_troops")).toBe(true);
  });

  it("blocks attack marches while a truce is active", () => {
    const space = listRubyActionSpace({
      state: board,
      cognition: {},
      attacksBlocked: true,
    });
    expect(space.marches.every((march) => march.kind === "reinforce")).toBe(
      true,
    );
    expect(space.conjures).toEqual([]);
  });
});
