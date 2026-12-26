/**
 * Allowed board interventions and their bounds.
 *
 * Patterns may only propose entries from this catalogue. The game still checks
 * legality before anything runs. Forbidden changes stay forbidden.
 */

export type InterventionId =
  | "reinforce_station"
  | "fortify_position"
  | "territorial_bargain"
  | "defensive_ward";

export type InterventionStatus = "executable" | "catalogued";

export type InterventionSpec = {
  id: InterventionId;
  /** Short plain description for engineers and future UI. */
  summary: string;
  status: InterventionStatus;
  bounds: {
    /** Minimum times the same place must be hit before this may fire. */
    minAttackHits: number;
    /** Max times this intervention may fire on one place in one match. */
    maxPerMonument: number;
    /** Whether the player must be able to see why it happened. */
    playerVisibleReason: true;
  };
};

export const INTERVENTION_CATALOGUE: readonly InterventionSpec[] = [
  {
    id: "reinforce_station",
    summary: "Move her own troops onto a threatened station she already holds.",
    status: "executable",
    bounds: {
      minAttackHits: 2,
      maxPerMonument: 3,
      playerVisibleReason: true,
    },
  },
  {
    id: "fortify_position",
    summary: "Raise the defensive posture of a repeatedly attacked station.",
    status: "catalogued",
    bounds: {
      minAttackHits: 3,
      maxPerMonument: 1,
      playerVisibleReason: true,
    },
  },
  {
    id: "territorial_bargain",
    summary: "Offer a grounded deal about the place the player keeps hitting.",
    status: "executable",
    bounds: {
      minAttackHits: 3,
      maxPerMonument: 2,
      playerVisibleReason: true,
    },
  },
  {
    id: "defensive_ward",
    summary: "Place a temporary defensive ward on threatened ground.",
    status: "catalogued",
    bounds: {
      minAttackHits: 3,
      maxPerMonument: 1,
      playerVisibleReason: true,
    },
  },
] as const;

export type InterventionProposal = {
  id: InterventionId;
  monument: string;
  /** How often that monument has been attacked in this match. */
  attackHits: number;
  /** How often this intervention has already fired on that monument. */
  priorUses?: number;
  /** True when the player can see a reason in the record or forecast UI. */
  playerVisibleReason?: boolean;
  /** True when a hidden rule would change combat beyond the published catalogue. */
  inventsRule?: boolean;
};

export type FairnessResult =
  | { ok: true; spec: InterventionSpec }
  | { ok: false; reason: string };

export const readInterventionSpec = (
  id: string,
): InterventionSpec | undefined =>
  INTERVENTION_CATALOGUE.find((entry) => entry.id === id);

/**
 * Fairness gate: adaptations may raise the challenge, but they must stay inside
 * the catalogue, respect bounds, remain visible, and invent no new rules.
 */
export const checkInterventionFairness = (
  proposal: InterventionProposal,
): FairnessResult => {
  const spec = readInterventionSpec(proposal.id);
  if (!spec) {
    return { ok: false, reason: "intervention is not in the catalogue" };
  }
  if (!proposal.monument.trim()) {
    return { ok: false, reason: "monument is required" };
  }
  if (proposal.attackHits < spec.bounds.minAttackHits) {
    return {
      ok: false,
      reason: `needs at least ${spec.bounds.minAttackHits} attacks on that place`,
    };
  }
  const prior = Math.max(0, Math.floor(Number(proposal.priorUses) || 0));
  if (prior >= spec.bounds.maxPerMonument) {
    return {
      ok: false,
      reason: `already used ${spec.bounds.maxPerMonument} time(s) on that place`,
    };
  }
  if (proposal.inventsRule) {
    return { ok: false, reason: "may not invent a new combat rule" };
  }
  if (proposal.playerVisibleReason === false) {
    return {
      ok: false,
      reason: "adaptation must leave a reason the player can see",
    };
  }
  return { ok: true, spec };
};

/** Executable catalogue rows only — safe to wire into live turns later. */
export const executableInterventions = () =>
  INTERVENTION_CATALOGUE.filter((entry) => entry.status === "executable");
