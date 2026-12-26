import { cameraFloor } from './atlas-camera'
import { MeshStandardNodeMaterial } from 'three/webgpu'
import { courtAir } from './court-air'
import { woodland } from './woodland'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { guildHouses, workshop, seaCourts } from './sea-courts'
import { islandVillage } from './island-village'
import { addKingdomKeepDetails, batchKeep } from './kingdom-keep-details'
import { batchMapModel } from './map-model'
import * as THREE from 'three'
import { fbm, sampleCivGround } from './civ-battlefield'
import { addBox, buildCivRubyPalace, getSurfaceMat } from './civ-buildings'
import { buildKingdomFarms, buildRegionalKeep, rubyMasonry, type KingdomArt } from './kingdom-art'
import { mountKingdomLife, travelerModels } from './kingdom-life'
import { canopyByRealm, createKingdomScenery, regionalScenery } from './kingdom-scenery'
import { kingdomRoadX, layKingdomRoads, nearKingdomRoad, roadCurve, type KingdomRoad } from './kingdom-roads'
import distantHeadland from '../assets/headland-distance.json'
import headland from '../assets/headland.json'
import {
  coast,
  elevation,
  worldApproaches,
  landingRoad,
  valleyHeight,
  rulers,
  worldRealms as realms,
  grid,
  destinations,
  isles,
  isleRadius,
  islandBend,
  atlasCenter,
  ridge,
  fieldRadius,
  valleyEdge,
  atlasZoom,
  type Geography,
  scale,
} from './island-terrain'
import { islandWater } from './island-water'
import { islandRocks } from './island-rocks'
import { gateSpans, gateTemplate } from './island-gates'
import { marketSites, marketTemplate } from './island-market'
import './island-atlas.css'

const { smoothstep, clamp } = THREE.MathUtils
const tau = 2 * Math.PI
function atlasRandom(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

function cliffGeometry(source: typeof headland) {
  const rock = new THREE.BufferGeometry()
  const position = new THREE.Float32BufferAttribute(source.vertices, 3)
  const uv = new THREE.BufferAttribute(new Float32Array(position.count * 2), 2)
  const color = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    // The local X axis faces the sea. Darken wet stone below the tide line.
    uv.setXY(i, z * 1.6 + x * 0.28, y - x * 0.68)
    const dry = smoothstep(y + z * 0.09, -0.48, -0.13)
    color.setXYZ(i, 0.29 + dry * 0.71, 0.36 + dry * 0.6, 0.38 + dry * 0.51)
  }
  rock.setAttribute('position', position)
  rock.setAttribute('uv', uv)
  rock.setAttribute('color', color)
  rock.setIndex(source.indices)
  rock.computeVertexNormals()
  return rock
}

