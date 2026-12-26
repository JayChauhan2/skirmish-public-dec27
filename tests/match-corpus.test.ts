import { describe, expect, it } from "vitest";
import { applyHeadlessMarch } from "../server/headless-match";
import {
  buildMatchCorpus,
  corpusFromMatch,
  rubyCorpusExamples,
} from "../server/match-corpus";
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
    troops: 5,
  },
  {
    name: "R-A",
    displayName: "A",
    owner: "ruby",
    origin: "ruby",
    kind: "outpost",
    troops: 2,
  },
  {
    name: "R-B",
    displayName: "B",
    owner: "ruby",
    origin: "ruby",
    kind: "outpost",
    troops: 4,
  },
];

describe("match training corpus", () => {
  it("extracts before/action/after examples from a saved match", () => {
    let board = opening();
    let file = openMatchTrajectory({
      matchId: "corpus-1",
      opponent: "Empress Ruby",
      opening: board,
      startedAt: 1,
    });

    const player = applyHeadlessMarch(board, {
      actor: "player",
      from: "P-A",
      to: "R-A",
      amount: 3,
    });
    board = player.board;
    file = appendMatchOrder(file, {
      atMs: 1_000,
      actor: "player",
      typed: "send 3 from my A to her A",
      from: "P-A",
      to: "R-A",
      amount: 3,
      captured: true,
      board,
    });

    const ruby = applyHeadlessMarch(board, {
      actor: "ruby",
      from: "R-B",
      to: "R-A",
      amount: 2,
    });
    // R-A may already be player-owned; reinforce/attack depending on ownership.
    board = ruby.ok ? ruby.board : board;
    if (ruby.ok) {
      file = appendMatchOrder(file, {
        atMs: 2_000,
        actor: "ruby",
        from: "R-B",
        to: "R-A",
        amount: 2,
        captured: ruby.captured,
        board,
      });
    }

    file = closeMatchTrajectory(file, {
      result: "unknown",
      closing: board,
      endedAt: 3,
    });

    const examples = corpusFromMatch(file);
    expect(examples.length).toBeGreaterThanOrEqual(1);
    expect(examples[0]).toMatchObject({
      matchId: "corpus-1",
      actor: "player",
      action: { from: "P-A", to: "R-A", amount: 3 },
    });
    expect(examples[0]?.before.find((row) => row.name === "P-A")?.troops).toBe(5);
    expect(examples[0]?.after.find((row) => row.name === "P-A")?.troops).toBe(2);

    const corpus = buildMatchCorpus([file]);
    expect(corpus.version).toBe(1);
    expect(corpus.matches).toBe(1);
    expect(corpus.exampleCount).toBe(examples.length);
    expect(rubyCorpusExamples(corpus).every((row) => row.actor === "ruby")).toBe(
      true,
    );
  });
});
