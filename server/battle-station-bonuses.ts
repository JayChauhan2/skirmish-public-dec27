import { GAME_DATA } from "./game-data.js";

export type StationCombatBonus = {
  garrisonBonus: number;
  marchBonus: number;
  defenseBonus: number;
};

const ZERO: StationCombatBonus = {
  garrisonBonus: 0,
  marchBonus: 0,
  defenseBonus: 0,
};

/** Combat bonuses for a map-builder station skin (station1…station10). */
export const stationCombatBonus = (skinId: string | undefined): StationCombatBonus => {
  if (!skinId || typeof skinId !== "string") return { ...ZERO };
  const station = GAME_DATA.stations.find((entry) => entry.id === skinId);
  if (!station) return { ...ZERO };
  return {
    garrisonBonus: Math.max(0, station.garrisonBonus),
    marchBonus: Math.max(0, station.marchBonus),
    defenseBonus: Math.max(0, station.defenseBonus),
  };
};

/** Short player-facing line for builder blurbs. */
export const stationBonusCopy = (skinId: string): string => {
  const b = stationCombatBonus(skinId);
  const parts: string[] = [];
  if (b.garrisonBonus) parts.push(`+${b.garrisonBonus} start garrison`);
  if (b.marchBonus) parts.push(`+${b.marchBonus} attack power from here`);
  if (b.defenseBonus) parts.push(`+${b.defenseBonus} defense when held`);
  return parts.length ? parts.join(" · ") : "Baseline outpost — attacks launch from here.";
};
