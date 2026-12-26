/**
 * Fixed conquest board: two castles far apart on the map's wide axis (east↔west),
 * many neutral nodes between them, marches only along neighbor edges.
 */

export type ConquestSiteId = string;

export type ConquestSite = {
  id: ConquestSiteId;
  kind: "castle" | "node";
  /** Starting owner. Nodes begin neutral. */
  owner: "player" | "ruby" | "neutral";
  origin: "player" | "ruby" | "neutral";
  x: number;
  z: number;
  /** Visible letter for nodes; castles use Castle/Palace. */
  label: string;
  /** Opening garrison. */
  troops: number;
};

export type ConquestLayout = {
  id: string;
  sites: ConquestSite[];
  /** Undirected edges as [a, b] pairs. */
  edges: [ConquestSiteId, ConquestSiteId][];
};

const edge = (a: ConquestSiteId, b: ConquestSiteId): [ConquestSiteId, ConquestSiteId] =>
  a < b ? [a, b] : [b, a];

/**
 * Belts along the wide east↔west axis (player east → ruby west).
 * Shifted west so the player keep sits inside the field and the empty
 * stretch past Ruby's palace gets used.
 * Flanks stay on the thin north/south axis.
 */
const NODE_X_BELTS = [14, 2, -8, -20, -30, -42] as const;
const NODE_Z_FLANKS = [-16, -8, 0, 8, 16] as const;

