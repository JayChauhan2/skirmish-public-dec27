import * as THREE from "three";
import type { BattleMaterials } from "./battle-node-materials";
import { getBuildingMat } from "./civ-buildings";
import { bridgePoint, marchHeight, RIVER_BRIDGES, riverCenterX, riverHalfWidth } from "../../server/hex-board";
export { riverCenterX, riverHalfWidth } from "../../server/hex-board";

/**
 * Civ VI-style winding river through the no-man's land between Ruby's realm
 * (west, palace near x = -47) and Soverin's realm (east, keep near x = 0).
 *
 * The channel is centred in the gap between Ruby's front outposts (x ≈ -31)
 * and the player's forward stations (x ≈ -21). March routes use the same
 * channel geometry and cross at the two stone bridges.
 */

/** Water surface height (world Y). Terrain is carved below this inside the channel. */
export const RIVER_WATER_Y = -0.3;
const RIVER_Z_EXTENT = 70;
// Beyond the walls the channel widens into two irregular pools. Keep both bridge approaches unchanged.
const waterWidth = (z: number, realm = 0) => riverHalfWidth(z) +
  (realm <= 1 ? 3.4 + 1.25 * Math.sin(.27 * z)
    : 3.6 + 1.95 * Math.sin(realm * 2.4 + Math.sign(z)) + 1.25 * Math.cos(.35 * z + realm)) *
  THREE.MathUtils.smoothstep(Math.abs(z), 41, 50) * (1 - THREE.MathUtils.smoothstep(Math.abs(z), 51, 59));
const channelReach = (z: number) =>
  1 - THREE.MathUtils.smoothstep(Math.abs(z), 51, 59);

/** Signed lateral distance from the river centre line (approx., good for gentle meanders). */
export const riverDistance = (x: number, z: number) => Math.abs(x - riverCenterX(z));

/**
 * 0 on dry land, 1 at the channel bed. Used to carve the terrain and tint the
 * banks. Fades out where the river runs into the foothills beyond the walls.
 */
export const riverCarve = (x: number, z: number, realm = 0) => {
  const hw = waterWidth(z, realm);
  const d = riverDistance(x, z);
  const across = THREE.MathUtils.smoothstep(d, hw * 0.45, hw + 1.7);
  const shore = Math.abs(z) + Math.max(0, d - .4) ** 2 * .28;
  return (1 - across) * channelReach(shore);
};

/** Bank band (wet mud / pebbles) just outside the waterline, 0..1. */
export const riverBank = (x: number, z: number, realm = 0) => {
  const hw = waterWidth(z, realm);
  const d = riverDistance(x, z);
  const band =
    THREE.MathUtils.smoothstep(d, hw - 0.6, hw + 0.1) *
    (1 - THREE.MathUtils.smoothstep(d, hw + 0.9, hw + 2.6));
  return band * channelReach(z);
};

const buildWaterRibbon = (realm: number) => {
  const lengthSegs = 260;
  const acrossSegs = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const across: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= lengthSegs; i++) {
    const v = i / lengthSegs;
    const z = -RIVER_Z_EXTENT + v * RIVER_Z_EXTENT * 2;
    const cx = riverCenterX(z);
    // Overlap the carved bank a little so no dry seam shows at the waterline.
    const hw = waterWidth(z, realm) + 0.35;
    // Lateral direction (perpendicular to the river tangent in XZ).
    const dz = 0.5;
    const tx = riverCenterX(z + dz) - riverCenterX(z - dz);
    const tz = dz * 2;
    const tl = Math.hypot(tx, tz);
    const nx = tz / tl;
    const nz = -tx / tl;
    for (let j = 0; j <= acrossSegs; j++) {
      const a = (j / acrossSegs) * 2 - 1;
      positions.push(cx + nx * a * hw, RIVER_WATER_Y, z + nz * a * hw);
      uvs.push(j / acrossSegs, z / 128);
      across.push(a);
    }
  }
  const row = acrossSegs + 1;
  for (let i = 0; i < lengthSegs; i++) {
    for (let j = 0; j < acrossSegs; j++) {
      const a = i * row + j;
      const b = a + 1;
      const c = a + row;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setAttribute("aAcross", new THREE.Float32BufferAttribute(across, 1));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

/** Low stone arch bridge spanning the river along X at the given Z. */
const buildStoneBridge = (bridge: typeof RIVER_BRIDGES[number]) => {
  const {z,x:cx,span,width,angle}=bridge;
  const group = new THREE.Group();
  const stone = getBuildingMat(0xa49c8c, 0.92);
  const trim = getBuildingMat(0x7d766a, 0.95);
  const deckStone = getBuildingMat(0x8f8574, 0.9);

  // Tangent of the river so the bridge crosses it squarely.

  const segs = 12;
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const x0 = (t0 - 0.5) * span;
    const x1 = (t1 - 0.5) * span;
    const y0 = marchHeight(bridgePoint(bridge, x0));
    const y1 = marchHeight(bridgePoint(bridge, x1));
    const len = Math.hypot(x1 - x0, y1 - y0);
    const slab = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.28, width), deckStone);
    slab.position.set((x0 + x1) / 2, (y0 + y1) / 2 - 0.14, 0);
    slab.rotation.z = Math.atan2(y1 - y0, x1 - x0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    group.add(slab);
    // Parapets on both sides.
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len + 0.04, 0.34, 0.2), stone);
      wall.position.set((x0 + x1) / 2, (y0 + y1) / 2 + 0.12, side * (width / 2 - 0.1));
      wall.rotation.z = slab.rotation.z;
      wall.castShadow = true;
      group.add(wall);
    }
  }
  // Two arches: piers standing in the water.
  for (const px of [-0.9, 0.9]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.4, width + 0.15), trim);
    pier.position.set(px, -0.15, 0);
    pier.castShadow = true;
    group.add(pier);
    // Cutwater on the upstream face.
    const cut = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.9, 4), trim);
    cut.rotation.x = Math.PI / 2;
    cut.rotation.y = Math.PI / 4;
    cut.position.set(px, -0.3, -(width / 2 + 0.35));
    group.add(cut);
  }
  // Abutment end posts.
  for (const ex of [-span / 2, span / 2]) {
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.62, 0.34), trim);
      post.position.set(ex, 0.3, side * (width / 2 - 0.08));
      post.castShadow = true;
      group.add(post);
    }
  }
  group.position.set(cx, 0, z);
  group.rotation.y = -angle;
  return group;
};

