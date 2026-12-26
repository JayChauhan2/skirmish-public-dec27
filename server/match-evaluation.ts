/**
 * Score saved match JSON files. No browser. Used to measure win rate, length,
 * strategy diversity, and how often Ruby's attack forecast would have been right.
 */

import { forecastAccuracy, openForecast, resolveForecast, type ForecastAttempt } from "./forecast-record.js";
import { replayMatchTrajectory } from "./headless-match.js";
import {
  readMatchTrajectoryFile,
  type MatchMonumentRow,
  type MatchOrderEvent,
  type MatchTrajectoryFile,
} from "./match-trajectory.js";
import { forecastPlayer, type MarchEvent } from "./player-trajectory.js";

export type MatchEvaluation = {
  matchId: string;
  opponent: string;
  result: MatchTrajectoryFile["result"];
  /** True when headless replay matched the recorded boards. */
  replayOk: boolean;
  /** Player orders in the file. */
  playerOrders: number;
  /** Ruby orders in the file. */
  rubyOrders: number;
  /** Wall-clock span from first to last event, in seconds. */
  durationSeconds: number;
  /** Distinct player attack targets. */
  playerAttackTargets: number;
  /** Share of player marches that were attacks. */
  playerAttackShare: number;
  /** Distinct from→to pairs Ruby used. */
  rubyRouteDiversity: number;
  /** Share of Ruby marches that captured. */
  rubyCaptureRate: number;
  /** Forecast attempts reconstructed by replaying player attacks in order. */
  forecast: { scored: number; hits: number; rate: number };
};

export type MatchEvaluationSummary = {
  matches: number;
  wins: number;
  losses: number;
  retreats: number;
  unknown: number;
  winRate: number;
  avgPlayerOrders: number;
  avgDurationSeconds: number;
  avgPlayerAttackShare: number;
  avgRubyRouteDiversity: number;
  avgRubyCaptureRate: number;
  forecast: { scored: number; hits: number; rate: number };
  evaluations: MatchEvaluation[];
};

const kindOf = (row: MatchMonumentRow | undefined) => {
  const kind = row?.kind;
  return kind === "home" || kind === "outpost" || kind === "castle"
    ? kind
    : "outpost";
};

const findRow = (board: MatchMonumentRow[], name: string) =>
  board.find((row) => row.name === name);

const playerMarchEvent = (
  event: MatchOrderEvent,
  boardBefore: MatchMonumentRow[],
): MarchEvent | undefined => {
  if (event.actor !== "player" || !event.to) return undefined;
  const target = findRow(boardBefore, event.to);
  if (!target) return undefined;
  const reinforce = target.owner === "player" || event.reinforce === true;
  const amount = Math.max(1, Math.floor(Number(event.amount) || 1));
  const source = event.from ? findRow(boardBefore, event.from) : undefined;
  const capacity = Math.max(1, source?.troops ?? amount);
  return {
    seq: event.seq,
    kind: reinforce ? "reinforce" : "attack",
    target: event.to,
    targetKind: kindOf(target),
    commitment: Math.min(1, amount / capacity),
    resistance: Math.min(1, target.troops / Math.max(1, amount + target.troops)),
  };
};

/** Reconstruct forecast hit rate by walking player attacks in file order. */
export const scoreMatchForecast = (file: MatchTrajectoryFile) => {
  let board = file.opening.map((row) => ({ ...row }));
  let events: MarchEvent[] = [];
  let record: ForecastAttempt[] = [];
  let open: ReturnType<typeof openForecast> | undefined;

  for (const event of file.events) {
    if (event.actor === "player") {
      const forecast = forecastPlayer(
        { monuments: board },
        events,
        false,
      );
      open = openForecast(forecast);
      const march = playerMarchEvent(event, board);
      if (march) {
        record = resolveForecast(record, open, march);
        events = [...events, march].slice(-32);
      }
    }
    if (Array.isArray(event.board) && event.board.length) {
      board = event.board.map((row) => ({ ...row }));
    }
  }
  return forecastAccuracy(record);
};

