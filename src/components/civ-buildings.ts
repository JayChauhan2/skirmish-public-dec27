import { updateAnimatedNormals } from "./animated-normals";
import { batchKeep } from "./kingdom-keep-details";
/**
 * Civ-6 inspired procedural architecture kit.
 * Detailed strategy-map settlements: timber framing, ashlar stone plinths,
 * steep tiled/shingled gabled roofs, fortified watchtowers, and grand keeps.
 * 100% procedural geometry — original assets only.
 */

import * as THREE from "three";
import { makeDirtMap, makeRockMap } from "./civ-battlefield";

export type BuildingOwner = "player" | "ruby" | "neutral";

export type CivBuildingPalette = {
  foundation?: number;
  wall?: number;
  timber?: number;
  roof?: number;
  trim?: number;
  window?: number;
  door?: number;
  pole?: number;
  flag?: number;
  banner?: number;
  accent?: number;
};

// These materials outlive any one captured building.
const shared = new WeakSet<THREE.Material>();
export const isBuildingMaterial = (material: THREE.Material) => shared.has(material);
const matCache = new Map<string, THREE.MeshStandardMaterial>();

export const getBuildingMat = (
  color: number,
  roughness = 0.78,
  metalness = 0.05,
  emissive = 0,
): THREE.MeshStandardMaterial => {
  const key = `${color}_${roughness}_${metalness}_${emissive}`;
  let mat = matCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity: emissive ? 0.35 : 0,
      flatShading: false,
    });
    shared.add(mat);
    matCache.set(key, mat);
  }
  return mat;
};

