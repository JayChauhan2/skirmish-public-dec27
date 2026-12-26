import { HOME_TROOP_CAP, OUTPOST_TROOP_CAP } from "./battle-production.js";
export const resolveClash = (arriving, defenders, friendly) => {
    const amount = Math.max(0, Math.floor(arriving));
    if (friendly) {
        return {
            kind: "reinforcement",
            attackerFalls: 0,
            finalTroops: defenders + amount,
            captured: false,
        };
    }
    const attackerFalls = Math.min(amount, defenders);
    return {
        kind: "attack",
        attackerFalls,
        finalTroops: Math.abs(defenders - amount),
        captured: amount > defenders,
    };
};
// How many of the requested troops may actually leave, given home caps and a
// friendly vs hostile destination. Mirrors the capacity math moveTroops used.
export const marchCapacity = (requested, destinationKind, destinationTroops, friendly, homeCap = HOME_TROOP_CAP, outpostCap = OUTPOST_TROOP_CAP, forecast) => {
    const want = Math.max(0, Math.floor(requested));
    if (destinationKind === "outpost") {
        const held = Math.max(0, Math.floor(destinationTroops));
        if (friendly)
            return Math.max(0, Math.min(want, outpostCap - held));
        // Enough to take it, and no more than the outpost can keep afterwards.
        let send = Math.max(0, Math.min(want, held + outpostCap));
        // Bonus strikes can save real troops. Keep excess at the origin instead
        // of deleting survivors after capture. Recompute Rage for each force size.
        while (forecast && send > outpostCap) {
            const outcome = forecast(send);
            if (!outcome.captured || outcome.finalTroops <= outpostCap)
                break;
            send--;
        }
        return send;
    }
    if (destinationKind !== "home")
        return want;
    if (friendly)
        return Math.max(0, Math.min(want, homeCap - destinationTroops));
    // An attack sends the troops you chose. The home then keeps whoever is
    // left after the trade. It does not fill itself up to the production cap.
    return want;
};
export const controlsEveryMonument = (owners, side) => owners.length > 0 && owners.every((owner) => owner === side);
/**
 * What a garrison holds after something takes troops from it.
 *
 * The floor exists so that a thing which only kills — a burn ticking, a ward
 * lapsing — can never empty a monument and hand the ground over. Applied
 * blindly, though, a floor *raises* a garrison already below it:
 * `Math.max(1, 0 - 1)` is 1, so burning an empty station gave its owner a
 * troop and the chat read "loses -1 troops". Taking troops away must never add
 * one, so the result can never exceed what was held.
 */
export const garrisonAfterLoss = (held, lost, floor = 1) => Math.min(held, Math.max(floor, held - Math.max(0, lost)));
//# sourceMappingURL=battle-combat.js.map