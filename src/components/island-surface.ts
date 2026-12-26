import { watersheds } from './watersheds'
import * as THREE from 'three'
import {
  grid,
  inlandDistance,
  elevation,
  worldRealms,
  scale,
  type Geography,
  valleyHeight,
  valleyEdge,
} from './island-terrain'
import { fbm } from './terrain-noise'
const { smoothstep } = THREE.MathUtils

export function buildSurface(geo: Geography) {
  const ground = new THREE.PlaneGeometry(grid.width, grid.height, grid.width, grid.height)
    .rotateX(-Math.PI / 2)
    .translate(grid.left + grid.width / 2, 0, 0)
  const { position, uv } = ground.attributes
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  const tint = new THREE.Color()
  const meadow = new THREE.Color(0xf3fbc5)
  // Linear tints compensate for the dark green turf shared by every tile.
  const regional = new THREE.Color()
  const snow = new THREE.Color(2.12, 2.75, 5.9)
  const ice = new THREE.Color(0.53, 1.14, 2.55)
  const rock = new THREE.Color(0.27, 0.34, 0.54)
  const sand = new THREE.Color(2.9, 1.54, 0.66)
  const ochre = new THREE.Color(1.55, 0.49, 0.12)
  const basalt = new THREE.Color(0.31, 0.23, 0.29)
  const iron = new THREE.Color(1.15, 0.42, 0.23)
  const orchard = new THREE.Color(0.53, 0.99, 0.19)
  const lagoon = new THREE.Color(0.32, 1.08, 0.66)
  const granite = new THREE.Color(0xb7a998)
  const limestone = new THREE.Color(0xeeeeeb)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i),
      y = elevation(x, z)
    if (y < -20) {
      position.setY(i, y)
      continue
    }
    const edge = valleyEdge(x * scale + geo.x + 24, z * scale + geo.z)
    position.setY(i, valleyHeight(edge, y))
    uv.setXY(i, (x * scale) / 4.6, (z * scale) / 4.6)
    tint.setHex(0x96c77e).lerp(meadow, 0.46 + 0.65 * fbm(x * 2, z * 2, 3))
    tint.lerp(granite, Math.max(smoothstep(y, 9, 16), 1 - smoothstep(y, 1, 4)))
    if (y > 16) tint.lerp(limestone, smoothstep(y + 4 * fbm(x * 6, z * 6, 4), 17, 25))
    if (y > 1 && edge > 0.82) {
      const grain = fbm(x * 4, z * 4, 7)
      const drift = 8 * fbm(x, z, 6) + 3 * grain
      for (const r of worldRealms) {
        if (Math.abs(x - r.x) > 83 || Math.abs(z - r.z) > 83) continue
        const d = Math.hypot(x - r.x, z - r.z) + drift
        if (d >= 69 || r.biome === 'meadow') continue
        if (r === worldRealms[13]) {
          regional.copy(sand).lerp(lagoon, smoothstep(inlandDistance(x, z) + grain * 4, 5, 16))
        } else if (r.biome === 'alpine') {
          const slope = Math.max(
            Math.abs(y - position.getY(i - 1)),
            Math.abs(y - position.getY(i - grid.width - 1)),
          )
          regional
            .copy(ice)
            .lerp(snow, smoothstep(y + grain * 6, 1, 8))
            .lerp(rock, smoothstep(slope, 0.7, 3) * (1 - smoothstep(y, 19, 25)))
        } else if (r.biome === 'desert') {
          const ripple = Math.sin(0.48 * z - 0.23 * x + 5 * fbm(x, z, 5))
          regional.copy(ochre).lerp(sand, smoothstep(0.55 * ripple + grain + 0.65, -1, 1.6))
        } else if (r.biome === 'volcanic') {
          regional.copy(iron).lerp(basalt, smoothstep(y + grain * 7, 1, 10))
        } else regional.copy(orchard)
        // Break up the broad flat settlement plateaus with mineral streaks, scree and patches of soil.
        const band = .5 + .5 * Math.sin(.31*x + .22*z + drift)
        const contrast = r.biome === 'alpine' ? .12 : .24
        regional.multiplyScalar(1 + contrast * (grain + band - .55))
        if (r.biome === 'volcanic') regional.lerp(basalt, .48 * smoothstep(grain + band, .55, 1.2))
        tint.lerp(regional, (1 - smoothstep(d, 32, 69)) * smoothstep(y, 1, 3))
      }
    }
    if (x > 255 && edge > 1 && y > 0) {
      const shore = inlandDistance(x, z) + 3 * fbm(x * 4, z * 4, 9)
      if (z > -20)
        tint.lerp(regional.copy(sand).lerp(lagoon, smoothstep(shore, 3, 10)), 1 - smoothstep(shore, 10, 22))
      else tint.lerp(regional.copy(basalt).lerp(iron, smoothstep(shore, 3, 12)), 1 - smoothstep(shore, 7, 19))
    }
    if (y > 16 && x < 15 && z < 40) {
      const snowline = y + 7 * fbm(x * 6, z * 6, 4)
      tint.lerp(regional.copy(rock).lerp(snow, smoothstep(snowline, 21, 28)), smoothstep(y, 16, 22))
    }
    colors.setXYZ(i, tint.r, tint.g, tint.b)
  }
  ground.setAttribute('color', colors)
  const valleys = watersheds(geo, position as THREE.BufferAttribute, colors)
  // Bake shade from the sunward ridge once, beyond the battle shadow camera.
  const stride = grid.width + 1
  const horizon = [2, 4, 7, 11, 16, 23].map((dx) => [dx + stride * Math.round(dx * 0.65), dx])
  for (let i = 0; i < position.count - stride * 16; i++) {
    const y = position.getY(i)
    if (y < 1 || i % stride >= stride - 23) continue
    let slope = 0
    for (const [offset, dx] of horizon) slope = Math.max(slope, (position.getY(i + offset) - y) / dx)
    // Cavity shade and mineral seams follow the carved river banks and exposed faces.
    const west = position.getY(i - 1), east = position.getY(i + 1)
    const north = position.getY(i - stride), south = position.getY(i + stride)
    const cavity = smoothstep((west + east + north + south) * .25 - y, .12, 1.8)
    const grade = Math.max(Math.abs(east - west), Math.abs(south - north))
    const face = smoothstep(grade, 1.8, 6.5) * smoothstep(y, 3, 10)
    if (face > 0) {
      const x = position.getX(i), z = position.getZ(i)
      const seam = Math.sin(y * 2.4 + x * .39 + z * .15 + 3 * fbm(x, z, 7))
      const slate = smoothstep(-z, 34, 108) * (1 - smoothstep(x, 0, 50))
      tint.fromBufferAttribute(colors, i).lerp(regional.copy(granite).lerp(rock, slate), .47 * face)
      tint.multiplyScalar(1 - face * (.16 + .21 * seam))
      colors.setXYZ(i, tint.r, tint.g, tint.b)
    }
    const shade = 1 - (1 - .69 * cavity) * (1 - smoothstep(slope, 0.26, 1.67))
    colors.setXYZ(
      i,
      colors.getX(i) * (1 - 0.56 * shade),
      colors.getY(i) * (1 - 0.48 * shade),
      colors.getZ(i) * (1 - 0.31 * shade),
    )
  }
  ground.computeVertexNormals()
  const water = { geometry: new THREE.PlaneGeometry(1000, 1000, 200, 200).rotateX(-Math.PI / 2) }
  const sea = water.geometry.attributes.position
  const ocean = new THREE.Color(0x173b52)
  const depth = new THREE.BufferAttribute(new Float32Array(sea.count * 3), 3)
  for (let i = 0; i < sea.count; i++) {
    const x = sea.getX(i),
      z = sea.getZ(i) * 1.18
    const offshore = -inlandDistance(x, z / 1.18)
    const coral = smoothstep(x, 254, 322) * smoothstep(z, -23, 60)
    const bank = fbm(x, z, 3)
    const channel = smoothstep(Math.abs(bank), .18, .58)
    const shelf = offshore + 4 * bank + 2 * fbm(4 * x, 4 * z, 8) + coral * channel * 11
    // Cool deep fjords and broken, shallow reef shelves around Nalia.
    tint
      .setHex(0x326765)
      .lerp(regional.setHex(0x268e8b), coral)
      .lerp(ocean, smoothstep(shelf, 1, 23 + 21 * coral + 11 * bank))
      .lerp(regional.setHex(0xb5d4bc), (.42 + .36 * coral) * (1 - smoothstep(shelf, -3, 4 + coral * 7)))
      .multiplyScalar(.94 + .33 * fbm(x * .33, z * .33, 6) + .13 * bank)
    depth.setXYZ(i, tint.r, tint.g, tint.b)
  }
  // Extend only the outer strip so wide views never expose the edge of the ocean.
  for (let i = 0; i < sea.count; i++) {
    const x = sea.getX(i),
      z = sea.getZ(i)
    const u = Math.abs(x) >= 499 ? 8 * x : x,
      v = Math.abs(z) >= 499 ? 8 * z : z
    sea.setXYZ(i, u, 0, v)
    water.geometry.attributes.uv.setXY(i, u * 0.11 + 55, 55 - v * 0.11)
  }
  water.geometry.setAttribute('color', depth)
  return {
    ...valleys,
    positions: position.array,
    uv: uv.array,
    colors: colors.array,
    normals: ground.attributes.normal.array,
    indices: ground.index!.array,
    sea: sea.array,
    seaUV: water.geometry.attributes.uv.array,
    depth: depth.array,
  }
}