// Tiling surface patterns (stone courses, roof shingles, planks). Drawn in
// light greys so the material colour shows through; cached per colour + scale.
type SurfaceKind = "stone" | "shingle" | "plank";
const surfaceImages = new Map<SurfaceKind, HTMLCanvasElement>();
const surfaceMats = new Map<string, THREE.MeshStandardMaterial>();
const surfaceImage = (kind: SurfaceKind) => {
  let canvas = surfaceImages.get(kind);
  if (canvas) return canvas;
  const size = 256;
  canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);
  const shade = (i: number) => 226 + ((i * 53) % 30);
  if (kind === "stone") {
    const rows = 8;
    const h = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 4;
      const w = size / cols;
      for (let c = 0; c <= cols; c++) {
        const x = c * w - (r % 2 ? w / 2 : 0);
        const v = shade(r * 7 + c * 3);
        ctx.fillStyle = `rgb(${v},${v},${v - 6})`;
        ctx.fillRect(x + 1.5, r * h + 1.5, w - 3, h - 3);
      }
    }
    ctx.strokeStyle = "rgba(60,50,40,0.28)";
    ctx.lineWidth = 3;
    for (let r = 0; r <= rows; r++) {
      ctx.beginPath();
      ctx.moveTo(0, r * h);
      ctx.lineTo(size, r * h);
      ctx.stroke();
      for (let c = 0; c <= 4; c++) {
        const x = c * (size / 4) - (r % 2 ? size / 8 : 0);
        ctx.beginPath();
        ctx.moveTo(x, r * h);
        ctx.lineTo(x, (r + 1) * h);
        ctx.stroke();
      }
    }
  } else if (kind === "shingle") {
    const rows = 8;
    const h = size / rows;
    for (let r = 0; r < rows; r++) {
      const cols = 8;
      const w = size / cols;
      for (let c = 0; c <= cols; c++) {
        const x = c * w - (r % 2 ? w / 2 : 0);
        const v = shade(r * 5 + c * 11);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.beginPath();
        ctx.moveTo(x, r * h);
        ctx.lineTo(x + w, r * h);
        ctx.lineTo(x + w, r * h + h * 0.6);
        ctx.quadraticCurveTo(x + w / 2, r * h + h * 1.15, x, r * h + h * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "rgba(20,20,40,0.32)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
    }
  } else {
    const cols = 6;
    const w = size / cols;
    for (let c = 0; c < cols; c++) {
      const v = shade(c * 9);
      ctx.fillStyle = `rgb(${v},${v - 4},${v - 10})`;
      ctx.fillRect(c * w + 1, 0, w - 2, size);
      ctx.strokeStyle = "rgba(40,25,10,0.35)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(c * w, 0);
      ctx.lineTo(c * w, size);
      ctx.stroke();
    }
  }
  surfaceImages.set(kind, canvas);
  return canvas;
};

/** A cached material with a tiling surface pattern. Falls back to flat colour without a DOM. */
export const getSurfaceMat = (
  color: number,
  kind: SurfaceKind,
  repeatX: number,
  repeatY: number,
  roughness = 0.8,
): THREE.MeshStandardMaterial => {
  if (typeof document === "undefined") return getBuildingMat(color, roughness);
  const key = `${color}_${kind}_${repeatX}_${repeatY}_${roughness}`;
  let material = surfaceMats.get(key);
  if (!material) {
    const map = new THREE.CanvasTexture(surfaceImage(kind));
    map.colorSpace = THREE.SRGBColorSpace;
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(repeatX, repeatY);
    map.anisotropy = 4;
    material = new THREE.MeshStandardMaterial({ color, map, roughness, metalness: 0.03 });
    material.userData.architectureSurface = kind;
    shared.add(material);
    surfaceMats.set(key, material);
  }
  return material;
};

/** Palette presets for player, ruby, and neutral factions */
export const civPaletteFor = (
  owner: BuildingOwner = "player",
  overrides?: CivBuildingPalette,
): Required<CivBuildingPalette> => {
  const colors = Object.fromEntries(Object.entries(overrides ?? {}).filter(([, value]) => value !== undefined));
  if (owner === "ruby") {
    return {
      foundation: 0x4a2b33,
      wall: 0x8a3c4a,
      timber: 0x3d1d24,
      roof: 0x6e1b32,
      trim: 0xbf4d64,
      window: 0xffa454,
      door: 0x381920,
      pole: 0x401e25,
      flag: 0xc83248,
      banner: 0xa8283c,
      accent: 0xf5b042,
      ...colors,
    };
  }
  if (owner === "neutral") {
    return {
      foundation: 0x62666a,
      wall: 0x9fa4a8,
      timber: 0x544942,
      roof: 0x586470,
      trim: 0x8c949c,
      window: 0xeedcb2,
      door: 0x4c423c,
      pole: 0x4a3f38,
      flag: 0x7c848e,
      banner: 0x68707a,
      accent: 0xc4b898,
      ...colors,
    };
  }
  // Player
  return {
    foundation: 0x6d6961,
    wall: 0xded2bd, // warm lime-washed plaster
    timber: 0x553724, // dark chestnut timber beams
    roof: 0x456c8c, // slate blue tiles (or warm terracotta)
    trim: 0x9e8e78,
    window: 0xffe699, // warm hearth glow
    door: 0x5a3924,
    pole: 0x4f3625,
    flag: 0xe8ad30,
    banner: 0x2b5784,
    accent: 0xe6b338,
    ...colors,
  };
};

/**
 * Creates a peaked gable roof prism with overhanging eaves.
 */
export const createGableRoofGeometry = (
  width: number,
  height: number,
  depth: number,
  eavesOverhang = 0.22,
): THREE.BufferGeometry => {
  const halfW = width / 2 + eavesOverhang;
  const halfD = depth / 2 + eavesOverhang;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.lineTo(0, height);
  shape.lineTo(halfW, 0);
  shape.closePath();

  const extrudeSettings: THREE.ExtrudeGeometryOptions = {
    steps: 1,
    depth: halfD * 2,
    bevelEnabled: false,
  };
  const geom = new THREE.ExtrudeGeometry(shape, extrudeSettings);
  geom.center();
  return geom;
};

/**
 * Helper to add a box with shadows.
 */
export const addBox = (
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
  rotY = 0,
): THREE.Mesh => {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    getBuildingMat(color),
  );
  mesh.position.set(x, y + h / 2, z);
  if (rotY) mesh.rotation.y = rotY;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

/**
 * Helper to add a cylinder with shadows.
 */
export const addCylinder = (
  parent: THREE.Object3D,
  rt: number,
  rb: number,
  h: number,
  segs: number,
  color: number,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh => {
  const mesh = new THREE.Mesh(
    new THREE.CylinderGeometry(rt, rb, h, segs),
    getBuildingMat(color),
  );
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

/**
 * Authentic Civ-6 style timber-framed medieval cottage.
 * Features:
 * - Stepped ashlar stone base
 * - Half-timbered walls with timber framing and plaster infill
 * - Pitched gabled roof with overhanging eaves and timber fascia
 * - Gable-end stone chimney
 * - Inset door, windows with warm candlelit glow
 * - Side lean-to / firewood stack diorama details
 */
export const buildCivCottage = (
  parent: THREE.Object3D,
  owner: BuildingOwner = "player",
  options: {
    roofColor?: number;
    scale?: number;
    variation?: number;
    palette?: CivBuildingPalette;
  } = {},
) => {
  const pal = civPaletteFor(owner, options.palette);
  const roofColor = options.roofColor ?? pal.roof;
  const variation = options.variation ?? 0;
  const group = new THREE.Group();
  parent.add(group);
  if (options.scale) group.scale.setScalar(options.scale);

  // 1. Ashlar Stone Foundation Plinth
  const baseW = 2.9;
  const baseD = 2.4;
  const baseH = 0.32;
  addBox(group, baseW, baseH, baseD, pal.foundation, 0, 0, 0);

  // 2. Main Wall Body (Plaster infill)
  const wallW = 2.6;
  const wallD = 2.1;
  const wallH = 1.7;
  addBox(group, wallW, wallH, wallD, pal.wall, 0, baseH, 0);

  // 3. Timber Framing (Corner posts, top girts, braces)
  const timberCol = pal.timber;
  const postSize = 0.14;
  const halfW = wallW / 2;
  const halfD = wallD / 2;
  // 4 corner timber posts
  const corners: [number, number][] = [
    [-halfW, -halfD],
    [halfW, -halfD],
    [-halfW, halfD],
    [halfW, halfD],
  ];
  for (const [cx, cz] of corners) {
    addBox(group, postSize, wallH, postSize, timberCol, cx, baseH, cz);
  }
  // Horizontal wall girt bands (middle and top)
  addBox(group, wallW + 0.04, 0.1, postSize, timberCol, 0, baseH + wallH * 0.52, halfD);
  addBox(group, wallW + 0.04, 0.1, postSize, timberCol, 0, baseH + wallH * 0.52, -halfD);
  addBox(group, postSize, 0.1, wallD + 0.04, timberCol, halfW, baseH + wallH * 0.52, 0);
  addBox(group, postSize, 0.1, wallD + 0.04, timberCol, -halfW, baseH + wallH * 0.52, 0);

  // Top plate timber
  addBox(group, wallW + 0.06, 0.12, wallD + 0.06, timberCol, 0, baseH + wallH, 0);

  // 4. Steep Pitched Gable Roof
  const roofH = 1.45;
  const roofGeom = createGableRoofGeometry(wallW, roofH, wallD, 0.28);
  const roofMesh = new THREE.Mesh(roofGeom, getBuildingMat(roofColor, 0.72));
  roofMesh.position.set(0, baseH + wallH + roofH / 2, 0);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Gable timber fascia/bargeboard trim on front and back
  const bargeTrimGeom = createGableRoofGeometry(wallW + 0.04, roofH + 0.04, 0.08, 0.32);
  const frontBarge = new THREE.Mesh(bargeTrimGeom, getBuildingMat(timberCol));
  frontBarge.position.set(0, baseH + wallH + (roofH + 0.04) / 2, halfD + 0.24);
  frontBarge.castShadow = true;
  group.add(frontBarge);

  const backBarge = new THREE.Mesh(bargeTrimGeom, getBuildingMat(timberCol));
  backBarge.position.set(0, baseH + wallH + (roofH + 0.04) / 2, -halfD - 0.24);
  backBarge.castShadow = true;
  group.add(backBarge);

  // 5. Stone Chimney
  const chimneyW = 0.42;
  const chimneyD = 0.42;
  const chimneyH = 2.4;
  const chimX = variation % 2 === 0 ? halfW - 0.2 : -halfW + 0.2;
  const chimZ = -0.3;
  addBox(group, chimneyW, chimneyH, chimneyD, pal.foundation, chimX, baseH + 0.6, chimZ);
  // Chimney cap
  addBox(group, chimneyW + 0.12, 0.14, chimneyD + 0.12, pal.trim, chimX, baseH + 0.6 + chimneyH, chimZ);

  // 6. Recessed Door
  const doorW = 0.52;
  const doorH = 0.98;
  addBox(group, doorW, doorH, 0.08, pal.door, 0, baseH, halfD + 0.02);
  // Door lintel
  addBox(group, doorW + 0.16, 0.1, 0.1, timberCol, 0, baseH + doorH, halfD + 0.03);

  // 7. Glowing Windows
  const winSize = 0.34;
  // Front window
  const frontWin = addBox(group, winSize, winSize, 0.06, pal.window, 0.68, baseH + 0.62, halfD + 0.03);
  frontWin.material = getBuildingMat(pal.window, 0.4, 0, pal.window);
  // Side window
  const sideWin = addBox(group, 0.06, winSize, winSize, pal.window, halfW + 0.03, baseH + 0.62, 0);
  sideWin.material = getBuildingMat(pal.window, 0.4, 0, pal.window);

  // 8. Lived-in Strategy Map Details (Woodpile / Lean-to / Barrel)
  if (variation % 3 === 0) {
    // Firewood stack on side
    const woodX = -halfW - 0.3;
    const woodZ = 0.2;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3 - r; c++) {
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.08, 0.72, 6),
          getBuildingMat(timberCol),
        );
        log.rotation.x = Math.PI / 2;
        log.position.set(woodX + c * 0.16 + r * 0.08, baseH + 0.08 + r * 0.14, woodZ);
        log.castShadow = true;
        group.add(log);
      }
    }
  } else if (variation % 3 === 1) {
    // Water butt / wooden barrel
    const barrelX = halfW + 0.28;
    const barrelZ = halfD - 0.25;
    addCylinder(group, 0.22, 0.25, 0.58, 8, pal.door, barrelX, baseH, barrelZ);
    // Metal band
    addCylinder(group, 0.23, 0.23, 0.06, 8, pal.trim, barrelX, baseH + 0.26, barrelZ);
  } else {
    // Wooden lean-to shed
    const shedW = 0.75;
    const shedH = 0.95;
    const shedD = 1.1;
    addBox(group, shedW, shedH, shedD, timberCol, -halfW - shedW / 2 + 0.05, baseH, 0);
    const shedRoof = new THREE.Mesh(
      new THREE.BoxGeometry(shedW + 0.2, 0.08, shedD + 0.2),
      getBuildingMat(roofColor),
    );
    shedRoof.position.set(-halfW - shedW / 2, baseH + shedH + 0.05, 0);
    shedRoof.rotation.z = 0.35;
    shedRoof.castShadow = true;
    group.add(shedRoof);
  }

  return group;
};

/**
 * Fortified Civ strategy-map watchtower / outpost.
 * Features:
 * - Dressed stone pedestal base
 * - 4 splayed heavy timber columns with diagonal cross-braces
 * - Overhanging timber lookout platform with balustrade / arrow slits
 * - High-pitched pyramidal roof with weather vane and banner pole
 * - Distinct faction flag and lantern bracket
 */