/** A → Z, then AA → … so every node keeps a clean speech label. */
const indexToLetter = (index: number) => {
  let n = Math.max(0, Math.floor(index));
  let label = "";
  do {
    label = String.fromCharCode(65 + (n % 26)) + label;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return label;
};

const buildNodeGrid = (): {
  sites: ConquestSite[];
  idAt: string[][];
} => {
  const sites: ConquestSite[] = [];
  const idAt: string[][] = [];
  let letter = 0;
  for (let b = 0; b < NODE_X_BELTS.length; b++) {
    idAt[b] = [];
    for (let f = 0; f < NODE_Z_FLANKS.length; f++) {
      const label = indexToLetter(letter++);
      const id = `N-${label}`;
      idAt[b][f] = id;
      sites.push({
        id,
        kind: "node",
        owner: "neutral",
        origin: "neutral",
        x: NODE_X_BELTS[b],
        z: NODE_Z_FLANKS[f],
        label,
        troops: 0,
      });
    }
  }
  return { sites, idAt };
};

const { sites: NODE_SITES, idAt: NODE_ID_AT } = buildNodeGrid();

const buildGridEdges = (idAt: string[][]): [ConquestSiteId, ConquestSiteId][] => {
  const edges: [ConquestSiteId, ConquestSiteId][] = [];
  const seen = new Set<string>();
  const add = (a: string, b: string) => {
    const e = edge(a, b);
    const key = `${e[0]}|${e[1]}`;
    if (seen.has(key)) return;
    seen.add(key);
    edges.push(e);
  };
  for (let b = 0; b < idAt.length; b++) {
    for (let f = 0; f < idAt[b].length; f++) {
      const here = idAt[b][f];
      if (f + 1 < idAt[b].length) add(here, idAt[b][f + 1]);
      if (b + 1 < idAt.length) {
        add(here, idAt[b + 1][f]);
        if (f + 1 < idAt[b].length) add(here, idAt[b + 1][f + 1]);
        if (f - 1 >= 0) add(here, idAt[b + 1][f - 1]);
      }
    }
  }
  return edges;
};

const PLAYER_FRONT = NODE_ID_AT[0]!;
const RUBY_FRONT = NODE_ID_AT[NODE_ID_AT.length - 1]!;

/**
 * V1 field: player east, ruby west, 30 claimable nodes across six belts.
 * The long fight axis uses the wide east↔west span of the map.
 */
export const CONQUEST_LAYOUT_V1: ConquestLayout = {
  id: "conquest-v1",
  sites: [
    {
      id: "P-Castle",
      kind: "castle",
      owner: "player",
      origin: "player",
      x: 26,
      z: 0,
      label: "Castle",
      troops: 8,
    },
    {
      id: "R-Castle",
      kind: "castle",
      owner: "ruby",
      origin: "ruby",
      x: -54,
      z: 0,
      label: "Palace",
      troops: 8,
    },
    ...NODE_SITES,
  ],
  edges: [
    ...PLAYER_FRONT.map((id) => edge("P-Castle", id)),
    ...RUBY_FRONT.map((id) => edge("R-Castle", id)),
    ...buildGridEdges(NODE_ID_AT),
  ],
};

const adjacencyFrom = (layout: ConquestLayout): Map<string, Set<string>> => {
  const map = new Map<string, Set<string>>();
  const touch = (a: string, b: string) => {
    if (!map.has(a)) map.set(a, new Set());
    if (!map.has(b)) map.set(b, new Set());
    map.get(a)!.add(b);
    map.get(b)!.add(a);
  };
  for (const [a, b] of layout.edges) touch(a, b);
  return map;
};

const ADJACENCY_V1 = adjacencyFrom(CONQUEST_LAYOUT_V1);

export const neighbors = (
  id: ConquestSiteId,
  layout: ConquestLayout = CONQUEST_LAYOUT_V1,
): string[] => {
  const adj =
    layout === CONQUEST_LAYOUT_V1 ? ADJACENCY_V1 : adjacencyFrom(layout);
  return [...(adj.get(id) ?? [])].sort();
};

export const isAdjacent = (
  a: ConquestSiteId,
  b: ConquestSiteId,
  layout: ConquestLayout = CONQUEST_LAYOUT_V1,
): boolean => {
  if (a === b) return false;
  const adj =
    layout === CONQUEST_LAYOUT_V1 ? ADJACENCY_V1 : adjacencyFrom(layout);
  return adj.get(a)?.has(b) ?? false;
};

export type ConquestHolding = {
  player: number;
  ruby: number;
  neutral: number;
  total: number;
};

export const countConquestHoldings = (
  monuments: { owner?: string }[],
): ConquestHolding => {
  let player = 0;
  let ruby = 0;
  let neutral = 0;
  for (const monument of monuments) {
    if (monument.owner === "player") player++;
    else if (monument.owner === "ruby") ruby++;
    else neutral++;
  }
  return { player, ruby, neutral, total: player + ruby + neutral };
};

/** Living troops on each side (neutral ground never counts). */
export const countSideTroops = (
  monuments: { owner?: string; troops?: number }[],
) => {
  let player = 0;
  let ruby = 0;
  for (const monument of monuments) {
    const troops = Math.max(0, Math.floor(Number(monument.troops) || 0));
    if (monument.owner === "player") player += troops;
    else if (monument.owner === "ruby") ruby += troops;
  }
  return { player, ruby };
};

/**
 * Troop wipe ends the match immediately (no respawn).
 * Else full territory wipe. At time-up, majority wins.
 * Player loses ties (attacker-of-record bias from the plan).
 * Neutrals never count for either side.
 */
export const evaluateConquestWinner = (
  monuments: { owner?: string; troops?: number }[],
  options?: { turnsLeft?: number },
): "player" | "ruby" | "none" => {
  // Only when callers pass troop counts — owner-only boards skip this.
  if (monuments.some((monument) => typeof monument.troops === "number")) {
    const troops = countSideTroops(monuments);
    if (troops.player <= 0 && troops.ruby <= 0) return "ruby";
    if (troops.player <= 0) return "ruby";
    if (troops.ruby <= 0) return "player";
  }
  const { player, ruby, neutral, total } = countConquestHoldings(monuments);
  if (total < 1) return "none";
  if (neutral === 0 && player === total) return "player";
  if (neutral === 0 && ruby === total) return "ruby";
  if (player === total) return "player";
  if (ruby === total) return "ruby";
  const turnsLeft = options?.turnsLeft;
  if (turnsLeft !== undefined && turnsLeft > 0) return "none";
  if (player > ruby) return "player";
  if (ruby > player) return "ruby";
  return "ruby"; // equal holdings → player loses ties
};

/** Conquest field: fixed opening armies, no production. */
export const producesTroops = (_kind?: string) => false;

export const siteById = (
  id: string,
  layout: ConquestLayout = CONQUEST_LAYOUT_V1,
) => layout.sites.find((site) => site.id === id);
