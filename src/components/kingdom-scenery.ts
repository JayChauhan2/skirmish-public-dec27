import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { BATTLE_BOUNDS, RIVER_BRIDGES, riverCenterX, riverHalfWidth, type MapPoint } from "../../server/hex-board";

import boughs from '../assets/boughs.json';
import details from '../assets/island-details.json';

// Keep the same species and seasonal colours on both sides of the atlas transition.
export const canopyByRealm: Record<number, readonly [number, number]> = {
  5: [0xe5f6ff, 0x49697c], 6: [0xc4a251, 0xaec774], 7: [0x557b74, 0x9cb788],
  8: [0x385053, 0x6b8589], 9: [0x38895c, 0xb8d85d], 10: [0x425957, 0x897f57],
  11: [0xe39197, 0xffcdaa], 12: [0x595049, 0xa88251], 13: [0x358f74, 0x7bc55f],
  14: [0x517063, 0x9ea06b],
}
export function regionalScenery(biome: keyof typeof details, capacity = 42, canopy?: readonly [number,number]) {
  const { points, faces } = details[biome]
  const sprays = biome === 'desert' || biome === 'volcanic' ? [] : boughs[biome]
  const position = new Float32Array(faces.length / 4 * 9 + sprays.length / 8 * 18)
  const colors = new Float32Array(position.length)
  const uv = new Float32Array(position.length / 3 * 2).fill(.5)
  const accent = new THREE.Color(canopy?.[1])
  const color = new THREE.Color()
  const shades = biome === "orchard" ? [0x742a28, 0xb73226, 0xe05d32, 0xff9a47]
    : biome === "desert" ? [0x486734, 0x779039, 0x8fa948] : [0x365138, 0x588040, 0x89a741, 0xb7c855]
  function pigment(hex: number) {
    const shade = shades.indexOf(hex)
    color.setHex(hex)
    if (canopy && shade >= 0)
      color.setHex(canopy[0]).lerp(accent, shade / (shades.length - 1)).multiplyScalar(.38 + shade * .27)
  }
  let k = 0
  for (let i = 0; i < faces.length; i += 4) {
    pigment(faces[i + 3])
    for (let j = 0; j < 3; j++, k += 3) {
      const start = faces[i + j] * 3
      position[k] = points[start]
      position[k + 1] = points[start + 1]
      position[k + 2] = points[start + 2]
      color.toArray(colors, k)
    }
  }
  // Blender surface samples keep sprays attached to the original branches.
  // The solid core samples a white texel so bark and foliage share one draw.
  const p = new THREE.Vector3(), n = p.clone(), u = p.clone(), v = p.clone()
  const up = new THREE.Vector3(0,1,0), tip = p.clone()
  for (let i = 0; i < sprays.length; i += 8) {
    p.fromArray(sprays,i).multiplyScalar(.01)
    n.fromArray(sprays,i+3).normalize()
    const r = sprays[i+6] * .01
    u.crossVectors(up,n).normalize().applyAxisAngle(n,i*.31).multiplyScalar(r)
    v.crossVectors(n,u)
    if (biome !== 'alpine') {
      v.multiplyScalar(1.26)
      u.multiplyScalar(.88)
    }
    p.addScaledVector(n, r * (.16 + 1.04 * Math.sin(p.x * 3 + p.z * 1.8 + p.y) ** 2))
    pigment(sprays[i+7])
    color.multiplyScalar(1.04 + .15 * n.y)
    for (const corner of [0,1,3,0,3,2]) {
      const x = corner & 1, y = corner >> 1
      tip.copy(p).addScaledVector(u,x*2-1).addScaledVector(v,y*2-1).toArray(position,k)
      color.toArray(colors,k)
      uv[k/3*2] = x
      uv[k/3*2+1] = y
      k += 3
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  // Bend each crown into connected clusters, including the leaf cards above its shell.
  if (sprays.length && biome !== 'alpine') {
    for (let i = 0; i < position.length; i += 3) {
      const x = position[i], y = position[i+1], z = position[i+2]
      const height = THREE.MathUtils.smoothstep(y, .85, 2.3)
      position[i] += height * (.22 * Math.sin(z * 2.6 + y) + .1 * Math.sin(x * 3))
      position[i+1] += height * (.31 * Math.cos(x * 2.5 - z) + .19 * Math.sin(2.9 * z + x))
    }
  }
  geometry.computeVertexNormals()
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide })
  if (sprays.length && typeof document !== 'undefined') {
    geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    // Coverage only. Sampling RGB from transparent mip edges darkens distant leaves.
    material.alphaMap = regionalMap ??= leafTexture(true)
    material.alphaTest = .24
  }
  return new THREE.InstancedMesh(geometry, material, capacity)
}