export const buildCivOutpost = (
  parent: THREE.Object3D,
  owner: BuildingOwner = "player",
  options: {
    variant?: number;
    roofColor?: number;
    scale?: number;
    palette?: CivBuildingPalette;
  } = {},
) => {
  const pal = civPaletteFor(owner, options.palette);
  const variant = options.variant ?? 1;
  const roofColor = options.roofColor ?? pal.roof;
  const group = new THREE.Group();
  parent.add(group);
  if (options.scale) group.scale.setScalar(options.scale);

  // 1. Heavy Stone Foundation Base
  const baseH = 0.45;
  const baseR = 1.65;
  addCylinder(group, baseR * 0.92, baseR, baseH, 8, pal.foundation, 0, 0, 0);

  // 2. Timber Trestle Tower Legs
  const towerH = 3.6 + (variant % 3) * 0.35;
  const legCol = pal.timber;
  const legR = 0.12;
  const legSpread = 0.92;
  const legCoords: [number, number][] = [
    [-legSpread, -legSpread],
    [legSpread, -legSpread],
    [-legSpread, legSpread],
    [legSpread, legSpread],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = addCylinder(group, legR * 0.85, legR, towerH, 6, legCol, lx, baseH, lz);
    leg.rotation.x = (lz > 0 ? -1 : 1) * 0.04;
    leg.rotation.z = (lx > 0 ? 1 : -1) * 0.04;
  }

  // Cross braces on timber trestle
  const midH = baseH + towerH * 0.5;
  addBox(group, legSpread * 2, 0.1, 0.1, legCol, 0, midH, legSpread);
  addBox(group, legSpread * 2, 0.1, 0.1, legCol, 0, midH, -legSpread);
  addBox(group, 0.1, 0.1, legSpread * 2, legCol, legSpread, midH, 0);
  addBox(group, 0.1, 0.1, legSpread * 2, legCol, -legSpread, midH, 0);

  // 3. Cantilevered Lookout Deck
  const deckSize = 2.45;
  const deckH = 0.22;
  const deckY = baseH + towerH;
  addBox(group, deckSize, deckH, deckSize, pal.timber, 0, deckY, 0);

  // Stone/timber corbels supporting deck
  for (const [lx, lz] of legCoords) {
    const corbel = addBox(group, 0.24, 0.38, 0.24, pal.trim, lx * 1.05, deckY - 0.35, lz * 1.05);
    corbel.rotation.y = Math.PI / 4;
  }

  // 4. Enclosed Guardhouse / Lookout Room
  const roomSize = 1.95;
  const roomH = 1.35;
  const roomY = deckY + deckH;
  const isRound = variant === 4 || variant === 8;
  if (isRound) {
    addCylinder(group, roomSize * 0.48, roomSize * 0.52, roomH, 8, pal.wall, 0, roomY, 0);
  } else {
    addBox(group, roomSize, roomH, roomSize, pal.wall, 0, roomY, 0);
  }

  // Guardhouse timber corner posts & balustrades
  const parapetH = 0.58;
  addBox(group, deckSize, parapetH, 0.08, pal.timber, 0, roomY, deckSize / 2 - 0.05);
  addBox(group, deckSize, parapetH, 0.08, pal.timber, 0, roomY, -deckSize / 2 + 0.05);
  addBox(group, 0.08, parapetH, deckSize, pal.timber, deckSize / 2 - 0.05, roomY, 0);
  addBox(group, 0.08, parapetH, deckSize, pal.timber, -deckSize / 2 + 0.05, roomY, 0);

  // Arrow slits / lookout apertures
  const slitMat = getBuildingMat(0x1a1210);
  const slit1 = addBox(group, 0.12, 0.45, 0.05, 0x1a1210, 0, roomY + 0.45, roomSize / 2 + 0.02);
  slit1.material = slitMat;
  const slit2 = addBox(group, 0.05, 0.45, 0.12, 0x1a1210, roomSize / 2 + 0.02, roomY + 0.45, 0);
  slit2.material = slitMat;

  // 5. Peaked Hipped Roof
  const roofH = 1.25;
  const roofY = roomY + roomH;
  const roofR = 1.82;
  const roofMesh = new THREE.Mesh(
    new THREE.ConeGeometry(roofR, roofH, isRound ? 8 : 4),
    getBuildingMat(roofColor, 0.72),
  );
  roofMesh.position.set(0, roofY + roofH / 2, 0);
  if (!isRound) roofMesh.rotation.y = Math.PI / 4;
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  group.add(roofMesh);

  // Roof eave rim
  const eaveRim = addCylinder(group, roofR * 0.98, roofR * 1.02, 0.08, isRound ? 8 : 4, pal.trim, 0, roofY, 0);
  if (!isRound) eaveRim.rotation.y = Math.PI / 4;

  // 6. Tall Banner Mast & Faction Flag
  const mastH = 2.4;
  const mastY = roofY + roofH;
  addCylinder(group, 0.05, 0.06, mastH, 6, pal.pole, 0.45, mastY - 0.3, 0);

  // Faction flag
  const flagW = 1.25;
  const flagH = 0.65;
  const flagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(flagW, flagH),
    new THREE.MeshBasicMaterial({ color: pal.flag, side: THREE.DoubleSide }),
  );
  flagMesh.position.set(0.45 + flagW / 2, mastY + mastH - flagH / 2 - 0.2, 0);
  group.add(flagMesh);

  // Hanging lookout lantern / torch bracket
  const bracket = addBox(group, 0.35, 0.06, 0.06, 0x2c2420, deckSize / 2 + 0.12, deckY + 0.4, 0);
  const lantern = addBox(group, 0.14, 0.22, 0.14, pal.window, deckSize / 2 + 0.25, deckY + 0.18, 0);
  lantern.material = getBuildingMat(pal.window, 0.3, 0, pal.window);
  void bracket;

  return group;
};

/**
 * Magnificent Civ-6 strategy-map Citadel / Royal Keep.
 * Used for the Player's keep and capture rebuilds.
 * Features:
 * - Broad stepped ashlar foundation plinth
 * - Fortified curtain wall with projecting stone corbels and crenellations
 * - Arched fortified gatehouse with dark timber portcullis
 * - 4 massive corner bastion towers with corbelled parapets and faceted slate conical roofs
 * - 3-story fortified central keep with mansard slate roof, dormers, and stone chimneys
 * - Central timber watchtower / bell spire with fluttering heraldic banner
 */
// Each column follows the wind while the hoist stays pinned to its pole.
export function waveStandard(geometry: THREE.PlaneGeometry, seconds: number) {
  const { widthSegments, heightSegments, width, height } = geometry.parameters;
  const positions = geometry.attributes.position;
  for (let col = 0; col <= widthSegments; col++) {
    const u = col / widthSegments;
    const phase = u * 8 - seconds * 3.4;
    const lift = u * (.082 * Math.sin(phase) - .14);
    const fold = u * (.24 * Math.cos(phase) + .065 * Math.sin(phase * 2.3));
    for (let row = 0; row <= heightSegments; row++) {
      const v = row / heightSegments;
      positions.setXYZ(row * (widthSegments + 1) + col,
        width * (u - .5) - .09 * u * u, height * (.5 - v) + lift, fold * (.85 + .3 * v));
    }
  }
  positions.needsUpdate = true;
  updateAnimatedNormals(geometry);
}

// Radius and rise in world units above the common eave.
const towerProfiles = {
  dome: [[1.69, 0], [1.52, .18], [1.61, .55], [1.62, .85], [1.52, 1.2],
    [1.27, 1.52], [.94, 1.74], [.49, 1.92], [.18, 2.17], [0, 2.46]],
  spire: [[1.69, 0], [.9, .96], [1.32, 1], [.61, 2.02], [.91, 2.06], [0, 4.15]],
  forge: [[1.69, 0], [1.31, .54], [.8, .84], [.61, .88], [.56, 1.56],
    [.69, 1.59], [.68, 1.82], [0, 1.82]],
};

