/**
 * Generic kingdom agent interface (Skirmish Plan PDF).
 *
 * A human, a scripted opponent, a DeepSeek Ruby, or a later learned policy
 * should all participate in the same simulation through one shape. This is the
 * multi-kingdom foundation — no training required.
 */

import type { MatchMonumentRow } from "./match-trajectory.js";

/** Stable kingdom id in a match. Today's 1v1 uses "player" and "ruby". */
export type KingdomId = string;

export type KingdomKind = "human" | "scripted" | "ruby" | "learned";

export type KingdomObservation = {
  self: KingdomId;
  /** Who this agent is allowed to see as opponents. */
  rivals: KingdomId[];
  board: MatchMonumentRow[];
  /** Shared turn pool remaining, when the match uses one. */
  turnsLeft?: number;
  /** Opaque diplomacy blob already owned by the referee. */
  diplomacy?: unknown;
};

export type KingdomMarch = {
  kind: "march";
  from: string;
  to: string;
  amount: number;
};

export type KingdomWait = { kind: "wait" };

export type KingdomDealCue = {
  kind: "deal_cue";
  /** Catalogue / diplomacy tag the referee may turn into a real offer. */
  tag: "truce" | "tribute" | "territory" | "surrender";
  monument?: string;
  reason?: string;
};

export type KingdomAction = KingdomMarch | KingdomWait | KingdomDealCue;

export type KingdomAgent = {
  id: KingdomId;
  kind: KingdomKind;
  /**
   * Choose one legal-looking action from the observation.
   * The referee still validates and executes; illegal actions are discarded.
   */
  decide: (
    observation: KingdomObservation,
  ) => KingdomAction | Promise<KingdomAction>;
};

/** Build the observation one kingdom is allowed to see. */
export const observeForKingdom = (input: {
  self: KingdomId;
  board: MatchMonumentRow[];
  kingdoms: readonly KingdomId[];
  turnsLeft?: number;
  diplomacy?: unknown;
}): KingdomObservation => ({
  self: input.self,
  rivals: input.kingdoms.filter((id) => id !== input.self),
  board: input.board.map((row) => ({ ...row })),
  ...(typeof input.turnsLeft === "number" ? { turnsLeft: input.turnsLeft } : {}),
  ...(input.diplomacy !== undefined ? { diplomacy: input.diplomacy } : {}),
});

/** Scripted agent: reinforce the thinnest owned outpost, else wait. */
export const scriptedHoldAgent = (id: KingdomId): KingdomAgent => ({
  id,
  kind: "scripted",
  decide: (observation) => {
    const owned = observation.board
      .filter((row) => row.owner === id && row.kind !== "castle")
      .sort(
        (left, right) =>
          left.troops - right.troops || left.name.localeCompare(right.name),
      );
    const thin = owned[0];
    const donor = observation.board
      .filter(
        (row) =>
          row.owner === id &&
          row.name !== thin?.name &&
          row.troops >= 2,
      )
      .sort(
        (left, right) =>
          right.troops - left.troops || left.name.localeCompare(right.name),
      )[0];
    if (!thin || !donor) return { kind: "wait" };
    const amount = Math.max(1, Math.floor((donor.troops - 1) / 2));
    if (amount < 1) return { kind: "wait" };
    return {
      kind: "march",
      from: donor.name,
      to: thin.name,
      amount,
    };
  },
});

/** Human placeholder — never auto-decides; the UI supplies the action. */
export const humanAgent = (id: KingdomId): KingdomAgent => ({
  id,
  kind: "human",
  decide: () => ({ kind: "wait" }),
});

/**
 * One simultaneous decision round: every non-human agent decides from the same
 * board snapshot. Execution order stays the referee's job.
 */
export const collectAgentActions = async (
  agents: readonly KingdomAgent[],
  observationFor: (id: KingdomId) => KingdomObservation,
): Promise<Array<{ id: KingdomId; action: KingdomAction }>> => {
  const out: Array<{ id: KingdomId; action: KingdomAction }> = [];
  for (const agent of agents) {
    if (agent.kind === "human") continue;
    const action = await agent.decide(observationFor(agent.id));
    out.push({ id: agent.id, action });
  }
  return out;
};
