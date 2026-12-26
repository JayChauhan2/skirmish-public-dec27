/**
 * Allowed board interventions and their bounds.
 *
 * Patterns may only propose entries from this catalogue. The game still checks
 * legality before anything runs. Forbidden changes stay forbidden.
 */
export const INTERVENTION_CATALOGUE = [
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
];
export const readInterventionSpec = (id) => INTERVENTION_CATALOGUE.find((entry) => entry.id === id);
/**
 * Fairness gate: adaptations may raise the challenge, but they must stay inside
 * the catalogue, respect bounds, remain visible, and invent no new rules.
 */
export const checkInterventionFairness = (proposal) => {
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
export const executableInterventions = () => INTERVENTION_CATALOGUE.filter((entry) => entry.status === "executable");
//# sourceMappingURL=intervention-catalogue.js.map