// The kingdom purse. Gems are the only currency: they train troops, raise
// buildings, unlock stations and buy from the shop, and they are earned in
// battle. This module is pure state: every function takes
// a clock and returns a new value. Nothing here reads localStorage or a server.
// Persistence is a later week; until then the wallet lives only while the page
// is open, which is enough to make costs and timers feel real.

import { GAME_DATA, type GameData } from "./game-data.js";

export type CurrencyBalances = {
  gems: number;
};

export type CurrencyKind = keyof CurrencyBalances;

export const STARTING_BALANCES: CurrencyBalances = Object.freeze({
  gems: 500,
});

export const emptyBalances = (): CurrencyBalances => ({ ...STARTING_BALANCES });

const nonNegative = (value: unknown, fallback: number) => {
  const parsed = Math.floor(Number(value));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

export const readBalances = (raw: unknown): CurrencyBalances => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<CurrencyBalances>;
  return {
    gems: nonNegative(value.gems, STARTING_BALANCES.gems),
  };
};

export const canAfford = (balances: CurrencyBalances, currency: CurrencyKind, cost: number) =>
  balances[currency] >= Math.max(0, Math.floor(cost));

export const spend = (
  balances: CurrencyBalances,
  currency: CurrencyKind,
  cost: number,
): CurrencyBalances | null => {
  const amount = Math.max(0, Math.floor(cost));
  if (!canAfford(balances, currency, amount)) return null;
  return { ...balances, [currency]: balances[currency] - amount };
};

export const credit = (
  balances: CurrencyBalances,
  currency: CurrencyKind,
  amount: number,
): CurrencyBalances => ({
  ...balances,
  [currency]: balances[currency] + Math.max(0, Math.floor(amount)),
});

// How often standing buildings pay their yield into the purse. Matches
// the battle production clock so the home screen and the field feel like one
// game rather than two different economies.
export const YIELD_INTERVAL_MS = 12_000;

export type EconomyJob =
  | {
      kind: "train";
      troopId: string;
      buildingId: string;
      startedAt: number;
      durationMs: number;
    }
  | {
      kind: "build";
      buildingId: string;
      startedAt: number;
      durationMs: number;
    }
  | {
      kind: "unlock";
      stationId: string;
      startedAt: number;
      durationMs: number;
    };

export type KingdomEconomy = {
  balances: CurrencyBalances;
  // Building archetype ids that currently stand. The starter hearth is always
  // here so a fresh session has income without a free pile of gems.
  buildings: string[];
  // Map-builder station skins the player may place. station1 starts unlocked.
  stationsUnlocked: string[];
  // How many of each troop archetype the kingdom holds.
  troops: Record<string, number>;
  jobs: EconomyJob[];
  // Cosmetic shop purchases for this session only.
  shopOwned: string[];
  // Wall clock of the last yield settlement. Passed in by the caller so tests
  // can advance time without sleeping.
  lastYieldAt: number;
};

export const freshKingdom = (now = 0): KingdomEconomy => ({
  balances: emptyBalances(),
  buildings: ["hearth"],
  stationsUnlocked: ["station1"],
  troops: {},
  jobs: [],
  shopOwned: [],
  lastYieldAt: now,
});

// Gems paid once per yield interval for the buildings that currently stand.
export const gemYieldPerInterval = (
  economy: KingdomEconomy,
  data: GameData = GAME_DATA,
): number => {
  const byId = new Map(data.buildings.map((building) => [building.id, building]));
  return economy.buildings.reduce((total, id) => total + (byId.get(id)?.yields ?? 0), 0);
};

// Settle every full interval that has passed since lastYieldAt. Partial
// intervals stay unpaid so a tab left open for 35 seconds on a 12s clock pays
// twice, not three times, and lastYieldAt advances by whole intervals only.
export const tickYields = (
  economy: KingdomEconomy,
  now: number,
  data: GameData = GAME_DATA,
): KingdomEconomy => {
  const elapsed = Math.max(0, now - economy.lastYieldAt);
  const intervals = Math.floor(elapsed / YIELD_INTERVAL_MS);
  if (intervals <= 0) return economy;
  const per = gemYieldPerInterval(economy, data);
  if (per <= 0) {
    return { ...economy, lastYieldAt: economy.lastYieldAt + intervals * YIELD_INTERVAL_MS };
  }
  return {
    ...economy,
    balances: credit(economy.balances, "gems", per * intervals),
    lastYieldAt: economy.lastYieldAt + intervals * YIELD_INTERVAL_MS,
  };
};

