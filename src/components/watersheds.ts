import * as THREE from 'three'
import { inlandDistance, grid, scale, valleyEdge, worldRealms, hillScale, type Geography } from './island-terrain'
import { fbm } from './terrain-noise'

const { smoothstep, lerp } = THREE.MathUtils
// Knots store east, south, water level. Branches share their parent's level at the fork.
const channels = [
  [
    [8, -151, 5],
    [17, -117, 4],
    [49, -115, 3.8],
    [76, -109, 3.5],
    [108, -95, 3.25],
    [101, -64, 3],
    [95, -32, 2.7],
    [106, -8, 2.4],
    [158, 8, 1.7],
    [198, 19, 0.9],
    [255, 12, 0.02],
  ],
  [
    [158, 8, 1.7],
    [177, -3, 1.3],
    [211, -5, 0.65],
    [248, -24, 0.02],
  ],
  [
    [198, 19, 0.9],
    [218, 31, 0.48],
    [262, 33, 0.02],
  ],
  [
    [-147, 45, 5],
    [-175, 50, 4],
    [-169, 64, 3.6],
    [-188, 83, 3],
    [-192, 111, 2.2],
    [-167, 145, 1.3],
    [-145, 200, 0.04],
  ],
  [
    [-172, 26, 5.1],
    [-185, 36, 4.5],
    [-175, 50, 4],
  ],
  [
    [-31, 17, 5],
    [-8, 40, 4],
    [21, 57, 3.6],
    [23, 93, 3.2],
    [5, 126, 2.7],
    [5, 150, 2.1],
    [9, 177, 1],
    [16, 234, 0.02],
  ],
  [
    [5, 126, 2.7],
    [-9, 153, 2.1],
    [-51, 166, 1.1],
    [-66, 224, 0.02],
  ],
]
export function watersheds(geo: Geography, pos: THREE.BufferAttribute, color: THREE.BufferAttribute) {
  const stride = grid.width + 1
  const level = new Float32Array(pos.count)
  const bank = new Float32Array(pos.count).fill(Infinity)
  for (const [j, knots] of channels.entries()) {
    const path = new THREE.CatmullRomCurve3(knots.map(([x, z, y]) => new THREE.Vector3(x, y, z)))
    const count = Math.ceil(path.getLength() * 2)
    for (const [k, p] of path.getPoints(count).entries()) {
      const lake = [0, 3, 4, 5].includes(j) ? 3.4 * Math.exp((-k * k) / 130) : 0
      const width = lake + ([0, 3, 5].includes(j) ? 2.3 : 1.6) + (k / count) * 1.35 + 0.4 * Math.sin(k * 0.061)
      for (let z = Math.round(p.z) - 10; z <= p.z + 10; z++)
        for (let x = Math.round(p.x) - 10; x <= p.x + 10; x++) {
          const id = (z - grid.top) * stride + x - grid.left
          const d = Math.hypot(x - p.x, z - p.z) - width
          if (d >= bank[id]) continue
          bank[id] = d
          level[id] = p.y
        }
    }
  }
  const stream: number[] = [],
    tones: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const vertices = new Int32Array(pos.count).fill(-1)
  const shallows = new THREE.Color(0x87aaa0),
    deep = new THREE.Color(0x215564),
    tint = new THREE.Color()
  let seed = 510
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const groves: number[] = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      y = pos.getY(i)
    if (y < -10 || valleyEdge(x * scale + geo.x + 24, z * scale + geo.z) < 1.44) continue
    const d = bank[i]
    if (d < 6 || (y > 2 && y < 21 && rng() < 0.18)) {
      let nearest = 0,
        r2 = Infinity
      for (let n = 0; n < worldRealms.length; n++) {
        const r = worldRealms[n],
          dist = (x - r.x) ** 2 + (z - r.z) ** 2
        if (dist < r2) {
          nearest = n
          r2 = dist
        }
      }
      if (r2 < 37 ** 2) continue
      if (d < 6) {
        const h = Math.max(0.055, level[i] * smoothstep(inlandDistance(x, z), -2, 16))
        const fade = smoothstep(r2, 37 ** 2, 40 ** 2)
        const bed = h + Math.max(-1.2, d * 0.55)
        pos.setY(i, lerp(y, Math.min(y, bed), fade * (1 - smoothstep(d, 1, 6))))
        if (d < 1.8 && fade > 0.1) {
          vertices[i] = stream.length / 3
          stream.push(x, h, z)
          uv.push(x * 0.26, z * 0.26)
          tint.copy(deep).lerp(shallows, smoothstep(d, -1.8, 0.7)).multiplyScalar(.91 + .16 * Math.sin(.28 * x + .17 * z))
          tones.push(tint.r, tint.g, tint.b)
          const a = vertices[i - stride - 1],
            b = vertices[i - stride],
            c = vertices[i - 1],
            e = vertices[i]
          if (a >= 0 && b >= 0 && c >= 0) indices.push(a, c, b, b, c, e)
        }
        if (d < 2.2) continue
      }
      const biome = worldRealms[nearest].biome
      if (y < 3 || y > 20 || biome === 'desert' || hillScale(x, z) <= 0.14 || x > 230) continue
      const density = fbm(x * 2, z * 2, 12) + 0.26 * fbm(x * 8, z * 8, 17)
      if (density < (biome === 'volcanic' ? 0.32 : -0.14) || rng() > 0.65 + density) continue
      const size = (2.4 + rng() * 3.2) * (1 - 0.55 * smoothstep(y, 13, 21))
      const pine = biome === 'alpine' || y > 13
      const hue = pine
        ? y > 14
          ? 0xb4ced0
          : 0x336263
        : [
            0x48702d, 0x676a23, 0x577d37, 0x3b613c, 0x75913a, 0x38624e, 0x516846, 0x326244, 0x274857, 0x2f754b,
            0x404e37, 0x91943b, 0x574335,
          ][nearest]
      groves.push(x, pos.getY(i) - 0.32, z, size, pine ? 1 : 0, hue, 0.76 + rng() * 0.55)
      for (const offset of [0, -1, -stride, -stride - 1]) {
        const n = i + offset
        color.setXYZ(n, color.getX(n) * 0.62, color.getY(n) * 0.68, color.getZ(n) * 0.66)
      }
    }
  }
  return {
    groves: new Float32Array(groves),
    stream: new Float32Array(stream),
    streamColor: new Float32Array(tones),
    streamUV: new Float32Array(uv),
    streamIndex: new Uint32Array(indices),
  }
}