export type SceneryZone = MapPoint & { radius: number };
export type SceneryCorridor = { points: readonly MapPoint[]; halfWidth: number };

type SceneryOptions = {
  heightAt: (x: number, z: number) => number;
  occupied: readonly SceneryZone[];
  roads: readonly SceneryCorridor[];
  seed?: number;
  foliage?: THREE.Color;
  autumn?: boolean;
  biome?: keyof typeof details;
  outskirts?: boolean;
  canopyColors?: readonly [number,number];
  island?: typeof import('./island-terrain').realms[number]['biome'];
  shadeTree?: (x: number, z: number, radius: number) => void;
  art?: { bark: THREE.Texture; boulder: THREE.Texture };
};

type TreeSite = MapPoint & { y: number; scale: number; yaw: number; tone: number; phase: number };
type TreeKind = "oak" | "alder" | "pine";
type RoadVerge = MapPoint & { nx: number; nz: number; halfWidth: number };

const { minX, maxX, minZ, maxZ } = BATTLE_BOUNDS;
const timberUrl = `${import.meta.env.BASE_URL}models/kingdom/bark.webp`;
const rockUrl = `${import.meta.env.BASE_URL}models/kingdom/boulder.webp`;
const tau = Math.PI * 2;
const groves = [
  [minX - 8, minZ + 14, 15, 19], [minX - 4, maxZ - 16, 15, 21],
  [minX + 22, minZ - 5, 19, 11], [minX + 26, maxZ + 7, 19, 14],
  [minX + 43, minZ - 10, 15, 12], [minX + 44, maxZ + 12, 14, 16],
  [maxX - 40, minZ - 5, 17, 14], [maxX - 39, maxZ + 6, 20, 15],
  [maxX - 11, minZ - 1, 17, 14], [maxX - 10, maxZ + 3, 16, 15],
  [maxX + 7, minZ + 19, 13, 15], [maxX + 6, maxZ - 16, 14, 18],
] as const;

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function woodlandNoise(x: number, z: number) {
  return Math.sin(x * .159 + z * .22) * .45
    + Math.cos(z * .29 - x * .116) * .36
    + Math.sin(x * .44 + z * .39) * .19;
}

function clearance(occupied: readonly SceneryZone[], roads: readonly SceneryCorridor[]) {
  const corridors = roads.filter(road => road.points.length > 0).map(({ points, halfWidth }) => ({
    width: halfWidth,
    minX: Math.min(...points.map(point => point.x)) - halfWidth,
    maxX: Math.max(...points.map(point => point.x)) + halfWidth,
    minZ: Math.min(...points.map(point => point.z)) - halfWidth,
    maxZ: Math.max(...points.map(point => point.z)) + halfWidth,
    segments: points.map((point, index) => {
      const next = points[index + 1] ?? point;
      const dx = next.x - point.x;
      const dz = next.z - point.z;
      return { x: point.x, z: point.z, dx, dz, lengthSquared: dx * dx + dz * dz };
    }),
  }));

  return (x: number, z: number, radius: number) => {
    if (occupied.some(zone => (x - zone.x) ** 2 + (z - zone.z) ** 2 < (zone.radius + radius) ** 2)) return false;
    for (const road of corridors) {
      if (x < road.minX - radius || x > road.maxX + radius || z < road.minZ - radius || z > road.maxZ + radius) continue;
      const widthSquared = (road.width + radius) ** 2;
      for (const segment of road.segments) {
        const dx = x - segment.x;
        const dz = z - segment.z;
        const along = segment.lengthSquared > 0
          ? THREE.MathUtils.clamp((dx * segment.dx + dz * segment.dz) / segment.lengthSquared, 0, 1)
          : 0;
        if ((dx - along * segment.dx) ** 2 + (dz - along * segment.dz) ** 2 < widthSquared) return false;
      }
    }
    return true;
  };
}

function sampleVerge(roads: readonly SceneryCorridor[]) {
  const sites: RoadVerge[] = [];
  for (const road of roads) {
    let distance = 0;
    let next = .8;
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      const dx = b.x - a.x, dz = b.z - a.z;
      const length = Math.hypot(dx, dz);
      if (length < .001) continue;
      while (next < distance + length) {
        const t = (next - distance) / length;
        sites.push({ x: a.x + t * dx, z: a.z + t * dz, nx: -dz / length, nz: dx / length,
          halfWidth: road.halfWidth });
        next += 1.85;
      }
      distance += length;
    }
  }
  return sites;
}

