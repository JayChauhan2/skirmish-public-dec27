/**
 * Compact consequence guess for catalogue interventions.
 *
 * PDF plan: start with a structured transition predictor over game variables,
 * not a trained world model. This answers "if she reinforces / bargains /
 * attacks, what is likely to change next" — separate from guessing the
 * player's next move.
 */

import type { InterventionId } from "./intervention-catalogue.js";
import type { MatchMonumentRow } from "./match-trajectory.js";
import type { Monument } from "./sovereign-engine.js";

export type ConsequenceBoard = ReadonlyArray<
  Pick<Monument, "name" | "owner" | "troops" | "kind" | "attackCount"> & {
    id?: string;
    displayName?: string;
  }
>;

export type InterventionCandidate = {
  id: InterventionId | "attack";
  monument: string;
  /** Troops that would move onto the threatened place (reinforce / attack). */
  amount?: number;
};

export type ConsequenceGuess = {
  id: InterventionCandidate["id"];
  monument: string;
  /** Short plain forecast the player / record panel can show. */
  summary: string;
  /** Higher is better for her near-term board position. */
  score: number;
  likely: {
    /** Extra garrison she would hold on the threatened place. */
    garrisonDelta: number;
    /** How much capture risk on that place falls (0–1). */
    captureRiskDrop: number;
    /** Whether a pause would likely buy her a free reinforce turn. */
    buysTime: boolean;
    /** Whether an attack would likely take the named target. */
    likelyCapture: boolean;
  };
};

const findPlace = (board: ConsequenceBoard, name: string) =>
  board.find((row) => row.name === name || row.id === name);

const playerPressure = (board: ConsequenceBoard, monument: string) => {
  const place = findPlace(board, monument);
  const hits = place?.attackCount ?? 0;
  const nearbyPlayerTroops = board
    .filter((row) => row.owner === "player")
    .reduce((sum, row) => sum + Math.max(0, row.troops), 0);
  return { place, hits, nearbyPlayerTroops };
};

const reinforceGuess = (
  board: ConsequenceBoard,
  monument: string,
  amount: number,
): ConsequenceGuess => {
  const { place, hits, nearbyPlayerTroops } = playerPressure(board, monument);
  const before = place?.troops ?? 0;
  const after = before + Math.max(0, amount);
  const riskBefore =
    nearbyPlayerTroops <= 0
      ? 0
      : Math.min(1, (nearbyPlayerTroops + hits) / Math.max(1, before + hits));
  const riskAfter =
    nearbyPlayerTroops <= 0
      ? 0
      : Math.min(1, (nearbyPlayerTroops + hits) / Math.max(1, after + hits));
  const captureRiskDrop = Math.max(0, riskBefore - riskAfter);
  const garrisonDelta = Math.max(0, amount);
  // Acting now beats a pause when she can actually move troops onto the place.
  const score =
    garrisonDelta * 1.4 +
    captureRiskDrop * 8 +
    (hits >= 3 ? 1 : 0) +
    (garrisonDelta >= 1 ? 3 : 0);
  return {
    id: "reinforce_station",
    monument,
    summary: `Reinforcing ${place?.displayName ?? monument} adds ${garrisonDelta} and cuts capture risk.`,
    score,
    likely: {
      garrisonDelta,
      captureRiskDrop,
      buysTime: false,
      likelyCapture: false,
    },
  };
};

const bargainGuess = (
  board: ConsequenceBoard,
  monument: string,
): ConsequenceGuess => {
  const { place, hits, nearbyPlayerTroops } = playerPressure(board, monument);
  const before = place?.troops ?? 0;
  const underPressure = hits >= 3 || nearbyPlayerTroops > before;
  // A short pause does not add troops by itself; it buys a free reinforce beat.
  const captureRiskDrop = underPressure ? 0.35 : 0.1;
  // Lower than a real reinforce so a pause only wins when she cannot shore up.
  const score =
    (underPressure ? 4 : 1.5) +
    captureRiskDrop * 4 +
    (before <= 2 ? 1 : 0) -
    (hits >= 5 ? 1 : 0);
  return {
    id: "territorial_bargain",
    monument,
    summary: underPressure
      ? `Terms about ${place?.displayName ?? monument} would buy time while that ground is thin.`
      : `A bargain over ${place?.displayName ?? monument} slows the fight but changes little right now.`,
    score,
    likely: {
      garrisonDelta: 0,
      captureRiskDrop,
      buysTime: true,
      likelyCapture: false,
    },
  };
};

const attackGuess = (
  board: ConsequenceBoard,
  monument: string,
  amount: number,
): ConsequenceGuess => {
  const place = findPlace(board, monument);
  const defenders = place?.owner === "player" ? place.troops : 0;
  const attackers = Math.max(0, amount);
  const likelyCapture = attackers > defenders && defenders >= 0;
  const survivors = Math.max(0, attackers - defenders);
  const score = likelyCapture
    ? 5 + survivors * 0.8
    : attackers > 0
      ? 1 - (defenders - attackers) * 0.3
      : -2;
  return {
    id: "attack",
    monument,
    summary: likelyCapture
      ? `Attacking ${place?.displayName ?? monument} would likely take it with ${survivors} left.`
      : `Attacking ${place?.displayName ?? monument} would not clear the garrison.`,
    score,
    likely: {
      garrisonDelta: likelyCapture ? survivors : -Math.min(attackers, defenders),
      captureRiskDrop: 0,
      buysTime: false,
      likelyCapture,
    },
  };
};

/** Guess the near-term board effect of one candidate intervention. */
export const guessInterventionConsequence = (
  board: ConsequenceBoard | readonly MatchMonumentRow[],
  candidate: InterventionCandidate,
): ConsequenceGuess => {
  const amount = Math.max(0, Math.floor(Number(candidate.amount) || 0));
  if (candidate.id === "reinforce_station") {
    return reinforceGuess(board, candidate.monument, amount);
  }
  if (candidate.id === "territorial_bargain") {
    return bargainGuess(board, candidate.monument);
  }
  if (candidate.id === "attack") {
    return attackGuess(board, candidate.monument, amount);
  }
  // Catalogued-only entries (fortify / ward) are not live yet — still score
  // them as a mild hold so ranking stays defined.
  const { place, hits } = playerPressure(board, candidate.monument);
  return {
    id: candidate.id,
    monument: candidate.monument,
    summary: `${candidate.id} on ${place?.displayName ?? candidate.monument} is catalogued, not live.`,
    score: hits * 0.2,
    likely: {
      garrisonDelta: 0,
      captureRiskDrop: 0.15,
      buysTime: false,
      likelyCapture: false,
    },
  };
};

/** Pick the candidate with the best consequence score (stable on ties). */
export const rankInterventionConsequences = (
  board: ConsequenceBoard | readonly MatchMonumentRow[],
  candidates: readonly InterventionCandidate[],
): ConsequenceGuess[] =>
  candidates
    .map((candidate) => guessInterventionConsequence(board, candidate))
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.monument.localeCompare(right.monument) ||
        String(left.id).localeCompare(String(right.id)),
    );
