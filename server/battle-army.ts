import { GAME_DATA } from "./game-data.js";
import type { ClashResult } from "./battle-combat.js";

const DEFAULT_TROOP = "pikeman";
const MIN_CASTLE_GARRISON = 9;

const byId = new Map(GAME_DATA.troops.map((troop) => [troop.id, troop]));

export const knownTroopId = (id: string | undefined) =>
  Boolean(id && byId.has(id));

// Expand the home-trained bag into a spawn order. Empty bag → default pikemen
// so a fresh fight still fields a castle garrison.
export const expandBattleRoster = (
  troops: Record<string, number>,
  minimum = MIN_CASTLE_GARRISON,
): string[] => {
  const roster: string[] = [];
  for (const troop of GAME_DATA.troops) {
    const count = Math.max(0, Math.floor(Number(troops[troop.id]) || 0));
    for (let i = 0; i < count; i++) roster.push(troop.id);
  }
  while (roster.length < minimum) roster.push(DEFAULT_TROOP);
  return roster;
};

/** Human-readable trained bag, e.g. "2 Pikemen · 1 Archer". Empty bag → "". */
export const formatArmySummary = (
  troops: Record<string, number>,
): string => {
  const parts: string[] = [];
  for (const troop of GAME_DATA.troops) {
    const count = Math.max(0, Math.floor(Number(troops[troop.id]) || 0));
    if (count > 0) parts.push(`${count} ${count === 1 ? troop.name : troop.id === "pikeman" ? "Pikemen" : troop.name + "s"}`);
  }
  return parts.join(" · ");
};

export const trainedArmyCount = (troops: Record<string, number>): number =>
  Object.values(troops).reduce(
    (sum, count) => sum + Math.max(0, Math.floor(Number(count) || 0)),
    0,
  );

// Ruby has no lobby buildings, so her homes walk this fixed line instead of
// fielding a pikeman on every tick. No scout: scouts alone cannot take ground.
export const RUBY_TROOP_LINE = ["pikeman", "archer", "lancer"] as const;

/** The troop a Ruby home fields next. Index is how many it has fielded so far. */
export const rubyProducedTroop = (alreadyFielded: number): string => {
  const index = Math.max(0, Math.floor(Number(alreadyFielded) || 0));
  return RUBY_TROOP_LINE[index % RUBY_TROOP_LINE.length];
};

/**
 * The troop type Ruby marches when she attacks, or undefined to send whoever
 * stands first. She sends archers when the station can fill the whole march
 * with them, because an archer beats a pikeman and lives. She does not when a
 * defender counters archers, a lancer for one: those archers would die without
 * landing a blow. Against an archer garrison she sends lancers the same way,
 * and keeps them home when a pikeman stands ready to counter the charge.
 */
export const rubyAttackTroop = (
  stationed: readonly (string | undefined)[],
  amount: number,
  defenders: readonly (string | undefined)[],
): string | undefined => {
  const want = Math.max(1, Math.floor(Number(amount) || 0));
  const canFill = (troopId: string) =>
    stationed.filter((id) => id === troopId).length >= want;
  const huntedBy = (troopId: string) =>
    defenders.some((id) =>
      Boolean(id && byId.get(id)?.counters.includes(troopId)),
    );
  if (canFill("archer") && !huntedBy("archer")) return "archer";
  if (
    canFill("lancer") &&
    !huntedBy("lancer") &&
    defenders.some((id) => id === "archer")
  ) {
    return "lancer";
  }
  return undefined;
};

// Dress colors so an Archer does not look like a Pikeman.
/** March time relative to a pikeman. A scout is faster; a catapult is slower. */
export const troopMarchScale = (troopId: string | undefined) => {
  const speed = (troopId ? byId.get(troopId)?.speed : undefined) ?? 3;
  return 3 / Math.max(1, speed);
};

/** True when every body in the march is a scout. One pikeman makes it false. */
export const scoutsAlone = (troopIds: readonly (string | undefined)[]) =>
  troopIds.length > 0 && troopIds.every((id) => id === "scout");

export const troopDressColor = (
  troopId: string | undefined,
  faction: "player" | "ruby",
): number => {
  const fallback = faction === "player" ? 0x4d80b8 : 0xb83f50;
  const troop = troopId ? byId.get(troopId) : undefined;
  if (!troop) return fallback;
  const palette: Record<string, number> = {
    pikeman: faction === "player" ? 0x4d80b8 : 0xb83f50,
    archer: faction === "player" ? 0x3d9b6e : 0xff7a18,
    lancer: faction === "player" ? 0x6b4d9e : 0xa33d55,
    knight: faction === "player" ? 0xc9a227 : 0xd4683a,
    catapult: faction === "player" ? 0x8a6b4a : 0x8a3d45,
    medic: faction === "player" ? 0xe8d5c4 : 0xe0b0b8,
    scout: faction === "player" ? 0x5a9bb8 : 0xc07080,
  };
  return palette[troop.id] ?? fallback;
};

