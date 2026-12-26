export const HEX_SIZE = 2.5;
export const BATTLE_BOUNDS = { minX: -84, maxX: 36, minZ: -38, maxZ: 38 };
export const MOVE_RANGE = 5;
export const ARCHER_RANGE = 3;
export const hexKey = (h) => `${h.q},${h.r}`;
export const hexCenter = (h) => ({
    x: HEX_SIZE * Math.sqrt(3) * (h.q + h.r / 2), z: HEX_SIZE * 1.5 * h.r,
});
export const pointHex = (p) => {
    const q = (Math.sqrt(3) / 3 * p.x - p.z / 3) / HEX_SIZE;
    const r = 2 / 3 * p.z / HEX_SIZE;
    let x = Math.round(q), z = Math.round(r), y = Math.round(-q - r);
    const dx = Math.abs(x - q), dz = Math.abs(z - r), dy = Math.abs(y + q + r);
    if (dx > dy && dx > dz)
        x = -y - z;
    else if (dz > dy)
        z = -x - y;
    return { q: x || 0, r: z || 0 };
};
export const hexDistance = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
export const hexNeighbors = (h) => [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]].map(([q, r]) => ({ q: h.q + q, r: h.r + r }));
export const riverCenterX = (z) => -25.2 + 2.1 * Math.sin(z * .105 + .7) + Math.sin(z * .23 + 2.3) + .35 * Math.sin(z * .51 + .4);
export const riverHalfWidth = (z) => 1.75 + .35 * Math.sin(z * .17 + 1.1) + .2 * Math.sin(z * .41);
// Renderer and rules share the exact two bridge decks. There is no ford route.
export const RIVER_BRIDGES = [-19, 19].map(z => ({
    z, x: riverCenterX(z), span: riverHalfWidth(z) * 2 + 4.2, width: 2.1,
    angle: Math.atan2(riverCenterX(z + .5) - riverCenterX(z - .5), 1),
}));
export const bridgePoint = (bridge, along) => ({
    x: bridge.x + Math.cos(bridge.angle) * along, z: bridge.z + Math.sin(bridge.angle) * along,
});
const onBridge = (p, bridge) => {
    const dx = p.x - bridge.x, dz = p.z - bridge.z;
    return { along: dx * Math.cos(bridge.angle) + dz * Math.sin(bridge.angle), across: -dx * Math.sin(bridge.angle) + dz * Math.cos(bridge.angle) };
};
export const bridgeAt = (p) => RIVER_BRIDGES.find(bridge => {
    const { along, across } = onBridge(p, bridge);
    return Math.abs(along) <= bridge.span / 2 + .02 && Math.abs(across) <= bridge.width / 2 - .25;
});
export const marchHeight = (p) => {
    const bridge = bridgeAt(p);
    return bridge ? .18 + Math.max(0, Math.cos(onBridge(p, bridge).along / bridge.span * Math.PI)) * .62 : .12;
};
export const isDryLand = ({ x, z }) => Math.abs(x - riverCenterX(z)) > riverHalfWidth(z) + .35;
export const isLand = (p) => isDryLand(p) || Boolean(bridgeAt(p));
export const inBounds = ({ x, z }) => x >= BATTLE_BOUNDS.minX && x <= BATTLE_BOUNDS.maxX &&
    z >= BATTLE_BOUNDS.minZ && z <= BATTLE_BOUNDS.maxZ;