export type EconomyOutcome =
  | { ok: true; economy: KingdomEconomy }
  | { ok: false; reason: string; economy: KingdomEconomy };

export const buyShopItem = (
  economy: KingdomEconomy,
  item: { name: string; currency: CurrencyKind; cost: number },
): EconomyOutcome => {
  if (economy.shopOwned.includes(item.name)) {
    return { ok: false, reason: `${item.name} is already yours.`, economy };
  }
  const next = spend(economy.balances, item.currency, item.cost);
  if (!next) {
    return {
      ok: false,
      reason: `Need ${Math.max(0, Math.floor(item.cost) - economy.balances[item.currency])} more ${item.currency}.`,
      economy,
    };
  }
  return {
    ok: true,
    economy: {
      ...economy,
      balances: next,
      shopOwned: [...economy.shopOwned, item.name],
    },
  };
};

export type MatchResult = "victory" | "defeat" | "draw";

/** Capture gems are at stake until the result is settled. */
export const MATCH_REWARDS: Record<MatchResult, { gems: number }> = {
  victory: { gems: 150 },
  draw: { gems: 55 },
  defeat: { gems: 0 },
};

/** Optional victory bonuses from how the match was played. */
export type MatchRewardMods = {
  expedition?: boolean;
  surrendered?: boolean;
  captures?: number;
  /** Player trailed in monuments at some point, then won. */
  comeback?: boolean;
  /** Used at least three distinct tactics (march / arrow / deal / potion). */
  diverseTactics?: boolean;
  /** Honored a standing pledge or deal this match. */
  pledgeKept?: boolean;
};

export type MatchRewardBreakdown = {
  gems: number;
  lines: string[];
};

/** Base purse plus easy-tier performance modifiers. */
export const matchRewardBreakdown = (
  result: MatchResult,
  mods: MatchRewardMods = {},
  savings: number = BATTLE_GEMS.surrender,
): MatchRewardBreakdown => {
  const base = MATCH_REWARDS[result].gems;
  let gems = base;
  const lines = [`Base ${base}`];
  const captures = Number.isSafeInteger(mods.captures) && mods.captures! > 0 ? mods.captures! : 0;
  const pot = captures * BATTLE_GEMS.capture;
  if (pot && result !== "defeat") {
    gems += pot;
    lines.push(`Captures +${pot}`);
  } else if (pot) lines.push(`You lost ${pot} capture gems.`);
  if (result === "victory") {
    if (mods.comeback) {
      const bonus = Math.round(base * 0.5);
      gems += bonus;
      lines.push(`Comeback +${bonus}`);
    }
    if (mods.diverseTactics) {
      const bonus = Math.round(base * 0.2);
      gems += bonus;
      lines.push(`Varied tactics +${bonus}`);
    }
    if (mods.pledgeKept) {
      gems += 15;
      lines.push("Pledge kept +15");
    }
  }
  if (mods.expedition && !mods.surrendered) {
    gems += 25;
    lines.push("Field commission +25");
  }
  if (result === "defeat" && mods.surrendered) {
    gems -= surrenderCost(savings);
    lines.push(`Surrender cost ${-gems} gems.`);
  }
  return { gems, lines };
};

/** Battle rewards and costs. */
export const BATTLE_GEMS = {
  /** Taking one of the rival's monuments. */
  capture: 15,
  surrender: 125,
} as const;

export const surrenderCost = (savings: number) =>
  Math.min(BATTLE_GEMS.surrender, Math.max(0, Math.floor(savings)));

export const rewardMatch = (
  economy: KingdomEconomy,
  result: MatchResult,
  mods: MatchRewardMods = {},
): KingdomEconomy => {
  const { gems } = matchRewardBreakdown(result, mods, economy.balances.gems);
  return {
    ...economy,
    balances: gems < 0 ? spend(economy.balances, "gems", -gems)! : credit(economy.balances, "gems", gems),
  };
};

const buildingById = (data: GameData, id: string) => data.buildings.find((building) => building.id === id);
const troopById = (data: GameData, id: string) => data.troops.find((troop) => troop.id === id);
const stationById = (data: GameData, id: string) => data.stations.find((station) => station.id === id);

