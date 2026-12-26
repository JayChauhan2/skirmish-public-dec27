import type { BattleMonumentKind } from "./battle-rules.js";

// The seed table every following week's content work reads from — not battle
// logic, not UI, not placement. Just what a troop or building IS: classic
// strategy archetypes, with enough stats that fielding an
// army is a real composition decision instead of "biggest number wins."
//
// Ruby's model decides what she wants; the code validates and executes. This
// file holds no thresholds about what anyone wants — no "attack if X" — only
// stats and the counter/prerequisite relationships between them. Whatever week
// builds her battle briefing reads this table; whatever week builds combat
// resolves against it. Neither belongs here.

export type TroopRole = "infantry" | "ranged" | "cavalry" | "siege" | "support";
const troopRoles: TroopRole[] = ["infantry", "ranged", "cavalry", "siege", "support"];

export type TroopArchetype = {
  id: string;
  name: string;
  role: TroopRole;
  cost: number;
  trainTime: number;
  attack: number;
  health: number;
  speed: number;
  // Ids of troop archetypes this one holds the advantage against. Not
  // symmetric — a matchup can be lopsided both ways, and a support unit can
  // hold no advantage over anything at all.
  counters: string[];
};

// A building stands on one of the battle's existing monument sites — home,
// outpost, or castle, from battle-rules.ts — rather than inventing a fourth
// kind of ground. That keeps this roster additive to the battle sim instead
// of contradicting what it already knows about the board.
export type BuildingArchetype = {
  id: string;
  name: string;
  siteKind: BattleMonumentKind;
  cost: number;
  buildTime: number;
  // Passive resource income the building adds per turn. Zero for buildings
  // that exist to train troops or add garrison instead.
  yields: number;
  // Troop ids this building can train. The single source of truth for "what
  // trains what" — TroopArchetype carries no mirrored trainedAt list, so the
  // two can never drift out of sync with each other.
  trains: string[];
  garrison: number;
  // Building ids that must already stand before this one can be built. The
  // unlock ladder.
  requires: string[];
};

// Map-builder stations the player unlocks with gems. All are outposts
// (attacks launch from them); higher tiers add real fight bonuses.
export type StationArchetype = {
  id: string;
  name: string;
  cost: number;
  unlockTime: number;
  // Other station ids that must already be unlocked.
  requires: string[];
  /** Extra starting garrison troops on this outpost in battle. */
  garrisonBonus: number;
  /** Virtual attackers added when marching FROM this outpost. */
  marchBonus: number;
  /** Virtual defenders when THIS outpost is attacked. */
  defenseBonus: number;
};

export type GameData = {
  troops: TroopArchetype[];
  buildings: BuildingArchetype[];
  stations: StationArchetype[];
};

const monumentKinds: BattleMonumentKind[] = ["home", "outpost", "castle"];

// Pikeman > Lancer > Archer > Pikeman
// is the core triangle: cheap infantry, mobile cavalry, kiting ranged. The
// Knight and the Catapult sit above it — a heavier cavalry answer to siege,
// and siege that flattens grouped infantry and ranged — so there is no single
// unit that is simply the best one to mass. The Medic and the
// Scout hold no combat counter at all: a support unit and a cheap scout are
// valuable for a reason other than winning a fight.
const SEED_TROOPS: TroopArchetype[] = [
  { id: "pikeman", name: "Pikeman", role: "infantry", cost: 20, trainTime: 8, attack: 4, health: 18, speed: 3, counters: ["lancer"] },
  { id: "archer", name: "Archer", role: "ranged", cost: 30, trainTime: 12, attack: 6, health: 10, speed: 3, counters: ["pikeman"] },
  { id: "lancer", name: "Lancer", role: "cavalry", cost: 50, trainTime: 18, attack: 8, health: 22, speed: 6, counters: ["archer"] },
  { id: "knight", name: "Knight", role: "cavalry", cost: 80, trainTime: 26, attack: 10, health: 30, speed: 4, counters: ["catapult"] },
  { id: "catapult", name: "Catapult", role: "siege", cost: 90, trainTime: 30, attack: 14, health: 14, speed: 1, counters: ["pikeman", "archer"] },
  { id: "medic", name: "Medic", role: "support", cost: 35, trainTime: 14, attack: 0, health: 12, speed: 3, counters: [] },
  { id: "scout", name: "Scout", role: "cavalry", cost: 15, trainTime: 6, attack: 2, health: 8, speed: 8, counters: [] },
];