// Typed clash: each trained troop fights with its GAME_DATA attack/health and
// counter bonus. Untyped anonymous spears (no troopId) keep the old 1:1 trade.

/** One face-off the board resolved, in order. The map plays these as slashes. */
export type ClashDuel = {
  attackerIndex: number;
  defenderIndex: number;
  attackerDies: boolean;
  defenderDies: boolean;
};

export type TypedClashPlan = ClashResult & {
  survivingAttackers: (string | undefined)[];
  survivingDefenders: (string | undefined)[];
  duels: ClashDuel[];
};

const resolveOneBout = (
  aId: string | undefined,
  dId: string | undefined,
  // Health the defender has left from earlier bouts. Fresh when omitted.
  defenderHealth?: number,
): { attackerDies: boolean; defenderDies: boolean; defenderHealth: number } => {
  const aStat = aId ? byId.get(aId) : undefined;
  const dStat = dId ? byId.get(dId) : undefined;
  // Anonymous spears: one dies each side (legacy 1:1).
  if (!aStat || !dStat)
    return { attackerDies: true, defenderDies: true, defenderHealth: 0 };

  let aHp = aStat.health;
  let dHp = defenderHealth ?? dStat.health;
  const aHit = aStat.attack * (aStat.counters.includes(dStat.id) ? 1.5 : 1);
  const dHit = dStat.attack * (dStat.counters.includes(aStat.id) ? 1.5 : 1);
  // Two troops that cannot hurt each other, a medic on a medic, would trade
  // forever. The one holding the ground keeps it.
  if (aHit <= 0 && dHit <= 0)
    return { attackerDies: true, defenderDies: false, defenderHealth: dHp };
  // Faster troop strikes first; equal speed trades blows in the same beat, so
  // two of the same troop still remove each other like the plain trade.
  if (aStat.speed === dStat.speed) {
    while (aHp > 0 && dHp > 0) {
      dHp -= aHit;
      aHp -= dHit;
    }
  } else {
    const aFirst = aStat.speed > dStat.speed;
    while (aHp > 0 && dHp > 0) {
      if (aFirst) {
        dHp -= aHit;
        if (dHp <= 0) break;
        aHp -= dHit;
      } else {
        aHp -= dHit;
        if (aHp <= 0) break;
        dHp -= aHit;
      }
    }
  }
  return { attackerDies: aHp <= 0, defenderDies: dHp <= 0, defenderHealth: dHp };
};

export const planTypedClash = (
  attackers: (string | undefined)[],
  defenders: (string | undefined)[],
  friendly: boolean,
): TypedClashPlan => {
  if (friendly) {
    return {
      kind: "reinforcement",
      attackerFalls: 0,
      finalTroops: defenders.length + attackers.length,
      captured: false,
      survivingAttackers: [...attackers],
      survivingDefenders: [...defenders, ...attackers],
      duels: [],
    };
  }

  const atk = attackers.map((id, index) => ({ id, index }));
  const def = defenders.map((id, index) => ({
    id,
    index,
    health: undefined as number | undefined,
  }));
  const duels: ClashDuel[] = [];
  const heldBack: typeof atk = [];
  let attackerFalls = 0;

  // One attacker fights one defender, then stops. A survivor does not walk
  // down the rest of the garrison, so a smaller force cannot wipe a larger one.
  // The defender keeps its wounds for the next attacker, so numbers still wear
  // down a troop that beats each of them alone.
  while (atk.length && def.length) {
    const a = atk.shift()!;
    const d = def[0];
    const bout = resolveOneBout(a.id, d.id, d.health);
    d.health = bout.defenderHealth;
    duels.push({
      attackerIndex: a.index,
      defenderIndex: d.index,
      attackerDies: bout.attackerDies,
      defenderDies: bout.defenderDies,
    });
    if (bout.attackerDies) attackerFalls += 1;
    else heldBack.push(a);
    if (bout.defenderDies) def.shift();
  }

  const survivingAttackers = [...heldBack, ...atk].map((entry) => entry.id);
  const survivingDefenders = def.map((entry) => entry.id);
  const captured = survivingDefenders.length === 0 && survivingAttackers.length > 0;
  return {
    kind: "attack",
    attackerFalls,
    finalTroops: captured ? survivingAttackers.length : survivingDefenders.length,
    captured,
    survivingAttackers,
    survivingDefenders,
    duels,
  };
};

