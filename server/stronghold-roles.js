/** Named roles a home or outpost can carry on the arranged map. */
export const STRONGHOLD_ROLES = [
    "granary",
    "armoury",
    "watchtower",
    "shrine",
    "bridge_head",
];
export const STRONGHOLD_ROLE_META = {
    granary: {
        label: "Granary",
        blurb: "Hold the granary to train troops faster at home.",
        max: 1,
    },
    armoury: {
        label: "Armoury",
        blurb: "Hold the armoury to reload your archers faster.",
        max: 1,
    },
    watchtower: {
        label: "Watchtower",
        blurb: "Hold the watchtower to spot a possible follow-up move.",
        max: 1,
    },
    shrine: {
        label: "Shrine",
        blurb: "The Shrine restores one spent potion every other turn. You must skip one turn before reusing it.",
        max: 1,
    },
    bridge_head: {
        label: "Bridge head",
        blurb: "The bridge blocks one hit per attack.",
        max: 2,
    },
};
export const isStrongholdRole = (value) => typeof value === "string" &&
    STRONGHOLD_ROLES.includes(value);
/** Extra score points for holding a tagged stronghold (on top of the monument). */
export const STRONGHOLD_SCORE_BONUS = 1;
export const CASTLE_POINTS = 3;
export const sitePoints = (kind, role) => kind === "castle" ? CASTLE_POINTS : 1 + (role ? STRONGHOLD_SCORE_BONUS : 0);
// Upper bound for concessions. Each exchange of ownership moves both scores.
export function captureSwing(moves, castles) {
    const keeps = Math.min(moves, castles);
    return 2 * (keeps * CASTLE_POINTS + (moves - keeps) * (1 + STRONGHOLD_SCORE_BONUS));
}
export const roleAllowedOnKind = (kind) => kind === "home" || kind === "outpost";
// Both sides act once per round. Leave one full reply before a repeat cast.
export function shrineRefill(spent, turn, lastRefill = -Infinity) {
    // Alternating different potions must not bypass the Shrine cooldown.
    if (turn < lastRefill + 2)
        return;
    for (let i = spent.length - 1; i >= 0; i--) {
        if (turn >= spent[i].turn + 2)
            return spent[i];
    }
}
//# sourceMappingURL=stronghold-roles.js.map