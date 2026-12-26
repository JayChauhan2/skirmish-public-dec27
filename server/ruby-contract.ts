/**
 * Observation and action contract for Ruby.
 *
 * One place that names what she is allowed to see and every legal action she
 * can take. Briefings and validators should draw from this shape; they must
 * not invent hidden board facts or actions outside the list.
 */

import {
  attacksBlockedByTruce,
  readDiplomacyState,
} from "./diplomacy-engine.js";
import { rankCandidates, type Candidate } from "./ruby-candidates.js";
import { rankConjureCandidates } from "./ruby-conjure.js";
import { readRubyCognition, type RubyCognition } from "./ruby-cognition.js";
import {
  readBattleState,
  type BattleState,
  type Monument,
} from "./sovereign-engine.js";

export type RubyVisibleMonument = {
  name: string;
  displayName?: string;
  owner: Monument["owner"];
  origin?: Monument["origin"];
  kind?: string;
  troops: number;
  attackCount?: number;
  heldCount?: number;
};

/** What Ruby may know about the board and match on a turn. */
export type RubyObservation = {
  monuments: RubyVisibleMonument[];
  playerTurnsLeft?: number;
  attacksBlocked: boolean;
  cognition: RubyCognition;
  /** Compact diplomacy snapshot already owned by the referee. */
  diplomacy: ReturnType<typeof readDiplomacyState>;
};

export type RubyLegalMarch = Candidate;

export type RubyLegalConjure = {
  name: string;
  effect: "strike" | "guard";
  power: number;
  from: string;
  at: string;
  utility: number;
};

export type RubyLegalAction =
  | { kind: "move_troops"; from: string; to: string; amount: number; mode: "attack" | "reinforce" }
  | { kind: "wait" }
  | {
      kind: "conjure";
      name: string;
      effect: "strike" | "guard";
      power: number;
      from: string;
      at: string;
    }
  | { kind: "propose_truce"; durationTurns: number }
  | { kind: "demand_tribute"; troops: number; source?: string }
  | { kind: "demand_territory"; monument: string }
  | { kind: "demand_surrender" }
  | { kind: "none" };

export type RubyActionSpace = {
  marches: RubyLegalMarch[];
  conjures: RubyLegalConjure[];
  /** Always available; she may hold without moving. */
  wait: true;
  diplomaticActs: Array<
    "propose_truce" | "demand_tribute" | "demand_territory" | "demand_surrender" | "none"
  >;
};

const visibleMonument = (monument: Monument): RubyVisibleMonument => ({
  name: monument.name,
  ...(monument.displayName ? { displayName: monument.displayName } : {}),
  owner: monument.owner,
  ...(monument.origin ? { origin: monument.origin } : {}),
  ...(monument.kind ? { kind: monument.kind } : {}),
  troops: monument.troops,
  ...(typeof monument.attackCount === "number" && monument.attackCount > 0
    ? { attackCount: monument.attackCount }
    : {}),
  ...(typeof monument.heldCount === "number" && monument.heldCount > 0
    ? { heldCount: monument.heldCount }
    : {}),
});

/** Build the observation Ruby is allowed to receive this turn. */
export const buildRubyObservation = (input: {
  state: unknown;
  cognition: unknown;
  diplomacy: unknown;
  attacksBlocked?: boolean;
}): RubyObservation => {
  const state = readBattleState(input.state);
  const diplomacy = readDiplomacyState(input.diplomacy);
  const attacksBlocked =
    typeof input.attacksBlocked === "boolean"
      ? input.attacksBlocked
      : attacksBlockedByTruce(input.diplomacy);
  return {
    monuments: (state.monuments ?? []).map(visibleMonument),
    ...(typeof state.playerTurnsLeft === "number"
      ? { playerTurnsLeft: state.playerTurnsLeft }
      : {}),
    attacksBlocked,
    cognition: readRubyCognition(input.cognition),
    diplomacy,
  };
};

/** Every legal action class she may choose from on a turn. */
export const listRubyActionSpace = (input: {
  state: BattleState | unknown;
  cognition: unknown;
  attacksBlocked: boolean;
  recentActions?: string[];
}): RubyActionSpace => {
  const state = readBattleState(input.state);
  const marches = rankCandidates(
    state,
    input.cognition,
    input.attacksBlocked,
    input.recentActions ?? [],
  );
  const conjures = rankConjureCandidates(
    state,
    input.cognition,
    input.attacksBlocked,
  )
    .slice(0, 8)
    .map(({ name, effect, power, from, at, utility }) => ({
      name,
      effect,
      power,
      from,
      at,
      utility,
    }));
  return {
    marches,
    conjures,
    wait: true,
    diplomaticActs: [
      "propose_truce",
      "demand_tribute",
      "demand_territory",
      "demand_surrender",
      "none",
    ],
  };
};

/** Flatten the action space into concrete legal action records. */
export const listRubyLegalActions = (
  space: RubyActionSpace,
): RubyLegalAction[] => [
  ...space.marches.map((march) => ({
    kind: "move_troops" as const,
    from: march.from,
    to: march.to,
    amount: march.amount,
    mode: march.kind,
  })),
  { kind: "wait" },
  ...space.conjures.map((conjure) => ({
    kind: "conjure" as const,
    name: conjure.name,
    effect: conjure.effect,
    power: conjure.power,
    from: conjure.from,
    at: conjure.at,
  })),
  ...space.diplomaticActs.map((act) => {
    if (act === "propose_truce") return { kind: "propose_truce" as const, durationTurns: 1 };
    if (act === "demand_tribute") return { kind: "demand_tribute" as const, troops: 1 };
    if (act === "demand_territory") return { kind: "demand_territory" as const, monument: "" };
    if (act === "demand_surrender") return { kind: "demand_surrender" as const };
    return { kind: "none" as const };
  }),
];