export const fillCivCastle = (
  group: THREE.Group,
  owner: BuildingOwner = "player",
  palette?: CivBuildingPalette,
  hexFootprint = false,
  towerStyle?: keyof typeof towerProfiles,
) => {
  const pal = civPaletteFor(owner, palette);

  // 1. Broad Stepped Ashlar Foundation
  const plinthH = 0.65;
  const plinthR = 5.6;
  if (!hexFootprint) {
    addCylinder(group, plinthR * 0.96, plinthR, plinthH, 12, pal.foundation, 0, 0, 0).material =
      getSurfaceMat(pal.foundation, "stone", 6, 2);
    addCylinder(group, plinthR * 0.92, plinthR * 0.96, 0.22, 12, pal.trim, 0, plinthH, 0).material =
      getSurfaceMat(pal.trim, "stone", 6, 2);
  }

  // 2. Four Massive Corner Bastion Towers (No enclosing curtain wall slabs)
  const courtHalf = 3.2;
  const towerH = 5.2;
  const towerR = 1.35;
  const towerPositions: [number, number][] = hexFootprint ? [
    [-3.75,-2.165063509], [3.75,-2.165063509], [-3.75,2.165063509], [3.75,2.165063509],
  ] : [
    [-courtHalf, -courtHalf],
    [courtHalf, -courtHalf],
    [-courtHalf, courtHalf],
    [courtHalf, courtHalf],
  ];

  for (const [tx, tz] of towerPositions) {
    // Main round/octagonal tower shaft
    addCylinder(group, towerR * 0.94, towerR, towerH, 20, pal.wall, tx, plinthH, tz).material =
      getSurfaceMat(pal.wall, "stone", 5, 3);
    // Stone string course halfway up the shaft.
    addCylinder(group, towerR * 1.0, towerR * 1.02, 0.14, 20, pal.trim, tx, plinthH + towerH * 0.48, tz);

    // Stone corbel table supporting tower parapet
    const corbelY = plinthH + towerH;
    addCylinder(group, towerR * 1.18, towerR * 0.96, 0.42, 20, pal.trim, tx, corbelY, tz);

    // Tower parapet wall
    const parapetY = corbelY + 0.42;
    addCylinder(group, towerR * 1.15, towerR * 1.15, 0.65, 20, pal.wall, tx, parapetY, tz).material =
      getSurfaceMat(pal.wall, "stone", 5, 0.5);
    // Lit lookout windows around the parapet.
    for (let w = 0; w < 6; w++) {
      const a = (w / 6) * Math.PI * 2 + Math.PI / 6;
      const lit = addBox(group, 0.2, 0.3, 0.06, pal.window, tx + Math.sin(a) * towerR * 1.15, parapetY + 0.18, tz + Math.cos(a) * towerR * 1.15, a);
      lit.material = getBuildingMat(pal.window, 0.35, 0, pal.window);
    }

    // Steep conical shingled roof with an eave ring
    const roofY = parapetY + 0.65;
    const profile = towerStyle && towerProfiles[towerStyle];
    const roofConeH = profile ? profile[profile.length - 1][1] : 2.1;
    addCylinder(group, towerR * 1.3, towerR * 1.3, 0.1, 20, pal.timber, tx, roofY - 0.04, tz);
    const roofMesh = new THREE.Mesh(
      profile
        ? new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y - roofConeH / 2)), 20)
        : new THREE.ConeGeometry(towerR * 1.25, roofConeH, 20),
      getSurfaceMat(pal.roof, "shingle", 6, 3, 0.7),
    );
    roofMesh.position.set(tx, roofY + roofConeH / 2, tz);
    roofMesh.castShadow = true;
    roofMesh.receiveShadow = true;
    group.add(roofMesh);

    if (towerStyle === "dome")
      addCylinder(group, 1.63, 1.66, .09, 20, pal.accent, tx, roofY + .61, tz);
    if (towerStyle === "forge")
      addCylinder(group, .64, .66, .16, 20, pal.accent, tx, roofY + 1.42, tz);

    // Decorative golden roof finial
    addCylinder(group, 0.05, 0.1, 0.45, 6, pal.accent, tx, roofY + roofConeH, tz);
    // Small pennant on each tower.
    const pennantShape = new THREE.Shape();
    pennantShape.moveTo(0, 0);
    pennantShape.lineTo(0.55, -0.14);
    pennantShape.lineTo(0, -0.28);
    pennantShape.closePath();
    const pennant = new THREE.Mesh(
      new THREE.ShapeGeometry(pennantShape),
      new THREE.MeshBasicMaterial({ color: pal.flag, side: THREE.DoubleSide }),
    );
    pennant.position.set(tx, roofY + roofConeH + 0.45, tz);
    group.add(pennant);

    // Arrow loop windows on towers
    const loopMat = getBuildingMat(0x1a1210);
    const loop = addBox(group, 0.14, 0.55, 0.08, 0x1a1210, tx + (tx > 0 ? 0.85 : -0.85), plinthH + 2.8, tz + (tz > 0 ? 0.85 : -0.85));
    loop.material = loopMat;
  }

  // 5. Grand Central 3-Story Keep
  const keepW = 4.4;
  const keepD = 4.0;
  const keepH = 4.8;
  const keepBaseY = plinthH + 0.2;
  addBox(group, keepW, keepH, keepD, pal.wall, 0, keepBaseY, 0).material = getSurfaceMat(pal.wall, "stone", 3, 3);

  // Gatehouse: a stone porch with battlements, an arched plank door, iron
  // bands, hanging banners and torches. The front of the keep is +Z.
  const front = keepD / 2;
  addBox(group, 2.0, 2.35, 0.75, pal.wall, 0, keepBaseY, front + 0.3).material = getSurfaceMat(pal.wall, "stone", 2, 2);
  addBox(group, 2.16, 0.14, 0.86, pal.trim, 0, keepBaseY + 2.35, front + 0.3);
  for (let m = 0; m < 4; m++) {
    addBox(group, 0.34, 0.32, 0.3, pal.wall, -0.81 + m * 0.54, keepBaseY + 2.49, front + 0.55);
  }
  for (const side of [-1, 1]) {
    addBox(group, 0.3, 0.32, 0.34, pal.wall, side * 0.85, keepBaseY + 2.49, front + 0.12);
  }
  const archMat = getBuildingMat(0x1a1210);
  addBox(group, 1.1, 1.3, 0.1, 0x1a1210, 0, keepBaseY, front + 0.66).material = archMat;
  const archTop = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 18, 1, false, -Math.PI / 2, Math.PI), archMat);
  archTop.rotation.x = Math.PI / 2;
  archTop.position.set(0, keepBaseY + 1.3, front + 0.66);
  group.add(archTop);
  const doorMat = getSurfaceMat(pal.door, "plank", 1, 1, 0.75);
  addBox(group, 0.96, 1.28, 0.08, pal.door, 0, keepBaseY, front + 0.71).material = doorMat;
  const doorTop = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.08, 18, 1, false, -Math.PI / 2, Math.PI), doorMat);
  doorTop.rotation.x = Math.PI / 2;
  doorTop.position.set(0, keepBaseY + 1.28, front + 0.71);
  group.add(doorTop);
  for (const by of [0.35, 0.95]) {
    addBox(group, 0.98, 0.07, 0.1, 0x2a2622, 0, keepBaseY + by, front + 0.72).material = getBuildingMat(0x2a2622, 0.5, 0.6);
  }
  addBox(group, 0.03, 1.3, 0.1, 0x2a2622, 0, keepBaseY, front + 0.72);
  for (const side of [-1, 1]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 6, 14), getBuildingMat(pal.accent, 0.3, 0.8));
    ring.position.set(side * 0.16, keepBaseY + 0.68, front + 0.78);
    group.add(ring);
  }
  // Steps down from the gate.
  addBox(group, 1.7, 0.1, 0.4, pal.trim, 0, keepBaseY - 0.1, front + 0.85);
  addBox(group, 2.0, 0.1, 0.4, pal.foundation, 0, keepBaseY - 0.2, front + 1.15);
  for (const side of [-1, 1]) {
    // Hanging banner with a gold rod, pointed tail and emblem.
    const bx = side * 1.62;
    addBox(group, 0.62, 0.06, 0.08, pal.accent, bx, keepBaseY + 2.5, front + 0.07).material = getBuildingMat(pal.accent, 0.3, 0.8);
    addBox(group, 0.52, 1.25, 0.04, pal.banner, bx, keepBaseY + 1.25, front + 0.06);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.37, 0.4, 4), getBuildingMat(pal.banner));
    tail.rotation.set(Math.PI, Math.PI / 4, 0);
    tail.scale.z = 0.08;
    tail.position.set(bx, keepBaseY + 1.06, front + 0.06);
    group.add(tail);
    const emblem = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), getBuildingMat(pal.accent, 0.3, 0.8));
    emblem.scale.z = 0.25;
    emblem.position.set(bx, keepBaseY + 1.95, front + 0.1);
    group.add(emblem);
    // Wall torch beside the gate.
    const tx2 = side * 0.82;
    addCylinder(group, 0.035, 0.03, 0.4, 6, 0x2a2622, tx2, keepBaseY + 1.1, front + 0.74);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.26, 8),
      new THREE.MeshStandardMaterial({ color: 0xffb040, emissive: 0xff7a10, emissiveIntensity: 1.6 }),
    );
    flame.position.set(tx2, keepBaseY + 1.62, front + 0.74);
    group.add(flame);
    // Lit windows on the keep's side walls.
    for (const wz of [-0.9, 0.9]) {
      const sideWin = addBox(group, 0.08, 0.85, 0.38, pal.window, side * (keepW / 2 + 0.03), keepBaseY + 2.8, wz);
      sideWin.material = getBuildingMat(pal.window, 0.35, 0, pal.window);
      addBox(group, 0.1, 0.12, 0.46, pal.trim, side * (keepW / 2 + 0.04), keepBaseY + 3.3, wz);
    }
  }

  // Stone quoin blocks on keep corners
  const quoinW = 0.35;
  for (let qy = 0; qy < 8; qy++) {
    const qh = 0.5;
    const pos = keepBaseY + qy * 0.6;
    addBox(group, quoinW, qh, quoinW, pal.trim, -keepW / 2, pos, -keepD / 2);
    addBox(group, quoinW, qh, quoinW, pal.trim, keepW / 2, pos, -keepD / 2);
    addBox(group, quoinW, qh, quoinW, pal.trim, -keepW / 2, pos, keepD / 2);
    addBox(group, quoinW, qh, quoinW, pal.trim, keepW / 2, pos, keepD / 2);
  }

  // Double arched windows on keep with amber glow
  [-1.2, 0, 1.2].forEach((wx) => {
    const win = addBox(group, 0.38, 0.85, 0.08, pal.window, wx, keepBaseY + 2.8, keepD / 2 + 0.03);
    win.material = getBuildingMat(pal.window, 0.35, 0, pal.window);
    // Stone lintel arch
    addBox(group, 0.46, 0.12, 0.1, pal.trim, wx, keepBaseY + 3.3, keepD / 2 + 0.04);
  });

  // Mansard / steep hipped roof on keep
  const keepRoofH = 2.4;
  const keepRoofY = keepBaseY + keepH;
  const keepRoofGeom = createGableRoofGeometry(keepW, keepRoofH, keepD, 0.32);
  // ExtrudeGeometry lays its side UVs along the depth. Keep shingle rows horizontal.
  const { position, normal, uv } = keepRoofGeom.attributes;
  for (let i = 0; i < position.count; i++) {
    const along = Math.abs(normal.getZ(i)) > .5 ? position.getX(i) : position.getZ(i);
    uv.setXY(i, along / (keepD + .64), position.getY(i) / keepRoofH + .5);
  }
  const keepRoof = new THREE.Mesh(keepRoofGeom, getSurfaceMat(pal.roof, "shingle", 3, 2, .7));
  keepRoof.position.set(0, keepRoofY + keepRoofH / 2, 0);
  keepRoof.castShadow = true;
  keepRoof.receiveShadow = true;
  group.add(keepRoof);

  // Dormer windows on keep roof
  [-1.1, 1.1].forEach((dx) => {
    addBox(group, 0.65, 0.65, 0.65, pal.wall, dx, keepRoofY + 0.5, keepD / 2 + 0.1);
    const dormerRoof = new THREE.Mesh(
      new THREE.ConeGeometry(0.55, 0.55, 4),
      getBuildingMat(pal.roof, 0.7),
    );
    dormerRoof.position.set(dx, keepRoofY + 1.1, keepD / 2 + 0.1);
    dormerRoof.rotation.y = Math.PI / 4;
    dormerRoof.castShadow = true;
    group.add(dormerRoof);
  });

  // Stone Chimneys on keep
  addBox(group, 0.52, 1.6, 0.52, pal.foundation, -keepW / 2 + 0.6, keepRoofY + 1.2, 0);
  addBox(group, 0.62, 0.18, 0.62, pal.trim, -keepW / 2 + 0.6, keepRoofY + 2.0, 0);

  // 6. Central Timber Watchtower & Grand Faction Standard
  const spireBaseH = 1.4;
  const spireBaseW = 1.35;
  const spireY = keepRoofY + keepRoofH - 0.2;
  addBox(group, spireBaseW, spireBaseH, spireBaseW, pal.timber, 0, spireY, 0);

  // Spire roof
  const spireConeH = 1.7;
  const spireRoof = new THREE.Mesh(
    new THREE.ConeGeometry(1.1, spireConeH, 16),
    getSurfaceMat(pal.roof, "shingle", 5, 2, 0.7),
  );
  spireRoof.position.set(0, spireY + spireBaseH + spireConeH / 2, 0);
  spireRoof.castShadow = true;
  group.add(spireRoof);

  // Grand Flagpole and Heraldic Banner
  const mastH = 3.6;
  const mastY = spireY + spireBaseH + spireConeH;
  addCylinder(group, 0.06, 0.08, mastH, 6, pal.pole, 0, mastY, 0);

  // Golden finial ball
  const ball = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 10, 8),
    getBuildingMat(pal.accent, 0.2, 0.8),
  );
  ball.position.set(0, mastY + mastH, 0);
  group.add(ball);

  // Flowing faction heraldic banner
  const bannerW = 2.4;
  const bannerH = 1.25;
  const cloth = new THREE.PlaneGeometry(bannerW, bannerH, 20, 10);
  const field = new THREE.Color(pal.flag);
  const thread = new THREE.Color(0xffdd83);
  const embroidery = [];
  for (let row = 0; row <= 10; row++) {
    for (let col = 0; col <= 20; col++) {
      const trim = row === 0 || row === 10 || col === 20;
      const diamond = Math.abs(row - 5) + Math.abs(col - 9) <= 2;
      embroidery.push(...(trim || diamond ? thread : field).toArray());
    }
  }
  cloth.setAttribute("color", new THREE.Float32BufferAttribute(embroidery, 3));
  waveStandard(cloth, 0);
  const bannerMesh = new THREE.Mesh(cloth,
    new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .9 }));
  bannerMesh.name = "royal-standard";
  bannerMesh.position.set(bannerW / 2, mastY + mastH - bannerH / 2 - 0.3, 0);
  group.add(bannerMesh);

  return group;
};

