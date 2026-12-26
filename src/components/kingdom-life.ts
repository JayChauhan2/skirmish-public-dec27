import * as THREE from "three"
import { loadMapModel } from './map-model'
import type { GLTF } from "three/addons/loaders/GLTFLoader.js"
import { BATTLE_BOUNDS, isDryLand, riverCenterX } from "../../server/hex-board"

type Side = -1 | 1
type Role = "walker" | "horse" | "haycart"

export type KingdomLifeSite = { x: number; z: number; radius: number }
export type KingdomLifeOptions = {
  heightAt: (x: number, z: number) => number
  isPassable?: (x: number, z: number, side: Side) => boolean
  sites?: readonly KingdomLifeSite[]
  roadX?: (z: number, side: Side) => number
  stalls?: readonly THREE.Matrix4[]
  tradeRoad?: THREE.CatmullRomCurve3
  approach?: THREE.CatmullRomCurve3
  doorways?: readonly { points: readonly { x: number; z: number }[] }[]
  livery?: number
  models?: ReturnType<typeof travelerModels>
  reducedMotion?: boolean
}

type Lane = { min: number; max: number; offset: number; turn: number; side: Side }
type Traveler = { offset: number; pace: number; scale: number } & (
  { home: { x: number; z: number; dx: number; dz: number; length: number; distance: number; returning: boolean } } |
  { lane: Lane } | { counter: Pose } | { road: THREE.CatmullRomCurve3 }
)
type Pose = { x: number; z: number; angle: number; speed: number }
type Instance = { traveler: Traveler; root: THREE.Object3D; meshes: THREE.Mesh[]; mixer: THREE.AnimationMixer }

const PALETTE = [0xbda77e, 0x81998e, 0xb58570, 0xa6a575, 0xa6978b, 0x938c9a]
const MODELS: readonly Role[] = ["walker", "horse", "haycart"]
const CLIP = { walker: "Walk", horse: "Walk", haycart: "Roll" }
const FLOW = { walker: 1.05, horse: 1.36, haycart: 1.49 }
const SIDES: readonly Side[] = [-1, 1]
const TAU = Math.PI * 2
const CART_HITCH = 2.42

const defaultRoadX = (z: number, side: Side) =>
  riverCenterX(z) + side * (16.6 + 1.05 * Math.sin(z * .085 + side * .65))

function safeLanes(
  side: Side,
  offsets: readonly number[],
  turn: number,
  clearance: number,
  minimum: number,
  options: KingdomLifeOptions,
): Lane[] {
  const roadX = options.roadX ?? defaultRoadX
  const sites = options.sites ?? []
  const low = BATTLE_BOUNDS.minZ + 5
  const high = BATTLE_BOUNDS.maxZ - 5
  const lanes: Lane[] = []
  for (const offset of offsets) {
    let start: number | undefined
    for (let z = low; z <= high + 1; z += 1) {
      const center = roadX(z, side) + offset
      const clear = z <= high && [-1, 0, 1].every(laneOffset => {
        const x = center + laneOffset * turn
        return x >= BATTLE_BOUNDS.minX + clearance
          && x <= BATTLE_BOUNDS.maxX - clearance
          && (options.isPassable?.(x, z, side) ?? (Math.sign(x - riverCenterX(z)) === side && isDryLand({ x, z })))
          && Number.isFinite(options.heightAt(x, z))
          && sites.every(site => Math.hypot(x - site.x, z - site.z) >= site.radius + clearance)
      })
      if (clear) start ??= z
      else if (start !== undefined) {
        if (z - 1 - start >= minimum) lanes.push({ min: start, max: z - 1, offset, turn, side })
        start = undefined
      }
    }
  }
  return lanes.sort((a, b) => (b.max - b.min) - (a.max - a.min))
}