export const canBuild = (
  economy: KingdomEconomy,
  buildingId: string,
  data: GameData = GAME_DATA,
): EconomyOutcome => {
  const building = buildingById(data, buildingId);
  if (!building) return { ok: false, reason: `No building named ${buildingId}.`, economy };
  if (economy.buildings.includes(buildingId)) {
    return { ok: false, reason: `${building.name} already stands.`, economy };
  }
  if (economy.jobs.some((job) => job.kind === "build" && job.buildingId === buildingId)) {
    return { ok: false, reason: `${building.name} is already under construction.`, economy };
  }
  const missing = building.requires.filter((id) => !economy.buildings.includes(id));
  if (missing.length) {
    const names = missing.map((id) => buildingById(data, id)?.name ?? id).join(", ");
    return { ok: false, reason: `${building.name} needs ${names} first.`, economy };
  }
  if (!canAfford(economy.balances, "gems", building.cost)) {
    return { ok: false, reason: `Need ${building.cost} gems to raise ${building.name}.`, economy };
  }
  return { ok: true, economy };
};

export const startBuild = (
  economy: KingdomEconomy,
  buildingId: string,
  now: number,
  data: GameData = GAME_DATA,
): EconomyOutcome => {
  const gate = canBuild(economy, buildingId, data);
  if (!gate.ok) return gate;
  const building = buildingById(data, buildingId)!;
  const next = spend(economy.balances, "gems", building.cost)!;
  return {
    ok: true,
    economy: {
      ...economy,
      balances: next,
      jobs: [
        ...economy.jobs,
        {
          kind: "build",
          buildingId,
          startedAt: now,
          durationMs: building.buildTime * 1000,
        },
      ],
    },
  };
};

export const canTrain = (
  economy: KingdomEconomy,
  troopId: string,
  data: GameData = GAME_DATA,
): EconomyOutcome => {
  const troop = troopById(data, troopId);
  if (!troop) return { ok: false, reason: `No troop named ${troopId}.`, economy };
  const trainer = data.buildings.find(
    (building) => economy.buildings.includes(building.id) && building.trains.includes(troopId),
  );
  if (!trainer) {
    return { ok: false, reason: `Nothing you hold can train ${troop.name}.`, economy };
  }
  if (economy.jobs.some((job) => job.kind === "train")) {
    return { ok: false, reason: "A troop is already in training.", economy };
  }
  if (!canAfford(economy.balances, "gems", troop.cost)) {
    return { ok: false, reason: `Need ${troop.cost} gems to train ${troop.name}.`, economy };
  }
  return { ok: true, economy };
};

export const startTrain = (
  economy: KingdomEconomy,
  troopId: string,
  now: number,
  data: GameData = GAME_DATA,
): EconomyOutcome => {
  const gate = canTrain(economy, troopId, data);
  if (!gate.ok) return gate;
  const troop = troopById(data, troopId)!;
  const trainer = data.buildings.find(
    (building) => economy.buildings.includes(building.id) && building.trains.includes(troopId),
  )!;
  const next = spend(economy.balances, "gems", troop.cost)!;
  return {
    ok: true,
    economy: {
      ...economy,
      balances: next,
      jobs: [
        ...economy.jobs,
        {
          kind: "train",
          troopId,
          buildingId: trainer.id,
          startedAt: now,
          durationMs: troop.trainTime * 1000,
        },
      ],
    },
  };
};

export const canUnlockStation = (
  economy: KingdomEconomy,
  stationId: string,
  data: GameData = GAME_DATA,
): EconomyOutcome => {
  const station = stationById(data, stationId);
  if (!station) return { ok: false, reason: `No station named ${stationId}.`, economy };
  if (economy.stationsUnlocked.includes(stationId)) {
    return { ok: false, reason: `${station.name} is already unlocked.`, economy };
  }
  if (economy.jobs.some((job) => job.kind === "unlock" && job.stationId === stationId)) {
    return { ok: false, reason: `${station.name} is already unlocking.`, economy };
  }
  const missing = station.requires.filter((id) => !economy.stationsUnlocked.includes(id));
  if (missing.length) {
    const names = missing.map((id) => stationById(data, id)?.name ?? id).join(", ");
    return { ok: false, reason: `${station.name} needs ${names} first.`, economy };
  }
  if (!canAfford(economy.balances, "gems", station.cost)) {
    return { ok: false, reason: `Need ${station.cost} gems to unlock ${station.name}.`, economy };
  }
  return { ok: true, economy };
};

