import type { Monument } from "./sovereign-engine.js";
import { acceptsPikemen, marchingTroops, type TroopGarrison } from "./troop-rules.js";
import { hasMarchPath, marchRoute, type MapPoint } from "./hex-board.js";
import {
  CONQUEST_LAYOUT_V1,
  isAdjacent,
  siteById,
  type ConquestLayout,
} from "./conquest-map.js";

export type BattleOwner = "player" | "ruby" | "neutral";
/** Battle kinds on the conquest board. Legacy home/outpost treated as node. */
export type BattleMonumentKind = "castle" | "node" | "home" | "outpost";

export type PlayerMoveMonument = TroopGarrison & {
  position?: MapPoint;
  id?: string;
  name?: string;
  owner: BattleOwner;
  kind: BattleMonumentKind;
  originOwner: BattleOwner;
};

const siteId = (monument: PlayerMoveMonument) =>
  monument.id || monument.name || "";

const asNodeKind = (kind: BattleMonumentKind) =>
  kind === "castle" ? "castle" : "node";

const onConquestGraph = (from: string, to: string, layout: ConquestLayout) =>
  Boolean(siteById(from, layout) && siteById(to, layout));

/** Legacy kind rules for fixtures that are not on CONQUEST_LAYOUT_V1. */
const legacyPlayerMove = (
  source: PlayerMoveMonument,
  destination: PlayerMoveMonument,
) => {
  if (source.owner !== "player" || (source.troops!==undefined && marchingTroops(source)<1) || source.frozenMs!>0) return false;
  const isOwnedOutpost =
    destination.owner === "player" &&
    (destination.kind === "outpost" || destination.kind === "node");
  const isPlayerCastle =
    destination.owner === "player" &&
    destination.kind === "castle" &&
    destination.originOwner === "player";
  const isEnemy =
    destination.owner === "ruby" || destination.owner === "neutral";

  if (source.kind === "home") return isOwnedOutpost || isPlayerCastle;
  if (source.kind === "outpost" || source.kind === "node")
    return isOwnedOutpost || isPlayerCastle || isEnemy;
  if (source.kind === "castle") return isOwnedOutpost || isEnemy;
  return false;
};

// Blue can spend a turn reinforcing any owned site along open terrain.
// Cache the geometry only. Ownership, garrison and capacity change every turn.
const reliefRoutes = new Map<string, ReturnType<typeof marchRoute>>();
const relief = (from: PlayerMoveMonument, to: PlayerMoveMonument) =>
  from.owner === "player" && to.owner === "player";

export function orderRoute(from: PlayerMoveMonument, to: PlayerMoveMonument, blocked?: ReadonlySet<string>) {
  const a = from.position, b = to.position;
  if (!a || !b) return null;
  if (!relief(from, to)) return marchRoute(a, b, undefined, blocked);
  const key = `${a.x},${a.z}:${b.x},${b.z}:${blocked?.size ? [...blocked].sort().join("|") : ""}`;
  const cached = reliefRoutes.get(key);
  if (cached !== undefined) return cached;
  const route = marchRoute(a, b, 100, blocked);
  if (reliefRoutes.size >= 256) reliefRoutes.clear();
  reliefRoutes.set(key, route);
  return route;
}

/**
 * Player may march from an owned place to an adjacent place they border —
 * reinforce own ground, claim neutral, or attack enemy.
 * Boards on CONQUEST_LAYOUT_V1 use the neighbor graph; other fixtures keep
 * the older kind-based rules so diplomacy tests stay meaningful.
 */
export const canPlayerMove = (
  source: PlayerMoveMonument,
  destination: PlayerMoveMonument,
  layout: ConquestLayout = CONQUEST_LAYOUT_V1,
  blocked?: ReadonlySet<string>,
) => {
  if (source.owner !== "player" || (source.troops!==undefined && marchingTroops(source)<1) || source.frozenMs!>0) return false;
  if (destination.owner === source.owner && !acceptsPikemen(destination)) return false;
  const from = siteId(source);
  const to = siteId(destination);
  if (!from || !to || from === to) return false;
  if (source.position || destination.position) {
    if (relief(source, destination)) return Boolean(orderRoute(source, destination, blocked));
    return (onConquestGraph(from, to, layout) || legacyPlayerMove(source, destination)) &&
      Boolean(source.position && destination.position && hasMarchPath(source.position, destination.position, blocked));
  }
  if (onConquestGraph(from, to, layout)) {
    if (!isAdjacent(from, to, layout)) return false;
    return (
      destination.owner === "neutral" ||
      destination.owner === "player" ||
      destination.owner === "ruby"
    );
  }
  return legacyPlayerMove(source, destination);
};

const asMover = (site: Monument): PlayerMoveMonument => ({
  ...site,
  kind: site.kind === "castle" || site.kind === "home" || site.kind === "outpost" ? site.kind : "node",
  originOwner: site.origin ?? site.owner,
});

export const playerRouteOpen = (source: Monument, target: Monument, blocked?: ReadonlySet<string>) =>
  canPlayerMove(asMover(source), asMover(target), CONQUEST_LAYOUT_V1, blocked);

/** Ruby marches under the same adjacency rule from her owned ground. */
export const canRubyMove = (
  source: PlayerMoveMonument,
  destination: PlayerMoveMonument,
  layout: ConquestLayout = CONQUEST_LAYOUT_V1,
) => {
  if (source.owner !== "ruby" || (source.troops!==undefined && marchingTroops(source)<1) || source.frozenMs!>0) return false;
  if (destination.owner === source.owner && !acceptsPikemen(destination)) return false;
  const from = siteId(source);
  const to = siteId(destination);
  if (!from || !to || from === to) return false;
  if (source.position || destination.position) {
    const canMarch = destination.owner === "ruby" || source.kind !== "home";
    return canMarch && Boolean(source.position && destination.position && hasMarchPath(source.position, destination.position));
  }
  if (onConquestGraph(from, to, layout)) {
    if (!isAdjacent(from, to, layout)) return false;
    return (
      destination.owner === "neutral" ||
      destination.owner === "ruby" ||
      destination.owner === "player"
    );
  }
  // Legacy: ruby attacks from outposts / any owned ground to enemy or reinforce.
  if (destination.owner === "ruby") return true;
  if (destination.owner === "player" || destination.owner === "neutral") {
    return source.kind === "outpost" || source.kind === "node" || source.kind === "castle";
  }
  return false;
};

export type SitePlacement = { x: number; z: number };

/**
 * Legacy helper for map-builder flair fill. Battle monuments no longer use
 * matched homes/stations — they come from CONQUEST_LAYOUT_V1.
 */
export const matchedSites = (
  built: SitePlacement[],
  pattern: SitePlacement[],
): SitePlacement[] => [
  ...built.slice(0, pattern.length),
  ...pattern.slice(built.length),
];

export { asNodeKind, CONQUEST_LAYOUT_V1, isAdjacent };

// The palace can reclaim a lost local outpost. Raids still need a forward base.
export const rivalCanLaunch = (kind: string | undefined, targetKind: string | undefined, origin: string | undefined) =>
  kind === "outpost" || (kind === "castle" && targetKind === "outpost" && origin === "ruby");