function visitors(options: KingdomLifeOptions) {
  const travelers: Record<Role, Traveler[]> = { walker: [], horse: [], haycart: [] }
  for (const side of SIDES) {
    const walking = safeLanes(side, [-.82, .78, -.33, .37], .25, .48, 8, options).slice(0, 3)
    const riding = safeLanes(side, [.12, -.45, .55], .43, .88, 13, options).slice(0, 2)
    const wagon = safeLanes(side, [.04, -.35, .4], .57, 1.30, 17, options)[0]
    walking.forEach((lane, index) => {
      const count = Math.min(4, Math.max(2, Math.floor((lane.max - lane.min) / 4)))
      for (let i = 0; i < count; i++) {
        travelers.walker.push({ lane, offset: (i + .29 * index + .28) / count, pace: .89 + .076 * index, scale: .80 + .029 * (i % 4) })
      }
    })
    if (wagon) {
      // The centerline includes clearance for the cart wheels. Give the tow a little runout at each end.
      const lane = { ...wagon, min: wagon.min + CART_HITCH, max: wagon.max - CART_HITCH }
      const horse = { lane, offset: side === -1 ? .31 : .67, pace: 1.24, scale: .91 }
      travelers.horse.push(horse)
      travelers.haycart.push({ ...horse, scale: .88 })
    }
    riding.forEach((lane, index) => {
      travelers.horse.push({ lane, offset: .13 + .29 * index, pace: 1.43 + index * .12, scale: .89 + .043 * index })
    })
  }
  for (const road of [options.tradeRoad, options.approach]) {
    if (!road) continue
    // A horse and companions, with smaller groups on the return leg.
    const phase = Math.abs(road.points[1].z * .17) % 1
    for (const offset of [0, .015, .28, .55, .568, .83]) {
      travelers.walker.push({ road, offset: phase + offset, pace: 1.12, scale: .84 })
    }
    const extra = Math.min(8, Math.floor(road.getLength() / 65))
    for (let i = 0; i < extra; i++) {
      travelers.walker.push({ road, offset: phase + (i + .4) / extra, pace: .96, scale: .82 })
    }
    travelers.horse.push({ road, offset: phase + .033, pace: 1.12, scale: .91 })
  }
  options.stalls?.forEach((stall, i) => {
    const { x, z } = new THREE.Vector3(0, 0, -.22).applyMatrix4(stall)
    const angle = Math.atan2(-stall.elements[10], stall.elements[8])
    travelers.walker.push({ counter: { x, z, angle, speed: 0 }, offset: i * 2.4, pace: .83, scale: .83 })
  })
  const paths = options.doorways ?? []
  const count = Math.min(options.tradeRoad ? 10 : 20, paths.length)
  for (let i = 0; i < count; i++) {
    const [door, end] = paths[Math.floor(i * paths.length / count)].points
    const length = Math.hypot(end.x - door.x, end.z - door.z)
    if (length < 1) continue
    const offset = (i * .618 + .31) % 1
    const home = { x: door.x, z: door.z, dx: (end.x - door.x) / length, dz: (end.z - door.z) / length,
      length, distance: length * offset, returning: i % 2 === 1 }
    travelers.walker.push({ home, offset, pace: .88 + offset * .24, scale: .8 })
  }
  return travelers
}

// Follow the same arc length as the road mesh. Round the ends inside town
// so groups keep walking and pass each other on opposite sides.
function tradePose(road: THREE.CatmullRomCurve3, elapsed: number, offset: number, speed: number): Pose {
  const radius = .45
  const length = road.getLength()
  const straight = length - 4
  const leg = straight + Math.PI * radius
  const distance = (elapsed * speed + offset * 2 * leg) % (2 * leg)
  const direction = distance < leg ? 1 : -1
  const step = distance % leg
  const turn = Math.max(0, step - straight) / radius
  const along = 2 + Math.min(straight, step) + radius * Math.sin(turn)
  const t = direction > 0 ? along / length : 1 - along / length
  const point = road.getPointAt(t)
  const tangent = road.getTangentAt(t)
  const side = direction * radius * Math.cos(turn)
  return {
    x: point.x - tangent.z * side,
    z: point.z + tangent.x * side,
    angle: turn - Math.atan2(direction * tangent.z, direction * tangent.x),
    speed,
  }
}