/**
 * Magnificent Civ-style Imperial Crimson Palace for Empress Ruby.
 * A grand gothic/renaissance stone citadel with crimson slate roofs,
 * glowing lancet windows, arched imperial gates, and crowned by the Royal Ruby.
 */
export const buildCivRubyPalace = (
  parent: THREE.Object3D,
  options: {
    crystal?: string;
    palette?: CivBuildingPalette;
    hexFootprint?: boolean;
    detailed?: boolean;
  } = {},
) => {
  const pal = civPaletteFor("ruby", options.palette);
  const group = new THREE.Group();
  parent.add(group);

  // 1. Grand Imperial Stone Plinth
  const plinthH = 0.85;
  const plinthR = 6.2;
  if (!options.hexFootprint) {
    addCylinder(group, plinthR * 0.94, plinthR, plinthH, 16, pal.foundation, 0, 0, 0).material =
      getSurfaceMat(pal.foundation, "stone", 6, 2);
    addCylinder(group, plinthR * 0.88, plinthR * 0.94, 0.25, 16, pal.trim, 0, plinthH, 0).material =
      getSurfaceMat(pal.trim, "stone", 6, 2);
  } else parent.userData.hexBaseHeight = plinthH;

  const courtHalf = 3.6;
  // Red carpet entrance leading up to the palace keep
  const carpet = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 3.6),
    getBuildingMat(pal.flag, 0.85),
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, plinthH + 0.05, 2.2);
  carpet.receiveShadow = true;
  group.add(carpet);

  // 2. Grand Gothic Imperial Towers (No enclosing courtyard wall slabs)
  const towerH = 6.2;
  const towerR = 1.45;
  const towers: [number, number][] = options.hexFootprint ? [
    [-3.75,-2.165063509], [3.75,-2.165063509], [-3.75,2.165063509], [3.75,2.165063509],
  ] : [
    [-courtHalf, -courtHalf],
    [courtHalf, -courtHalf],
    [-courtHalf, courtHalf],
    [courtHalf, courtHalf],
  ];

  for (const [tx, tz] of towers) {
    const shaft = addCylinder(group, towerR * 0.94, towerR, towerH, options.detailed ? 22 : 12, pal.wall, tx, plinthH, tz);
    if (options.detailed) {
      shaft.material = getSurfaceMat(pal.wall, "stone", 5, 4);
      for (const floor of [1.08, 3.66, 5.01]) {
        addCylinder(group, towerR, towerR * 1.02, .12, 18, pal.trim, tx, plinthH + floor, tz);
      }
    }
    // Machicolation corbels
    const corbelY = plinthH + towerH;
    addCylinder(group, towerR * 1.22, towerR * 0.94, 0.45, 12, pal.trim, tx, corbelY, tz);
    // Parapet
    const parapetY = corbelY + 0.45;
    const parapet = addCylinder(group, towerR * 1.18, towerR * 1.18, 0.72, options.detailed ? 24 : 12, pal.wall, tx, parapetY, tz);
    if (options.detailed) parapet.material = getSurfaceMat(pal.wall, "stone", 6, 1);
    if (options.detailed) {
      for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
        const x = tx + Math.sin(angle) * 1.45, z = tz + Math.cos(angle) * 1.45;
        addBox(group, .32, 1.55, .14, pal.trim, x, plinthH + 3.3, z, angle);
        addBox(group, .20, 1.22, .15, 0x38262a, x, plinthH + 3.48, z, angle);
      }
    }
    // Steep conical gothic spire
    const spireConeH = 2.6;
    const spireMesh = new THREE.Mesh(
      new THREE.ConeGeometry(towerR * 1.3, spireConeH, options.detailed ? 22 : 12),
      options.detailed ? getSurfaceMat(pal.roof, "shingle", 7, 4) : getBuildingMat(pal.roof, 0.68),
    );
    spireMesh.position.set(tx, parapetY + 0.72 + spireConeH / 2, tz);
    spireMesh.castShadow = true;
    spireMesh.receiveShadow = true;
    group.add(spireMesh);

    // Gold spire finial
    addCylinder(group, 0.06, 0.14, 0.55, 6, pal.accent, tx, parapetY + 0.72 + spireConeH, tz);

    // Glowing ruby lancet windows
    const lancet = addBox(group, 0.18, 0.75, 0.08, pal.window, tx + (tx > 0 ? 0.95 : -0.95), plinthH + 3.4, tz + (tz > 0 ? 0.95 : -0.95));
    lancet.material = getBuildingMat(pal.window, 0.3, 0, pal.window);
  }

  // 5. Central Imperial Keep & Grand Hall
  const keepW = 5.2;
  const keepD = 4.6;
  const keepH = 5.6;
  const keepBaseY = plinthH + 0.3;
  const keepBody = addBox(group, keepW, keepH, keepD, pal.wall, 0, keepBaseY, 0);
  if (options.detailed) {
    keepBody.material = getSurfaceMat(pal.wall, "stone", 3, 4);
    const gate = addBox(group, 1.30, 2.45, .21, pal.door, 0, keepBaseY, keepD / 2);
    gate.material = getSurfaceMat(pal.door, "plank", 1, 1);
    for (const side of [-1, 1]) {
      addBox(group, .32, 3.05, .5, pal.trim, side * .84, keepBaseY, keepD / 2);
      addBox(group, .30, 4.94, .47, pal.trim, side * 2.38, keepBaseY, keepD / 2 - .07);
      addBox(group, .39, .18, .48, pal.trim, side * 2.38, keepBaseY + 4.32, keepD / 2);
    }
    addBox(group, 2.03, .35, .49, pal.trim, 0, keepBaseY + 2.65, keepD / 2);
    const eaves = addBox(group, keepW + .26, .19, keepD + .30, pal.trim, 0, keepBaseY + keepH - .19, 0);
    eaves.material = getSurfaceMat(pal.trim, "stone", 5, 1);
  }

  // Stepped gothic arched windows with ruby glow
  [-1.4, 0, 1.4].forEach((wx) => {
    const win = addBox(group, 0.46, 1.1, 0.1, pal.window, wx, keepBaseY + 3.2, keepD / 2 + 0.04);
    win.material = getBuildingMat(pal.window, 0.3, 0, pal.window);
    addBox(group, 0.58, 0.16, 0.12, pal.trim, wx, keepBaseY + 3.8, keepD / 2 + 0.05);
  });

  // Vaulted crimson roof with gold crest
  const keepRoofH = 3.1;
  const keepRoofY = keepBaseY + keepH;
  const keepRoofGeom = createGableRoofGeometry(keepW, keepRoofH, keepD, 0.36);
  const keepRoof = new THREE.Mesh(keepRoofGeom, options.detailed ? getSurfaceMat(pal.roof, "shingle", 5, 4) : getBuildingMat(pal.roof, 0.65));
  keepRoof.position.set(0, keepRoofY + keepRoofH / 2, 0);
  keepRoof.castShadow = true;
  keepRoof.receiveShadow = true;
  group.add(keepRoof);

  // Gilded ridge cresting
  const crestMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.32, keepD + 0.6),
    getBuildingMat(pal.accent, 0.3, 0.6),
  );
  crestMesh.position.set(0, keepRoofY + keepRoofH + 0.12, 0);
  crestMesh.castShadow = true;
  group.add(crestMesh);

  // 6. Grand Spire & Radiant Royal Ruby
  const spireBaseY = keepRoofY + keepRoofH;
  const spireBaseW = 1.65;
  const spireBaseH = 1.8;
  if (options.detailed) {
    const spire = addCylinder(group, .71, 1.02, spireBaseH, 10, pal.trim, 0, spireBaseY, 0);
    spire.material = getSurfaceMat(pal.wall, "stone", 4, 2);
    addCylinder(group, 1.04, 1.22, .20, 10, pal.trim, 0, spireBaseY + .17, 0);
    addCylinder(group, .95, .78, .15, 10, pal.trim, 0, spireBaseY + spireBaseH - .08, 0);
  } else addBox(group, spireBaseW, spireBaseH, spireBaseW, pal.timber, 0, spireBaseY, 0);

  // Gold filigree crown mount
  const crown = addCylinder(group, 0.95, 0.72, 0.55, 8, pal.accent, 0, spireBaseY + spireBaseH, 0);
  crown.material = getBuildingMat(pal.accent, 0.25, 0.8);

  // The Royal Ruby crystal
  const rubyGeom = new THREE.OctahedronGeometry(1.05, 1);
  const rubyMat = new THREE.MeshStandardMaterial({
    color: options.crystal ?? (options.detailed ? 0x9b1837 : 0xff2855),
    emissive: options.crystal ?? 0xff1442,
    emissiveIntensity: options.detailed ? .26 : .75,
    roughness: options.detailed ? .28 : .18,
    metalness: 0.2,
  });
  const royalRuby = new THREE.Mesh(rubyGeom, rubyMat);
  royalRuby.scale.set(...(options.detailed ? [.72, .90, .72] : [1, 1.45, 1]) as [number, number, number]);
  royalRuby.position.set(0, spireBaseY + spireBaseH + 1.2, 0);
  royalRuby.castShadow = true;
  group.add(royalRuby);

  return { group, royalRuby };
};

