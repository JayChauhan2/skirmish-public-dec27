import { frontierIds, frontiers } from '../../server/frontiers'
import type { OpponentId } from '../../server/rival-profiles'
import * as THREE from 'three'
import { fbm } from './terrain-noise'

import { rulers, realms, worldRealms, capitals } from "../../server/realm-atlas"
export { rulers, realms, worldRealms }
// A convoy can come from any ruler except the current opponent.
export function supplyRealm(turn: number, opponent: OpponentId) {
  const index = 2 + ((turn + 10) % (rulers.length - 1))
  return rulers[index - 1] === opponent ? 1 : index
}
export const atlasCenter = { x: 62, z: -4 }
export const grid = { width: 760, height: 540, left: -304, top: -270 }
const outlines = [
  { ...worldRealms[13], rx: 71, rz: 58 },
  { ...worldRealms[14], rx: 60, rz: 51 },
  // Nalia's barrier chain shelters the lagoon, with a clear western approach.
  { bend: (u: number) => 12 * u - 4 * u * u, x: 284, z: 133, rx: 24, rz: 8 },
  { x: 311, z: 156, rx: 7, rz: 5 },
  { bend: (u: number) => -6 * u * u - 2 * u, x: 345, z: 164, rx: 26, rz: 7 },
  { x: 385, z: 150, rx: 8, rz: 6 },
  { bend: (u: number) => 9 * u, x: 414, z: 124, rx: 14, rz: 22 },
  { x: 435, z: 94, rx: 5, rz: 8 },
  { x: 421, z: 65, rx: 8, rz: 17 },
  { x: 411, z: 39, rx: 5, rz: 6 },
  { x: 372, z: 1, rx: 19, rz: 5 },
  // A drowned basalt ridge runs northwest from Drake's cape.
  { bend: (u: number) => 9 * u, x: 414, z: -50, rx: 15, rz: 8 },
  { x: 431, z: -32, rx: 6, rz: 5 },
  { bend: (u: number) => -8 * u, x: 286, z: -151, rx: 13, rz: 6 },
  { x: 306, z: -169, rx: 6, rz: 5 },
  { bend: (u: number) => 9 * u, x: 337, z: -179, rx: 22, rz: 9 },
]
const { smoothstep } = THREE.MathUtils
const tau = 2 * Math.PI
// Straight fractures between uneven control points. Wrap every octave at the eastern cape.
function fracture(a: number, count: number, seed: number) {
  const t = a * count / tau
  const edge = (n: number) => {
    const h = Math.sin((n % count) * 73.31 + seed) * 43758.5453
    return 2 * (h - Math.floor(h)) - 1
  }
  const i = Math.floor(t)
  return THREE.MathUtils.lerp(edge(i), edge(i + 1), t - i)
}
// Cache the irregular coastline for both worker sampling and moving travelers.
const contour = Array.from({ length: 2048 }, (_, i) => {
  const a = (tau * i) / 2048
  let r = 224 + 19 * Math.sin(4 * a + 0.3) - 12 * Math.cos(7 * a) + 11 * Math.sin(11 * a)
  for (const [x, z] of capitals.slice(0, 8)) {
    const along = x * Math.cos(a) + z * 1.18 * Math.sin(a)
    const across = x * Math.sin(a) - z * 1.18 * Math.cos(a)
    if (along > 0 && Math.abs(across) < 70) r = Math.max(r, along + Math.sqrt(4900 - across * across))
  }
  // Fjords cut between the high passes. Leave an apron around each city.
  const lobe = (angle: number, width: number) =>
    Math.max(0, 1 - (Math.atan2(Math.sin(a - angle), Math.cos(a - angle)) / width) ** 2) ** 2
  const headlands =
    46 * lobe(1.92, 0.21) +
    33 * lobe(2.95, 0.15) +
    34 * lobe(3.89, 0.12) +
    44 * lobe(4.72, 0.14) +
    34 * lobe(5.56, 0.12) +
    36 * lobe(0.94, 0.19)
  const bays =
    70 * lobe(2.23, 0.24) +
    27 * lobe(2.86, 0.09) +
    58 * lobe(3.54, 0.17) +
    65 * lobe(4.43, 0.11) +
    51 * lobe(4.91, 0.13) +
    50 * lobe(5.74, 0.14) +
    44 * lobe(1.38, 0.17)
  const exposure = smoothstep(Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), .37, .8)
  r += headlands - bays + exposure * (19 * fracture(a, 48, 4) + 9 * fracture(a, 103, 17)
    + 3.5 * fracture(a, 211, 9) - 40 * lobe(3.96, .055) - 36 * lobe(4.59, .061)
    - 29 * lobe(1.79, .073) - 27 * lobe(2.55, .057))
  for (const { x, z } of worldRealms.slice(0, 13)) {
    const along = x * Math.cos(a) + z * 1.18 * Math.sin(a)
    const across = x * Math.sin(a) - z * 1.18 * Math.cos(a)
    if (along > 0 && Math.abs(across) < 53) r = Math.max(r, along + Math.sqrt(53 ** 2 - across ** 2))
  }
  r = Math.min(r, 288 / Math.abs(Math.cos(a)), 295 / Math.abs(Math.sin(a)))
  // Keep the eastern shipping channel clear, including the cliff meshes.
  r = Math.min(r, (238 + 50 * exposure) / Math.max(.01, Math.cos(a)))
  return r + 2.6 * fracture(a, 332, 5) + 1.3 * fracture(a, 603, 3)
})
export function coast(a: number) {
  const t = (a / tau + 1) * 2048,
    j = Math.floor(t)
  return THREE.MathUtils.lerp(contour[j & 2047], contour[(j + 1) & 2047], t - j)
}
function reef(a: number, x: number, index: number) {
  const cut = .14 * fracture(a, 12, x) + .07 * fracture(a, 27, x + 5)
  const edge = 0.039 * Math.cos(7 * a) + 0.024 * Math.sin(13 * a)
  const east = smoothstep(Math.cos(a), -0.68, 0.5)
  if (index === 0)
    return 1 + edge + 0.062 * Math.sin(3 * a + x) - east * (0.1 + 0.23 * Math.cos(3 * a) + cut - .11 * Math.sin(6 * a))
  if (index === 1)
    return (
      1 + edge + 0.062 * Math.sin(3 * a + x) + east * (cut + 0.22 * Math.cos(3 * a + 0.9) - 0.08 * Math.sin(5 * a))
    )
  return .94 + edge + cut + .26 * Math.sin(2 * a + x) + .21 * Math.cos(3 * a - x)
}
// Each island owns its contour, even if two centers share a longitude.
export const isles = outlines.map((r, index) => ({
  ...r,
  bend: 'bend' in r ? r.bend : undefined,
  samples: Float32Array.from({ length: 256 }, (_, i) => reef(i * tau / 256, r.x, index)),
}))
type Isle = typeof isles[number]
export function isleRadius(a: number, { samples }: Isle) {
  const t = a * 256 / tau
  const j = Math.floor(t)
  return THREE.MathUtils.lerp(samples[j & 255], samples[(j + 1) & 255], t - j)
}