export const resolveTypedClash = (
  attackers: (string | undefined)[],
  defenders: (string | undefined)[],
  friendly: boolean,
): ClashResult & { survivingAttackers: (string | undefined)[]; survivingDefenders: (string | undefined)[] } => {
  const { duels: _duels, ...result } = planTypedClash(attackers, defenders, friendly);
  return result;
};

// An attack march on the board. planTypedClash says who wins each bout; this
// says what the march leaves on the ground.

export type MarchOutcome = {
  /** True when the destination changes hands. */
  captured: boolean;
  /** Marching troops that do not come out of the attack. */
  attackerFalls: number;
  /** Garrison left on the destination, before any building cap. */
  finalTroops: number;
  /** Who that garrison is, by troop id. */
  roster: string[];
  /** One flag per marching troop, in march order. */
  fallen: boolean[];
  /** Bouts the marching troops fought. Indexes are into the two lists given. */
  duels: ClashDuel[];
  /** Defenders that are dead once every bout is fought. */
  slainDefenders: number[];
};

/**
 * Extra phantom attackers a Rage potion lends: half again the march, rounded
 * up, copying the troop types that are already walking. They hold no ground.
 */
export const rageVanguard = (marching: readonly string[]): string[] => {
  const bonus = Math.max(0, Math.ceil(marching.length * 0.5));
  if (bonus < 1 || marching.length < 1) return [];
  const out: string[] = [];
  for (let i = 0; i < bonus; i++) {
    out.push(marching[i % marching.length] ?? "pikeman");
  }
  return out;
};

// Only potion strikes consume Rage and trigger its animation.
export function marchBonuses(marching: readonly string[], armory: boolean, rage: boolean) {
  const vanguard = rage ? rageVanguard(marching) : [];
  const rageStrikes = vanguard.length;
  if (armory && marching.length) vanguard.push(marching[0] ?? "pikeman");
  return { vanguard, rageStrikes };
}

/**
 * Resolve an attack by the troops that marched.
 *
 * A march that does not take the ground does not come home, so a lost fight
 * costs every troop sent. A march that takes it keeps the troops that won
 * their bout or never had to fight. Scouts alone clear a garrison and still
 * cannot hold it.
 *
 * `vanguard` fights ahead of the march and holds no ground. It is the extra
 * force a potion lends, with no bodies on the road.
 */
export const resolveMarch = (
  marching: readonly string[],
  defenders: readonly string[],
  vanguard: readonly string[] = [],
  options?: { defenderBonus?: number },
): MarchOutcome => {
  const bonus = Math.max(0, Math.floor(Number(options?.defenderBonus) || 0));
  const defenderBonus = Math.min(4, bonus);
  const defendersWithBonus = defenderBonus > 0
    ? [...defenders, ...Array.from({ length: defenderBonus }, () => "pikeman")]
    : [...defenders];
  const lead = vanguard.length;
  const plan = planTypedClash([...vanguard, ...marching], defendersWithBonus as (string | undefined)[], false);
  const died = new Set(
    plan.duels
      .filter((duel) => duel.attackerDies)
      .map((duel) => duel.attackerIndex),
  );
  const standing = marching.filter((_, index) => !died.has(lead + index));

  const deadDefenders = new Set(
    plan.duels
      .filter((duel) => duel.defenderDies)
      .map((duel) => duel.defenderIndex),
  );

  const realHolders = defenders
    .map((id, index) => ({ id, index }))
    .filter((entry) => !deadDefenders.has(entry.index))
    .map((entry) => entry.id);
  const virtualHolders = defenderBonus > 0
    ? defendersWithBonus
        .map((_, index) => index)
        .filter((index) => index >= defenders.length && !deadDefenders.has(index))
        .length
    : 0;

  const captured =
    realHolders.length === 0 &&
    virtualHolders === 0 &&
    standing.length > 0 &&
    !scoutsAlone(marching);
  const fallen = marching.map((_, index) => !captured || died.has(lead + index));
  const roster = captured ? standing : realHolders;
  return {
    captured,
    attackerFalls: fallen.filter(Boolean).length,
    finalTroops: roster.length,
    roster,
    fallen,
    duels: plan.duels
      .filter((duel) => duel.attackerIndex >= lead && duel.defenderIndex < defenders.length)
      .map((duel) => ({
        ...duel,
        attackerIndex: duel.attackerIndex - lead,
        attackerDies: fallen[duel.attackerIndex - lead],
      })),
    slainDefenders: [
      ...new Set(
        plan.duels
          .filter((duel) => duel.defenderDies && duel.defenderIndex < defenders.length)
          .map((duel) => duel.defenderIndex),
      ),
    ],
  };
};
