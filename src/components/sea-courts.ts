import { MeshStandardNodeMaterial } from 'three/webgpu'
import type { KingdomArt } from './kingdom-art'
import { canopyByRealm, regionalScenery } from './kingdom-scenery'
import clips from '../assets/work-clips.json'
import * as THREE from 'three'
import kit from '../assets/sea-courts.json'
import crowns from '../assets/crowns.json'
import { frontiers, frontierIds } from '../../server/frontiers'
import { islandBend, isles, sailingLane, elevation, worldRealms, realms } from './island-terrain'

const models: Record<string, number[][]> = { ...kit, ...crowns }
// Slot 5 is lit glass. Reserve the last strip of the stone, slate and oak atlas for it.
const glass = new THREE.DataTexture(new Uint8Array(64 * 4).fill(255, 63 * 4), 1, 64)
glass.needsUpdate = true
let courses: THREE.DataTexture | undefined
function masonry() {
  if (courses) return courses
  const pixels = new Uint8Array(512 * 1536 * 4)
  let seed = 312
  for (let y = 0; y < 1536; y++) {
    const timber = y >= 1024,
      roof = y >= 512 && !timber,
      h = roof ? 12 : 20,
      w = roof ? 16 : 32
    const row = Math.floor(y / h),
      v = y % h
    for (let x = 0; x < 512; x++) {
      const u = (x + ((row % 2) * w) / 2) % w
      const grain = (seed = (seed * 16807) % 2147483647) / 2147483647
      const tone = Math.sin(row * 124 + Math.floor((x + (w / 2) * (row % 2)) / w) * 17)
      const shade =
        v === 0 || u === 0
          ? roof
            ? 98
            : 156
          : v === 1
            ? 255
            : 210 + tone * 22 + grain * 29 - (roof ? 39 : 16) * (v / h) ** 2
      const k = (y * 512 + x) * 4
      const oak = x % 10 === 0 ? 110 : 192 + grain * 23 + 13 * Math.sin(x * 2.1 + Math.sin(y * .07)) + 13 * Math.sin(Math.floor(x / 10) * 44)
      pixels[k] = timber ? oak : Math.min(255, shade)
      pixels[k + 1] = timber ? oak * .91 : pixels[k]
      pixels[k + 2] = timber ? oak * .78 : pixels[k]
      pixels[k + 3] = 255
    }
  }
  courses = new THREE.DataTexture(pixels, 512, 1536)
  courses.anisotropy = 4
  courses.wrapS = THREE.RepeatWrapping
  courses.generateMipmaps = true
  courses.minFilter = THREE.LinearMipmapLinearFilter
  courses.magFilter = THREE.LinearFilter
  courses.needsUpdate = true
  return courses
}
const swatches = new Map<number, THREE.Color>()
// Blender exports indexed triangles with a palette slot per face. Bake one draw per district.
function batch(i: number, skin?: number, cloth?: number, hair?: number, architecture = false) {
  const court = frontiers[frontierIds[i]]
  const palette = [
    cloth ?? court.color,
    skin ?? court.stone,
    hair ?? 0x79553b,
    0xf4ca66,
    0x372937,
    0xffecad,
    0xffffff,
    0x726658,
    0xb43832,
    0x428779,
  ]
  const slots: number[] = []
  const xyz: number[] = [],
    rgb: number[] = []
  function face(color: number, ...points: number[]) {
    let c = swatches.get(color)
    if (!c) {
      c = new THREE.Color(color)
      swatches.set(color, c)
    }
    xyz.push(...points)
    for (let j = 0; j < points.length; j += 3) rgb.push(c.r, c.g, c.b)
  }
  function model(key: string, x = 0, y = 0, z = 0, s = 1, angle = 0) {
    const [v, t, ao] = models[key],
      p = [],
      a = (Math.cos(angle) * s) / 100,
      b = (Math.sin(angle) * s) / 100
    for (let k = 0; k < v.length; k += 3)
      p.push(x + a * v[k] + b * v[k + 2], y + (s * v[k + 1]) / 100, z + a * v[k + 2] - b * v[k])
    for (let k = 0; k < t.length; k += 4) {
      const l = t[k] * 3,
        m = t[k + 1] * 3,
        n = t[k + 2] * 3
      if (architecture) slots.push(t[k + 3])
      face(palette[t[k + 3]], p[l], p[l + 1], p[l + 2], p[m], p[m + 1], p[m + 2], p[n], p[n + 1], p[n + 2])
      if (ao) {
        const start = rgb.length - 9
        // Bake weathering at the foot of the wall and a little reflected skylight into stone.
        for (let corner = 0; corner < 3; corner++) {
          const offset = start + 3 * corner
          const ambient = ao[(k / 4) * 3 + corner] / 100
          const base = THREE.MathUtils.smoothstep(xyz[offset + 1] - y, 0, 1.25)
          const stone = [1, 7].includes(t[k + 3])
          const light = t[k + 3] === 5 ? 1 : ambient * (.66 + .34 * base) * (stone ? 1.32 : 1.09)
          rgb[offset] *= light
          rgb[offset + 1] *= light
          rgb[offset + 2] *= light * (1 + .31 * (1 - ambient))
        }
      }
    }
  }
  function mesh(
    material: THREE.MeshStandardMaterial | MeshStandardNodeMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      side: THREE.DoubleSide,
    }),
  ) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(rgb, 3))
    const uv = new Float32Array((xyz.length / 3) * 2)
    g.computeVertexNormals()
    const normal = g.attributes.normal
    for (let j = 0, k = 0; j < xyz.length; j += 3) {
      const nx = Math.abs(normal.getX(j / 3)),
        ny = Math.abs(normal.getY(j / 3)),
        nz = Math.abs(normal.getZ(j / 3))
      if (architecture) {
        const slot = slots[Math.floor(j / 9)]
        if (slot === 5) {
          uv[k++] = .5
          uv[k++] = 63.5 / 64
          continue
        }
        const roof = slot === 0 || (ny > .34 && ny < .97 && [4, 6, 7, 8, 9].includes(slot))
        const flat = ny > 0.97
        const factor = roof ? 40 : 36
        uv[k++] = (xyz[j + (!flat && nx > nz ? 2 : 0)] * factor) / 512
        uv[k++] = ((slot === 2 ? 1024 : roof ? 512 : 0) + (flat ? 256 : 64) + xyz[j + (flat ? 2 : 1)] * factor) / 1536
        continue
      }
      uv[k++] = xyz[j + (nx > ny && nx > nz ? 2 : 0)] / 3.2
      uv[k++] = xyz[j + (ny > nx && ny > nz ? 2 : 1)] / 3.2
    }
    if (architecture) {
      material.map = material.bumpMap = masonry()
      material.bumpScale = 0.16
      material.emissiveMap = glass
      material.emissive.setHex(0xffaa42)
      material.emissiveIntensity = .69
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    return new THREE.Mesh(g, material)
  }
  return { mesh, model }
}