function sample(traveler: Traveler, elapsed: number, roadX: NonNullable<KingdomLifeOptions["roadX"]>, delta: number, night: number): Pose | undefined {
  const { pace, offset } = traveler
  if ("home" in traveler) {
    const h = traveler.home
    const closing = night > .18 + offset * .55
    if (closing && h.distance <= -.45) return
    if (closing || h.distance >= h.length) h.returning = true
    h.distance += (h.returning ? -1 : 1) * delta * pace
    if (h.distance <= -.45) {
      // Negative distance is time spent inside. Stagger departures after sunrise.
      if (h.returning) h.distance = -1 - offset * 4
      h.returning = false
      return
    }
    const angle = -Math.atan2(h.dz, h.dx) + (h.returning ? Math.PI : 0)
    return { x: h.x + h.dx * h.distance, z: h.z + h.dz * h.distance, angle, speed: pace }
  }
  if ("counter" in traveler) {
    const { counter } = traveler
    return { ...counter, angle: counter.angle + Math.sin(elapsed * pace + offset) * .38 }
  }
  if ("road" in traveler) return tradePose(traveler.road, elapsed, offset, pace)
  const { lane } = traveler
  const extent = (lane.max - lane.min) / 2
  const middle = (lane.max + lane.min) / 2
  const frequency = pace / Math.max(1, extent)
  const phase = elapsed * frequency + offset * TAU
  const z = middle + extent * Math.sin(phase)
  const x = roadX(z, lane.side) + lane.offset + lane.turn * Math.cos(phase)
  const ahead = phase + .035
  const nextZ = middle + extent * Math.sin(ahead)
  const nextX = roadX(nextZ, lane.side) + lane.offset + lane.turn * Math.cos(ahead)
  const dx = nextX - x
  const dz = nextZ - z
  return { x, z, angle: -Math.atan2(dz, dx), speed: Math.hypot(dx, dz) * frequency / .035 }
}

function sceneMeshes(object: THREE.Object3D) {
  const meshes: THREE.Mesh[] = []
  object.traverse(node => { if (node instanceof THREE.Mesh) meshes.push(node) })
  return meshes
}

function populate(parent: THREE.Group, kind: Role, asset: GLTF, travelers: Traveler[],livery?:number) {
  const color = new THREE.Color()
  const batches = sceneMeshes(asset.scene).map(source => {
    const batch = new THREE.InstancedMesh(source.geometry, source.material, travelers.length)
    batch.name = `kingdom-${kind}-${source.name}`
    batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    batch.raycast = () => {}
    if (kind === "walker" && source.name === "Tunic") {
      travelers.forEach((_, i) => batch.setColorAt(i, color.setHex(i%3===0 && livery ? livery : PALETTE[i % PALETTE.length])))
    }
    parent.add(batch)
    return batch
  })
  const clip = THREE.AnimationClip.findByName(asset.animations, CLIP[kind]) ?? asset.animations[0]
  const actors: Instance[] = travelers.map((traveler, i) => {
    const root = asset.scene.clone(true)
    root.scale.setScalar(traveler.scale)
    const mixer = new THREE.AnimationMixer(root)
    if (clip && !("counter" in traveler)) {
      mixer.clipAction(clip).play()
      mixer.setTime((i * .37) % clip.duration)
    }
    return { traveler, root, meshes: sceneMeshes(root), mixer }
  })
  return { kind, batches, actors }
}

