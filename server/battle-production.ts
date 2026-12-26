// Home troop production clock — pure elapsed-time accounting that used to
// live inside RubyBattleMap's THREE.js setup. The map still spawns the scouts;
// this only decides whose homes are due and how much of the current interval
// has been spent, so a test can advance the clock without a renderer.

export type ProductionOwner = "player" | "ruby";

export type ProductionClock = {
  playerElapsed: number;
  rubyElapsed: number;
  playerIntervalSeconds: number;
  rubyIntervalSeconds: number;
};

export const HOME_TROOP_CAP = 4;

// Outposts do not produce. They still cannot hold an unlimited stack.
// The building shows the count against this number.
export const OUTPOST_TROOP_CAP = 6;

export const defaultProductionClock = (
  intervalSeconds = 12,
): ProductionClock => ({
  playerElapsed: 0,
  rubyElapsed: 0,
  playerIntervalSeconds: intervalSeconds,
  rubyIntervalSeconds: intervalSeconds,
});

// Cap a single measured wall-clock sample so a tab left backgrounded for
// minutes does not dump an army onto the board the moment it is focused
// again. Applied by the caller before ticking — the clock itself trusts the
// seconds it is handed.
export const clampProductionTickSeconds = (seconds: number, cap = 2) =>
  Math.min(cap, Math.max(0, seconds));

export type ProductionTick = {
  clock: ProductionClock;
  spawnPlayer: boolean;
  spawnRuby: boolean;
  playerProgress: number;
  rubyProgress: number;
};

export const tickProduction = (
  clock: ProductionClock,
  secondsElapsed: number,
): ProductionTick => {
  const seconds = Math.max(0, secondsElapsed);
  let playerElapsed = clock.playerElapsed + seconds;
  let rubyElapsed = clock.rubyElapsed + seconds;
  let spawnPlayer = false;
  let spawnRuby = false;
  if (rubyElapsed >= clock.rubyIntervalSeconds) {
    rubyElapsed = 0;
    spawnRuby = true;
  }
  if (playerElapsed >= clock.playerIntervalSeconds) {
    playerElapsed = 0;
    spawnPlayer = true;
  }
  return {
    clock: {
      ...clock,
      playerElapsed,
      rubyElapsed,
    },
    spawnPlayer,
    spawnRuby,
    playerProgress: playerElapsed / clock.playerIntervalSeconds,
    rubyProgress: rubyElapsed / clock.rubyIntervalSeconds,
  };
};

export const productionProgressFor = (
  clock: ProductionClock,
  owner: ProductionOwner,
) =>
  owner === "ruby"
    ? clock.rubyElapsed / clock.rubyIntervalSeconds
    : clock.playerElapsed / clock.playerIntervalSeconds;

/** Ring stays lit only while the home can still accept another troop. */
export const homeAcceptsProduction = (
  troops: number,
  cap: number = HOME_TROOP_CAP,
) => troops < cap;

export type HomeTroopKind = "pikeman" | "archer";

export type HomeProductionSite = {
  owner?: string;
  monumentKind?: string;
  spawnTroopKind?: string;
  troops?: number;
  roster?: string[];
};

export const homeTroopKind = (site: HomeProductionSite): HomeTroopKind =>
  site.spawnTroopKind === "archer" ? "archer" : "pikeman";

export const setHomeTroopChoice = (
  site: HomeProductionSite,
  owner: ProductionOwner,
  choice: unknown,
): boolean => {
  if (site.owner !== owner || site.monumentKind !== "home") return false;
  if (choice !== "pikeman" && choice !== "archer") return false;
  site.spawnTroopKind = choice;
  return true;
};

export const produceHomeTroop = (
  site: HomeProductionSite,
  owner: ProductionOwner,
  cap = HOME_TROOP_CAP,
) => {
  if (site.owner !== owner || site.monumentKind !== "home") return undefined;
  const troops = Math.max(0, Math.floor(Number(site.troops) || 0));
  if (!homeAcceptsProduction(troops, cap)) return undefined;
  const troopId = homeTroopKind(site);
  const roster = (site.roster ?? []).slice(0, troops);
  while (roster.length < troops) roster.push("pikeman");
  return { troopId, roster: [...roster, troopId], troops: troops + 1 };
};

export type ProductionBoardSite = HomeProductionSite & {
  id: string;
  position: { x: number; z: number };
};

export const chooseRubyHomeTroops = (
  sites: readonly ProductionBoardSite[],
): { id: string; troopKind: HomeTroopKind }[] => {
  const homes = sites.filter(site => site.owner === "ruby" && site.monumentKind === "home");
  const enemies = sites.filter(site => site.owner === "player");
  const enemyPikemen = enemies.reduce((total, site) => total + (site.roster ?? []).filter(kind => kind === "pikeman").length, 0);
  const enemyTroops = enemies.reduce((total, site) => total + Math.max(0, site.troops ?? 0), 0);
  const archerShare = Math.max(0.3, Math.min(0.7, enemyPikemen / Math.max(1, enemyTroops)));
  const archerHomes = homes.length < 2 ? 0 : Math.max(1, Math.min(homes.length - 1, Math.round(homes.length * archerShare)));
  const threat = (home: ProductionBoardSite) => enemies.reduce((score, enemy) => {
    const pikemen = (enemy.roster ?? []).filter(kind => kind === "pikeman").length;
    const distance = Math.hypot(home.position.x - enemy.position.x, home.position.z - enemy.position.z);
    return score + pikemen / (1 + distance);
  }, 0);
  return [...homes]
    .sort((first, second) => threat(second) - threat(first) || first.id.localeCompare(second.id))
    .map((home, index) => ({ id: home.id, troopKind: index < archerHomes ? "archer" : "pikeman" }));
};

// One round ends after both sides act. Preserve fractional work when a
// granary changes hands. Damage costs the current round, never a whole wave.
export function recruitmentStep(progress: number, interval: number, hit: boolean, full: boolean) {
  const rate = 4 / interval;
  const next = full ? 0 : progress + (hit ? 0 : rate);
  const recruited = next >= 1 - 1e-8;
  const remaining = recruited ? Math.max(0, next - 1) : next;
  return { recruited, progress: remaining, rounds: Math.ceil((1 - remaining) / rate - 1e-8) };
}
