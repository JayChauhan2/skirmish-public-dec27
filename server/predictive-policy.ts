import { afterAttack, type BattleState } from "./sovereign-engine.js";
import { rankCandidates, type Candidate } from "./ruby-candidates.js";
import { activeProtectedMonuments, readDiplomacyState } from "./diplomacy-engine.js";
import { expectedPlayerDamage, forecastPlayer, type ThreatForecast } from "./player-trajectory.js";
import { forecastCalibration, readForecastRecord } from "./forecast-record.js";

export type PredictiveCandidate = Candidate & { anticipation: number };
export type PredictiveRead = { changedRanking: boolean; forecast: ThreatForecast; candidates: PredictiveCandidate[] };
// Developer-owned policy objective: native move utility minus the predicted
// cost of the player's next response, in the native scorer's utility scale.
export const responseCostWeight = 3;

// The intervention space is Skirmish's existing legal marches. The learned
// transition estimate augments the native tactical score, never changes the
// combat rules, production rates, ownership or the player's available actions.
export const predictiveCandidates = (
  state: BattleState, cognition: unknown, diplomacy: unknown,
  blocked: boolean, events: unknown, recentActions: string[] = [], record: unknown = [], preference?: unknown,
): PredictiveRead => {
  const routes = new Map<string, Set<string>>();
  const forecast = forecastPlayer(state, events, blocked, routes, preference);
  const board = state.monuments ?? [];
  const protectedNames = new Set(activeProtectedMonuments(readDiplomacyState(diplomacy)));
  // Two things gate how much tactical utility the read is allowed to move:
  // how much has been observed, and how often the read has actually been right.
  // With nothing scored yet the calibration term is 1, so this is the same
  // policy it was before any record existed.
  const learnedWeight = forecast.readiness === "tracking"
    ? Math.min(1, forecast.attacks / 8) * forecastCalibration(readForecastRecord(record))
    : 0;
  const before = learnedWeight ? expectedPlayerDamage(board, forecast, routes) : 0;
  // Record the strongest unadjusted legal move before the shortlist is pruned.
  let nativeBest = -Infinity;
  const adjustments = new Map<Candidate, number>();
  const candidates = rankCandidates(state, cognition, blocked, recentActions, candidate => {
    if (!learnedWeight || (candidate.kind === "attack" && protectedNames.has(candidate.to))) return 0;
    nativeBest = Math.max(nativeBest, candidate.utility);
    const after = candidate.kind === "attack"
      ? afterAttack(board, "ruby", candidate.from, candidate.to, candidate.amount, state)
      : board.map(m => ({ ...m, troops: m.troops + (m.name === candidate.to ? candidate.amount : m.name === candidate.from ? -candidate.amount : 0) }));
    const anticipation = learnedWeight * (before - expectedPlayerDamage(after, forecast, routes));
    adjustments.set(candidate, anticipation);
    return anticipation * responseCostWeight;
  })
    .filter(candidate => {
      const target = board.find(m => m.name === candidate.to);
      return target && (target.owner === "ruby" || !protectedNames.has(target.name));
    }).map(candidate => ({ ...candidate, anticipation: adjustments.get(candidate) ?? 0 }));
  const first = candidates[0];
  // Equal scores do not establish that learning changed the choice.
  const changedRanking = !!first && first.utility - first.anticipation * responseCostWeight < nativeBest - 1e-8;
  return { forecast, candidates, changedRanking };
};