// Bend the long sandbars around the lagoon. Share this transform with foam, cliffs and vegetation.
export function islandBend(isle: Isle, u: number) {
  return isle.bend?.(THREE.MathUtils.clamp(u, -1.6, 1.6)) ?? 0
}
export function inlandDistance(x: number, z: number) {
  let d = coast(Math.atan2(z * 1.18, x)) - Math.hypot(x, z * 1.18)
  if (x > 160)
    for (const r of isles) {
      if (Math.abs(x - r.x) > r.rx + 105 || Math.abs(z - r.z) > r.rz + 105) continue
      const u = (x - r.x) / r.rx,
        v = (z - r.z - islandBend(r, u)) / r.rz
      const a = Math.atan2(v, u)
      const radius = isleRadius(a, r)
      const shore = r.rz * (radius - Math.hypot(u, v))
      // Stop the reef around long, thin islands stretching to the sampling boundary.
      const radial =
        radius * Math.hypot(r.rx * Math.cos(a), r.rz * Math.sin(a)) - Math.hypot(x - r.x, z - r.z)
      d = Math.max(d, THREE.MathUtils.lerp(shore, radial, smoothstep(-shore, 6, 22)))
    }
  return d
}
// The central ridge ends before the five approach roads.
export function ridge(x: number, z: number) {
  const edge = 1 - smoothstep(x * x + z * z, 20 ** 2, 35 ** 2)
  if (!edge) return 0
  const spine = z + x * 0.4 + 4 * Math.sin(0.2 * x) + 4 * fbm(x * 3, z * 3, 2)
  const fold = 1 - smoothstep(Math.abs(spine), 0, 18)
  return edge * fold * fold * (11 + 6 * fbm(x * 2, z * 2, 10))
}