export function watchCrown(index: number) {
  const stone = index < 5 ? [0, 0xb9a487, 0xe2bd80, 0x929fa9, 0x805e54][index]
    : frontiers[frontierIds[index - 5]].stone
  const tiles = [0,0x8e3431,0xc98e28,0x415a56,0x633b32,0x635486,0x257877,0x42633a,
    0x464450,0x206657,0x523b55,0x9a5159,0x80482d,0x188b89,0x464148]
  const builder = batch(Math.max(0,index - 5), stone, tiles[index], undefined, true)
  builder.model('crown' + index)
  const crown = builder.mesh()
  crown.name = 'Regional watch roof'
  crown.position.y = 5.53
  crown.userData.kingdomTemplate = crown.userData.riverArt = true
  crown.castShadow = crown.receiveShadow = true
  return crown
}

export function frontierKeep(index: number) {
  const i = index - realms.length
  const keep =
    i >= 0
      ? batch(i, undefined, undefined, undefined, true)
      : batch(0, [0xd4b787, 0x939f9e, 0xa6816a][index - 2], worldRealms[index].color, undefined, true)
  keep.model(i >= 0 ? frontiers[frontierIds[i]].realm : ['Sunstone', 'Frostpine', 'Emberforge'][index - 2])
  const mesh = keep.mesh()
  mesh.material.userData.architectureSurface = 'stone'
  mesh.castShadow = mesh.receiveShadow = true
  return mesh
}

