import { describe, expect, it } from "vitest";
import { applyHeadlessMarch } from "../server/headless-match";
import {
  evaluateMatch,
  evaluateMatchFiles,
} from "../server/match-evaluation";
import {
  appendMatchOrder,
  closeMatchTrajectory,
  openMatchTrajectory,
  type MatchMonumentRow,
} from "../server/match-trajectory";

const opening = (): MatchMonumentRow[] => [
  {
    name: "P-A",
    displayName: "A",
    owner: "player",
    origin: "player",
    kind: "outpost",
    troops: 12,
  },
  {
    name: "R-A",
    displayName: "A",
    owner: "ruby",
    origin: "ruby",
    kind: "outpost",
    troops: 1,
  },
  {
    name: "R-B",
    displayName: "B",
    owner: "ruby",
    origin: "ruby",
    kind: "outpost",
    troops: 1,
  },
  {
    name: "R-C",
    displayName: "C",
    owner: "ruby",
    origin: "ruby",
    kind: "outpost",
    troops: 1,
  },
  {
    name: "R-D",
    displayName: "D",
    owner: "ruby",
    origin: "ruby",
    kind: "outpost",
    troops: 1,
  },
];

describe("match evaluation harness", () => {
  it("scores win rate, length, diversity, and reconstructed forecast hits", () => {
    let board = opening();
    let file = openMatchTrajectory({
      matchId: "eval-1",
      opponent: "Empress Ruby",
      opening: board,
      startedAt: 1,
    });

    const strikes = [
      { to: "R-A", atMs: 1_000 },
      { to: "R-B", atMs: 2_000 },
      { to: "R-C", atMs: 3_000 },
      { to: "R-D", atMs: 4_000 },
    ] as const;
    for (const strike of strikes) {
      const applied = applyHeadlessMarch(board, {
        actor: "player",
        from: "P-A",
        to: strike.to,
        amount: 2,
      });
      expect(applied.ok).toBe(true);
      board = applied.board;
      file = appendMatchOrder(file, {
        atMs: strike.atMs,
        actor: "player",
        from: "P-A",
        to: strike.to,
        amount: 2,
        captured: applied.captured,
        board,
      });
    }

    file = closeMatchTrajectory(file, {
      result: "victory",
      closing: board,
      endedAt: 5,
    });

    const evaluation = evaluateMatch(file);
    expect(evaluation.replayOk).toBe(true);
    expect(evaluation.result).toBe("victory");
    expect(evaluation.playerOrders).toBe(4);
    expect(evaluation.playerAttackTargets).toBe(4);
    expect(evaluation.durationSeconds).toBe(3);
    // Forecast only opens once the trajectory is tracking (3+ attacks).
    expect(evaluation.forecast.scored).toBeGreaterThanOrEqual(1);

    const summary = evaluateMatchFiles([file, file]);
    expect(summary.matches).toBe(2);
    expect(summary.wins).toBe(2);
    expect(summary.winRate).toBe(1);
  });
});
