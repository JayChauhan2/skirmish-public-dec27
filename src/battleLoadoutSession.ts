// Session bridge so the battle map can read lobby shop loadout without
// importing React state. KingdomHome pushes derived bonuses here.

import {
  EMPTY_LOADOUT,
  cloneLoadout,
  type BattleLoadout,
} from "../server/battle-loadout";

export type PotionInfo = {
  icon: string;
  name: string;
  detail: string;
};

export const POTION_METADATA_MAP: Record<string, PotionInfo> = {
  "HEALING POTION": { icon: "🧪", name: "Healing Potion", detail: "Add up to 2 pikemen to a blue site." },
  "RAPID FIRE POTION": { icon: "🏹", name: "Rapid Fire Potion", detail: "Reload your archers now. They reload faster all battle." },
  "FIRE POTION": { icon: "🔥", name: "Fire Potion", detail: "Remove up to 2 defenders from an enemy site." },
  "FREEZE POTION": { icon: "❄️", name: "Freeze Potion", detail: "Stop one enemy site from moving troops or firing next turn." },
  // Backward-compatible aliases
  "HASTE ELIXIR": { icon: "🏹", name: "Rapid Fire Potion", detail: "Reload your archers now. They reload faster all battle." },
  "RAGE POTION": { icon: "🔥", name: "Fire Potion", detail: "Remove up to 2 defenders from an enemy site." },
  "WARDING TONIC": { icon: "❄️", name: "Freeze Potion", detail: "Stop one enemy site from moving troops or firing next turn." },
};

let loadout: BattleLoadout = { ...EMPTY_LOADOUT };
let ownedPotions: string[] = [];

export const setBattleLoadout = (next: BattleLoadout) => {
  loadout = cloneLoadout(next);
};

export const readBattleLoadout = (): BattleLoadout => cloneLoadout(loadout);

export const setOwnedPotions = (items: string[]) => {
  ownedPotions = [...items];
};

export const readOwnedPotions = (): string[] => [...ownedPotions];