// Blender authored XYZ angles in Z-up coordinates. Interpolate around each joint's local pivot.
function pose(part: THREE.Object3D, keys: number[][], frame: number) {
  let j = 1
  while (j < keys.length - 1 && keys[j][0] < frame) j++
  const a = keys[j - 1],
    b = keys[j],
    f = (frame - a[0]) / (b[0] - a[0])
  const axis = (k: number) => THREE.MathUtils.lerp(a[k], b[k], f)
  part.rotation.set(axis(1), axis(3), -axis(2), 'ZXY')
}
const tones = [
  0xf4ba93, 0x995934, 0xffc198, 0xe6a37d, 0xf5bc91, 0xc89277, 0x975c42, 0xc38866, 0xa45836, 0xd88f65,
]
export function workshop(index: number, parent: THREE.Group, material: THREE.MeshStandardMaterial) {
  const i = Math.max(0, index - 5)
  const attire = [
    [2, 4],
    [1, 4],
    [0, 5],
    [3, 6],
    [0, 0],
    [1, 1],
    [5, 4],
    [3, 0],
    [4, 2],
    [5, 6],
    [2, 2],
    [3, 3],
    [2, 6],
    [6, 5],
  ][index - 1]
  const seat = worldRealms[index]
  const bench = batch(i)
  bench.model('bench')
  const station = bench.mesh(material)
  station.position.set(3.85, elevation(seat.x + 3.85, seat.z + 5.08) + 0.63, 5.08)
  const load = batch(i)
  for (let j = 0; j < 3; j++) load.model('cask', 1.34 + (j % 2) * 0.8, -0.63, (j >> 1) * 0.88)
  const freight = load.mesh(material)
  station.add(freight)
  parent.add(station)
  const people = [0, 1].map((k) => {
    const part = (name: string) => {
      const builder = batch(
        i,
        tones[(index + k * 3) % 10],
        k ? worldRealms[index].color : worldRealms[(index + 4) % 15].color,
        [0x493324, 0xb56638, 0x312233, 0xb39063, 0x68574b][(index + k) % 5],
      )
      builder.model(name)
      if (name.endsWith('_1')) builder.model('mallet')
      if (name.startsWith('face')) builder.model('dress' + attire[k])
      return builder.mesh(material)
    }
    const body = part('body' + k),
      head = part('face' + k)
    const x = k ? 4.24 : 3.46,
      z = k ? 5.58 : 4.58
    body.position.set(x, elevation(seat.x + x, seat.z + z), z)
    body.rotation.y = k ? Math.PI : 0
    body.scale.setScalar(1 + (index % 3) * 0.035 - k * 0.06)
    head.position.y = 1.04
    body.add(head)
    parent.add(body)
    const arms = [-1, 1].map((side) => {
      const arm = part('arm' + k + '_' + side)
      arm.position.set(side * 0.21, 0.962, 0)
      body.add(arm)
      return arm
    })
    return (t: number) => {
      const frame = 1 + ((t * (17 + (index % 5)) + k * 16 + index * 7) % 40)
      pose(head, k ? clips.nod1 : clips.nod0, frame)
      pose(arms[0], clips['work-1'], frame)
      pose(arms[1], clips.work1, frame)
    }
  })
  return (t: number, loading: boolean) => {
    freight.visible = loading
    people.forEach((update) => update(loading ? t * 1.36 : t))
  }
}

export function guildHouses(
  group: THREE.Group,
  index: number,
  homes: THREE.Matrix4[],
  material: THREE.MeshStandardMaterial,
) {
  const style = index >= 5 ? index - 5 : index + 8
  const builder = batch(
    style,
    index < 5 ? [0xe8c281, 0xa2a9a7, 0x835638][index - 2] : undefined,
    worldRealms[index].color,
    undefined,
    true,
  )
  builder.model('house' + style)
  const row = new THREE.InstancedMesh(builder.mesh(material).geometry, material, homes.length)
  const tint = new THREE.Color()
  homes.forEach((m, j) => {
    row.setMatrixAt(j, m)
    row.setColorAt(j, tint.setHex([0xffdbb7, 0xb7bbc6, 0xeddaba, 0xffffff, 0xc5a587][(j * 3 + index) % 5]))
  })
  row.raycast = () => {}
  row.castShadow = row.receiveShadow = true
  group.add(row)
  return row
}