/**
 * Formal hedge garden ring with water font basin.
 * Modeled directly from the Civ 6 Norway screenshot north star.
 */
export const buildCivGardenRing = (
  parent: THREE.Object3D,
  x = 0,
  z = 0,
  radius = 3.2,
): THREE.Group => {
  const group = new THREE.Group();
  group.position.set(x, 0.05, z);
  parent.add(group);

  const rockMat = getSurfaceMat(0xb3a384, "stone", 3, 1);
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3d7e9e,
    roughness: 0.15,
    metalness: 0.35,
    transparent: true,
    opacity: 0.85,
  });
  const bushMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94 });
  const flowerMat = getBuildingMat(0xffe4bb);

  // Outer circular flagstone border
  const border = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.25, radius + 0.35, 24),
    rockMat,
  );
  border.rotation.x = -Math.PI / 2;
  border.position.y = 0.02;
  border.receiveShadow = true;
  group.add(border);

  // Circular sculpted hedge bushes with white flowering specks
  const bushCount = 14;
  for (let i = 0; i < bushCount; i++) {
    const angle = (i / bushCount) * Math.PI * 2;
    const bx = Math.cos(angle) * radius;
    const bz = Math.sin(angle) * radius;
    const crown = new THREE.DodecahedronGeometry(.61 + (i % 3) * .04, 2);
    const points = crown.attributes.position;
    const colors = [];
    const leaf = new THREE.Color();
    for (let j = 0; j < points.count; j++) {
      const x = points.getX(j), y = points.getY(j), z = points.getZ(j);
      const noise = Math.sin(x * 31 + i) * Math.sin(z * 26 + y * 19);
      const scale = 1 + noise * .16;
      points.setXYZ(j, x * scale, y * scale, z * scale);
      leaf.setHex(i % 3 ? 0x55712a : 0x627c35).multiplyScalar(.82 + y * .73 + noise * .43);
      colors.push(leaf.r, leaf.g, leaf.b);
    }
    crown.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    crown.computeVertexNormals();
    const bush = new THREE.Mesh(crown, bushMat);
    bush.position.set(bx, .31, bz);
    bush.scale.set(.82, .72, 1.14);
    bush.rotation.y = -angle;
    bush.castShadow = bush.receiveShadow = true;
    group.add(bush);

    // White flower blossoms
    for (let j = 0; j < 5; j++) {
      const phase = i * 7 + j * 2.4;
      const fl = new THREE.Mesh(new THREE.IcosahedronGeometry(.045 + j * .005), flowerMat);
      fl.position.set(bx + .27 * Math.sin(phase), .74 + .04 * (i % 3), bz + .29 * Math.cos(phase));
      group.add(fl);
    }
  }

  // Central Stone Fountain Basin
  const basinR = 0.95;
  const basinH = 0.42;
  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(basinR, basinR * 1.08, basinH, 16),
    rockMat,
  );
  basin.position.y = basinH / 2;
  basin.castShadow = true;
  basin.receiveShadow = true;
  group.add(basin);

  addCylinder(group, .11, .22, .65, 12, 0xc1ad8a, 0, .7, 0);
  addCylinder(group, .46, .13, .2, 16, 0xc1ad8a, 0, 1, 0);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(.9, .1, 6, 24), rockMat);
  lip.rotation.x = Math.PI / 2;
  lip.position.y = basinH;
  group.add(lip);

  // Water pool
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(basinR * 0.82, 16),
    waterMat,
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = basinH + 0.01;
  group.add(water);
  batchKeep(group);

  return group;
};