// Two independent ladders: the home line trades economy for a bigger income
// (hearth -> refinery) or for the one support unit (hearth -> sanctum); the
// outpost/castle line trades a slower build for stronger troops (barracks ->
// stable -> siege_workshop). Nothing here decides which ladder is worth
// climbing — that is a call for whoever is playing, or whoever is briefing Ruby.
const SEED_BUILDINGS: BuildingArchetype[] = [
  { id: "hearth", name: "Thatched Hearth", siteKind: "home", cost: 40, buildTime: 20, yields: 4, trains: ["pikeman", "scout"], garrison: 1, requires: [] },
  { id: "refinery", name: "Treasury", siteKind: "home", cost: 90, buildTime: 45, yields: 10, trains: [], garrison: 0, requires: ["hearth"] },
  { id: "barracks", name: "Barracks", siteKind: "outpost", cost: 70, buildTime: 30, yields: 0, trains: ["pikeman", "archer"], garrison: 3, requires: [] },
  { id: "stable", name: "Stable", siteKind: "outpost", cost: 130, buildTime: 55, yields: 0, trains: ["lancer", "knight"], garrison: 2, requires: ["barracks"] },
  { id: "siege_workshop", name: "Siege Workshop", siteKind: "castle", cost: 220, buildTime: 90, yields: 0, trains: ["catapult"], garrison: 4, requires: ["stable"] },
  { id: "sanctum", name: "Sanctum", siteKind: "castle", cost: 160, buildTime: 60, yields: 0, trains: ["medic"], garrison: 6, requires: ["hearth"] },
];

// Linear climb. Each tier needs the one below; station1 is free so a fresh
// kingdom can still place the six battle outposts the matched-realm rule
// expects. Costs ramp so gems matter before the top skins.
const SEED_STATIONS: StationArchetype[] = [
  { id: "station1", name: "March Outpost", cost: 0, unlockTime: 0, requires: [], garrisonBonus: 0, marchBonus: 0, defenseBonus: 0 },
  { id: "station2", name: "Stone Mill", cost: 80, unlockTime: 12, requires: ["station1"], garrisonBonus: 2, marchBonus: 0, defenseBonus: 0 },
  { id: "station3", name: "Barracks Gate", cost: 120, unlockTime: 18, requires: ["station2"], garrisonBonus: 1, marchBonus: 1, defenseBonus: 0 },
  { id: "station4", name: "Mortar House", cost: 160, unlockTime: 24, requires: ["station3"], garrisonBonus: 0, marchBonus: 2, defenseBonus: 0 },
  { id: "station5", name: "Watch Fort", cost: 200, unlockTime: 30, requires: ["station4"], garrisonBonus: 1, marchBonus: 0, defenseBonus: 2 },
  { id: "station6", name: "River Gate", cost: 250, unlockTime: 36, requires: ["station5"], garrisonBonus: 2, marchBonus: 1, defenseBonus: 1 },
  { id: "station7", name: "Royal Archive", cost: 300, unlockTime: 42, requires: ["station6"], garrisonBonus: 2, marchBonus: 1, defenseBonus: 2 },
  { id: "station8", name: "Ember Citadel", cost: 360, unlockTime: 48, requires: ["station7"], garrisonBonus: 3, marchBonus: 1, defenseBonus: 2 },
  { id: "station9", name: "Moon Garrison", cost: 420, unlockTime: 54, requires: ["station8"], garrisonBonus: 3, marchBonus: 2, defenseBonus: 2 },
  { id: "station10", name: "Grand Fortress", cost: 500, unlockTime: 60, requires: ["station9"], garrisonBonus: 4, marchBonus: 2, defenseBonus: 3 },
];

