import { BATTLE_BOUNDS, HEX_SIZE, hexCenter, hexKey, hexNeighbors, inBounds, pointHex, riverCenterX, riverHalfWidth, type Hex, type MapPoint } from './hex-board.js';
import { isStrongholdRole, type StrongholdRole } from './stronghold-roles.js';

export type HexSite = { key: string; owner: 'player' | 'ruby'; kind: string; position: MapPoint };
export type HexPlacement = HexSite & {
  hex: Hex;
  footprint: Hex[];
  /** Optional stronghold tag from the map arranger. Not part of `source`. */
  role?: StrongholdRole;
};
export type HexLayout = { version: 2; source: string; sites: HexPlacement[] };

const preservedRole = (site: Partial<HexPlacement> | undefined): { role?: StrongholdRole } =>
  site?.role && isStrongholdRole(site.role) ? { role: site.role } : {};
export const siteFootprint = (hex: Hex, kind: string): Hex[] =>
  kind === 'castle' ? [{...hex}, ...hexNeighbors(hex)] : [{...hex}];

/** Exterior of a connected footprint, removing every shared internal edge. */
export const hexOutline = (cells: Hex[]): MapPoint[] => {
  const key = (point: MapPoint) => `${Math.round(point.x * 1e6)},${Math.round(point.z * 1e6)}`;
  const edges = new Map<string, {a: MapPoint; b: MapPoint}>();
  for (const cell of cells) {
    const centre = hexCenter(cell);
    const corners = Array.from({length:6}, (_,i) => ({
      x:centre.x + HEX_SIZE * Math.cos((i*60-30)*Math.PI/180),
      z:centre.z + HEX_SIZE * Math.sin((i*60-30)*Math.PI/180),
    }));
    corners.forEach((a,i) => {
      const b = corners[(i+1)%6];
      const edgeKey = [key(a),key(b)].sort().join('|');
      if (edges.has(edgeKey)) edges.delete(edgeKey);
      else edges.set(edgeKey,{a,b});
    });
  }
  const byStart = new Map([...edges.values()].map(edge => [key(edge.a),edge]));
  const first = edges.values().next().value;
  if (!first) return [];
  const outline: MapPoint[] = [];
  let edge = first;
  do {
    outline.push(edge.a);
    const next = byStart.get(key(edge.b));
    if (!next) throw new Error('Hex footprint boundary is not closed.');
    edge = next;
  } while (key(edge.a) !== key(first.a) && outline.length <= edges.size);
  return outline;
};

/** A foundation occupies dry ground, including its corners, on its own bank. */
export const buildableHex = (hex: Hex, owner: HexSite['owner']) => {
  const center = hexCenter(hex);
  for (let edge = 0; edge < 6; edge++) {
    const a = (edge * 60 - 30) * Math.PI / 180;
    const b = ((edge + 1) * 60 - 30) * Math.PI / 180;
    for (let step = 0; step <= 4; step++) {
      const t = step / 4;
      const p = {
        x: center.x + HEX_SIZE * ((1 - t) * Math.cos(a) + t * Math.cos(b)),
        z: center.z + HEX_SIZE * ((1 - t) * Math.sin(a) + t * Math.sin(b)),
      };
      if (!inBounds(p)) return false;
      const distance = p.x - riverCenterX(p.z);
      if (owner === 'ruby' ? distance >= -riverHalfWidth(p.z) - 0.25 : distance <= riverHalfWidth(p.z) + 0.25) return false;
    }
  }
  return true;
};

const candidateHexes = (): Hex[] => {
  const corners = [BATTLE_BOUNDS.minX, BATTLE_BOUNDS.maxX].flatMap(x =>
    [BATTLE_BOUNDS.minZ, BATTLE_BOUNDS.maxZ].map(z => pointHex({x,z})),
  );
  const result: Hex[] = [];
  for (let q = Math.min(...corners.map(h => h.q)); q <= Math.max(...corners.map(h => h.q)); q++) {
    for (let r = Math.min(...corners.map(h => h.r)); r <= Math.max(...corners.map(h => h.r)); r++) result.push({q,r});
  }
  return result;
};

/** Deterministic migration from free placement; castles reserve their cells first. */
export const resolveHexLayout = (sites: HexSite[], saved?: unknown): HexLayout => {
  const source = JSON.stringify(sites);
  const prior = saved as Partial<HexLayout> | undefined;
  const occupied = new Set<string>();
  if (prior?.version === 2 && prior.source === source && Array.isArray(prior.sites) && prior.sites.length === sites.length) {
    const valid = prior.sites.every((site, index) => {
      if (!site?.hex || !Number.isInteger(site.hex.q) || !Number.isInteger(site.hex.r)) return false;
      const original = sites[index];
      const footprint = siteFootprint(site.hex, original.kind), center = hexCenter(site.hex);
      if (site.key !== original.key || site.owner !== original.owner || site.kind !== original.kind ||
          site.position?.x !== center.x || site.position?.z !== center.z ||
          JSON.stringify(site.footprint) !== JSON.stringify(footprint) ||
          footprint.some(hex => occupied.has(hexKey(hex)) || !buildableHex(hex, site.owner))) return false;
      footprint.forEach(hex => occupied.add(hexKey(hex)));
      return true;
    });
    if (valid) return {
      version: 2,
      source,
      sites: prior.sites.map((site) => ({
        key: site.key,
        owner: site.owner,
        kind: site.kind,
        position: { ...site.position },
        hex: { ...site.hex },
        footprint: site.footprint.map((hex) => ({ ...hex })),
        ...preservedRole(site),
      })),
    };
  }
  occupied.clear();
  const candidates = candidateHexes();
  const placements = new Map<string, HexPlacement>();
  const priority = (site: HexSite) => site.kind === 'castle' ? 2 : site.kind === 'wing' ? 1 : 0;
  const ordered = [...sites].sort((a,b) => priority(b) - priority(a));
  for (const site of ordered) {
    const point = Number.isFinite(site.position.x) && Number.isFinite(site.position.z)
      ? site.position : {x:site.owner === 'ruby' ? -47 : 0,z:0};
    const nearest = candidates.filter(hex => siteFootprint(hex, site.kind).every(cell => !occupied.has(hexKey(cell)) && buildableHex(cell, site.owner)))
      .sort((a,b) => {
        const pa = hexCenter(a), pb = hexCenter(b);
        return Math.hypot(pa.x-point.x,pa.z-point.z) - Math.hypot(pb.x-point.x,pb.z-point.z) || a.q-b.q || a.r-b.r;
      })[0];
    if (!nearest) throw new Error('No dry hex remains for this monument.');
    const footprint = siteFootprint(nearest, site.kind);
    footprint.forEach(hex => occupied.add(hexKey(hex)));
    placements.set(site.key, {...site, position:hexCenter(nearest), hex:{...nearest}, footprint});
  }
  return {version:2, source, sites:sites.map(site => placements.get(site.key)!)};
};
