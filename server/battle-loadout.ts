// Lobby shop → match bonuses. Pure: owned item names in, loadout numbers out.
// Battle copies this bag for the match so ward charges can drain without
// mutating the lobby session.

export type BattleLoadout = {
  bonusTroops: number;
  attackBonus: number;
  marchSpeedMul: number;
  defenseBonusCharges: number;
};

export const EMPTY_LOADOUT: BattleLoadout = {
  bonusTroops: 0,
  attackBonus: 0,
  marchSpeedMul: 1,
  defenseBonusCharges: 0,
};

const ITEM_HEALING_POTION = "HEALING POTION";
const ITEM_LONG_BOW = "LONG BOW";
const ITEM_HASTE_ELIXIR = "HASTE ELIXIR";
const ITEM_WARDING_TONIC = "WARDING TONIC";
const ITEM_RAGE_POTION = "RAGE POTION";

export const loadoutFromOwned = (owned: readonly string[]): BattleLoadout => {
  const have = new Set(owned);
  return {
    bonusTroops: have.has(ITEM_HEALING_POTION) ? 2 : 0,
    attackBonus: have.has(ITEM_LONG_BOW) || have.has(ITEM_RAGE_POTION) ? 1 : 0,
    marchSpeedMul: have.has(ITEM_HASTE_ELIXIR) ? 0.85 : 1,
    defenseBonusCharges: have.has(ITEM_WARDING_TONIC) ? 1 : 0,
  };
};

export const cloneLoadout = (loadout: BattleLoadout): BattleLoadout => ({
  ...loadout,
});

/** Virtual arriving count for 1:1 clash math (reinforcements / simple path). */
export const effectiveArriving = (
  arriving: number,
  loadout: BattleLoadout,
): number => Math.max(0, Math.floor(arriving)) + Math.max(0, loadout.attackBonus);

/**
 * Spend one ward charge into a virtual defender. Returns the defenders count
 * to use in clash math and the loadout after the spend (unchanged if no charge).
 */
export const effectiveDefenders = (
  defenders: number,
  loadout: BattleLoadout,
): { defenders: number; loadout: BattleLoadout } => {
  const base = Math.max(0, Math.floor(defenders));
  if (loadout.defenseBonusCharges < 1) {
    return { defenders: base, loadout };
  }
  return {
    defenders: base + 1,
    loadout: {
      ...loadout,
      defenseBonusCharges: loadout.defenseBonusCharges - 1,
    },
  };
};

/** Short labels for a match-start toast. Empty when nothing is equipped. */
export const loadoutToastLabels = (loadout: BattleLoadout): string[] => {
  const labels: string[] = [];
  if (loadout.bonusTroops > 0) labels.push(`+${loadout.bonusTroops} castle troops`);
  if (loadout.attackBonus > 0) labels.push(`+${loadout.attackBonus} attack`);
  if (loadout.marchSpeedMul < 1) labels.push("Faster marches");
  if (loadout.defenseBonusCharges > 0) labels.push("First defense +1");
  return labels;
};