/**
 * Builds an empty building plot / foundation space sized for a big house
 * (half the size of the castle, radius ~2.8).
 */
export const buildCivEmptyPlot = (
  parent: THREE.Object3D,
  owner: BuildingOwner = "player",
  options: {
    scale?: number;
    palette?: CivBuildingPalette;
    hexFootprint?: boolean;
  } = {},
) => {
  const pal = civPaletteFor(owner, options.palette);
  const group = new THREE.Group();
  parent.add(group);
  if (options.scale) group.scale.setScalar(options.scale);

  // 1. Broad stone foundation plinth (half castle size: r = 2.8)
  const plinthH = 0.28;
  const plinthR = 2.8;
  // Base outer stone rim
  if (!options.hexFootprint) addCylinder(group, plinthR * 0.96, plinthR, plinthH, 12, pal.foundation, 0, 0, 0);
  // Interior leveled foundation terrace / pavers
  const innerR = plinthR * 0.88;
  if (!options.hexFootprint) addCylinder(group, innerR, innerR, 0.08, 12, pal.trim, 0, plinthH, 0);

  // 2. Wooden surveyor corner pegs marking the future building footprint
  const stakeH = 0.45;
  const stakeR = 0.06;
  const pegSpread = plinthR * 0.62;
  const stakePositions: [number, number][] = [
    [-pegSpread, -pegSpread],
    [pegSpread, -pegSpread],
    [-pegSpread, pegSpread],
    [pegSpread, pegSpread],
  ];
  for (const [sx, sz] of stakePositions) {
    addCylinder(group, stakeR, stakeR, stakeH, 6, pal.timber, sx, plinthH + 0.04, sz);
  }

  // 3. Subtle chalk / stone perimeter lines connecting the stakes for future building layout
  const lineW = pegSpread * 2;
  const lineH = 0.03;
  const lineThick = 0.07;
  addBox(group, lineW, lineH, lineThick, pal.timber, 0, plinthH + 0.05, -pegSpread);
  addBox(group, lineW, lineH, lineThick, pal.timber, 0, plinthH + 0.05, pegSpread);
  addBox(group, lineThick, lineH, lineW, pal.timber, -pegSpread, plinthH + 0.05, 0);
  addBox(group, lineThick, lineH, lineW, pal.timber, pegSpread, plinthH + 0.05, 0);

  return group;
};

export type WingBuildingType =
  | "hospital"
  | "archery_range"
  | "armory"
  | "barracks"
  | "guard_tower";

export const WING_METADATA: Record<
  WingBuildingType,
  {
    name: string;
    icon: string;
    perkTitle: string;
    perkDescription: string;
  }
> = {
  hospital: {
    name: "Hospital",
    icon: "🏥",
    perkTitle: "Healing",
    perkDescription: "Every fifth round, the castle gains one pikeman if it took no damage that round.",
  },
  archery_range: {
    name: "Archery Range",
    icon: "🏹",
    perkTitle: "Faster Archers",
    perkDescription: "Archers reload in 10 seconds instead of 15 before other bonuses.",
  },
  armory: {
    name: "Forge",
    icon: "⚔️",
    perkTitle: "Extra hit",
    perkDescription: "The Forge adds one hit to each marching attack.",
  },
  barracks: {
    name: "Barracks",
    icon: "⛺",
    perkTitle: "Faster training",
    perkDescription: "Homes train troops in about 25% less time.",
  },
  guard_tower: {
    name: "Guard Tower",
    icon: "🛡️",
    perkTitle: "Defense Shield",
    perkDescription: "The castle takes one less hit from arrows, down to a minimum of one.",
  },
};

