import { roadCurve } from '../src/components/kingdom-roads'
import { expect, it } from 'vitest'
import {
  isles,
  islandBend,
  isleRadius,
  landingRoad,
  grid,
  inlandDistance,
  sailingLane,
  worldRealms,
  worldApproaches,
  battleGeography,
  approachesToBattle,
  scale,
  coast,
  elevation,
  fieldRadius,
  valleyEdge,
  islandRoutes,
  realms,
  ridge,
  rulers,
  supplyRealm,
} from '../src/components/island-terrain'

it('keeps the central ridge clear of all five roads and keeps', () => {
  expect(ridge(0, 0)).toBeGreaterThan(5)
  expect(realms).toHaveLength(5)
  for (const [i, route] of islandRoutes().entries()) {
    const origin = realms[i]
    const next = realms[(i + 1) % realms.length]
    expect(ridge(origin.x, origin.z)).toBe(0)
    expect(Math.abs(route.at(-1)!.x + origin.x - next.x)).toBe(12)
    for (let j = 1; j < route.length; j++) {
      const a = route[j - 1],
        b = route[j]
      for (let step = 0; step <= 8; step++) {
        const x = origin.x + a.x + ((b.x - a.x) * step) / 8
        const z = origin.z + a.z + ((b.z - a.z) * step) / 8
        expect(ridge(x, z)).toBe(0)
        expect(elevation(x, z)).toBeGreaterThan(0)
      }
    }
  }
})

it('limits both travel lanes to a 25% grade across the hills', () => {
  for (const [i, route] of islandRoutes().entries()) {
    const road = roadCurve(route)
    const { x, z } = realms[i]
    for (const side of [-0.45, 0.45]) {
      let last: number | undefined
      for (let j = 0; j <= 400; j++) {
        const point = road.getPointAt(j / 400)
        const dir = road.getTangentAt(j / 400)
        const y = elevation(x + point.x - side * dir.z, z + point.z + side * dir.x)
        if (last !== undefined) expect(Math.abs(y - last)).toBeLessThan(road.getLength() / 1600)
        last = y
      }
    }
  }
})

it('keeps supply routes tied to the all rulers outside each battle', () => {
  for (const rival of rulers) {
    const donors = rulers.slice(1).map((_, turn) => rulers[supplyRealm(turn, rival) - 1])
    expect(donors.sort()).toEqual(rulers.filter((name) => name !== rival).sort())
  }
})

it('keeps the irregular valley rim outside the entire playable field', () => {
  for (const x of [-60, 60])
    for (const z of [-38, 38]) {
      expect(valleyEdge(x, z)).toBe(fieldRadius(x, z))
      expect(valleyEdge(x, z)).toBeLessThan(0.92)
    }
})

it('anchors each battle at its capital with two connected land routes and a dry perimeter', () => {
  for (let active = 1; active < realms.length; active++) {
    const geo = battleGeography(active, { x: -47, z: 0 })
    expect(realms[active].x * scale + geo.x).toBeCloseTo(-47)
    expect(realms[active].z * scale + geo.z).toBeCloseTo(0)
    for (const [i, route] of approachesToBattle(geo).entries()) {
      expect(route.length).toBeGreaterThan(1)
      for (const p of route) {
        const x = (realms[i].x + p.x) * scale + geo.x
        const z = (realms[i].z + p.z) * scale + geo.z
        expect(valleyEdge(x + 24, z)).toBeGreaterThan(1.4)
      }
    }
    for (let x = -114; x <= 66; x += 3)
      for (let z = -61; z <= 61; z += 3) {
        if (fieldRadius(x + 24, z) > 1) continue
        const u = (x - geo.x) / scale,
          v = ((z - geo.z) * 1.18) / scale
        expect(coast(Math.atan2(v, u)) - Math.hypot(u, v)).toBeGreaterThan(4)
      }
  }
})

it('keeps every road dry when each capital becomes the battlefield', () => {
  for (let active = 1; active < worldRealms.length; active++) {
    const routes = worldApproaches(battleGeography(active, { x: -47, z: 0 }))
    expect(routes).toHaveLength(worldRealms.length)
    for (const [i, route] of routes.entries()) {
      expect(route.length).toBeGreaterThan(1)
      const r = worldRealms[i]
      expect(Math.min(...route.map((p) => elevation(r.x + p.x, r.z + p.z)))).toBeGreaterThan(1)
    }
  }
})

it('separates both hulls from each other and the coast throughout the voyage', () => {
  for (let j = 0; j < 720; j++) {
    const a = (j * Math.PI) / 360
    const p = sailingLane(a),
      q = sailingLane(a + Math.PI)
    expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(7)
    expect(inlandDistance(p.x, p.z)).toBeLessThan(-5)
  }
})

it('connects thirteen capitals by land and keeps the two island ports separate', () => {
  const stride = grid.width + 1
  const cells = new Int16Array(stride * (grid.height + 1))
  const slot = (x: number, z: number) => (z - grid.top) * stride + x - grid.left
  for (let z = grid.top; z <= grid.top + grid.height; z++) {
    for (let x = grid.left; x <= grid.left + grid.width; x++) {
      if (elevation(x, z) > 0) cells[slot(x, z)] = -1
    }
  }
  let region = 0
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] !== -1) continue
    const pending = [i]
    cells[i] = ++region
    while (pending.length) {
      const j = pending.pop()!
      for (const n of [j - stride, j + stride, j - 1, j + 1]) {
        if (cells[n] === -1) {
          cells[n] = region
          pending.push(n)
        }
      }
    }
  }
  const land = worldRealms.map((r) => cells[slot(r.x, r.z)])
  expect(new Set(land.slice(0, 13)).size).toBe(1)
  expect(new Set(land).size).toBe(3)
  expect(land).not.toContain(0)
  const islands = isles.map(({ x, z }) => cells[slot(x, z)])
  expect(new Set(islands).size).toBe(isles.length)
  expect(islands).not.toContain(0)
  expect(region).toBe(1 + isles.length)
  const jade = worldRealms[9]
  for (const point of landingRoad) expect(cells[slot(jade.x + point.x, jade.z + point.z)]).toBe(land[9])
})

it('keeps foam on the coast and low coral shelves distinct from the basalt spires', () => {
  for (const r of isles) {
    for (let j = 0; j < 96; j++) {
      const angle = j * Math.PI / 48
      const radius = isleRadius(angle, r)
      const u = radius * Math.cos(angle)
      const x = r.x + r.rx * u
      const z = r.z + r.rz * radius * Math.sin(angle) + islandBend(r, u)
      expect(Math.abs(inlandDistance(x, z))).toBeLessThan(.001)
    }
  }
  const reefs = isles.slice(2).filter(r => r.z > -20)
  const basalt = isles.slice(2).filter(r => r.z <= -20)
  const summit = (r: {x: number; z: number}) => elevation(r.x, r.z)
  expect(Math.max(...reefs.map(summit))).toBeLessThan(6)
  expect(Math.max(...basalt.map(summit))).toBeGreaterThan(15)
})
