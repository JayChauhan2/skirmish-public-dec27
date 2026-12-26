import type { RubyCognition } from "./ruby-cognition.js";

export type QueenExpression =
  | "OBSERVING"
  | "CALCULATING"
  | "JUDGING"
  | "HUNTING"
  | "FURIOUS"
  | "DESPERATE";

export const queenExpression = ({
  cognition,
  isTakingTurn,
  isConsideringPlayer,
  isAwaitingPlayerAnswer,
}: {
  cognition: RubyCognition;
  isTakingTurn: boolean;
  isConsideringPlayer: boolean;
  isAwaitingPlayerAnswer: boolean;
}): QueenExpression => {
  // The order is intentional: immediate pressure and a sustained grievance are
  // more revealing than the task currently in front of her.
  if (cognition.desperation >= 0.45) return "DESPERATE";
  if (
    cognition.grievance >= 0.35 ||
    (cognition.grievance >= .25 && cognition.vindictiveness >= .6) ||
    cognition.perceivedPlayerTreachery >= 0.35
  )
    return "FURIOUS";
  if (isConsideringPlayer || isAwaitingPlayerAnswer) return "JUDGING";
  if (isTakingTurn) return "CALCULATING";
  if (cognition.confidence >= 0.3 && cognition.momentum >= 0.15)
    return "HUNTING";
  return "OBSERVING";
};
