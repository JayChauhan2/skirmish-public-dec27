/**
 * When a place keeps getting hit, pick one catalogue intervention.
 * Code proposes; fairness + legality still gate the result.
 */

import {
  checkInterventionFairness,
  type InterventionId,
} from "./intervention-catalogue.js";
import {
  rankInterventionConsequences,
  type InterventionCandidate,
} from "./intervention-consequence.js";
import { isAdjacent } from "./conquest-map.js";
import { readBattleState, type BattleState, type Monument } from "./sovereign-engine.js";

export type PatternReinforce = {
  id: "reinforce_station";
  monument: string;
  attackHits: number;
  move: {
    action: "move_troops";
    from: string;
    to: string;
    amount: number;
    reason: string;
  };
  reason: string;
};

export type PatternBargain = {
  id: "territorial_bargain";
  monument: string;
  attackHits: number;
  reason: string;
};

export type PatternIntervention = PatternReinforce | PatternBargain;

/** Short tags — mind recentActions truncate at 24 characters. */
const shortId = (id: InterventionId) =>
  id === "reinforce_station"
    ? "rf"
    : id === "territorial_bargain"
      ? "tb"
      : id.slice(0, 2);

const patternTag = (id: InterventionId, monument: string) =>
  `p:${shortId(id)}:${monument}`.slice(0, 24);

export const countPatternUses = (
  recentActions: readonly string[],
  id: InterventionId,
  monument: string,
) => recentActions.filter((action) => action === patternTag(id, monument)).length;

export const patternActionTag = (intervention: PatternIntervention) =>
  patternTag(intervention.id, intervention.monument);

const attackedRubyStations = (board: Monument[]) =>
  board
    .filter(
      (monument) =>
        monument.owner === "ruby" &&
        monument.kind !== "castle" &&
        (monument.attackCount ?? 0) > 0,
    )
    .sort(
      (left, right) =>
        (right.attackCount ?? 0) - (left.attackCount ?? 0) ||
        left.name.localeCompare(right.name),
    );

const reinforceMove = (
  board: Monument[],
  threatened: Monument,
): PatternReinforce["move"] | undefined => {
  const threatenedId = threatened.id ?? threatened.name;
  const donors = board
    .filter(
      (monument) =>
        monument.owner === "ruby" &&
        monument.name !== threatened.name &&
        monument.troops >= 2 &&
        isAdjacent(monument.id ?? monument.name, threatenedId),
    )
    .sort(
      (left, right) =>
        right.troops - left.troops || left.name.localeCompare(right.name),
    );
  const donor = donors[0];
  if (!donor) return undefined;
  const amount = Math.max(1, Math.floor((donor.troops - 1) / 2));
  if (amount < 1 || donor.troops - amount < 1) return undefined;
  return {
    action: "move_troops",
    from: donor.name,
    to: threatened.name,
    amount,
    reason: `${threatened.displayName ?? threatened.name} has been hit ${threatened.attackCount ?? 0} times — she strengthens it.`,
  };
};

type RankedPattern = {
  intervention: PatternIntervention;
  candidate: InterventionCandidate;
};

/**
 * Prefer the fair intervention whose consequence guess scores highest.
 * Reinforce and bargain both stay available; the compact transition predictor
 * (not a trained world model) breaks the tie.
 */
export const choosePatternIntervention = (
  state: BattleState | unknown,
  recentActions: readonly string[] = [],
): PatternIntervention | undefined => {
  const board = readBattleState(state).monuments ?? [];
  const options: RankedPattern[] = [];
  for (const threatened of attackedRubyStations(board)) {
    const hits = threatened.attackCount ?? 0;
    const reinforceFair = checkInterventionFairness({
      id: "reinforce_station",
      monument: threatened.name,
      attackHits: hits,
      priorUses: countPatternUses(
        recentActions,
        "reinforce_station",
        threatened.name,
      ),
      playerVisibleReason: true,
    });
    if (reinforceFair.ok) {
      const move = reinforceMove(board, threatened);
      if (move) {
        options.push({
          intervention: {
            id: "reinforce_station",
            monument: threatened.name,
            attackHits: hits,
            move,
            reason: move.reason,
          },
          candidate: {
            id: "reinforce_station",
            monument: threatened.name,
            amount: move.amount,
          },
        });
      }
    }

    const bargainFair = checkInterventionFairness({
      id: "territorial_bargain",
      monument: threatened.name,
      attackHits: hits,
      priorUses: countPatternUses(
        recentActions,
        "territorial_bargain",
        threatened.name,
      ),
      playerVisibleReason: true,
    });
    if (bargainFair.ok) {
      options.push({
        intervention: {
          id: "territorial_bargain",
          monument: threatened.name,
          attackHits: hits,
          reason: `${threatened.displayName ?? threatened.name} keeps taking the blow — she opens terms about it.`,
        },
        candidate: {
          id: "territorial_bargain",
          monument: threatened.name,
        },
      });
    }
  }
  if (options.length === 0) return undefined;
  const ranked = rankInterventionConsequences(
    board,
    options.map((option) => option.candidate),
  );
  const best = ranked[0];
  if (!best) return undefined;
  return options.find(
    (option) =>
      option.candidate.id === best.id &&
      option.candidate.monument === best.monument,
  )?.intervention;
};