function disposeAssets(assets: GLTF[]) {
  const geometries = new Set<THREE.BufferGeometry>()
  const materials = new Set<THREE.Material>()
  const textures = new Set<THREE.Texture>()
  for (const { scene } of assets) {
    for (const mesh of sceneMeshes(scene)) {
      geometries.add(mesh.geometry)
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        materials.add(material)
        for (const value of Object.values(material)) if (value instanceof THREE.Texture) textures.add(value)
      }
    }
  }
  geometries.forEach(geometry => geometry.dispose())
  materials.forEach(material => material.dispose())
  textures.forEach(texture => texture.dispose())
}

/** Decorative traffic stays on each bank and never participates in board rules or selection. */
// Districts share immutable geometry and materials, each actor owns its pose.
export function travelerModels() {
  const models = new Map<Role, Promise<GLTF>>()
  return {
    preload() {
      void Promise.allSettled(MODELS.map(kind => this.load(kind)))
    },
    load(kind: Role) {
      if (!models.has(kind)) models.set(kind, loadMapModel(`models/kingdom/${kind}.glb`))
      return models.get(kind)!
    },
    dispose() {
      for (const model of models.values()) model.then(asset => disposeAssets([asset]), () => {})
      models.clear()
    },
  }
}

// Static sun shadows miss moving traffic. One soft contact per traveler,
// drawn together and tilted to match the local road grade.
export function travelerShade(count: number) {
  const geometry = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2)
  const colors = new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count * 4), 4)
  colors.setW(0, .66)
  geometry.setAttribute("color", colors)
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false })
  const mesh = new THREE.InstancedMesh(geometry, material, count)
  mesh.name = "traveler-shade"
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.raycast = () => {}
  return mesh
}

