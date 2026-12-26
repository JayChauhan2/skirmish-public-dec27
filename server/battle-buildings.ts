import { GAME_DATA } from "./game-data.js";
import type { BattleMonumentKind } from "./battle-rules.js";

// Pure reads over the lobby building bag for the fight map. No placement —
// siteKind decides which battle monuments get the bonus.

const standing = (built: readonly string[]) => {
  const have = new Set(built);
  return GAME_DATA.buildings.filter((building) => have.has(building.id));
};

export const garrisonBonusFor = (
  built: readonly string[],
  kind: BattleMonumentKind,
) =>
  standing(built)
    .filter((building) => building.siteKind === kind)
    .reduce((sum, building) => sum + building.garrison, 0);

export const homeYieldTotal = (built: readonly string[]) =>
  standing(built)
    .filter((building) => building.siteKind === "home")
    .reduce((sum, building) => sum + building.yields, 0);

// Base home spawn interval is 12s. Extra home yields (hearth 4, refinery 10)
// shorten the player's clock. Floor so a maxed home line still waits a beat.
export const playerHomeIntervalSeconds = (
  built: readonly string[],
  baseSeconds = 12,
) => {
  const yields = homeYieldTotal(built);
  if (yields <= 0) return baseSeconds;
  return Math.max(6, Math.round(baseSeconds * (1 - yields / 40)));
};

export const trainsAt = (built: readonly string[], kind: BattleMonumentKind) => {
  const ids = new Set<string>();
  for (const building of standing(built)) {
    if (building.siteKind !== kind) continue;
    for (const troopId of building.trains) ids.add(troopId);
  }
  return GAME_DATA.troops.map((troop) => troop.id).filter((id) => ids.has(id));
};

// Every troop a standing building can field, in roster order. No buildings
// means the vanilla home line: a pikeman, so a fresh fight still fills.
export const trainedLine = (built: readonly string[]) => {
  const ids = new Set<string>();
  for (const building of standing(built)) {
    for (const troopId of building.trains) ids.add(troopId);
  }
  const line = GAME_DATA.troops.map((troop) => troop.id).filter((id) => ids.has(id));
  return line.length ? line : ["pikeman"];
};

// Home ticks walk that line. Index is how many this home has already fielded,
// so a hearth alternates pikeman and scout and a barracks actually puts an
// archer on the board instead of another pikeman.
export const nextProducedTroop = (built: readonly string[], alreadyFielded: number) => {
  const line = trainedLine(built);
  const index = Math.max(0, Math.floor(alreadyFielded));
  return line[index % line.length];
};

// Starting garrison walks the same table for that site, instead of cloning
// whatever trainsAt returned first. A barracks of three is pikeman, archer,
// pikeman — not three pikemen.
export const garrisonFill = (
  built: readonly string[],
  kind: BattleMonumentKind,
  count: number,
) => {
  const direct = trainsAt(built, kind);
  const fallback = direct.length
    ? direct
    : kind === "castle"
      ? trainsAt(built, "outpost")
      : [];
  const line = fallback.length ? fallback : ["pikeman"];
  const n = Math.max(0, Math.floor(count));
  return Array.from({ length: n }, (_, index) => line[index % line.length]);
};