let regionalMap: THREE.CanvasTexture | undefined;
function leafTexture(solidCenter = false) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  const rng = random(781943);
  for (let i = 0; i < 180; i++) {
    const angle = rng() * tau;
    const radius = Math.sqrt(rng()) * .97;
    const length = 6 + rng() * 10;
    const width = length * (.28 + rng() * .26);
    ctx.save();
    ctx.translate(96 + Math.cos(angle) * 86 * radius, 96 + Math.sin(angle) * 83 * radius);
    ctx.rotate(angle + (rng() - .5) * 2.7);
    const light = (solidCenter ? 58 : 51) + rng() * 27;
    const gradient = ctx.createLinearGradient(-length, -width, length, width);
    gradient.addColorStop(0, `hsl(67 ${solidCenter ? 3 : 33}% ${light - 13}%)`);
    gradient.addColorStop(.48, `hsl(63 ${solidCenter ? 3 : 31}% ${light}%)`);
    gradient.addColorStop(1, `hsl(58 ${solidCenter ? 3 : 30}% ${light + 9}%)`);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(-.3 * length, -width * 1.52, length, 0);
    ctx.quadraticCurveTo(-.1 * length, width * 1.46, -length, 0);
    ctx.fill();
    ctx.strokeStyle = "rgba(237,230,195,.32)";
    ctx.beginPath();
    ctx.moveTo(-length * .78, 0);
    ctx.lineTo(length * .74, 0);
    ctx.stroke();
    ctx.restore();
  }
  if (solidCenter) {
    ctx.fillStyle = "#fff";
    ctx.fillRect(92,92,8,8);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function branch(start: THREE.Vector3, end: THREE.Vector3, root: number, tip: number, sides: number) {
  const direction = end.clone().sub(start);
  return new THREE.CylinderGeometry(tip, root, direction.length(), sides, 1, true)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()))
    .translate(...start.clone().lerp(end, .5).toArray());
}

