import { describe, expect, it } from "vitest";
import { neighbors } from "../server/conquest-map";
import {
  choosePatternIntervention,
  countPatternUses,
  patternActionTag,
} from "../server/pattern-intervention";

const threatenedId = neighbors("R-Castle")[0]!;

const board = {
  monuments: [
    {
      name: threatenedId,
      id: threatenedId,
      displayName: threatenedId.replace(/^N-/, ""),
      owner: "ruby" as const,
      kind: "node",
      troops: 2,
      attackCount: 3,
    },
    {
      name: "R-Castle",
      id: "R-Castle",
      displayName: "Palace",
      owner: "ruby" as const,
      kind: "castle",
      troops: 8,
    },
    {
      name: "N-B",
      id: "N-B",
      displayName: "B",
      owner: "player" as const,
      kind: "node",
      troops: 4,
    },
  ],
};

describe("pattern intervention", () => {
  it("reinforces a repeatedly attacked node from an adjacent donor", () => {
    const chosen = choosePatternIntervention(board, []);
    expect(chosen?.id).toBe("reinforce_station");
    if (chosen?.id !== "reinforce_station") return;
    expect(chosen.move).toMatchObject({
      action: "move_troops",
      from: "R-Castle",
      to: threatenedId,
    });
    expect(chosen.move.amount).toBeGreaterThanOrEqual(1);
    expect(countPatternUses([], "reinforce_station", threatenedId)).toBe(0);
    expect(patternActionTag(chosen).startsWith("p:rf:")).toBe(true);
  });

  it("falls back to a bargain cue when reinforce cannot fire again", () => {
    const uses = [
      patternActionTag({
        id: "reinforce_station",
        monument: threatenedId,
        attackHits: 3,
        move: {
          action: "move_troops",
          from: "R-Castle",
          to: threatenedId,
          amount: 2,
          reason: "test",
        },
        reason: "test",
      }),
      patternActionTag({
        id: "reinforce_station",
        monument: threatenedId,
        attackHits: 3,
        move: {
          action: "move_troops",
          from: "R-Castle",
          to: threatenedId,
          amount: 2,
          reason: "test",
        },
        reason: "test",
      }),
      patternActionTag({
        id: "reinforce_station",
        monument: threatenedId,
        attackHits: 3,
        move: {
          action: "move_troops",
          from: "R-Castle",
          to: threatenedId,
          amount: 2,
          reason: "test",
        },
        reason: "test",
      }),
    ];
    const chosen = choosePatternIntervention(
      {
        monuments: board.monuments.map((row) =>
          row.name === threatenedId ? { ...row, attackCount: 4 } : row,
        ),
      },
      uses,
    );
    expect(chosen?.id).toBe("territorial_bargain");
    expect(chosen?.monument).toBe(threatenedId);
  });

  it("does nothing before the catalogue attack threshold", () => {
    const chosen = choosePatternIntervention(
      {
        monuments: board.monuments.map((row) =>
          row.name === threatenedId ? { ...row, attackCount: 1 } : row,
        ),
      },
      [],
    );
    expect(chosen).toBeUndefined();
  });
});