export function mountKingdomLife(world: THREE.Object3D, options: KingdomLifeOptions) {
  const layer = new THREE.Group()
  layer.name = "kingdom-life"
  layer.userData.fieldGround = true
  world.add(layer)
  const routes = visitors(options)
  const roadX = options.roadX ?? defaultRoadX
  const models = options.models ?? travelerModels()
  const groups: ReturnType<typeof populate>[] = []
  let disposed = false
  let elapsed = 0
  let pending = 0

  let shade: ReturnType<typeof travelerShade> | undefined
  const matrix = new THREE.Matrix4()
  const tint = new THREE.Color()
  let alarm = 0, danger = 0
  let lastShelter = 0
  const paint = (delta: number, night = 0, shelter = 0) => {
    lastShelter = shelter
    let index = 0
    for (const { actors, batches, kind } of groups) {
      let visible = 0
      for (const [i, actor] of actors.entries()) {
        const { traveler, root, meshes, mixer } = actor
        const pose = sample(traveler, elapsed, roadX, delta * (1 + shelter), Math.max(night, shelter))
        if (!pose) continue
        const departure = .1 + (traveler.offset % 1) * .48
        const exposure = 1 - THREE.MathUtils.smoothstep(shelter, departure, departure + .4)
        if (!exposure) continue
        root.scale.setScalar(traveler.scale * exposure)
        const hitch = kind === "haycart" ? CART_HITCH : 0
        const x = pose.x - Math.cos(pose.angle) * hitch
        const z = pose.z + Math.sin(pose.angle) * hitch
        const y = options.heightAt(x, z)
        root.position.set(x, y + .025, z)
        if (shade) {
          const dx = (options.heightAt(x + .25, z) - y) * 4
          const dz = (options.heightAt(x, z + .25) - y) * 4
          const length = (kind === "walker" ? .51 : 1.41) * exposure
          const width = (kind === "walker" ? .36 : kind === "horse" ? .58 : .86) * exposure
          matrix.makeRotationY(pose.angle)
          const e = matrix.elements
          e[0] *= length
          e[2] *= length
          e[8] *= width
          e[10] *= width
          e[1] = dx * e[0] + dz * e[2]
          e[9] = dx * e[8] + dz * e[10]
          matrix.setPosition(x, y + .043, z)
          shade.setMatrixAt(index++, matrix)
        }
        root.rotation.y = pose.angle
        mixer.update(delta * Math.min(1.4, pose.speed / FLOW[kind]))
        root.updateMatrixWorld(true)
        meshes.forEach((node, j) => {
          const batch = batches[j]
          batch.setMatrixAt(visible, node.matrixWorld)
          if (batch.instanceColor && "home" in traveler) {
            batch.setColorAt(visible, tint.setHex(PALETTE[i % PALETTE.length]))
            batch.instanceColor.needsUpdate = true
          }
        })
        visible++
      }
      for (const batch of batches) {
        batch.count = visible
        batch.instanceMatrix.needsUpdate = true
        // Three caches instance bounds even when travelers change position.
        batch.computeBoundingSphere()
      }
    }
    if (shade) {
      shade.count = index
      shade.instanceMatrix.needsUpdate = true
      shade.computeBoundingSphere()
    }
  }

  const ready = Promise.allSettled(MODELS.map(kind =>
    routes[kind].length
      ? models.load(kind)
      : Promise.resolve(null),
  )).then(results => {
    if (disposed) return false
    for (const [index, result] of results.entries()) {
      if (result.status !== "fulfilled" || !result.value) continue
      const kind = MODELS[index]
      groups.push(populate(layer, kind, result.value, routes[kind],options.livery))
    }
    const counts = { walker: 0, horse: 0, haycart: 0, west: 0, east: 0 }
    for (const { kind, actors } of groups) {
      counts[kind] += actors.length
      for (const { traveler } of actors) if ("lane" in traveler) counts[traveler.lane.side < 0 ? "west" : "east"]++
    }
    layer.userData.actorCounts = counts
    if (groups.length) {
      shade = travelerShade(counts.walker + counts.horse + counts.haycart)
      layer.add(shade)
    }
    paint(0)
    return groups.length > 0
  })

  return {
    ready, layer,
    seedTraffic(seed:string) {
      // A cart and its horse share lane and phase. Offset whole lanes together.
      let hash = 2166136261
      for (const c of seed) hash = Math.imul(hash ^ c.charCodeAt(0),16777619)
      const offsets = new Map<Lane,number>()
      for (const group of Object.values(routes)) for (const traveler of group) {
        if (!("lane" in traveler)) continue
        if (!offsets.has(traveler.lane)) {
          hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d)
          offsets.set(traveler.lane, (hash >>> 0) / 4294967296)
        }
        traveler.offset = (traveler.offset + offsets.get(traveler.lane)!) % 1
      }
      paint(0)
    },
    alert(kind?: import("../../server/soverin/field-events").FieldKind) {
      danger = kind === "Raiders" ? .86 : kind === "Saboteurs" ? .48 : 0
    },
    update(_time: number, delta: number, night = 0, shelter = 0) {
      if (disposed || !groups.length) return
      alarm = options.reducedMotion ? danger : alarm + THREE.MathUtils.clamp(danger-alarm,-delta*.62,delta*.86)
      shelter = Math.max(shelter,alarm)
      if (options.reducedMotion) {
        if (lastShelter !== shelter) paint(0, night, shelter)
        return
      }
      pending += Math.min(.25, Math.max(0, delta)) * (1 - night * .26)
      if (pending < 1 / 30) return
      elapsed += pending
      paint(pending, night, shelter)
      pending = 0
    },
    dispose() {
      if (disposed) return
      disposed = true
      layer.removeFromParent()
      for (const { actors, batches } of groups) {
        for (const { root, mixer } of actors) {
          mixer.stopAllAction()
          mixer.uncacheRoot(root)
        }
        for (const batch of batches) batch.dispose()
      }
      shade?.dispose()
      shade?.geometry.dispose()
      shade?.material.dispose()
      layer.clear()
      groups.length = 0
      if (!options.models) models.dispose()
    },
  }
}
