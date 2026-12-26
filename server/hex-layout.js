import { BATTLE_BOUNDS, HEX_SIZE, hexCenter, hexKey, hexNeighbors, inBounds, pointHex, riverCenterX, riverHalfWidth } from './hex-board.js';
import { isStrongholdRole } from './stronghold-roles.js';
const preservedRole = (site) => site?.role && isStrongholdRole(site.role) ? { role: site.role } : {};
export const siteFootprint = (hex, kind) => kind === 'castle' ? [{ ...hex }, ...hexNeighbors(hex)] : [{ ...hex }];
/** Exterior of a connected footprint, removing every shared internal edge. */
export const hexOutline = (cells) => {
    const key = (point) => `${Math.round(point.x * 1e6)},${Math.round(point.z * 1e6)}`;
    const edges = new Map();
    for (const cell of cells) {
        const centre = hexCenter(cell);
        const corners = Array.from({ length: 6 }, (_, i) => ({
            x: centre.x + HEX_SIZE * Math.cos((i * 60 - 30) * Math.PI / 180),
            z: centre.z + HEX_SIZE * Math.sin((i * 60 - 30) * Math.PI / 180),
        }));
        corners.forEach((a, i) => {
            const b = corners[(i + 1) % 6];
            const edgeKey = [key(a), key(b)].sort().join('|');
            if (edges.has(edgeKey))
                edges.delete(edgeKey);
            else
                edges.set(edgeKey, { a, b });
        });
    }
    const byStart = new Map([...edges.values()].map(edge => [key(edge.a), edge]));
    const first = edges.values().next().value;
    if (!first)
        return [];
    const outline = [];
    let edge = first;
    do {
        outline.push(edge.a);
        const next = byStart.get(key(edge.b));
        if (!next)
            throw new Error('Hex footprint boundary is not closed.');
        edge = next;
    } while (key(edge.a) !== key(first.a) && outline.length <= edges.size);
    return outline;
};
/** A foundation occupies dry ground, including its corners, on its own bank. */
export const buildableHex = (hex, owner) => {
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
            if (!inBounds(p))
                return false;
            const distance = p.x - riverCenterX(p.z);
            if (owner === 'ruby' ? distance >= -riverHalfWidth(p.z) - 0.25 : distance <= riverHalfWidth(p.z) + 0.25)
                return false;
        }
    }
    return true;
};
const candidateHexes = () => {
    const corners = [BATTLE_BOUNDS.minX, BATTLE_BOUNDS.maxX].flatMap(x => [BATTLE_BOUNDS.minZ, BATTLE_BOUNDS.maxZ].map(z => pointHex({ x, z })));
    const result = [];
    for (let q = Math.min(...corners.map(h => h.q)); q <= Math.max(...corners.map(h => h.q)); q++) {
        for (let r = Math.min(...corners.map(h => h.r)); r <= Math.max(...corners.map(h => h.r)); r++)
            result.push({ q, r });
    }
    return result;
};
/** Deterministic migration from free placement; castles reserve their cells first. */
export const resolveHexLayout = (sites, saved) => {
    const source = JSON.stringify(sites);
    const prior = saved;
    const occupied = new Set();
    if (prior?.version === 2 && prior.source === source && Array.isArray(prior.sites) && prior.sites.length === sites.length) {
        const valid = prior.sites.every((site, index) => {
            if (!site?.hex || !Number.isInteger(site.hex.q) || !Number.isInteger(site.hex.r))
                return false;
            const original = sites[index];
            const footprint = siteFootprint(site.hex, original.kind), center = hexCenter(site.hex);
            if (site.key !== original.key || site.owner !== original.owner || site.kind !== original.kind ||
                site.position?.x !== center.x || site.position?.z !== center.z ||
                JSON.stringify(site.footprint) !== JSON.stringify(footprint) ||
                footprint.some(hex => occupied.has(hexKey(hex)) || !buildableHex(hex, site.owner)))
                return false;
            footprint.forEach(hex => occupied.add(hexKey(hex)));
            return true;
        });
        if (valid)
            return {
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
    const placements = new Map();
    const priority = (site) => site.kind === 'castle' ? 2 : site.kind === 'wing' ? 1 : 0;
    const ordered = [...sites].sort((a, b) => priority(b) - priority(a));
    for (const site of ordered) {
        const point = Number.isFinite(site.position.x) && Number.isFinite(site.position.z)
            ? site.position : { x: site.owner === 'ruby' ? -47 : 0, z: 0 };
        const nearest = candidates.filter(hex => siteFootprint(hex, site.kind).every(cell => !occupied.has(hexKey(cell)) && buildableHex(cell, site.owner)))
            .sort((a, b) => {
            const pa = hexCenter(a), pb = hexCenter(b);
            return Math.hypot(pa.x - point.x, pa.z - point.z) - Math.hypot(pb.x - point.x, pb.z - point.z) || a.q - b.q || a.r - b.r;
        })[0];
        if (!nearest)
            throw new Error('No dry hex remains for this monument.');
        const footprint = siteFootprint(nearest, site.kind);
        footprint.forEach(hex => occupied.add(hexKey(hex)));
        placements.set(site.key, { ...site, position: hexCenter(nearest), hex: { ...nearest }, footprint });
    }
    return { version: 2, source, sites: sites.map(site => placements.get(site.key)) };
};
//# sourceMappingURL=hex-layout.js.map