function treeGeometry(kind: TreeKind, seed: number, distant: boolean, island = false) {
  const rng = random(seed);
  const pine = kind === "pine";
  const alder = kind === "alder";
  const high = (pine ? 6.0 : alder ? 5.25 : 5.7) + rng() * .7;
  const width = pine ? 1.51 : alder ? 1.55 : 2.04;
  const trunk = pine ? .18 : alder ? .145 : .25;
  const stem = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(.11, high * .31, -.10),
    new THREE.Vector3(-.11, high * .66, .08), new THREE.Vector3(.09, high, -.07)];
  const bark: THREE.BufferGeometry[] = [];
  if (distant) {
    bark.push(branch(stem[0], stem[3], trunk, .035, 5));
  } else {
    for (let i = 0; i < stem.length - 1; i++) {
      bark.push(branch(stem[i], stem[i + 1], trunk * (1 - i * .29), trunk * (.71 - i * .29), 6));
    }
    for (let i = 0; i < 4; i++) {
      const angle = i * tau / 4 + rng() * .6;
      bark.push(branch(new THREE.Vector3(0, .21, 0),
        new THREE.Vector3(Math.cos(angle) * trunk * 2.2, .012, Math.sin(angle) * trunk * 2.2), trunk * .62, .037, 5));
    }
  }

  const positions: number[] = [];
  const normals: number[] = [];
  const uv: number[] = [];
  const indices: number[] = [];
  const limbs = distant ? 7 : pine ? 11 : 10;
  for (let i = 0; i < limbs; i++) {
    const level = i / (limbs - 1);
    const heading = i * 2.399 + rng() * .61;
    const height = high * ((pine ? .24 : .32) + (pine ? .63 : .53) * level) + .24 + rng() * .23;
    const length = (pine ? (1 - level * .82) : Math.sin((.26 + level * .72) * Math.PI) * .85 + .22) * width;
    const start = new THREE.Vector3(0, height, 0);
    const elbow = new THREE.Vector3(Math.cos(heading) * length * .59, height + .21, Math.sin(heading) * length * .59);
    const end = new THREE.Vector3(Math.cos(heading) * length, height + (pine ? .21 : .47) + rng() * .3,
      Math.sin(heading) * length);
    if (!distant) {
      bark.push(branch(start, elbow, trunk * .42, trunk * .26, 5),
        branch(elbow, end, trunk * .26, .017, 5));
    } else if (island) {
      // The atlas lets the camera approach trees outside the town walls.
      bark.push(branch(start, end, trunk * .45, .018, 3));
    }
    const sprays = distant ? 4 : 8;
    for (let j = 0; j < sprays; j++) {
      const bush = elbow.clone().lerp(end, .23 + rng() * .77);
      const axis = heading + (rng() - .5) * 2.85;
      const spread = (pine ? .68 : .88) * (.73 + rng() * .54) * (distant ? 1.16 : 1);
      bush.x += Math.cos(axis) * spread * .74;
      bush.z += Math.sin(axis) * spread * .74;
      bush.y += (rng() - .5) * spread * 1.06;
      const cards = distant ? 2 : 3;
      for (let k = 0; k < cards; k++) {
        const yaw = axis + k * 2.399 + (rng() - .5) * .8;
        const roll = (rng() - .5) * 1.28 + (k === 1 ? 1.06 : 0);
        const wx = Math.cos(yaw) * spread, wz = Math.sin(yaw) * spread;
        const hx = -Math.sin(yaw) * Math.cos(roll) * spread;
        const hy = Math.sin(roll) * spread, hz = Math.cos(yaw) * Math.cos(roll) * spread;
        const offset = positions.length / 3;
        positions.push(bush.x-wx-hx, bush.y-hy, bush.z-wz-hz, bush.x+wx-hx, bush.y-hy, bush.z+wz-hz,
          bush.x+wx+hx, bush.y+hy, bush.z+wz+hz, bush.x-wx+hx, bush.y+hy, bush.z-wz+hz);
        uv.push(0, 0, 1, 0, 1, 1, 0, 1);
        indices.push(offset, offset+2, offset+1, offset, offset+3, offset+2);
        const crownNormal = new THREE.Vector3(bush.x, .31 + level * 1.22, bush.z).normalize();
        for (let n = 0; n < 4; n++) normals.push(crownNormal.x, crownNormal.y, crownNormal.z);
      }
    }
  }

  const canopy = new THREE.BufferGeometry();
  canopy.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  canopy.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  canopy.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  canopy.setIndex(indices);
  const wood = mergeGeometries(bark)!;
  bark.forEach(geometry => geometry.dispose());
  return { wood, canopy };
}