// Follow the southern trade route around the live field. Cut a shallow
// valley through the outer hills without flattening the ridge or sea cliffs.
// Each inland extension meets a street of an existing town. Ports end on the quay.
export const destinations = [1, 2, 3, 4, 0, 3, 2, 2, 3, 1, 4, 0, 4, -1, -1]
export function worldRoutes() {
  return [
    ...islandRoutes(),
    ...worldRealms.slice(5).map(({ x, z }, k) => {
      const next = worldRealms[destinations[k + 5]]
      const sign = next && next.x > x ? 1 : -1
      const dx = next ? next.x - x - sign * 12 : k === 8 ? -59 : -48
      const dz = next ? next.z - z + 8 : 0
      return Array.from({ length: 25 }, (_, j) => {
        const t = j / 24,
          bend = Math.sin(t * Math.PI)
        return { x: 12 * sign * (1 - t) + dx * t + 3 * bend, z: 8 * (1 - t) + dz * t + 4 * bend }
      })
    }),
  ]
}
const valleys = worldRoutes().flatMap((route, i) => {
  const pieces = i === 0 || i >= 4 ? 4 : 1
  return Array.from({ length: pieces }, (_, j) => {
    const a = route[(24 * j) / pieces],
      b = route[(24 * (j + 1)) / pieces]
    const dx = b.x - a.x,
      dz = b.z - a.z
    return { x: a.x + worldRealms[i].x, z: a.z + worldRealms[i].z, dx, dz, lengthSq: dx * dx + dz * dz }
  })
})

export function hillScale(x: number, z: number) {
  let nearestSq = Infinity
  for (const v of valleys) {
    const u = x - v.x,
      w = z - v.z
    const t = THREE.MathUtils.clamp((u * v.dx + w * v.dz) / v.lengthSq, 0, 1)
    nearestSq = Math.min(nearestSq, (u - t * v.dx) ** 2 + (w - t * v.dz) ** 2)
  }
  return 0.14 + 0.86 * smoothstep(nearestSq, 7 ** 2, 21 ** 2)
}

// Jadecrest's eastern gate leads to the mainland landing across the strait.
export const landingRoad = [
  { x: 16, z: 6 },
  { x: 29, z: 2 },
  { x: 41, z: -9 },
  { x: 52, z: -14 },
]
for (let i = 1; i < landingRoad.length; i++) {
  const start = landingRoad[i - 1],
    end = landingRoad[i]
  const dx = end.x - start.x,
    dz = end.z - start.z
  valleys.push({
    x: worldRealms[9].x + start.x,
    z: worldRealms[9].z + start.z,
    dx,
    dz,
    lengthSq: dx * dx + dz * dz,
  })
}

export function sailingLane(a: number) {
  const z = -7 + 75 * Math.sin(a)
  const bend = Math.max(0, -(z + 50) / 32)
  const dz = 75 * Math.cos(a)
  return {
    x: 254 + 4 * Math.cos(a) + 4 * bend * bend,
    z,
    heading: Math.atan2(-4 * Math.sin(a) - 0.25 * bend * dz, dz),
  }
}