export function seaCourts(
  root: THREE.Group,
  art: Pick<KingdomArt, 'rockNormal'>,
  seaFade?: (material: MeshStandardNodeMaterial) => void,
) {
  const material = new MeshStandardNodeMaterial({
    vertexColors: true,
    flatShading: true,
    roughness: 0.95,
    normalMap: art.rockNormal,
  })
  seaFade?.(material)
  const landing = batch(4)
  landing.model('quay', 237, elevation(228, 52) + 0.1, 52, 1, Math.PI / 2)
  landing.model('beacon', 226, elevation(226, 59) - 0.4, 59)
  root.add(landing.mesh(material))
  const banks = [8, 9].map((i) => {
    const coral = i === 8
    const hamlet = batch(i)
    const chain = isles.slice(2).filter((r) => r.z > -20 === coral)
    const plants = regionalScenery(coral ? 'desert' : 'volcanic', chain.length * 34, canopyByRealm[i + 5])
    plants.count = 0
    const pose = new THREE.Object3D()
    for (const [j, r] of chain.entries()) {
      const floor = elevation(r.x, r.z)
      if (j % 3 === 0) hamlet.model('beacon', r.x, floor - 0.7, r.z, 0.74)
      else if (coral) hamlet.model('house8', r.x, floor - 0.45, r.z, 1.25, j)
      for (let k = 0; k < 34; k++) {
        const a = k * 2.4 + j,
          f = Math.sqrt((k + 1) / 34) * 0.81
        const x = r.x + r.rx * Math.cos(a) * f,
          z = r.z + r.rz * Math.sin(a) * f + islandBend(r, f * Math.cos(a))
        const y = elevation(x, z)
        if (y < 2 || Math.hypot(x - r.x, z - r.z) < 3.6) continue
        pose.position.set(x, y - 0.35, z)
        pose.rotation.y = a
        pose.scale.setScalar(0.9 + 0.65 * Math.sin(k * 8 + j) ** 2)
        pose.updateMatrix()
        plants.setMatrixAt(plants.count++, pose.matrix)
      }
    }
    root.add(plants, hamlet.mesh(material))
    return plants
  })
  const flare = new THREE.MeshBasicMaterial({ color: 0xffbe43 })
  const cloth = new THREE.BufferGeometry()
  cloth.setAttribute('position', new THREE.Float32BufferAttribute([0, 6.8, 0, 0, 5.8, 0, .25, 6.55, -2.5], 3))
  const gold = new THREE.MeshBasicMaterial({ color: 0xffbd39, side: THREE.DoubleSide })
  const vessels = isles.slice(0, 2).map(({ x, z, rx }, i) => {
    const port = batch(i + 8)
    const end = x - rx
    const height = elevation(end + 13, z)
    port.model('quay', end + 4, height + 0.1, z, 1, -Math.PI / 2)
    const towerX = end + 17,
      towerZ = z + 9
    port.model('beacon', towerX, elevation(towerX, towerZ) - 0.35, towerZ)
    root.add(port.mesh(material))
    const fire = new THREE.Mesh(new THREE.OctahedronGeometry(1), flare)
    fire.position.set(towerX, elevation(towerX, towerZ) + 12.45, towerZ)
    fire.visible = false
    fire.name = 'supply-fire-' + frontierIds[i + 8]
    root.add(fire)
    const fleet = batch(i + 8)
    fleet.model('sail', 0, 0, 0, 1.35)
    const ship = fleet.mesh(material)
    const pennant = new THREE.Mesh(cloth, gold)
    pennant.name = 'supply-pennant-' + frontierIds[i + 8]
    pennant.visible = false
    ship.add(pennant)
    root.add(ship)
    return (time: number, donor?: string) => {
      pennant.visible = fire.visible = donor === frontierIds[i + 8]
      if (fire.visible) fire.scale.set(1.2, 2 + 0.42 * Math.sin(time * 10), 1.2)
      const a = time * 0.093 + i * Math.PI
      const { x: u, z: v, heading } = sailingLane(a)
      ship.position.set(u, 0.18 + 0.11 * Math.sin(time * 2 + i), v)
      ship.rotation.set(0.036 * Math.sin(time * 1.37 + i), heading, 0.067 * Math.sin(time * 1.8 + i))
    }
  })
  return {
    update(time: number, donor?: string) {
      for (const sail of vessels) sail(time, donor)
    },
    dispose() {
      cloth.dispose()
      gold.dispose()
      flare.dispose()
      banks.forEach((bank) => bank.material.dispose())
      material.dispose()
    },
  }
}