const str = (value: unknown, fallback: string) => (typeof value === "string" && value.trim() ? value.slice(0, 64) : fallback);
const positiveInt = (value: unknown, fallback: number) => {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};
const nonNegativeInt = (value: unknown, fallback: number) => {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};
const stringArray = (value: unknown) => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : []);

// Every field re-derived and bounded, never trusted — the same house pattern
// as readRubyCognition and readLedger, applied to config instead of state.
// This table is hand-edited by whoever adds next week's content, and a
// hand-edited table is exactly where a typo, a stray negative, or a
// copy-pasted prerequisite loop sneaks in. GAME_DATA below is itself the
// output of this reader run over the seed rows, so the roster every other
// module imports has already survived the same checks a corrupted save would
// have to.
export const readGameData = (raw: unknown): GameData => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<GameData>;

  const troopRows = Array.isArray(value.troops) ? value.troops : [];
  const seenTroopIds = new Set<string>();
  const sanitizedTroops = troopRows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const input = row as Partial<TroopArchetype>;
    const id = str(input.id, "");
    if (!id || seenTroopIds.has(id)) return [];
    seenTroopIds.add(id);
    return [{
      id,
      name: str(input.name, id),
      role: troopRoles.includes(input.role as TroopRole) ? (input.role as TroopRole) : "infantry",
      cost: positiveInt(input.cost, 10),
      trainTime: positiveInt(input.trainTime, 5),
      attack: nonNegativeInt(input.attack, 1),
      health: positiveInt(input.health, 1),
      speed: positiveInt(input.speed, 1),
      counters: stringArray(input.counters),
    }];
  });
  const troopIds = new Set(sanitizedTroops.map((troop) => troop.id));
  // A counter can only name a troop that actually exists in this same
  // roster, and never itself.
  const troops = sanitizedTroops.map((troop) => Object.freeze({
    ...troop,
    counters: troop.counters.filter((id) => id !== troop.id && troopIds.has(id)),
  }));

  const buildingRows = Array.isArray(value.buildings) ? value.buildings : [];
  const seenBuildingIds = new Set<string>();
  const sanitizedBuildings = buildingRows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const input = row as Partial<BuildingArchetype>;
    const id = str(input.id, "");
    if (!id || seenBuildingIds.has(id)) return [];
    seenBuildingIds.add(id);
    return [{
      id,
      name: str(input.name, id),
      siteKind: monumentKinds.includes(input.siteKind as BattleMonumentKind) ? (input.siteKind as BattleMonumentKind) : "home",
      cost: positiveInt(input.cost, 10),
      buildTime: positiveInt(input.buildTime, 5),
      yields: nonNegativeInt(input.yields, 0),
      // A building can only train a troop that survived the pass above.
      trains: stringArray(input.trains).filter((id) => troopIds.has(id)),
      garrison: nonNegativeInt(input.garrison, 0),
      requires: stringArray(input.requires),
    }];
  });
  const buildingIds = new Set(sanitizedBuildings.map((building) => building.id));

  // A prerequisite naming a building outside this roster, or one that would
  // close a loop (A needs B needs A), is dropped rather than trusted — a
  // cycle would leave every building in it permanently unbuildable, which is
  // a worse failure than just ignoring the edge that caused it.
  const requiresById = new Map(
    sanitizedBuildings.map((building) => [building.id, building.requires.filter((id) => id !== building.id && buildingIds.has(id))]),
  );
  const settled = new Set<string>();
  const visiting = new Set<string>();
  const settleRequires = (id: string): string[] => {
    if (settled.has(id)) return requiresById.get(id) ?? [];
    visiting.add(id);
    const kept = (requiresById.get(id) ?? []).filter((dep) => {
      if (visiting.has(dep)) return false;
      settleRequires(dep);
      return true;
    });
    requiresById.set(id, kept);
    visiting.delete(id);
    settled.add(id);
    return kept;
  };
  for (const id of buildingIds) settleRequires(id);

  const buildings = sanitizedBuildings.map((building) => Object.freeze({ ...building, requires: requiresById.get(building.id) ?? [] }));

  const stationRows = Array.isArray(value.stations) ? value.stations : [];
  const seenStationIds = new Set<string>();
  const sanitizedStations = stationRows.flatMap((row) => {
    if (!row || typeof row !== "object") return [];
    const input = row as Partial<StationArchetype>;
    const id = str(input.id, "");
    if (!id || seenStationIds.has(id)) return [];
    seenStationIds.add(id);
    return [{
      id,
      name: str(input.name, id),
      // Free starter outpost is cost 0 — do not force a positive floor.
      cost: nonNegativeInt(input.cost, 0),
      unlockTime: nonNegativeInt(input.unlockTime, 0),
      requires: stringArray(input.requires),
      garrisonBonus: nonNegativeInt(input.garrisonBonus, 0),
      marchBonus: nonNegativeInt(input.marchBonus, 0),
      defenseBonus: nonNegativeInt(input.defenseBonus, 0),
    }];
  });
  const stationIds = new Set(sanitizedStations.map((station) => station.id));
  const stationRequiresById = new Map(
    sanitizedStations.map((station) => [
      station.id,
      station.requires.filter((dep) => dep !== station.id && stationIds.has(dep)),
    ]),
  );
  const stationSettled = new Set<string>();
  const stationVisiting = new Set<string>();
  const settleStationRequires = (id: string): string[] => {
    if (stationSettled.has(id)) return stationRequiresById.get(id) ?? [];
    stationVisiting.add(id);
    const kept = (stationRequiresById.get(id) ?? []).filter((dep) => {
      if (stationVisiting.has(dep)) return false;
      settleStationRequires(dep);
      return true;
    });
    stationRequiresById.set(id, kept);
    stationVisiting.delete(id);
    stationSettled.add(id);
    return kept;
  };
  for (const id of stationIds) settleStationRequires(id);
  const stations = sanitizedStations.map((station) =>
    Object.freeze({ ...station, requires: stationRequiresById.get(station.id) ?? [] }));

  return Object.freeze({
    troops: Object.freeze(troops),
    buildings: Object.freeze(buildings),
    stations: Object.freeze(stations),
  }) as GameData;
};