function tidalFoam(spray: THREE.Texture) {
  const ribbon = new THREE.PlaneGeometry(1, 1, 768, 4)
  spray.repeat.set(67, 0.55)
  const { position } = ribbon.attributes
  const colors = new THREE.BufferAttribute(new Float32Array(position.count * 4), 4)
  for (let i = 0; i < position.count; i++) {
    const a = ((i % 769) * tau) / 768
    const row = Math.floor(i / 769)
    const r = coast(a) + [0, 4, 5.9, 7.2, 10.5][row] + Math.sin(97 * a) * 0.6
    position.setXYZ(i, r * Math.cos(a), 0.09, (r * Math.sin(a)) / 1.18)
    const opacity = [0, 1, 0.48, 0.82, 0][row] * (0.56 + 0.28 * Math.cos(72 * a) + .15 * Math.sin(19 * a))
    colors.setXYZW(i, 0.8, 1, 0.99, opacity)
  }
  ribbon.setAttribute('color', colors)
  const strips = [ribbon]
  for (const isle of isles) {
    const surf = new THREE.PlaneGeometry(1, 1, 96, 2)
    const { position, uv } = surf.attributes
    const alpha = new THREE.BufferAttribute(new Float32Array(position.count * 4), 4)
    for (let i = 0; i < position.count; i++) {
      const a = ((i % 97) * tau) / 96,
        row = Math.floor(i / 97)
      const f = isleRadius(a, isle)
      const spread = row * 2.6
      position.setXYZ(
        i,
        isle.x + (isle.rx * f + spread) * Math.cos(a),
        0.09,
        isle.z + islandBend(isle, f * Math.cos(a)) + (isle.rz * f + spread) * Math.sin(a),
      )
      alpha.setXYZW(i, 0.83, 1, 1, row === 1 ? .54 + .28 * Math.sin(7 * a + isle.x) : 0)
      uv.setX(i, (uv.getX(i) * isle.rx) / 225)
    }
    surf.setAttribute('color', alpha)
    strips.push(surf)
  }
  const coastlines = mergeGeometries(strips)
  strips.forEach((strip) => strip.dispose())
  return new THREE.Mesh(
    coastlines,
    new THREE.MeshBasicMaterial({
      map: spray,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  )
}

type Surface = ReturnType<typeof import('./island-surface').buildSurface>

function prepareSurface(signal: AbortSignal, geo: Geography) {
  return new Promise<Surface | undefined>((resolve, reject) => {
    const worker = new Worker(new URL('./island-surface.worker.ts', import.meta.url), { type: 'module' })
    const stop = () => {
      worker.terminate()
      signal.removeEventListener('abort', abort)
    }
    const abort = () => {
      stop()
      resolve(undefined)
    }
    signal.addEventListener('abort', abort)
    worker.onmessage = (event) => {
      stop()
      resolve(event.data)
    }
    worker.onerror = (error) => {
      stop()
      reject(error)
    }
    worker.postMessage(geo)
  })
}

function landscape(scene: THREE.Group, art: KingdomArt, surface: Surface) {
  const ground = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(surface.positions, 3)
  const colors = new THREE.BufferAttribute(surface.colors, 3)
  ground.setAttribute('position', position)
  ground.setAttribute('color', colors)
  ground.setAttribute('normal', new THREE.BufferAttribute(surface.normals, 3))
  ground.setAttribute('uv', new THREE.BufferAttribute(surface.uv, 2))
  const tint = new THREE.Color()
  const land = new MeshStandardNodeMaterial({
    vertexColors: true,
    map: art.turf,
    normalMap: art.turfNormal,
    roughness: 1,
  })
  // Share edge normals across tiles, but cull their triangles independently.
  const stride = grid.width + 1
  const indices = surface.indices
  for (let row = 0; row < grid.height; row += 54) {
    for (let col = 0; col < stride - 1; col += 76) {
      // Bound the real relief, including peaks above the old 36-unit culling margin.
      let bottom = Infinity,
        top = -Infinity
      for (let v = row; v <= row + 54; v++)
        for (let u = col; u <= col + 76; u++) {
          const y = position.getY(v * stride + u)
          bottom = Math.min(bottom, y)
          top = Math.max(top, y)
        }
      if (top < 0) continue
      const tile = new THREE.BufferGeometry()
      for (const [name, attribute] of Object.entries(ground.attributes)) tile.setAttribute(name, attribute)
      const faces = new Uint32Array(76 * 54 * 6)
      for (let j = 0; j < 54; j++) {
        const start = ((row + j) * (stride - 1) + col) * 6
        faces.set(indices.subarray(start, start + 76 * 6), j * 76 * 6)
      }
      tile.setIndex(new THREE.BufferAttribute(faces, 1))
      const center = new THREE.Vector3().fromBufferAttribute(position, (row + 27) * stride + col + 38)
      center.y = (top + bottom) * 0.5
      tile.boundingSphere = new THREE.Sphere(center, Math.hypot(38, 27, (top - bottom) * 0.5))
      const patch = new THREE.Mesh(tile, land)
      patch.receiveShadow = true
      scene.add(patch)
    }
  }
  // Match the ground's grid exactly. Expose bare stone along the steep faces.
  const ridgeFace = new THREE.PlaneGeometry(72, 72, 72, 72).rotateX(-Math.PI / 2)
  const face = ridgeFace.attributes.position
  const veins = new THREE.BufferAttribute(new Float32Array(face.count * 4), 4)
  for (let i = 0; i < face.count; i++) {
    const x = face.getX(i),
      z = face.getZ(i)
    const j = (z - grid.top) * stride + x - grid.left
    const y = position.getY(j)
    face.setY(i, y)
    const exposed =
      smoothstep(ridge(x, z), 0.1, 4) * (1 - 0.6 * smoothstep(ground.attributes.normal.getY(j), 0.7, 1))
    const shade = 0.68 + 0.4 * fbm(x * 5, z * 5, 4) + 0.16 * smoothstep(y, 15, 25)
    veins.setXYZW(i, shade, shade, shade * 0.97, exposed)
    // Measure surface distance down each column so vertical faces retain texel density.
    const prev = i - (ridgeFace.parameters.widthSegments + 1)
    const uv = ridgeFace.attributes.uv
    const v = prev < 0 ? 0 : uv.getY(prev) + Math.hypot(1, y - face.getY(prev)) / 6
    uv.setXY(i, x / 6, v)
  }
  ridgeFace.setAttribute('color', veins)
  ridgeFace.computeVertexNormals()
  const scree = new THREE.Mesh(
    ridgeFace,
    new THREE.MeshStandardMaterial({
      map: art.boulder,
      normalMap: art.rockNormal,
      roughness: 0.98,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  )
  scree.receiveShadow = true
  scene.add(scree)
  const { ripples, spray } = islandWater()
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(1000, 1000, 200, 200).rotateX(-Math.PI / 2),
    new MeshStandardNodeMaterial({
      vertexColors: true,
      roughness: 0.37,
      normalMap: ripples,
      normalScale: new THREE.Vector2(0.26, 0.32),
    }),
  )
  water.geometry.setAttribute('position', new THREE.BufferAttribute(surface.sea, 3))
  water.geometry.setAttribute('uv', new THREE.BufferAttribute(surface.seaUV, 2))
  water.geometry.setAttribute('color', new THREE.BufferAttribute(surface.depth, 3))
  const rivers = new THREE.BufferGeometry()
  rivers.setAttribute('position', new THREE.BufferAttribute(surface.stream, 3))
  rivers.setAttribute('color', new THREE.BufferAttribute(surface.streamColor, 3))
  rivers.setAttribute('uv', new THREE.BufferAttribute(surface.streamUV, 2))
  rivers.setIndex(new THREE.BufferAttribute(surface.streamIndex, 1))
  rivers.computeVertexNormals()
  scene.add(water, new THREE.Mesh(rivers, water.material))
  const disposeWoods = woodland(scene, surface.groves)
  const foam = tidalFoam(spray)
  scene.add(foam)
  const rock = cliffGeometry(headland)
  const distantRock = cliffGeometry(distantHeadland)
  const sectors: THREE.InstancedMesh[] = []
  const stone = new THREE.MeshStandardMaterial({
    map: art.boulder,
    normalMap: art.rockNormal,
    vertexColors: true,
    roughness: 0.96,
  })
  const transform = new THREE.Object3D()
  // Bedrock follows the local slope. Reuse the coastal rock levels of detail.
  const outcrops = new THREE.InstancedMesh(rock, stone, 56)
  const random = atlasRandom(672)
  for (let i = 0; i < outcrops.count; i++) {
    const x = (random() - 0.5) * 54
    const z = -x * 0.4 - 4 * Math.sin(0.2 * x) + (random() - 0.5) * 19
    const y = elevation(x, z)
    const rise = 0.45 + random() * 0.74
    const yaw = Math.atan2(
      elevation(x, z + 1) - elevation(x, z - 1),
      elevation(x - 1, z) - elevation(x + 1, z),
    )
    transform.position.set(x, y - rise * 0.92, z)
    transform.rotation.set(0.25 * random(), yaw, -0.23)
    transform.scale.set(rise * 0.76, rise * 1.2, rise * (1.6 + random()))
    transform.updateMatrix()
    outcrops.setMatrixAt(i, transform.matrix)
    outcrops.setColorAt(i, tint.setHex(0xe8e3dd).multiplyScalar(0.69 + random() * 0.32))
  }
  sectors.push(outcrops)
  for (let sector = 0; sector < 24; sector++) {
    const cliffs = new THREE.InstancedMesh(rock, stone, 32)
    const skerries = new THREE.InstancedMesh(distantRock, stone, 32)
    for (let i = 0; i < 32; i++) {
      const a = ((sector + i / 32) * tau) / 24,
        r = coast(a) - 2 + Math.sin(5 * i) * 2
      const x = r * Math.cos(a),
        z = (r * Math.sin(a)) / 1.18
      const pier = x > 220 && Math.abs(z - 52) < 5
      const cold = smoothstep(-z, 80, 165) * (1 - smoothstep(x, 5, 95))
      const h = pier ? 0.1 : Math.max(1, elevation(x * 0.95, z * 0.95) * 0.62)
      transform.position.set(x, h * 0.35, z)
      transform.rotation.set(0.13 * Math.sin(i), -a, 0.21 * Math.cos(i))
      transform.scale.set(3.6 + Math.sin(i) * 1.7, h * (.83 + .31 * Math.sin(57 * a)), 4.1 + 1.6 * Math.cos(28 * a))
      transform.updateMatrix()
      cliffs.setMatrixAt(i, transform.matrix)
      cliffs.setColorAt(i, tint.setRGB(1 - .34 * cold, .88 - .14 * cold, .69 + .31 * cold).multiplyScalar(.79 + .22 * Math.cos(i)))
      const scatter = coast(a) + 4.2 + 3 * Math.sin(37 * a) + Math.cos(i * 4)
      transform.position.set(scatter * Math.cos(a), -0.24, (scatter * Math.sin(a)) / 1.18)
      transform.scale.set(1.2 + 0.7 * Math.sin(i), 0.7 + 0.52 * Math.cos(i), 1.6)
      transform.updateMatrix()
      skerries.setMatrixAt(i, transform.matrix)
    }
    sectors.push(cliffs, skerries)
  }
  for (const [index, isle] of isles.entries()) {
    const n = index < 2 ? 160 : 32
    const coral = isle.z > -20
    const rocks = new THREE.InstancedMesh(rock, stone, n)
    let count = 0
    for (let i = 0; i < n; i++) {
      const a = (i * tau) / n
      const f = isleRadius(a, isle)
      const dx = isle.rx * f * Math.cos(a),
        dz = isle.rz * f * Math.sin(a) + islandBend(isle, dx / isle.rx)
      if (dx < 0 && Math.abs(dz) < 8) continue
      const h = coral ? 0.45 + Math.sin(i) ** 2 : 1.1 + Math.sin(i) ** 2 * 2.5
      transform.position.set(isle.x + dx, 0.08, isle.z + dz)
      transform.rotation.set(0.18 * Math.sin(i), -a, 0.12 * Math.cos(i))
      transform.scale.set(1.4 + Math.cos(i) * 0.6, h, 2.6)
      transform.updateMatrix()
      rocks.setMatrixAt(count, transform.matrix)
      rocks.setColorAt(count++, tint.setHex(coral ? 0xffdaa1 : 0xbfb5a4))
    }
    rocks.count = count
    sectors.push(rocks)
  }
  const rocks = islandRocks(sectors, rock, distantRock)
  scene.add(...rocks.batches)
  return {
    land, ocean: water.material,
    // Bake contact shade into the shared terrain vertices before first upload.
    shade(x: number, z: number, radius: number, strength = 0.58) {
      const cx = x - grid.left
      const cz = z - grid.top
      const reach = radius + 1.4
      for (let row = Math.max(0, Math.ceil(cz - reach)); row <= Math.min(grid.height, cz + reach); row++) {
        for (let col = Math.max(0, Math.ceil(cx - reach)); col <= Math.min(stride - 1, cx + reach); col++) {
          const d = Math.hypot(col - cx, row - cz)
          if (d >= reach) continue
          const i = row * stride + col
          const factor = 1 - strength * (1 - smoothstep(d, radius * 0.54, reach))
          colors.setXYZ(i, colors.getX(i) * factor, colors.getY(i) * factor, colors.getZ(i) * factor)
        }
      }
    },
    update(camera: THREE.Camera, time: number) {
      rocks.update(camera, scene.matrixWorld)
      ripples.offset.set(time * 0.000012, time * 0.000008)
      spray.offset.y = -time * 0.000067
      foam.position.y = 0.09 * Math.sin(time * 0.0018)
      foam.material.opacity = 0.76 + 0.21 * Math.sin(time * 0.0018 + 1.4)
    },
    dispose() {
      rock.dispose()
      distantRock.dispose()
      foam.material.dispose()
      land.dispose()
      disposeWoods()
      water.material.dispose()
      stone.dispose()
      scree.material.dispose()
      ripples.dispose()
      spray.dispose()
    },
  }
}

async function populate(
  geo: Geography,
  signal: AbortSignal,
  foliage: THREE.Color | undefined,
  scene: THREE.Group,
  art: KingdomArt,
  reduced: boolean,
  guard: THREE.Group | null,
  shade: ReturnType<typeof landscape>['shade'],
  models: ReturnType<typeof travelerModels>,
  surface: Surface,
) {
  const routes = worldApproaches(geo)
  const gates = gateTemplate()
  const market = marketTemplate()
  const districts = []
  const faces = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
  const masonry = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.95,
    normalMap: art.rockNormal,
  })
  for (const [index, { x, z, color, biome }] of realms.entries()) {
    if (index === geo.active) continue
    await new Promise(requestAnimationFrame)
    if (signal.aborted) break
    const group = new THREE.Group()
    group.position.set(x, 0, z)
    scene.add(group)
    const heightAt = (u: number, v: number) => elevation(x + u, z + v)
    const occupied = [{ x: 0, z: 0, radius: 7 }]
    const village = index === 0 ? islandVillage(group, heightAt, occupied) : undefined
    if (!village) {
      const keep = new THREE.Group()
      keep.position.y = heightAt(0, 0)
      const imperial = index === 1
      if (imperial) buildCivRubyPalace(keep, { palette: rubyMasonry, detailed: true })
      else buildRegionalKeep(keep, index)
      if (imperial) addKingdomKeepDetails(keep, 'ruby', false, color)
      else keep.scale.setScalar(1.32)
      const landing = imperial ? 5.32 : 4.98
      const rise = imperial ? 1.1 : 0.87
      const steps = imperial ? Math.ceil((rise * keep.scale.y) / 0.19) : 0
      const edge = imperial ? 5.83 : 5.38
      const run = (6.88 / keep.scale.z - edge) / (steps - 1)
      const stone = getSurfaceMat(rubyMasonry.foundation, 'stone', 2, 1)
      for (let i = 0; index < 5 && i < steps; i++) {
        const top = i === 0 ? rise + 0.012 : rise * (1 - i / steps)
        const width = (2.44 + (0.5 * i) / steps) / keep.scale.x
        const depth = i === 0 ? edge - landing : run
        addBox(
          keep,
          width,
          top + 0.18,
          depth,
          rubyMasonry.foundation,
          0,
          -0.18,
          edge + i * run - depth / 2,
        ).material = stone
      }
      art.dressArchitecture(keep)
      batchKeep(keep)
      group.add(keep)
      keep.updateMatrix()
    }
    const roadX = (v: number, side: number) =>
      side * (biome === 'desert' ? 16 : biome === 'alpine' ? 10 : 12) +
      (index % 3 === 0 ? 0.4 : index % 3 === 1 ? 2.8 : 1.5) * Math.sin(v * 0.16 + index) +
      smoothstep(Math.abs(v), 6, 32) * 7 * Math.sin(index + side * 1.4 + v * 0.08)
    const roads: KingdomRoad[] =
      village?.roads ??
      [-1, 1].map((side) => ({
        halfWidth: 1.45,
        points: Array.from({ length: 19 }, (_, i) => {
          const z = i * 4 - 36
          return { x: roadX(z, side), z }
        }),
      }))
    const highStreet = {
      halfWidth: 1.65,
      points: [
        { x: index === 4 ? -26 : -39, z: 6 + 12 * Math.sin(index + 1) },
        { x: -14, z: 8 + 5 * Math.sin(index * 2.3) },
        { x: 0, z: 8 },
        { x: 16, z: 8 + 6 * Math.cos(index * 0.9) },
        { x: 39, z: 11 + 13 * Math.cos(index * 2) },
      ],
    }
    if (!village) roads.push(highStreet)
    const path = routes[index]
    roads.push({ halfWidth: 0.96, points: path })
    const approaches = roads.slice()
    // Each incoming route reserves its own gate. An active valley has no town layer to draw it.
    const tradeRoads = [roads[roads.length - 1]]
    if (index === 9) {
      const quay = { halfWidth: 1, points: landingRoad }
      roads.push(quay)
      tradeRoads.push(quay)
      approaches.push(quay)
    }
    let incoming
    for (const [prev, destination] of destinations.entries()) {
      if (destination !== index) continue
      const road = {
        halfWidth: 0.96,
        points: routes[prev].map((p) => ({
          x: p.x + realms[prev].x - x,
          z: p.z + realms[prev].z - z,
        })),
      }
      roads.push(road)
      tradeRoads.push(road)
      if (prev === geo.active) {
        approaches.push(road)
        incoming = roadCurve(road.points)
      }
    }
    const transform = new THREE.Object3D()
    const rand = atlasRandom(375 + index)
    const homes: THREE.Matrix4[] = village?.homes ?? []
    const towers: THREE.Matrix4[] = village?.towers ?? []
    const radius = (a: number) => {
      const axis = a + index * 0.57
      if ([2, 6, 9, 12].includes(index))
        return (index === 12 ? 19 : 22) / Math.pow(Math.cos(axis) ** 8 + Math.sin(axis) ** 8, 0.125)
      if ([5, 8, 10, 14].includes(index)) return 21 + 4 * Math.cos(2 * axis) + 1.7 * Math.sin(4 * axis)
      if (index === 13) return 22 + 4 * Math.cos(3 * axis)
      return (
        23 +
        (biome === 'desert'
          ? 4 * Math.cos(2 * a)
          : biome === 'alpine'
            ? -4 * Math.cos(2 * a)
            : biome === 'volcanic'
              ? 4 * Math.sin(2 * a)
              : 0) +
        3 * Math.sin(3 * a + index) +
        2 * Math.cos(5 * a) +
        3 * Math.sin(2 * a + index * 2)
      )
    }
    const stoneColor = [
      0xbcb29c, 0x98796b, 0xf1cf91, 0x84634c, 0x614e48, 0x94a5b3, 0xe7bc7e, 0x7a9165, 0x705343, 0xe2d2bc,
      0x58616a, 0xd6bd94, 0x574f45, 0xefe1bc, 0x50454d,
    ][index]
    const wall = new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      getSurfaceMat(stoneColor, 'stone', 2, 2),
      80,
    )
    const parapets = new THREE.InstancedMesh(
      new THREE.BoxGeometry(),
      getSurfaceMat([3, 8, 10].includes(index) ? 0x594436 : stoneColor, 'stone', 1, 1),
      240,
    )
    let count = 0
    function place(a: number) {
      const u = radius(a) * Math.cos(a),
        v = radius(a) * Math.sin(a)
      return new THREE.Vector3(u, heightAt(u, v), v)
    }
    const corners = Array.from({ length: village ? 0 : 80 }, (_, i) => place((i * tau) / 80))
    const standing = corners.map(() => false)
    for (let i = 0; i < corners.length; i++) {
      const start = corners[i],
        end = corners[(i + 1) % corners.length]
      if (Math.min(start.y, end.y) < 2 || Math.abs(start.y - end.y) > 1) continue
      const center = start.clone().lerp(end, 0.5)
      if (nearKingdomRoad(center.x, center.z, roads, 1.2)) continue
      // A diagonal crossing can clear the midpoint but clip the arch footing.
      if (nearKingdomRoad(start.x, start.z, tradeRoads, 1) || nearKingdomRoad(end.x, end.z, tradeRoads, 1))
        continue
      standing[i] = true
    }
    for (let i = 0; i < corners.length; i++) {
      if (!standing[i]) continue
      if (!standing[(i + corners.length - 1) % corners.length] && !standing[(i + 1) % corners.length]) {
        standing[i] = false
        continue
      }
      const start = corners[i],
        end = corners[(i + 1) % corners.length]
      const center = start.clone().lerp(end, 0.5)
      transform.position.copy(center)
      transform.position.y += 0.74
      transform.rotation.y = Math.atan2(start.z - end.z, end.x - start.x)
      transform.scale.set(start.distanceTo(end) + 0.28, 2, 0.82)
      transform.updateMatrix()
      wall.setMatrixAt(count, transform.matrix)
      for (let block = 0; block < 3; block++) {
        transform.position.copy(start).lerp(end, (block + 0.5) / 3)
        transform.position.y += 1.92
        transform.scale.set(start.distanceTo(end) * 0.2, 0.45, 0.87)
        transform.updateMatrix()
        parapets.setMatrixAt(count * 3 + block, transform.matrix)
      }
      occupied.push({ x: center.x, z: center.z, radius: 1 })
      count++
      if (i % (6 + (index % 6)) === 0) {
        transform.position.copy(center)
        transform.scale.setScalar(0.78)
        transform.updateMatrix()
        towers.push(transform.matrix.clone())
      }
    }
    wall.count = count
    wall.castShadow = wall.receiveShadow = parapets.castShadow = parapets.receiveShadow = true
    parapets.count = count * 3
    if (count) group.add(wall, parapets)
    const spans = gateSpans(corners, standing)
    for (const { start, end, width } of spans) {
      for (const { x, z } of [start, end])
        occupied.push({ x, z, radius: Math.hypot((width * 0.49) / 6, 0.85) })
    }
    if (spans.length) group.add(gates.build(spans, color, stoneColor))
    const stalls = village
      ? []
      : marketSites(
          [3, 5, 7, 8, 10, 12, 14].includes(index) ? roads[index % 2] : highStreet,
          roads,
          occupied,
          heightAt,
          index,
        )
    if (stalls.length) group.add(market.build(stalls, color))
    const plots: typeof occupied = []
    for (
      let i = 0;
      !village && i < 110 && plots.length < [0, 12, 7, 5, 4, 4, 5, 9, 3, 14, 6, 16, 3, 8, 4][index];
      i++
    ) {
      const a = rand() * tau,
        r = radius(a) + 5 + rand() * 7
      const u = Math.cos(a) * r,
        v = Math.sin(a) * r
      if (
        nearKingdomRoad(u, v, roads, 3) ||
        occupied.some((p) => Math.hypot(u - p.x, v - p.z) < p.radius + 3)
      )
        continue
      const y = heightAt(u, v)
      if (
        y < 3 ||
        [-2, 2].some(
          (t) => Math.abs(heightAt(u + t, v) - y) > 0.15 || Math.abs(heightAt(u, v + t) - y) > 0.15,
        )
      )
        continue
      const plot = { x: u, z: v, radius: 3 }
      plots.push(plot)
      occupied.push(plot)
    }
    const farms = plots.length ? buildKingdomFarms(group, art, plots, heightAt, rand, index) : []
    for (
      let i = 0;
      !village && i < 600 && homes.length < (biome === 'alpine' ? 47 : biome === 'volcanic' ? 57 : 70);
      i++
    ) {
      const a = rand() * tau,
        r = 7 + rand() * 30
      const u = Math.cos(a) * r,
        v = Math.sin(a) * r
      if (Math.abs(radius(a) - r) < 2.8 || nearKingdomRoad(u, v, roads, 1.75)) continue
      if (occupied.some((p) => Math.hypot(u - p.x, v - p.z) < p.radius + 1.65)) continue
      const y = heightAt(u, v)
      if (
        y < 3 ||
        y > 6 ||
        [-1.5, 1.5].some(
          (t) => Math.abs(heightAt(u + t, v) - y) > 0.22 || Math.abs(heightAt(u, v + t) - y) > 0.22,
        )
      )
        continue
      occupied.push({ x: u, z: v, radius: 1.8 })
      transform.position.set(u, y - 0.12, v)
      transform.rotation.y = (Math.round((a * 2) / Math.PI) * Math.PI) / 2 + rand() * 0.6 - 0.3
      const width = 0.62 + rand() * 0.28
      transform.scale.set(
        width,
        width * (biome === 'desert' ? 0.79 : biome === 'alpine' ? 1.37 : r < 17 ? 1.32 : 1),
        width,
      )
      transform.updateMatrix()
      homes.push(transform.matrix.clone())
    }
    for (const site of occupied) {
      if (plots.includes(site)) continue
      const r = site.radius
      shade(x + site.x, z + site.z, r * 0.88, 0.74)
      shade(x + site.x - r * 0.7, z + site.z - r * 0.54, r * 0.94, 0.54)
    }
    // Link outlying homes to nearby streets without cutting through walls or farms.
    const lanes: KingdomRoad[] = []
    const doorways: KingdomRoad[] = []
    for (const matrix of homes) {
      const home = new THREE.Vector3().setFromMatrixPosition(matrix)
      let nearest = 12
      let end
      for (const { points } of roads) {
        for (let j = 1; j < points.length; j++) {
          const a = points[j - 1],
            b = points[j]
          const dx = b.x - a.x,
            dz = b.z - a.z
          const t = clamp(((home.x - a.x) * dx + (home.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1)
          const x = a.x + dx * t,
            z = a.z + dz * t
          const distance = Math.hypot(home.x - x, home.z - z)
          if (distance >= nearest) continue
          nearest = distance
          end = { x, z }
        }
      }
      if (!end) continue
      if (!village) {
        matrix.decompose(transform.position, transform.quaternion, transform.scale)
        transform.rotation.y = Math.atan2(end.x - home.x, end.z - home.z)
        transform.updateMatrix()
        matrix.copy(transform.matrix)
      }
      const door = new THREE.Vector3(0.54, 0, 1).applyMatrix4(matrix)
      const lane = { points: [door, end], halfWidth: 0.49 }
      if (
        occupied.some(
          (site) =>
            Math.hypot(site.x - home.x, site.z - home.z) > 0.1 &&
            nearKingdomRoad(site.x, site.z, [lane], site.radius),
        )
      )
        continue
      if (!village) lanes.push(lane)
      if ((end.x - door.x) * matrix.elements[8] + (end.z - door.z) * matrix.elements[10] > 0.6)
        doorways.push(lane)
    }
    roads.push(...lanes)
    const clearRoads = layKingdomRoads(group, approaches.concat(lanes), heightAt, art.track)
    if (towers.length) batchMapModel(group, art.districtTower(index), towers)
    if (guard && !village) {
      const sentries: THREE.Matrix4[] = []
      for (const side of [-1, 1])
        for (const sign of [-1, 1])
          for (const edge of [-1, 1]) {
            const v = sign * 19,
              u = roadX(v, side) + edge * 1.24
            if (nearKingdomRoad(u, v, tradeRoads, 0.35)) continue
            transform.position.set(u, heightAt(u, v), v)
            transform.rotation.y = (-sign * Math.PI) / 2
            transform.scale.setScalar(1.18)
            transform.updateMatrix()
            sentries.push(transform.matrix.clone())
          }
      const watch = batchMapModel(group, guard, sentries)
      watch.children.forEach((mesh) => {
        if (mesh instanceof THREE.InstancedMesh && mesh.material.name === 'Heraldry')
          sentries.forEach((_, n) => mesh.setColorAt(n, new THREE.Color(color)))
      })
    }
    const neighbors = new THREE.Group()
    group.add(neighbors)
    const work = index ? workshop(index, neighbors, faces) : undefined
    if (index >= 2) {
      const guild = homes.filter((_, j) => j % 3 !== index % 3)
      guildHouses(group, index, guild, masonry)
      for (let j = homes.length - 1; j >= 0; j--) if (j % 3 !== index % 3) homes.splice(j, 1)
    }
    const near = batchMapModel(group, art.cottage, homes, index),
      far = batchMapModel(group, art.distantCottage, homes, index)
    if (village) near.add(village.details)
    // Snow collects on upward-facing slate. Keep the shared cottage intact.
    if (biome === 'alpine')
      for (const layer of [near, far]) {
        for (const mesh of layer.children) {
          if (!(mesh instanceof THREE.InstancedMesh) || mesh.name.includes('light')) continue
          const source = mesh.geometry
          const { position, normal, color } = source.attributes
          if (!color) continue
          const snow = new THREE.BufferAttribute(new Float32Array(position.count * 3), 3)
          for (let i = 0; i < position.count; i++) {
            if (position.getY(i) > 0.49 && normal.getY(i) > 0.42) snow.setXYZ(i, 5.8, 5.6, 5.4)
            else snow.setXYZ(i, color.getX(i), color.getY(i), color.getZ(i))
          }
          mesh.geometry = source.clone().setAttribute('color', snow)
        }
      }
    const life = mountKingdomLife(group, {
      models,
      livery: color,
      stalls,
      doorways,
      tradeRoad: roadCurve(path),
      approach: incoming,
      heightAt,
      roadX: village ? (z) => 0.42 * Math.sin((z - 5) * 0.25) : roadX,
      sites: occupied,
      reducedMotion: reduced,
      isPassable: (u, v, side) => (village ? side === 1 && v >= 6 && v <= 25 : heightAt(u, v) > 1),
    })
    const capacity = [53, 63, 35, 71, 24, 58, 22, 118, 38, 64, 80, 97, 29, 73, 40][index]
    const local = regionalScenery(biome, capacity, canopyByRealm[index])
    const scatter = atlasRandom(781 + index)
    let placed = 0
    for (let i = 0; i < 760 && placed < (village ? 0 : capacity); i++) {
      const a = scatter() * tau,
        r = 8 + scatter() * 26
      const u = Math.cos(a) * r,
        v = Math.sin(a) * r
      if (biome === 'volcanic' && r < 19) continue
      const size = 0.45 + scatter() * (index === 7 ? 1.1 : 0.83)
      if (Math.abs(radius(a) - r) < 2 || nearKingdomRoad(u, v, roads, size)) continue
      if (occupied.some((p) => Math.hypot(u - p.x, v - p.z) < p.radius + size)) continue
      const y = heightAt(u, v)
      if (
        y < 2 ||
        y > 7 ||
        Math.abs(heightAt(u + 1, v) - y) > 0.42 ||
        Math.abs(heightAt(u, v + 1) - y) > 0.42
      )
        continue
      transform.position.set(u, y, v)
      transform.rotation.set(0, scatter() * tau, 0)
      const spread = 1 + 0.17 * Math.sin(placed * 13.7)
      transform.scale.set(size * spread, size * (0.81 + scatter() * 0.48), size / spread)
      transform.updateMatrix()
      local.setMatrixAt(placed, transform.matrix)
      const variation = [0.74, 1, 0.88, 0.94, 0.66, 1, 0.93, 0.86, 0.75, 0.89, 0.68, 1, 0.85, 1, 0.9][index]
      local.setColorAt(
        placed++,
        new THREE.Color(
          [
            0xabc98e, 0xffbaa4, 0xf3dea6, 0xbcd8e4, 0xf9ac79, 0xe4f5ff, 0xddd885, 0x7ccfb7, 0xb6c7d1,
            0xedadad, 0x658d86, 0xffdbcb, 0xb6b1bc, 0x98eac8, 0xa597a6,
          ][index],
        )
          .lerp(new THREE.Color(0xffffff), scatter() * 0.6)
          .multiplyScalar(variation + scatter() * 0.25),
      )
      occupied.push({ x: u, z: v, radius: size })
      shade(x + u - size * 0.75, z + v - size * 0.52, size * 1.48, 0.58)
    }
    local.castShadow = local.receiveShadow = true
    local.count = placed
    group.add(local)
    const woods = createKingdomScenery(group, {
      art,
      island: biome,
      foliage,
      canopyColors: canopyByRealm[index],
      shadeTree(u, v, radius) {
        shade(x + u, z + v, 0.32, 0.55)
        shade(x + u - radius * 0.64, z + v - radius * 0.44, radius * 0.81, 0.38)
      },
      heightAt: (u, v) => {
        const y = heightAt(u, v)
        const cell = (Math.round(z + v) - grid.top) * (grid.width + 1) + Math.round(x + u) - grid.left
        if (surface.positions[3 * cell + 1] < y - 0.45) return NaN
        const outside = realms.some(
          (r) => r.x !== x && Math.hypot(x + u - r.x, z + v - r.z) < Math.hypot(u, v),
        )
        if (village && Math.hypot(u, v) < 19) return NaN
        return outside ||
          fieldRadius((x + u) * scale + geo.x + 24, (z + v) * scale + geo.z) < 1.1 ||
          y < 2 ||
          y > 19 ||
          ridge(x + u, z + v) > 1.3
          ? NaN
          : y
      },
      roads,
      occupied,
      seed: 152 + index,
    })
    // Spread distant animation work across the 100 ms interval.
    districts.push({
      index,
      neighbors,
      air: reduced ? undefined : courtAir(index, neighbors, heightAt(0, 0)),
      work,
      group,
      village,
      local,
      near,
      far,
      life,
      woods,
      clearRoads,
      farms,
      phase: index / realms.length,
      pending: 0,
    })
  }
  return { districts, gates, market, routes, faces, masonry }
}

export async function extendBattle(
  scene: THREE.Scene,
  host: HTMLElement,
  art: KingdomArt,
  renderer: import('./battle-renderer').BattleRenderer,
  camera: THREE.OrthographicCamera,
  field: THREE.Mesh<THREE.PlaneGeometry>,
  geo: Geography,
  home: string,
  reduced: boolean,
  focus: (x: number, z: number, zoom: number) => void,
  signal: AbortSignal,
  riverArt: import('./river-crossing-art').RiverCrossingArt | null,
  weather?: ReturnType<typeof import('./campaign-weather').campaignWeather>,
) {
  const surface = await prepareSurface(signal, geo).catch(async () =>
    (await import('./island-surface')).buildSurface(geo),
  )
  if (!surface || signal.aborted) return
  const guard = riverArt?.sentry() ?? null
  const releaseGuard = () =>
    guard?.traverse((node) => {
      if (node instanceof THREE.Mesh) node.material.dispose()
    })
  const root = new THREE.Group()
  root.name = 'Outer kingdoms'
  root.scale.setScalar(scale)
  root.position.set(geo.x, -2.14 * scale, geo.z)
  const terrain = landscape(root, art, surface)
  weather?.light.bind(terrain.land, art.boulder)
  weather?.light.sea(terrain.ocean)
  const models = travelerModels()
  models.preload()
  const { districts, gates, market, routes, faces, masonry } = await populate(
    geo,
    signal,
    weather?.foliage,
    root,
    art,
    reduced,
    guard,
    terrain.shade,
    models,
    surface,
  )
  const islands = seaCourts(root, art, weather?.light.sea)
  await Promise.allSettled(districts.map((d) => d.life.ready))
  root.updateMatrixWorld()
  const overview = new THREE.OrthographicCamera(-400, 400, 400, -400, 0.1, 900)
  overview.position.set(geo.x, 450, geo.z + 1)
  overview.lookAt(geo.x, 0, geo.z)
  overview.updateMatrixWorld()
  terrain.update(overview, 0)
  const fieldEdge = (x: number, z: number) => valleyEdge(x + 24, z)
  const outerHeight = (x: number, z: number) =>
    (valleyHeight(fieldEdge(x, z), elevation((x - geo.x) / scale, (z - geo.z) / scale)) - 2.14) * scale

  function blendField() {
    const { position: pos, color } = field.geometry.attributes
    const tint = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) - 24,
        z = -pos.getY(i)
      const edge = fieldEdge(x, z)
      if (edge <= 0.81) continue
      const t = smoothstep(edge, 0.92, 1.07)
      // Even the outermost field corners must sink below the scaled ocean.
      pos.setZ(i, pos.getZ(i) * (1 - t) + (root.position.y - 4) * smoothstep(edge, 1.1, 1.5))
      const col = Math.round((x - geo.x) / scale) - grid.left
      const row = Math.round((z - geo.z) / scale) - grid.top
      const fade = smoothstep(edge, 0.81, 1.04)
      tint.fromArray(surface!.colors, 3 * (row * (grid.width + 1) + col))
      color.setXYZ(
        i,
        THREE.MathUtils.lerp(color.getX(i), tint.r, fade),
        THREE.MathUtils.lerp(color.getY(i), tint.g, fade),
        THREE.MathUtils.lerp(color.getZ(i), tint.b, fade),
      )
    }
    color.needsUpdate = pos.needsUpdate = true
    field.geometry.computeVertexNormals()
  }

  // Continue both trade roads to the nearest street on their own riverbank.
  const links = routes
    .map((_, i) => i)
    .filter((i) => i === geo.active || destinations[i] === geo.active)
    .map((i) => {
      const route = routes[i]
      const p = route[i === geo.active ? 0 : route.length - 1]
      const x = (realms[i].x + p.x) * scale + geo.x
      const z = (realms[i].z + p.z) * scale + geo.z
      const side = x < -24 ? -1 : 1
      const endZ = Math.sign(z) * 49
      const endX = kingdomRoadX(endZ, side)
      return {
        halfWidth: 2.2,
        points: [
          { x, z },
          { x: (x + endX) / 2 + side * 4, z: (z + endZ) / 2 },
          { x: endX, z: endZ },
        ],
      }
    })
  const outskirts = new THREE.Group()
  const seat = realms[geo.active]
  outskirts.position.set(seat.x, 0, seat.z)
  root.add(outskirts)
  const woods = createKingdomScenery(outskirts, {
    art,
    island: seat.biome,
    outskirts: true,
    foliage: weather?.foliage,
    seed: 152 + geo.active,
    occupied: [],
    roads: links
      .map((road) => ({
        halfWidth: 1.3,
        points: road.points.map((p) => ({
          x: (p.x - geo.x) / scale - seat.x,
          z: (p.z - geo.z) / scale - seat.z,
        })),
      }))
      .concat(
        routes.map((route, i) => ({
          halfWidth: 1,
          points: route.map((p) => ({
            x: p.x + realms[i].x - seat.x,
            z: p.z + realms[i].z - seat.z,
          })),
        })),
      ),
    heightAt(u, v) {
      const x = seat.x + u,
        z = seat.z + v
      const edge = fieldEdge(x * scale + geo.x, z * scale + geo.z)
      if (
        edge < 1.09 ||
        ridge(x, z) > 1.3 ||
        realms.some((r) => r !== seat && Math.hypot(x - r.x, z - r.z) < Math.hypot(u, v))
      )
        return NaN
      const y = elevation(x, z)
      const cell = (Math.round(z) - grid.top) * (grid.width + 1) + Math.round(x) - grid.left
      if (surface!.positions[3 * cell + 1] < y - 0.45) return NaN
      return y < 2 || y > 19 ? NaN : valleyHeight(edge, y)
    },
    shadeTree(u, v, radius) {
      terrain.shade(seat.x + u, seat.z + v, radius * 0.8, 0.43)
    },
  })
  let releaseLinks: (() => void) | undefined
  const controls = document.createElement('div')
  controls.className = 'realm-controls'
  const button = (name: string, label: string, action: () => void) => {
    const el = document.createElement('button')
    el.type = 'button'
    el.textContent = label
    el.ariaLabel = name
    el.onclick = action
    controls.append(el)
    return el
  }
  let inspecting = false
  const pins = realms.map((r, id) => {
    const name = id ? rulers[id - 1] : home || 'Your kingdom'
    const point = new THREE.Vector3(r.x * scale + geo.x, 10, r.z * scale + geo.z)
    const pin = button('Visit ' + name, id ? name.split(' ')[1] : name, () => {
      inspecting = true
      focus(point.x, point.z, id === geo.active ? 0.48 : 0.49 * atlasZoom)
    })
    pin.className = 'realm-pin'
    pin.title = name
    pin.style.borderColor = '#' + r.color.toString(16).padStart(6, '0')
    const marker = document.createElement('span')
    marker.className = 'realm-marker'
    marker.style.background = pin.style.borderColor
    controls.append(marker)
    return { point, pin, marker, name, ruler: id ? rulers[id - 1] : undefined }
  })
  const back = () => {
    inspecting = false
    focus(-24, 0, 0.48)
  }
  button('Return to battle', '↩ Battle', back).className = 'realm-back'
  const wide = button('Show whole world', '−', () =>
    focus(geo.x + atlasCenter.x * scale, geo.z + atlasCenter.z * scale, 0),
  )
  wide.className = 'realm-wide'
  wide.title = 'Show whole world'
  let capital = ''
  const escape = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !controls.hidden) back()
  }
  window.addEventListener('keydown', escape)
  controls.hidden = true
  host.append(controls)
  const screen = new THREE.Vector3()
  let labels = false, distantWoods = false
  const api = {
    cameraFloor: cameraFloor(root),
    get inspecting() {
      return inspecting
    },
    back,
    update(
      camera: THREE.OrthographicCamera,
      time: number,
      dt: number,
      x: number,
      z: number,
      exploring: boolean,
      donor?: string,
      sceneryHz = Infinity,
    ) {
      if (controls.hidden === exploring) {
        controls.hidden = !exploring
        host.parentElement?.toggleAttribute('data-exploring', exploring)
      }
      labels = exploring && camera.zoom < (labels ? .17 : .165) * atlasZoom
      distantWoods = camera.zoom < (distantWoods ? .13 : .122)
      if (labels) {
        for (const { point, pin, marker, name, ruler } of pins) {
          const sending = !!donor && ruler === donor
          if (pin.hasAttribute('data-sending') !== sending) {
            pin.toggleAttribute('data-sending', sending)
            pin.ariaLabel = 'Visit ' + name + (sending ? ', sending supplies' : '')
          }
          screen.copy(point).project(camera)
          pin.style.left = marker.style.left = (1 + screen.x) * 50 + '%'
          pin.style.top = marker.style.top = (1 - screen.y) * 50 + '%'
        }
      }
      if (controls.classList.contains('show-realms') !== labels)
        controls.classList.toggle('show-realms', labels)
      const radius = Math.hypot(camera.right, camera.top * 1.65) / camera.zoom
      // Include the outer terrain whenever the view can reach the valley lip,
      // even on an ultrawide screen or when panned diagonally.
      root.visible = exploring || fieldRadius(Math.abs(x + 24) + radius, Math.abs(z) + radius) > 0.84
      if (!root.visible) return
      islands.update(reduced ? 0 : time, donor)
      outskirts.visible = radius + 290 > Math.hypot(x + 24, z)
      terrain.update(camera, reduced ? 0 : time * 1000)
      let nearest = ''
      let nearestDistance = 48
      if (exploring && !labels)
        for (const { point, name } of pins) {
          const distance = Math.hypot(x - point.x, z - point.z)
          if (distance < nearestDistance) {
            nearest = name
            nearestDistance = distance
          }
        }
      // At street level the terrain vanishes into haze before the atlas culling radius.
      // Keep a margin for outer walls and let all districts return in the overview.
      const horizon = weather ? Math.max(195, 64 / camera.zoom) : Infinity
      const districtLimit = Math.min(radius + 185 / atlasZoom, horizon)
      for (const d of districts) {
        const distance = Math.hypot(
          x - geo.x - d.group.position.x * scale,
          z - geo.z - d.group.position.z * scale,
        )
        d.group.visible = distance < districtLimit
        if (!d.group.visible) continue
        // A dead band prevents repeated swaps as the camera settles on an edge.
        d.local.visible = camera.zoom > (d.local.visible ? .15 : .165) * atlasZoom &&
          distance < radius + (d.local.visible ? 66 : 60) / atlasZoom
        d.near.visible = distance < (d.near.visible ? 78 : 70) / atlasZoom &&
          camera.zoom > (d.near.visible ? .31 : .35) * atlasZoom
        d.far.visible = !d.near.visible
        d.woods.setDistant(distantWoods)
        d.neighbors.visible = d.near.visible
        if (d.neighbors.visible) d.work?.(reduced ? 0 : time, rulers[d.index - 1] === donor)
        d.life.layer.visible = !labels && distance < radius + 155 / atlasZoom
        if (!d.life.layer.visible) continue
        d.phase += dt * (labels ? 6 : distance < 92 / atlasZoom ? Math.min(60, sceneryHz) : 10)
        d.pending += dt
        if (d.phase >= 1) {
          d.phase %= 1
          if (!reduced && d.village)
            for (const rotor of d.village.windmillRotors) rotor.rotation.z = time * 0.75
          if (d.neighbors.visible) d.air?.update(reduced ? 0 : time)
          d.life.update(time, d.pending, weather?.night)
          d.pending = 0
          d.woods.update(time, reduced)
        }
      }
      if (nearest !== capital) {
        capital = nearest
        wide.textContent = capital ? '−  ' + capital : '−'
        wide.ariaDescription = capital ? 'Viewing ' + capital : null
      }
    },
    dispose() {
      window.removeEventListener('keydown', escape)
      delete host.dataset.worldReady
      controls.remove()
      host.parentElement?.removeAttribute('data-exploring')
      root.removeFromParent()
      for (const d of districts) {
        for (const farm of d.farms) farm.material.dispose()
        d.village?.dispose()
        d.local.material.dispose()
        d.air?.dispose()
        d.life.dispose()
        d.woods.dispose()
        d.clearRoads()
      }
      releaseLinks?.()
      faces.dispose()
      masonry.dispose()
      islands.dispose()
      woods.dispose()
      gates.dispose()
      market.dispose()
      models.dispose()
      terrain.dispose()
      releaseGuard()
      const geometry = new Set<THREE.BufferGeometry>()
      root.traverse((node) => {
        if (node instanceof THREE.InstancedMesh) node.dispose()
        if (node instanceof THREE.Mesh) geometry.add(node.geometry)
      })
      geometry.forEach((g) => g.dispose())
    },
  }
  // Compile with the live camera so the renderer can reuse its pipeline cache.
  const culled: THREE.Mesh[] = []
  root.traverseVisible((node) => {
    if (node instanceof THREE.Mesh && node.frustumCulled) {
      node.frustumCulled = false
      culled.push(node)
    }
  })
  if (!signal.aborted) {
    // Three collects visible objects synchronously. Include both cottage tiers
    // and precipitation before zoom or weather can expose a cold shader.
    const valley = scene.getObjectByName('Kingdom districts')
    const compile = (object: THREE.Object3D) => {
      const hidden = object === valley ? object.children.filter((child) => !child.visible) : []
      if (object === weather?.shower && !object.visible) hidden.push(object)
      for (const node of hidden) node.visible = true
      try {
        return renderer.compileAsync(object, camera, scene)
      } finally {
        for (const node of hidden) node.visible = false
      }
    }
    // The root is detached. On WebGL start one settlement per frame,
    // letting the GPU link previous programs while the next batch starts.
    const groups = districts.map((d) => d.group)
    const warm = async () => {
      if (signal.aborted) return
      for (const group of groups) group.visible = false
      const terrainJob = compile(root)
      for (const group of groups) group.visible = true
      const parts = [...groups, valley, weather?.shower].filter((part): part is THREE.Object3D => !!part)
      let frame = Promise.resolve()
      const jobs = parts.map((part) => {
        if (!renderer.isWebGPU) {
          frame = frame.then(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
        }
        return frame.then(() => (signal.aborted ? undefined : compile(part)))
      })
      const results = await Promise.allSettled([terrainJob, ...jobs])
      for (const result of results) if (result.status === 'rejected') throw result.reason
    }
    try {
      // Three's scheduler.yield continuations inherit the task priority.
      const scheduler = (
        globalThis as typeof globalThis & {
          scheduler?: { postTask: (task: typeof warm, options: { priority: string }) => Promise<void> }
        }
      ).scheduler
      if (scheduler?.postTask) await scheduler.postTask(warm, { priority: 'background' })
      else await warm()
    } catch (error) {
      if (!signal.aborted) console.warn('World shaders will compile on first use', error)
    } finally {
      for (const mesh of culled) mesh.frustumCulled = true
    }
  }
  if (signal.aborted) {
    api.dispose()
    return
  }
  blendField()
  if (links.length)
    releaseLinks = layKingdomRoads(
      scene,
      links,
      (x, z) => Math.max(sampleCivGround(field, x, z), outerHeight(x, z)) + 0.09,
      art.track,
    )
  scene.add(root)
  host.dataset.worldReady = 'true'
  return api
}
