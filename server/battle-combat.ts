import type { BattleOwner } from "./battle-rules.js";
import { HOME_TROOP_CAP, OUTPOST_TROOP_CAP } from "./battle-production.js";

// Troop-clash arithmetic that used to sit inside moveTroops in the map.
// Ownership conversion and scout animation stay in the component; these
// helpers only answer how many troops remain and whether the banner flips.

export type ClashKind = "reinforcement" | "attack";

export type ClashResult = {
  kind: ClashKind;
  // Troops that die on arrival when attacking a held monument.
  attackerFalls: number;
  // Garrison left on the destination after the clash settles.
  finalTroops: number;
  // True when the destination changes hands.
  captured: boolean;
};

export const resolveClash = (
  arriving: number,
  defenders: number,
  friendly: boolean,
): ClashResult => {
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
export const marchCapacity = (
  requested: number,
  destinationKind: "home" | "outpost" | "castle" | string,
  destinationTroops: number,
  friendly: boolean,
  homeCap: number = HOME_TROOP_CAP,
  outpostCap: number = OUTPOST_TROOP_CAP,
  forecast?: (sent: number) => { captured: boolean; finalTroops: number },
) => {
  const want = Math.max(0, Math.floor(requested));
  if (destinationKind === "outpost") {
    const held = Math.max(0, Math.floor(destinationTroops));
    if (friendly) return Math.max(0, Math.min(want, outpostCap - held));
    // Enough to take it, and no more than the outpost can keep afterwards.
    let send = Math.max(0, Math.min(want, held + outpostCap));
    // Bonus strikes can save real troops. Keep excess at the origin instead
    // of deleting survivors after capture. Recompute Rage for each force size.
    while (forecast && send > outpostCap) {
      const outcome = forecast(send);
      if (!outcome.captured || outcome.finalTroops <= outpostCap) break;
      send--;
    }
    return send;
  }
  if (destinationKind !== "home") return want;
  if (friendly) return Math.max(0, Math.min(want, homeCap - destinationTroops));
  // An attack sends the troops you chose. The home then keeps whoever is
  // left after the trade. It does not fill itself up to the production cap.
  return want;
};

export const controlsEveryMonument = (
  owners: BattleOwner[],
  side: BattleOwner,
) => owners.length > 0 && owners.every((owner) => owner === side);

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
export const garrisonAfterLoss = (held: number, lost: number, floor = 1) =>
  Math.min(held, Math.max(floor, held - Math.max(0, lost)));