function tuftGeometry(seed: number, tall: boolean) {
  const rng = random(seed);
  const positions: number[] = [];
  const indices: number[] = [];
  const blades = tall ? 7 : 8;
  for (let i = 0; i < blades; i++) {
    const yaw = rng() * tau;
    const x = (rng() - .5) * .25, z = (rng() - .5) * .25;
    const height = (tall ? .78 : .38) * (.55 + rng() * .75);
    const width = (tall ? .043 : .038) * (.65 + rng() * .58);
    const lean = height * (.19 + rng() * .39);
    const dx = Math.cos(yaw), dz = Math.sin(yaw);
    const ux = -dz * width, uz = dx * width;
    const n = positions.length / 3;
    positions.push(x-ux, 0, z-uz, x+ux, 0, z+uz,
      x+dx*lean*.30-ux*.53, height*.58, z+dz*lean*.30-uz*.53,
      x+dx*lean*.30+ux*.53, height*.58, z+dz*lean*.30+uz*.53,
      x+dx*lean, height, z+dz*lean);
    indices.push(n, n+1, n+2, n+1, n+3, n+2, n+2, n+3, n+4);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const pigments = [];
  for (let i = 0; i < blades; i++) {
    pigments.push(.28,.32,.28, .28,.32,.28, .88,.92,.78, .88,.92,.78, 1.75,1.63,1.36);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(pigments, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function createKingdomScenery(world: THREE.Object3D, {
  heightAt, occupied, roads, art, shadeTree, foliage, autumn, canopyColors, island, biome, outskirts, seed = 81573,
}: SceneryOptions) {
  const group = new THREE.Group();
  group.name = "kingdom-scenery";
  group.userData.fieldGround = true;
  world.add(group);
  const available = clearance(occupied, roads);
  const rng = random(seed);
  const verges = sampleVerge(roads);
  const object = new THREE.Object3D();
  const tint = new THREE.Color();
  const geometries: THREE.BufferGeometry[] = [];
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  // At atlas scale a crown covers a few pixels. Reuse the same transforms and tints.
  const crowns: {canopy:THREE.InstancedMesh; bark:THREE.InstancedMesh; full:THREE.BufferGeometry; low:THREE.BufferGeometry}[]=[]
  let far=false
  const moving: { canopy: THREE.InstancedMesh; sites: TreeSite[] }[] = [];

  function registerMap(url: string) {
    const texture = new THREE.TextureLoader().load(url, undefined, undefined, () => {});
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    textures.push(texture);
    return texture;
  }

  const canopyMap = leafTexture();
  textures.push(canopyMap);
  const barkMat = new THREE.MeshStandardMaterial({ map: art?.bark ?? registerMap(timberUrl), color: 0xab9d83, roughness: .95 });
  const leafMat = new THREE.MeshStandardMaterial({
    map: canopyMap, side: THREE.DoubleSide, alphaTest: .39, roughness: .91,
  });
  if (foliage) leafMat.color = foliage;
  materials.push(barkMat, leafMat);
  const kinds = ["oak", "alder", "pine"] as const;
  const sites: Record<TreeKind, { near: TreeSite[]; distant: TreeSite[] }> = {
    oak: { near: [], distant: [] }, alder: { near: [], distant: [] }, pine: { near: [], distant: [] },
  };
  const bank = (x: number, z: number) => Math.abs(x - riverCenterX(z)) - riverHalfWidth(z);
  const crossing = (x: number, z: number, padding: number) => RIVER_BRIDGES.some(bridge =>
    Math.abs(z - bridge.z) < 3.7 + padding && Math.abs(x - bridge.x) < bridge.span / 2 + 3.0 + padding);
  const forest: TreeSite[] = [];
  const region = biome ?? island;
  const local = biome ? regionalScenery(biome, 96, canopyColors) : undefined;
  if (local) {
    local.count = 0;
    local.castShadow = local.receiveShadow = true;
    geometries.push(local.geometry);
    materials.push(local.material);
    group.add(local);
  }
  const addTree = (kind: TreeKind, near: boolean, x: number, z: number, scale: number) => {
    const crownRadius = scale * (kind === "pine" ? 2.8 : kind === "alder" ? 3.35 : 3.7);
    if (!available(x, z, crownRadius)) return;
    const y = heightAt(x, z);
    if (!Number.isFinite(y)) return;
    if (local) {
      const sample = Math.abs(Math.sin(43 * x + 19 * z));
      if (biome === "desert" && bank(x, z) > 10 && sample > .38) return;
      if (local.count < local.instanceMatrix.count && (biome === "desert" || sample < .44)) {
        object.position.set(x, y - .05, z);
        object.rotation.set(0, rng() * tau, 0);
        object.scale.setScalar(scale * 1.28);
        object.updateMatrix();
        local.setMatrixAt(local.count++, object.matrix);
        return;
      }
      if (biome === "desert" || (biome === "volcanic" && sample > .67)) return;
      if (biome === "alpine") kind = "pine";
    }
    const tree = { x, y: y - .047, z, scale, yaw: rng() * tau, tone: rng(), phase: rng() * tau };
    sites[kind][near ? "near" : "distant"].push(tree);
    forest.push(tree);
    shadeTree?.(x, z, crownRadius);
  };

  const left = island ? -90 : minX - 21, right = island ? 90 : maxX + 21;
  const extent = island ? 90 : maxZ + 21;
  for (let z0 = -extent; z0 <= extent; z0 += 4.1) {
    for (let x0 = left; x0 <= right; x0 += 4.1) {
      const x = x0 + (rng() - .5) * 2.6, z = z0 + (rng() - .5) * 2.6;
      const edge = Math.min(x - minX, maxX - x, z - minZ, maxZ - z);
      const texture = woodlandNoise(x, z);
      if (island) {
        const radius = Math.hypot(x, z);
        if (radius < 9 || rng() > (radius < 29 ? .15 : .39) + texture * .44) continue;
        if (island === "desert" && rng() > (radius < 31 ? .55 : .09)) continue;
        const kind = island === "alpine" || radius > 50 && rng() > .31 ? "pine" : texture < -.24 ? "alder" : "oak";
        addTree(kind, radius < 38, x, z, (.47 + rng() * (radius < 32 ? .29 : .52)) * (outskirts ? .64 : 1));
        continue;
      }
      const near = edge > -2;
      const interior = edge > 0;
      const bankDistance = bank(x, z);
      const grove = groves.reduce((strength, [gx, gz, rx, rz]) =>
        Math.max(strength, 1 - ((x - gx) / rx) ** 2 - ((z - gz) / rz) ** 2), 0);
      if (bankDistance < 2.35 || crossing(x, z, 3.1)) continue;
      if (interior) {
        // Keep most of the playable center open. Groves taper off along the river and arena margins.
        const bankGrove = bankDistance < 6.5 && Math.abs(z) > 26;
        if (edge > 10 && !bankGrove) continue;
        if (rng() > (bankGrove ? .49 : .13) + grove * .63 + texture * .17) continue;
      } else if (rng() > .035 + grove * 1.07 + texture * .17) {
        continue;
      }
      const kind: TreeKind = bankDistance < 9 || texture < -.38 ? "alder" : rng() > .72 ? "pine" : "oak";
      addTree(kind, near, x, z, interior ? .63 + rng() * .30 : .78 + rng() * .36);
    }
  }
  // Larger trees stay clear of traffic and sight lines. Bushes and grass fill closer gaps.
  const mainVerges = sampleVerge(roads.filter(road => road.points.length > 12));
  const vergePoint = (verge: RoadVerge, inset: number) => {
    const direction = (rng() < .5 ? -1 : 1) * (verge.halfWidth + inset);
    return { x: verge.x + verge.nx * direction, z: verge.z + verge.nz * direction };
  };
  for (let i = 1; i < mainVerges.length; i += 4) {
    const { x, z } = vergePoint(mainVerges[i], 2.8 + rng() * 1.6);
    if (z < minZ - 8 || z > maxZ + 8 || bank(x, z) < 2.35 || crossing(x, z, 1.95)) continue;
    if (forest.some(tree => (x - tree.x) ** 2 + (z - tree.z) ** 2 < 19.36)) continue;
    addTree(rng() < .55 ? "alder" : "oak", true, x, z, .48 + rng() * .22);
  }

  function applyTree(site: TreeSite, sway = 0) {
    // Keep the boughs fixed near the trunk collar, even while crowns move in the wind.
    object.position.set(site.x + Math.sin(sway) * site.scale * 2, site.y, site.z);
    object.rotation.set(0, site.yaw, sway, "ZYX");
    object.scale.set(site.scale * (.87 + site.tone * .25), site.scale, site.scale);
    object.updateMatrix();
  }

  for (const [index, kind] of kinds.entries()) {
    for (const distance of ["near", "distant"] as const) {
      const trees = sites[kind][distance];
      if (trees.length === 0) continue;
      const near = distance === "near";
      const geo = treeGeometry(kind, seed + index * 167 + (near ? 0 : 1219), !near, !!island);
      geometries.push(geo.wood, geo.canopy);
      const bark = new THREE.InstancedMesh(geo.wood, barkMat, trees.length);
      const canopy = new THREE.InstancedMesh(geo.canopy, leafMat, trees.length);
      bark.name = `${kind}-${distance}-trunks`;
      canopy.name = `${kind}-${distance}-crowns`;
      bark.castShadow = canopy.castShadow = near;
      bark.receiveShadow = canopy.receiveShadow = true;
      for (const [i, tree] of trees.entries()) {
        applyTree(tree);
        bark.setMatrixAt(i, object.matrix);
        canopy.setMatrixAt(i, object.matrix);
        tint.setHex(canopyColors ? canopyColors[tree.tone>.45?0:1] : region === "alpine" ? (tree.tone > .56 ? 0xc2dce2 : 0x385e5f)
          : region === "orchard" ? (tree.tone > .45 ? 0xb4432e : 0xe69842)
          : region === "volcanic" ? 0x746444 : kind === "pine" ? 0x81965b : autumn ? (tree.tone > .5 ? 0xe88a36 : 0xe4b953) : kind === "alder" ? 0xb1bd71 : 0x95ab61)
          .multiplyScalar(.9 + tree.tone * .28);
        canopy.setColorAt(i, tint);
      }
      bark.computeBoundingSphere();
      canopy.computeBoundingSphere();
      if (canopy.boundingSphere) canopy.boundingSphere.radius += .15;
      if (island) {
        const lobes = kind === "pine"
          ? [0,1,2].map(j => new THREE.ConeGeometry(1.8-j*.4, 2.9, 6).translate(0,2.5+j*1.28,0))
          : [0,1,2,3].map(j => new THREE.IcosahedronGeometry(1.56,0)
              .translate(.97*Math.cos(j*2.4),3.05+j*.62,.97*Math.sin(j*2.4)))
        const low = mergeGeometries(lobes)!
        lobes.forEach(g=>g.dispose())
        geometries.push(low)
        crowns.push({canopy,bark,full:geo.canopy,low})
      }
      group.add(bark, canopy);
      if (near) {
        canopy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        moving.push({ canopy, sites: trees });
      }
    }
  }

  const grass = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .99, side: THREE.DoubleSide });
  const stone = new THREE.MeshStandardMaterial({ map: art?.boulder ?? registerMap(rockUrl), roughness: .96 });
  materials.push(grass, stone);
  const groundcover = (count: number, mode: "turf" | "reeds" | "rock") => {
    const rocks = mode === "rock";
    const reeds = mode === "reeds";
    const geometry = rocks ? new THREE.DodecahedronGeometry(.45) : tuftGeometry(seed + (reeds ? 41 : 64), reeds);
    if (rocks) {
      const positions = geometry.attributes.position;
      const normals = geometry.attributes.normal;
      const normal = new THREE.Vector3();
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
        const lean = .92 + Math.sin(x * 11 + y * 7 + z * 14) * .18;
        positions.setXYZ(i, x * lean, y * .7 * lean, z * lean);
        normal.set(x, y / .7, z).normalize();
        normals.setXYZ(i, normal.x, normal.y, normal.z);
      }
    }
    geometries.push(geometry);
    const mesh = new THREE.InstancedMesh(geometry, rocks ? stone : grass, count);
    mesh.name = `kingdom-${mode}`;
    mesh.receiveShadow = true;
    const straw = region === "desert" || region === "volcanic";
    const accent = new THREE.Color(rocks ? 0xd0c8b4 : region === "alpine" ? 0xc9dbdf :
      straw ? 0xd4ad69 : reeds ? 0xb5bf63 : 0xc3ce72);
    let placed = 0;
    for (let attempt = 0; attempt < count * 7 && placed < count; attempt++) {
      const verge = !reeds && verges.length > 0 && rng() < (rocks ? .22 : .47)
        ? vergePoint(verges[Math.floor(rng() * verges.length)], .35 + rng() * 2.6) : null;
      const z = verge?.z ?? minZ - 4 + rng() * (maxZ - minZ + 8);
      const side = rng() < .5 ? -1 : 1;
      const shore = reeds || (rocks ? rng() < .71 : rng() < .35);
      const x = verge?.x ?? (shore
        ? riverCenterX(z) + side * (riverHalfWidth(z) + (reeds ? .32 + rng() * .95 : 1.15 + rng() * 6.7))
        : minX - 2 + rng() * (maxX - minX + 4));
      if (bank(x, z) < .21 || crossing(x, z, 0) || !available(x, z, rocks ? .75 : .34)) continue;
      const noise = woodlandNoise(x, z);
      if (!verge && !reeds && !rocks && rng() > .52 + noise * .39) continue;
      const y = heightAt(x, z);
      if (!Number.isFinite(y) || y < -.24) continue;
      const scale = rocks ? .37 + rng() * .73 : .54 + rng() * .7;
      object.position.set(x, y - (rocks ? .063 : .019), z);
      object.rotation.set(0, rng() * tau, 0);
      object.scale.set(scale * (.92 + rng() * .24), scale, scale * (.85 + rng() * .37));
      object.updateMatrix();
      mesh.setMatrixAt(placed, object.matrix);
      tint.setHex(rocks ? 0xeee7d4 : reeds ? 0x6f8153 : 0x647948)
        .lerp(accent, rng() * .78);
      mesh.setColorAt(placed++, tint);
    }
    mesh.count = placed;
    mesh.computeBoundingSphere();
    group.add(mesh);
  };
  groundcover(island ? 420 : 2130, "turf");
  if (!island) groundcover(264, "reeds");
  groundcover(76, "rock");

  if (verges.length > 0) {
    const shrubGeo = treeGeometry("alder", seed + 248, true);
    shrubGeo.wood.dispose();
    const canopy = shrubGeo.canopy.scale(.26, .095, .26).translate(0, -.091, 0);
    geometries.push(canopy);
    const shrubbery = new THREE.InstancedMesh(canopy, leafMat, 124);
    shrubbery.name = "kingdom-verge-understory";
    shrubbery.receiveShadow = true;
    let placed = 0;
    for (let i = 0; i < verges.length && placed < 124; i += 2) {
      const { x, z } = vergePoint(verges[i], .8 + rng() * 2.5);
      const scale = .73 + rng() * .53;
      if (crossing(x, z, .4) || bank(x, z) < .6 || !available(x, z, scale * .85)) continue;
      const y = heightAt(x, z);
      if (!Number.isFinite(y)) continue;
      object.position.set(x, y - .024, z);
      object.rotation.set(0, rng() * tau, 0);
      object.scale.setScalar(scale);
      object.updateMatrix();
      shrubbery.setMatrixAt(placed, object.matrix);
      tint.setHex(0x87a460).multiplyScalar(.83 + rng() * .28);
      shrubbery.setColorAt(placed++, tint);
    }
    shrubbery.count = placed;
    shrubbery.computeBoundingSphere();
    group.add(shrubbery);
  }

  const snowLayers: { colors: THREE.InstancedBufferAttribute; dry: Float32Array }[] = [];
  const reedsAndTrees: THREE.InstancedMesh[] = [];
  const regional = foliage && local ? local.geometry.getAttribute("color") : undefined;
  const original = regional && new Float32Array(regional.array);
  if (local && foliage) {
    local.name = "kingdom-regional";
    if (biome !== "volcanic") reedsAndTrees.push(local);
  }
  group.traverse(node => {
    node.raycast = () => {};
    if (!foliage || !(node instanceof THREE.InstancedMesh)) return;
    if (node.material === grass) reedsAndTrees.push(node);
    if (node.instanceColor && (node.material === grass || node.material === leafMat))
      snowLayers.push({ colors: node.instanceColor, dry: new Float32Array(node.instanceColor.array) });
  });
  const ice = [.85, .93, 1];
  let snow = 0, windy = false;
  let lastWind = -1;
  let resting = true;
  return {
    group,
    setDistant(value:boolean) {
      if(far===value)return
      far=value
      for (const {canopy,bark,full,low} of crowns){
        canopy.geometry=far?low:full
        bark.visible=!far
      }
    },
    update(seconds: number, reducedMotion = false, conditions?: { snow: number; gust: number }) {
      if(far)return
      const depth = Math.round((conditions?.snow ?? 0) * 24) / 24;
      if (snow !== depth) {
        snow = depth;
        // Regional models share bark and leaves in one mesh. Keep trunks clear below the crown.
        if (regional && original && local) {
          const position = local.geometry.getAttribute("position");
          const normal = local.geometry.getAttribute("normal");
          for (let i = 0; i < regional.count; i++) {
            const cover = snow * THREE.MathUtils.smoothstep(position.getY(i), .8, 2.2) *
              (.82 + .18 * normal.getY(i));
            for (let c = 0; c < 3; c++) {
              const k = 3*i+c;
              regional.array[k] = original[k] + (ice[c] - original[k]) * cover;
            }
          }
          regional.needsUpdate = true;
        }
        for (const { colors, dry } of snowLayers) {
          for (let i = 0; i < dry.length; i++)
            colors.array[i] = dry[i] + (ice[i % 3] * (i % 3 === 2 ? 2.1 : 1.35) - dry[i]) * snow * .94;
          colors.needsUpdate = true;
        }
      }
      if (reducedMotion ? resting : seconds - lastWind < 1 / 24) return;
      resting = reducedMotion;
      lastWind = seconds;
      const gust = reducedMotion ? 0 : conditions?.gust ?? 0;
      // Shear along world X. Roots stay fixed regardless of the tuft's random yaw.
      if (gust || windy) {
        for (const mesh of reedsAndTrees) {
          const a = mesh.instanceMatrix.array;
          const force = mesh === local ? gust * .14 : gust;
          for (let i = 0; i < mesh.count * 16; i += 16)
            a[i+4] = a[i+5] * force * (.5 + .26 * Math.sin(seconds*4 - a[i+12]*.21 + a[i+14]*.1));
          mesh.instanceMatrix.needsUpdate = true;
        }
        windy = gust > 0;
      }
      for (const { canopy, sites } of moving) {
        for (const [index, site] of sites.entries()) {
          const sway = reducedMotion ? 0 : .013 * Math.sin(seconds * 1.34 + site.phase)
            + .008 * Math.sin(seconds * 2.21 + site.phase * 2.3);
          applyTree(site, gust ? sway - gust * (.068 + .034 * Math.sin(seconds*4 - site.x*.21 + site.z*.1)) : sway);
          canopy.setMatrixAt(index, object.matrix);
        }
        canopy.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      group.removeFromParent();
      group.traverse(node => { if (node instanceof THREE.InstancedMesh) node.dispose(); });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
      textures.forEach(texture => texture.dispose());
    },
  };
}