// The trusted roster every later week reads from. Routed through the reader
// even though it is our own seed data — so an edit that breaks a rule here
// gets silently repaired the same way a corrupted save would, rather than
// shipping a dangling reference because it happened to come from this file.
export const GAME_DATA: GameData = readGameData({
  troops: SEED_TROOPS,
  buildings: SEED_BUILDINGS,
  stations: SEED_STATIONS,
});

// Plain text Ruby's briefing can include so troop and building context
// reaches her model as readable data, not decision logic duplicated into a
// prompt template. Whether any of this matters to her move is for her model
// to decide — this only says what is true.
export const gameDataBriefing = (data: GameData = GAME_DATA) => {
  const troopName = (id: string) => data.troops.find((troop) => troop.id === id)?.name ?? id;
  const troopLines = data.troops.map((troop) =>
    `${troop.name} (${troop.role}) — cost ${troop.cost}, ${troop.trainTime}s to train, ${troop.attack} attack, ${troop.health} health, ${troop.speed} speed` +
    (troop.counters.length ? `, strong against ${troop.counters.map(troopName).join(", ")}` : ""));
  const buildingLines = data.buildings.map((building) =>
    `${building.name} (${building.siteKind}) — cost ${building.cost}, ${building.buildTime}s to build` +
    (building.trains.length ? `, trains ${building.trains.map(troopName).join(", ")}` : "") +
    (building.requires.length ? `, requires ${building.requires.join(", ")}` : ""));
  const stationLines = (data.stations ?? []).map((station) =>
    `${station.name} (${station.id}) — unlock cost ${station.cost}, ${station.unlockTime}s` +
    (station.requires.length ? `, requires ${station.requires.join(", ")}` : ""));
  return [...troopLines, ...buildingLines, ...stationLines].join("\n");
};
