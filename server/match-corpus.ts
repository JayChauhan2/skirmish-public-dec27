/**
 * Build a training corpus from saved match JSON.
 * Each example is the board before an order, the order itself, and the board after.
 * Later learned policies can train on these trajectories instead of live DeepSeek calls.
 */

import {
  readMatchTrajectoryFile,
  type MatchMonumentRow,
  type MatchOrderEvent,
  type MatchTrajectoryFile,
} from "./match-trajectory.js";

export type MatchCorpusExample = {
  matchId: string;
  seq: number;
  actor: "player" | "ruby";
  before: MatchMonumentRow[];
  action: {
    from?: string;
    to?: string;
    amount?: number;
    reinforce?: boolean;
    typed?: string;
  };
  after: MatchMonumentRow[];
  captured: boolean;
  result?: MatchTrajectoryFile["result"];
};

export type MatchCorpus = {
  version: 1;
  builtAt: string;
  exampleCount: number;
  matches: number;
  examples: MatchCorpusExample[];
};

const cloneBoard = (board: MatchMonumentRow[]) => board.map((row) => ({ ...row }));

const actionFromEvent = (event: MatchOrderEvent) => ({
  ...(event.from ? { from: event.from } : {}),
  ...(event.to ? { to: event.to } : {}),
  ...(typeof event.amount === "number" ? { amount: event.amount } : {}),
  ...(event.reinforce ? { reinforce: true } : {}),
  ...(event.typed ? { typed: event.typed } : {}),
});

/** Turn one saved match into ordered before/action/after examples. */
export const corpusFromMatch = (file: MatchTrajectoryFile): MatchCorpusExample[] => {
  let before = cloneBoard(file.opening);
  return file.events.map((event) => {
    const after = cloneBoard(event.board);
    const example: MatchCorpusExample = {
      matchId: file.matchId,
      seq: event.seq,
      actor: event.actor,
      before,
      action: actionFromEvent(event),
      after,
      captured: Boolean(event.captured),
      ...(file.result ? { result: file.result } : {}),
    };
    before = after;
    return example;
  });
};

export const corpusFromMatchJson = (
  raw: unknown,
): MatchCorpusExample[] | undefined => {
  const file = readMatchTrajectoryFile(raw);
  if (!file) return undefined;
  return corpusFromMatch(file);
};

export const buildMatchCorpus = (files: MatchTrajectoryFile[]): MatchCorpus => {
  const examples = files.flatMap((file) => corpusFromMatch(file));
  return {
    version: 1,
    builtAt: new Date().toISOString(),
    exampleCount: examples.length,
    matches: files.length,
    examples,
  };
};

/** Ruby-only rows — the set a learned Ruby policy would train on first. */
export const rubyCorpusExamples = (corpus: MatchCorpus) =>
  corpus.examples.filter((example) => example.actor === "ruby");