/** Reeds and bank rocks clustered along the river for Civ-style clutter. */
const buildBankClutter = (crossings: number[]) => {
  const group = new THREE.Group();
  const reedMat = new THREE.MeshStandardMaterial({ color: 0x6f8a3a, roughness: 0.9 });
  const rockMat = getBuildingMat(0x8a8476, 0.96);
  const reedGeom = new THREE.ConeGeometry(0.05, 0.9, 4);
  const rockGeom = new THREE.DodecahedronGeometry(0.32, 0);
  const reedCount = 260;
  const rockCount = 70;
  const reeds = new THREE.InstancedMesh(reedGeom, reedMat, reedCount);
  const rocks = new THREE.InstancedMesh(rockGeom, rockMat, rockCount);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const e = new THREE.Euler();
  const rand = (k: number) => {
    const x = Math.sin(k * 91.345 + 3.7) * 43758.5453;
    return x - Math.floor(x);
  };
  const nearCrossing = (z: number) => crossings.some((c) => Math.abs(c - z) < 2.6);
  let placed = 0;
  for (let k = 0; placed < reedCount && k < reedCount * 4; k++) {
    const z = -46 + rand(k) * 92;
    if (nearCrossing(z)) continue;
    const side = rand(k + 0.5) > 0.5 ? 1 : -1;
    const x = riverCenterX(z) + side * (waterWidth(z) + 0.05 + rand(k + 0.25) * 0.6);
    const h = 0.6 + rand(k + 0.75) * 0.7;
    e.set((rand(k + 1.1) - 0.5) * 0.35, 0, (rand(k + 1.3) - 0.5) * 0.35);
    q.setFromEuler(e);
    s.set(1, h, 1);
    p.set(x, RIVER_WATER_Y + h * 0.45, z);
    m.compose(p, q, s);
    reeds.setMatrixAt(placed++, m);
  }
  reeds.count = placed;
  placed = 0;
  for (let k = 0; placed < rockCount && k < rockCount * 4; k++) {
    const z = -48 + rand(k + 500) * 96;
    if (nearCrossing(z)) continue;
    const side = rand(k + 500.5) > 0.5 ? 1 : -1;
    const x = riverCenterX(z) + side * (waterWidth(z) + 0.4 + rand(k + 500.25) * 1.1);
    const sc = 0.5 + rand(k + 500.75) * 0.9;
    e.set(rand(k + 501) * 3, rand(k + 502) * 3, 0);
    q.setFromEuler(e);
    s.set(sc * 1.3, sc * 0.6, sc);
    p.set(x, -0.12, z);
    m.compose(p, q, s);
    rocks.setMatrixAt(placed++, m);
  }
  rocks.count = placed;
  reeds.receiveShadow = true;
  rocks.receiveShadow = true;
  rocks.castShadow = true;
  group.add(reeds, rocks);
  return group;
};

export type CivRiver = {
  group: THREE.Group;
  update: (time: number, rain?: number, frost?: number, night?: number) => void;
  dispose: () => void;
};

/**
 * Lay the river, its bridges and ford into `world`. The returned group is
 * flagged `fieldGround` so the battle map keeps it in world space instead of
 * folding it into Ruby's rotated realm.
 */
export const layCivRiver = (
  world: THREE.Object3D,
  crossing: ((bridge: typeof RIVER_BRIDGES[number]) => THREE.Object3D) | undefined,
  createMaterial: BattleMaterials["river"], realm = 0,
): CivRiver => {
  const group = new THREE.Group();
  group.name = "civ-river";
  group.userData.fieldGround = true;

  const river = createMaterial(Boolean(crossing), RIVER_Z_EXTENT, realm);
  const water = new THREE.Mesh(buildWaterRibbon(realm), river.material);
  water.renderOrder = 1;
  water.raycast = () => {};
  group.add(water);

  RIVER_BRIDGES.forEach((bridge) => {
    group.add(crossing ? crossing(bridge) : buildStoneBridge(bridge));
  });
  if (!crossing) group.add(buildBankClutter(RIVER_BRIDGES.map(bridge=>bridge.z)));
  group.traverse((node) => {
    if (node !== water) node.raycast = () => {};
  });

  world.add(group);
  return {
    group,
    update: river.update,
    dispose: () => {
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>([river.material]);
      group.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          geometries.add(node.geometry);
          // Authored bridge factories supply owned clones, not the cached templates.
          if (node.userData.riverArt) {
            const surface = Array.isArray(node.material) ? node.material : [node.material];
            surface.forEach(material => materials.add(material));
          }
          if (node instanceof THREE.InstancedMesh) node.dispose();
        }
      });
      geometries.forEach(geometry => geometry.dispose());
      materials.forEach(material => material.dispose());
    },
  };
};