export const passableEdge = (a, b) => {
    if (![a.x, a.z, b.x, b.z].every(Number.isFinite))
        return false;
    // Keep the sampling distance bounded even for monument-to-cell connectors.
    const samples = Math.max(12, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.25));
    for (let i = 0; i <= samples; i++) {
        const p = { x: a.x + (b.x - a.x) * i / samples, z: a.z + (b.z - a.z) * i / samples };
        if (!inBounds(p) || !isLand(p))
            return false;
    }
    return true;
};
// Explicit bank-to-bank links let a hex march follow a narrow rotated bridge
// even where no pair of adjacent hex centres lines up with its deck.
const bridgeLinks = RIVER_BRIDGES.map(bridge => {
    const deck = Array.from({ length: 9 }, (_, i) => bridgePoint(bridge, (i / 8 - .5) * bridge.span));
    const bankCell = (end, side) => {
        const near = pointHex(end), candidates = [];
        for (let dq = -2; dq <= 2; dq++)
            for (let dr = -2; dr <= 2; dr++) {
                const h = { q: near.q + dq, r: near.r + dr }, p = hexCenter(h);
                if (isDryLand(p) && Math.sign(p.x - riverCenterX(p.z)) === side && passableEdge(p, end))
                    candidates.push(h);
            }
        candidates.sort((a, b) => Math.hypot(hexCenter(a).x - end.x, hexCenter(a).z - end.z) - Math.hypot(hexCenter(b).x - end.x, hexCenter(b).z - end.z));
        if (!candidates[0])
            throw new Error('Bridge has no accessible bank hex');
        return candidates[0];
    };
    return { west: bankCell(deck[0], -1), east: bankCell(deck[deck.length - 1], 1), deck };
});
/** Cost-bounded search shared by legality checks, AI, and the actual animation. */
export const marchRoute = (from, to, maxSteps = MOVE_RANGE, blocked = new Set()) => {
    if (![from.x, from.z, to.x, to.z].every(Number.isFinite) || !inBounds(from) || !inBounds(to) || !isLand(from) || !isLand(to))
        return null;
    if (!Number.isInteger(maxSteps) || maxSteps < 0)
        return null;
    const start = pointHex(from), goal = pointHex(to), startKey = hexKey(start), goalKey = hexKey(goal);
    if (startKey === goalKey)
        return passableEdge(from, to) ? { hexes: [start], points: [from, to], steps: 0 } : null;
    if (hexDistance(start, goal) > maxSteps)
        return null;
    const position = (h) => hexKey(h) === startKey ? from : hexKey(h) === goalKey ? to : hexCenter(h);
    const queue = [{ hexes: [start], points: [from], steps: 0 }], costs = new Map([[startKey, 0]]);
    // Hex distance is a lower bound even across bridge links. Prefer progress on long marches.
    const cost = (r) => r.steps + hexDistance(r.hexes[r.hexes.length - 1], goal);
    while (queue.length) {
        queue.sort(maxSteps > MOVE_RANGE ? (a, b) => cost(a) - cost(b) || b.steps - a.steps : (a, b) => a.steps - b.steps);
        const route = queue.shift(), last = route.hexes[route.hexes.length - 1], lastKey = hexKey(last);
        if (route.steps !== costs.get(lastKey))
            continue;
        if (lastKey === goalKey) {
            // Dense linear waypoints follow the bridge arch without spline shortcuts.
            const points = [route.points[0]];
            route.points.slice(1).forEach((end, index) => {
                const begin = route.points[index], count = Math.max(1, Math.ceil(Math.hypot(end.x - begin.x, end.z - begin.z) / .4));
                for (let i = 1; i <= count; i++)
                    points.push({ x: begin.x + (end.x - begin.x) * i / count, z: begin.z + (end.z - begin.z) * i / count });
            });
            return { ...route, points };
        }
        const visit = (next, points, cost) => {
            const key = hexKey(next), steps = route.steps + cost;
            if (steps > maxSteps || (blocked.has(key) && key !== goalKey) || steps >= (costs.get(key) ?? Infinity))
                return;
            const all = [position(last), ...points];
            if (all.slice(1).some((p, i) => !passableEdge(all[i], p)))
                return;
            // Honour blocked cells on the deck as well as at its exits.
            if (points.some(p => blocked.has(hexKey(pointHex(p))) && hexKey(pointHex(p)) !== goalKey))
                return;
            costs.set(key, steps);
            queue.push({ hexes: [...route.hexes, next], points: [...route.points, ...points], steps });
        };
        hexNeighbors(last).forEach(next => visit(next, [position(next)], 1));
        for (const link of bridgeLinks) {
            const forward = lastKey === hexKey(link.west), backward = lastKey === hexKey(link.east);
            if (!forward && !backward)
                continue;
            const next = forward ? link.east : link.west;
            const points = [...(forward ? link.deck : [...link.deck].reverse()), position(next)];
            const all = [position(last), ...points];
            const distance = points.reduce((sum, p, i) => sum + Math.hypot(p.x - all[i].x, p.z - all[i].z), 0);
            visit(next, points, Math.max(hexDistance(last, next), Math.ceil(distance / (HEX_SIZE * Math.sqrt(3)))));
        }
    }
    return null;
};
// Only open terrain is static. Bridge closures must be checked against the current board.
const openPaths = new Map();
export function hasMarchPath(from, to, blocked) {
    if (![from.x, from.z, to.x, to.z].every(Number.isFinite))
        return false;
    if (blocked?.size)
        return Boolean(marchRoute(from, to, MOVE_RANGE, blocked));
    const key = `${from.x},${from.z}:${to.x},${to.z}`;
    const known = openPaths.get(key);
    if (known !== undefined)
        return known;
    const reachable = Boolean(marchRoute(from, to));
    if (openPaths.size >= 2048)
        openPaths.clear();
    openPaths.set(key, reachable);
    return reachable;
}
/** Compatibility helper for callers that need reachable cells, not animation points. */
export const hexPath = (from, to, maxSteps = MOVE_RANGE, blocked = new Set()) => marchRoute(from, to, maxSteps, blocked)?.hexes ?? null;
export const withinArrowRange = (a, b) => hexDistance(pointHex(a), pointHex(b)) <= ARCHER_RANGE;
//# sourceMappingURL=hex-board.js.map