export const startUnlockStation = (
  economy: KingdomEconomy,
  stationId: string,
  now: number,
  data: GameData = GAME_DATA,
): EconomyOutcome => {
  const gate = canUnlockStation(economy, stationId, data);
  if (!gate.ok) return gate;
  const station = stationById(data, stationId)!;
  // Free instant unlock (station1) — no job, just mark it. Higher tiers pay
  // now and finish when unlockTime elapses.
  if (station.cost === 0 && station.unlockTime === 0) {
    return {
      ok: true,
      economy: {
        ...economy,
        stationsUnlocked: economy.stationsUnlocked.includes(stationId)
          ? economy.stationsUnlocked
          : [...economy.stationsUnlocked, stationId],
      },
    };
  }
  const next = spend(economy.balances, "gems", station.cost)!;
  return {
    ok: true,
    economy: {
      ...economy,
      balances: next,
      jobs: [
        ...economy.jobs,
        {
          kind: "unlock",
          stationId,
          startedAt: now,
          durationMs: station.unlockTime * 1000,
        },
      ],
    },
  };
};

// Finish every job whose duration has elapsed. Buildings join the standing
// list; trained troops increment the count. Incomplete jobs stay queued.
export const tickJobs = (economy: KingdomEconomy, now: number): KingdomEconomy => {
  // The wallet commits by identity. An idle tab must not overwrite a newer purchase.
  if (!economy.jobs.length) return economy;
  const finished: EconomyJob[] = [];
  const pending: EconomyJob[] = [];
  for (const job of economy.jobs) {
    if (now - job.startedAt >= job.durationMs) finished.push(job);
    else pending.push(job);
  }
  if (!finished.length) return { ...economy, jobs: pending };

  let buildings = [...economy.buildings];
  let stationsUnlocked = [...economy.stationsUnlocked];
  const troops = { ...economy.troops };
  for (const job of finished) {
    if (job.kind === "build" && !buildings.includes(job.buildingId)) {
      buildings = [...buildings, job.buildingId];
    }
    if (job.kind === "train") {
      troops[job.troopId] = (troops[job.troopId] ?? 0) + 1;
    }
    if (job.kind === "unlock" && !stationsUnlocked.includes(job.stationId)) {
      stationsUnlocked = [...stationsUnlocked, job.stationId];
    }
  }
  return { ...economy, buildings, stationsUnlocked, troops, jobs: pending };
};

// One home-screen heartbeat: settle income, then settle finished work.
export const tickEconomy = (
  economy: KingdomEconomy,
  now: number,
  data: GameData = GAME_DATA,
): KingdomEconomy => tickJobs(tickYields(economy, now, data), now);

// Only paid work advances offline. Restoring a save never awards idle gems.
export function readKingdom(raw: unknown, now: number): KingdomEconomy {
  const wallet = freshKingdom(now);
  if (!raw || typeof raw !== "object") return wallet;
  const saved = raw as Partial<KingdomEconomy>;
  const names = (list: unknown) => Array.isArray(list)
    ? [...new Set(list.filter((v): v is string => typeof v === "string" && v.length > 0 && v.length <= 120))]
    : [];
  wallet.balances = readBalances(saved.balances);
  wallet.buildings = [...new Set(["hearth", ...names(saved.buildings).filter(id => buildingById(GAME_DATA, id))])];
  wallet.stationsUnlocked = [...new Set(["station1", ...names(saved.stationsUnlocked).filter(id => stationById(GAME_DATA, id))])];
  wallet.shopOwned = names(saved.shopOwned);
  for (const { id } of GAME_DATA.troops) {
    const count = saved.troops?.[id];
    if (count && Number.isSafeInteger(count) && count > 0) wallet.troops[id] = count;
  }
  if (Array.isArray(saved.jobs)) wallet.jobs = saved.jobs.filter(job => {
    if (!job || !Number.isSafeInteger(job.startedAt) || job.startedAt < 0 || job.startedAt > now ||
        !Number.isSafeInteger(job.durationMs) || job.durationMs <= 0) return false;
    switch (job.kind) {
      case "build": return !!buildingById(GAME_DATA, job.buildingId);
      case "unlock": return !!stationById(GAME_DATA, job.stationId);
      case "train": return wallet.buildings.includes(job.buildingId) &&
        !!buildingById(GAME_DATA, job.buildingId)?.trains.includes(job.troopId);
      default: return false;
    }
  });
  return tickJobs(wallet, now);
}