// Two broken watersheds, with low passes wherever a trade road crosses.
function highlands(x: number, z: number, relief: number) {
  const north = Math.abs(z + 112 + 12 * Math.sin(x * 0.048) + relief * 14) + Math.max(0, x + 8)
  const west = Math.abs(x + 158 + 11 * Math.sin(z * 0.064) - relief * 16) + Math.max(0, z - 50)
  const range = Math.min(north, west)
  if (range > 34) return 0
  const spur = 1 - Math.abs(Math.sin(0.14 * x + 0.095 * z + 2.4 * relief))
  const teeth = fbm(x * 4, z * 4, 4)
  return (1 - range / 34) ** 1.45 * (19 + 15 * spur + 11 * teeth)
}

export function elevation(x: number, z: number) {
  const inland = inlandDistance(x, z)
  if (inland < -6) return -27
  const relief = fbm(x, z, 5)
  let distance = Infinity
  for (const r of worldRealms) distance = Math.min(distance, (x - r.x) ** 2 + (z - r.z) ** 2)
  distance = Math.sqrt(distance)
  const slope = distance > 32 ? hillScale(x, z) : 0
  // Keep the city foundations, roads, battle rim and sea cliffs at their original heights.
  let regional = 0
  if (distance > 29 && inland > 4 && z < 20) {
    const shelter =
      smoothstep(distance, 33, 51) *
      smoothstep(inland, 4, 14) *
      smoothstep(slope, 0.15, 0.86) *
      (1 - smoothstep(z, 0, 20))
    if (shelter) {
      const frost = realms[3],
        sand = realms[2],
        forge = realms[4]
      const peaks = 1 - smoothstep(Math.hypot(x - frost.x, z - frost.z), 46, 77)
      const dunes = 1 - smoothstep(Math.hypot(x - sand.x, z - sand.z), 39, 69)
      const crags = 1 - smoothstep(Math.hypot(x - forge.x, z - forge.z), 35, 65)
      const fold = 1 - Math.abs(Math.sin(0.158 * x + 0.089 * z + 2.8 * relief))
      const crest = 0.5 + 0.5 * Math.sin(0.48 * z - 0.23 * x + 5 * relief)
      regional =
        shelter *
        (peaks * (4 + 13 * fold * fold + 5 * relief) +
          dunes * (3.4 * crest ** 2 - 2) +
          crags * (2 + 7 * fold ** 0.45))
    }
  }
  if (distance > 36 && inland > 5 && x < 245 && (z < -85 || x < -125 || Math.hypot(x, z) > 135)) {
    const shelter = smoothstep(distance, 36, 55) * smoothstep(inland, 5, 17) * smoothstep(slope, 0.16, 0.93)
    const fold = 1 - Math.abs(Math.sin(0.116 * x + 0.081 * z + relief * 2))
    const erg = 1 - smoothstep(Math.hypot(x - 88, z + 149), 55, 85)
    const sand = 0.5 + 0.5 * Math.sin(0.48 * z - 0.23 * x + 5 * relief)
    regional +=
      shelter * THREE.MathUtils.lerp(3 + 5 * fold ** 2 + highlands(x, z, relief), 7 * sand ** 2 - 3, erg)
  }
  // Coral shelves stay low. Basalt spires rise above the northern channel.
  if (x > 254 && distance > 59 && inland > 1) {
    const spire = Math.max(0, 1 - Math.abs(Math.sin(0.16 * x + 0.098 * z + 2 * relief)))
    regional +=
      smoothstep(distance, 59, 74) *
      smoothstep(inland, 1, 9) *
      (z < -20 ? 6 + 14 * spire ** 2 : 4 * spire - 4)
  }
  // A rim of broken lava surrounds the flooded crater above Drake's port.
  if (x > 300 && z < -98 && distance > 32) {
    const crater = Math.hypot(x - 342, z + 119) + 2 * relief
    regional +=
      smoothstep(distance, 32, 41) *
      smoothstep(inland, 1, 6) *
      (14 * (1 - smoothstep(Math.abs(crater - 10), 0, 10)) - 19 * (1 - smoothstep(crater, 2, 8)))
  }
  // Wave-cut platforms on the barrier reef, steep fractured ledges on exposed coasts.
  const reefFlat = smoothstep(x, 257, 274) * smoothstep(z, -20, 0) * smoothstep(distance, 39, 63)
  const ledges = smoothstep(distance, 40, 55) * slope * smoothstep(inland, 0, 4)
    * (1 - smoothstep(inland, 6, 18)) * (1 - smoothstep(z, -120, 55))
  const height =
    4 + 7 * ledges +
    regional +
    ridge(x, z) +
    relief * 1.4 +
    (distance > 32
      ? slope * smoothstep(distance, 32, 62) * (7 + relief * 11 + 3 * fbm(x * 3, z * 3, 7))
      : 0)
  const platform = 2.1 + 1.2 * relief + smoothstep(inland, 2, 8) * (1.5 + 1.2 * relief)
  return THREE.MathUtils.lerp(height, platform, reefFlat) - 31 * (1 - smoothstep(inland, -6, 3))
}