export const evaluateMatch = (file: MatchTrajectoryFile): MatchEvaluation => {
  const replay = replayMatchTrajectory(file);
  const playerEvents = file.events.filter((event) => event.actor === "player");
  const rubyEvents = file.events.filter((event) => event.actor === "ruby");
  const playerAttacks = playerEvents.filter((event) => {
    if (!event.to) return false;
    if (event.reinforce) return false;
    const before =
      file.events.find((row) => row.seq === event.seq - 1)?.board ??
      file.opening;
    const target = findRow(before, event.to);
    return target ? target.owner === "ruby" : true;
  });
  const playerTargets = new Set(
    playerAttacks.map((event) => event.to).filter(Boolean) as string[],
  );
  const rubyRoutes = new Set(
    rubyEvents
      .filter((event) => event.from && event.to)
      .map((event) => `${event.from}->${event.to}`),
  );
  const rubyCaptures = rubyEvents.filter((event) => event.captured).length;
  const firstAt = file.events[0]?.atMs ?? 0;
  const lastAt = file.events[file.events.length - 1]?.atMs ?? firstAt;
  const forecast = scoreMatchForecast(file);

  return {
    matchId: file.matchId,
    opponent: file.opponent,
    result: file.result,
    replayOk: replay.matchedFile && replay.ok,
    playerOrders: playerEvents.length,
    rubyOrders: rubyEvents.length,
    durationSeconds: Math.max(0, (lastAt - firstAt) / 1000),
    playerAttackTargets: playerTargets.size,
    playerAttackShare: playerEvents.length
      ? playerAttacks.length / playerEvents.length
      : 0,
    rubyRouteDiversity: rubyRoutes.size,
    rubyCaptureRate: rubyEvents.length ? rubyCaptures / rubyEvents.length : 0,
    forecast,
  };
};

export const evaluateMatchJson = (raw: unknown): MatchEvaluation | undefined => {
  const file = readMatchTrajectoryFile(raw);
  if (!file) return undefined;
  return evaluateMatch(file);
};

export const summarizeMatchEvaluations = (
  evaluations: MatchEvaluation[],
): MatchEvaluationSummary => {
  const wins = evaluations.filter((row) => row.result === "victory").length;
  const losses = evaluations.filter((row) => row.result === "defeat").length;
  const retreats = evaluations.filter((row) => row.result === "retreat").length;
  const unknown = evaluations.filter(
    (row) => !row.result || row.result === "unknown",
  ).length;
  const decided = wins + losses;
  const forecastScored = evaluations.reduce(
    (sum, row) => sum + row.forecast.scored,
    0,
  );
  const forecastHits = evaluations.reduce(
    (sum, row) => sum + row.forecast.hits,
    0,
  );
  const n = evaluations.length || 1;
  return {
    matches: evaluations.length,
    wins,
    losses,
    retreats,
    unknown,
    winRate: decided ? wins / decided : 0,
    avgPlayerOrders:
      evaluations.reduce((sum, row) => sum + row.playerOrders, 0) / n,
    avgDurationSeconds:
      evaluations.reduce((sum, row) => sum + row.durationSeconds, 0) / n,
    avgPlayerAttackShare:
      evaluations.reduce((sum, row) => sum + row.playerAttackShare, 0) / n,
    avgRubyRouteDiversity:
      evaluations.reduce((sum, row) => sum + row.rubyRouteDiversity, 0) / n,
    avgRubyCaptureRate:
      evaluations.reduce((sum, row) => sum + row.rubyCaptureRate, 0) / n,
    forecast: {
      scored: forecastScored,
      hits: forecastHits,
      rate: forecastScored ? forecastHits / forecastScored : 0,
    },
    evaluations,
  };
};

export const evaluateMatchFiles = (
  files: MatchTrajectoryFile[],
): MatchEvaluationSummary =>
  summarizeMatchEvaluations(files.map((file) => evaluateMatch(file)));