export const buildCivWingBuilding = (
  parent: THREE.Object3D,
  type: WingBuildingType,
  owner: BuildingOwner = "player",
  options: { scale?: number; palette?: CivBuildingPalette } = {},
): THREE.Group => {
  const pal = civPaletteFor(owner, options.palette);
  const group = new THREE.Group();
  parent.add(group);
  if (options.scale) group.scale.setScalar(options.scale);
  group.userData.wingType = type;
  group.userData.wingOwner = owner;

  switch (type) {
    case "hospital": {
      // Clinic hall
      const w = 2.4, d = 1.9, h = 1.5;
      addBox(group, w, h, d, pal.wall, 0, 0, 0);
      const roofH = 1.2;
      const roof = new THREE.Mesh(
        createGableRoofGeometry(w, roofH, d, 0.22),
        getBuildingMat(pal.roof, 0.72),
      );
      roof.position.set(0, h + roofH / 2, 0);
      group.add(roof);
      // Front timber door
      addBox(group, 0.55, 0.9, 0.08, pal.door, 0, 0, d / 2 + 0.04);
      // Red/crimson cross shield over door
      addBox(group, 0.52, 0.52, 0.05, 0xffffff, 0, 1.1, d / 2 + 0.04);
      const crossCol = owner === "ruby" ? 0xcc2838 : 0xd82638;
      addBox(group, 0.14, 0.4, 0.07, crossCol, 0, 1.1, d / 2 + 0.05);
      addBox(group, 0.4, 0.14, 0.07, crossCol, 0, 1.1, d / 2 + 0.05);
      // Herbal patch planter boxes
      addBox(group, 0.65, 0.2, 1.1, pal.timber, -w / 2 - 0.38, 0, 0);
      addCylinder(group, 0.18, 0.2, 0.3, 6, 0x487a32, -w / 2 - 0.38, 0.2, -0.28);
      addCylinder(group, 0.2, 0.22, 0.35, 6, 0x5aa040, -w / 2 - 0.38, 0.2, 0.28);
      break;
    }
    case "archery_range": {
      // Timber shooting pavilion & shelter
      const postCol = pal.timber;
      const sw = 2.2, sd = 1.6;
      [-sw / 2 + 0.2, sw / 2 - 0.2].forEach((px) => {
        [-sd / 2 + 0.2, sd / 2 - 0.2].forEach((pz) => {
          addCylinder(group, 0.07, 0.08, 1.6, 6, postCol, px - 0.2, 0, pz);
        });
      });
      // Angled timber canopy
      const canopy = addBox(group, sw + 0.2, 0.08, sd + 0.2, pal.roof, -0.2, 1.6, 0);
      canopy.rotation.z = -0.12;
      // 2 Bullseye archery targets on wooden stands
      [
        { z: -0.5, r: 0.44 },
        { z: 0.5, r: 0.38 },
      ].forEach(({ z, r }) => {
        // Wooden legs
        addCylinder(group, 0.04, 0.04, 1.1, 6, postCol, 1.0, 0, z);
        // Straw target boss
        const target = addCylinder(group, r, r, 0.08, 12, 0xd0aa65, 1.0, 0.55, z);
        target.rotation.x = Math.PI / 2;
        // Bullseye inner ring
        const bull = addCylinder(group, r * 0.45, r * 0.45, 0.09, 12, owner === "ruby" ? 0xcc2838 : 0x2b5488, 1.0, 0.55, z);
        bull.rotation.x = Math.PI / 2;
      });
      // Arrow barrel
      addCylinder(group, 0.2, 0.24, 0.55, 8, pal.timber, -0.8, 0, 0.5);
      // Bow rack
      addBox(group, 0.1, 1.0, 0.55, pal.timber, -0.8, 0, -0.4);
      break;
    }
    case "armory": {
      // Stone masonry smithy
      const w = 2.1, d = 1.9, h = 1.5;
      addBox(group, w, h, d, pal.wall, -0.2, 0, 0);
      const roofH = 1.15;
      const roof = new THREE.Mesh(
        createGableRoofGeometry(w, roofH, d, 0.2),
        getBuildingMat(pal.roof, 0.72),
      );
      roof.position.set(-0.2, h + roofH / 2, 0);
      group.add(roof);
      // Stone chimney
      addBox(group, 0.55, 2.3, 0.55, pal.foundation, 0.65, 0, 0.6);
      // Blacksmith Anvil on wooden stump
      addCylinder(group, 0.28, 0.32, 0.4, 8, pal.timber, 0.8, 0, -0.4);
      addBox(group, 0.45, 0.2, 0.24, 0x2c2e33, 0.8, 0.4, -0.4);
      addCylinder(group, 0.05, 0.12, 0.2, 6, 0x2c2e33, 1.02, 0.48, -0.4);
      // Glowing forge hearth
      addBox(group, 0.6, 0.45, 0.55, pal.foundation, -0.5, 0, d / 2 + 0.28);
      const embers = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.1, 0.42),
        getBuildingMat(0xff5511, 0.4, 0.1, 0xff4400),
      );
      embers.position.set(-0.5, 0.45, d / 2 + 0.28);
      group.add(embers);
      // Wall shield
      const shield = addCylinder(group, 0.26, 0.26, 0.05, 10, pal.flag, -0.2, 1.05, d / 2 + 0.03);
      shield.rotation.x = Math.PI / 2;
      break;
    }
    case "barracks": {
      // Military garrison timber hall
      const w = 2.6, d = 1.9, h = 1.4;
      addBox(group, w, h, d, pal.wall, 0, 0, 0);
      const roofH = 1.25;
      const roof = new THREE.Mesh(
        createGableRoofGeometry(w, roofH, d, 0.22),
        getBuildingMat(pal.roof, 0.72),
      );
      roof.position.set(0, h + roofH / 2, 0);
      group.add(roof);
      // Double entrance doors
      addBox(group, 0.75, 0.85, 0.08, pal.door, 0, 0, d / 2 + 0.04);
      // Roof flagpole & banner pennant
      addCylinder(group, 0.04, 0.04, 2.4, 6, pal.pole, 0, h + roofH * 0.8, 0);
      addBox(group, 0.55, 0.3, 0.02, pal.flag, 0.28, h + roofH * 0.8 + 0.8, 0);
      // Training combat dummy
      addCylinder(group, 0.06, 0.06, 1.1, 6, pal.timber, -1.2, 0, 0.4);
      addCylinder(group, 0.18, 0.16, 0.48, 8, 0xd0aa65, -1.2, 0.55, 0.4);
      addBox(group, 0.65, 0.08, 0.08, pal.timber, -1.2, 0.85, 0.4);
      addBox(group, 0.22, 0.28, 0.04, pal.timber, -1.5, 0.8, 0.4);
      break;
    }
    case "guard_tower": {
      // Heavy stone bastion watchtower
      const towerR = 1.4, towerH = 2.7;
      addCylinder(group, towerR * 0.94, towerR, towerH, 10, pal.foundation, 0, 0, 0);
      // Stone corbel parapet ring
      addCylinder(group, towerR * 1.14, towerR * 0.96, 0.36, 10, pal.trim, 0, towerH, 0);
      // Parapet battlements
      addCylinder(group, towerR * 1.1, towerR * 1.1, 0.55, 10, pal.foundation, 0, towerH + 0.36, 0);
      // Center roof flag pole
      addCylinder(group, 0.035, 0.045, 2.2, 6, pal.pole, 0, towerH + 0.8, 0);
      addBox(group, 0.55, 0.3, 0.02, pal.flag, 0.28, towerH + 1.6, 0);
      // 3 Round defensive shields mounted on parapet
      [0, 2.1, 4.2].forEach((ang) => {
        const sx = Math.cos(ang) * (towerR * 1.12);
        const sz = Math.sin(ang) * (towerR * 1.12);
        const shield = addCylinder(group, 0.22, 0.22, 0.04, 8, pal.flag, sx, towerH + 0.5, sz);
        shield.rotation.y = -ang + Math.PI / 2;
        shield.rotation.x = Math.PI / 2;
      });
      break;
    }
  }

  return group;
};