export function islandRoutes() {
  return realms.map(({ x, z }, index) => {
    const next = realms[(index + 1) % realms.length]
    const dx = next.x - x,
      dz = next.z - z
    const exit = dx > 0 ? 1 : -1
    const path = [{ x: exit * 12, z: 8 }]
    for (let j = 1; j < 24; j++) {
      const t = j / 24
      path.push({
        x: exit * 12 + (dx - exit * 24) * t + 4 * Math.sin(t * tau),
        z: 8 + dz * t + (index === 0 ? 25 : index === 4 ? 20 : 3) * Math.sin(t * Math.PI),
      })
    }
    path.push({ x: dx - exit * 12, z: dz + 8 })
    return path
  })
}

export const scale = 3.15
export const atlasZoom = 1.4 / scale

// Keep combat coordinates local so orders, camera tracking and replays agree.
export function battleGeography(active: number, palace: { x: number; z: number }) {
  const seat = worldRealms[active]
  return { active, x: palace.x - seat.x * scale, z: palace.z - seat.z * scale }
}
export type Geography = ReturnType<typeof battleGeography>
// The playable ground stays untouched inside the walls. Overlap the two skirts
// so even the coarsest terrain triangles cannot open a hole down to the sea.
export const fieldRadius = (x: number, z: number) => ((x / 90) ** 4 + (z / 61) ** 4) ** 0.25

// Both meshes must follow the same irregular valley edge in world coordinates.
export function valleyEdge(x: number, z: number) {
  const r = fieldRadius(x, z)
  if (r < 0.8 || r > 1.55) return r
  const bend = 0.047 * Math.sin(x * 0.139 + z * 0.085) + 0.03 * Math.cos(z * 0.21 - x * 0.082)
  return r + bend * smoothstep(r, 0.8, 0.94) * (1 - smoothstep(r, 1.31, 1.55))
}

// Raise the outer terrain gradually after the last tactical tiles.
export function valleyHeight(edge: number, y: number) {
  return THREE.MathUtils.lerp(2.14, y, smoothstep(edge, 0.99, 1.4)) - 1.5 * (1 - smoothstep(edge, 0.82, 1.04))
}

export function approachesToBattle(geo: Geography) {
  return islandRoutes().map((route, i) =>
    route.filter(
      (p) => valleyEdge((realms[i].x + p.x) * scale + geo.x + 24, (realms[i].z + p.z) * scale + geo.z) > 1.4,
    ),
  )
}

export function worldApproaches(geo: Geography) {
  return worldRoutes().map((route, i) =>
    route.filter(
      (p) =>
        valleyEdge((worldRealms[i].x + p.x) * scale + geo.x + 24, (worldRealms[i].z + p.z) * scale + geo.z) >
        1.4,
    ),
  )
}
