import { MeshStandardNodeMaterial } from 'three/webgpu'
/**
 * Civilization-inspired battlefield kit.
 * Procedural textures + heightmapped hills + lush trees + soft cliffs + strategy map props.
 * Original procedural geometry only — no Firaxis copyrighted assets.
 */

import * as THREE from "three";
import type { BattleMaterials } from "./battle-node-materials";
import type { BattleRenderer } from "./battle-renderer";
import { buildCivGardenRing } from "./civ-buildings";
import { riverBank, riverCarve, riverCenterX } from "./civ-river";
import { BATTLE_BOUNDS, RIVER_BRIDGES } from "../../server/hex-board";

import { fbm } from "./terrain-noise";
export { fbm };


const canvasTex = (
  paint: (ctx: CanvasRenderingContext2D, size: number) => void,
  size = 512,
  repeat = 24,
) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    const fallback = new THREE.Texture();
    return fallback;
  }
  paint(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
};

/**
 * Fast, zero-dependency BufferGeometry merger for flattening scene meshes into single draw calls.
 */
export const mergeSimpleGeometries = (
  geometries: THREE.BufferGeometry[],
): THREE.BufferGeometry => {
  if (geometries.length === 0) return new THREE.BufferGeometry();
  if (geometries.length === 1) return geometries[0].index ? geometries[0].toNonIndexed() : geometries[0];

  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));

  let totalPositions = 0;
  let totalNormals = 0;
  let totalUvs = 0;
  let totalColors = 0;
  let hasNormals = true;
  let hasUvs = true;
  let hasColors = false;

  for (const g of nonIndexed) {
    totalPositions += g.attributes.position ? g.attributes.position.array.length : 0;
    if (!g.attributes.normal) hasNormals = false;
    else totalNormals += g.attributes.normal.array.length;
    if (!g.attributes.uv) hasUvs = false;
    else totalUvs += g.attributes.uv.array.length;
    if (g.attributes.color) {
      hasColors = true;
      totalColors += g.attributes.color.array.length;
    }
  }

  const merged = new THREE.BufferGeometry();

  const posArr = new Float32Array(totalPositions);
  let posOffset = 0;
  for (const g of nonIndexed) {
    if (g.attributes.position) {
      posArr.set(g.attributes.position.array as Float32Array, posOffset);
      posOffset += g.attributes.position.array.length;
    }
  }
  merged.setAttribute("position", new THREE.BufferAttribute(posArr, 3));

  if (hasNormals && totalNormals === totalPositions) {
    const normArr = new Float32Array(totalNormals);
    let normOffset = 0;
    for (const g of nonIndexed) {
      normArr.set(g.attributes.normal.array as Float32Array, normOffset);
      normOffset += g.attributes.normal.array.length;
    }
    merged.setAttribute("normal", new THREE.BufferAttribute(normArr, 3));
  } else {
    merged.computeVertexNormals();
  }

  if (hasUvs && totalUvs > 0) {
    const uvArr = new Float32Array(totalUvs);
    let uvOffset = 0;
    for (const g of nonIndexed) {
      if (g.attributes.uv) {
        uvArr.set(g.attributes.uv.array as Float32Array, uvOffset);
        uvOffset += g.attributes.uv.array.length;
      }
    }
    merged.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));
  }

  if (hasColors) {
    const colArr = new Float32Array(totalPositions);
    let colOffset = 0;
    for (const g of nonIndexed) {
      const vCount = g.attributes.position.count;
      if (g.attributes.color) {
        colArr.set(g.attributes.color.array as Float32Array, colOffset);
      } else {
        for (let i = 0; i < vCount * 3; i++) {
          colArr[colOffset + i] = 1;
        }
      }
      colOffset += vCount * 3;
    }
    merged.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
  }

  return merged;
};

// Singleton memoized textures to eliminate duplicate canvas contexts and GPU uploads
let cachedGrassMap: THREE.Texture | null = null;
export const makeGrassMap = () => {
  if (cachedGrassMap) return cachedGrassMap;
  cachedGrassMap = canvasTex((ctx, size) => {
    // Rich warm green base
    ctx.fillStyle = "#5c8c36";
    ctx.fillRect(0, 0, size, size);

    // Broad painterly color variations (sunlight patches, olive shade)
    for (let i = 0; i < 60; i++) {
      const gx = Math.random() * size;
      const gy = Math.random() * size;
      const gr = 24 + Math.random() * 48;
      const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      const isSun = Math.random() > 0.45;
      grad.addColorStop(0, isSun ? "rgba(132, 186, 68, 0.35)" : "rgba(68, 108, 42, 0.35)");
      grad.addColorStop(1, "transparent");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Directional grass blade flecks
    for (let i = 0; i < 11000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const g = 100 + Math.floor(Math.random() * 85);
      const r = 50 + Math.floor(Math.random() * 55);
      ctx.fillStyle = `rgba(${r},${g},38,${0.18 + Math.random() * 0.32})`;
      ctx.fillRect(x, y, 1.2 + Math.random() * 2.2, 2.5 + Math.random() * 4);
    }

    // Subtle warm earth/sand undertones
    for (let i = 0; i < 500; i++) {
      ctx.fillStyle = `rgba(130,95,50,${0.06 + Math.random() * 0.1})`;
      ctx.beginPath();
      ctx.ellipse(
        Math.random() * size,
        Math.random() * size,
        10 + Math.random() * 20,
        5 + Math.random() * 10,
        Math.random(),
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Tiny wildflower flecks (white daisies, buttercups)
    for (let i = 0; i < 280; i++) {
      const fx = Math.random() * size;
      const fy = Math.random() * size;
      const isWhite = Math.random() > 0.35;
      ctx.fillStyle = isWhite ? "rgba(255, 252, 235, 0.75)" : "rgba(255, 218, 70, 0.75)";
      ctx.beginPath();
      ctx.arc(fx, fy, 1.1 + Math.random() * 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 512, 20);
  return cachedGrassMap;
};

let cachedDirtMap: THREE.Texture | null = null;
export const makeDirtMap = () => {
  if (cachedDirtMap) return cachedDirtMap;
  cachedDirtMap = canvasTex((ctx, size) => {
    ctx.fillStyle = "#8a6845";
    ctx.fillRect(0, 0, size, size);

    // Warm earth mottling
    for (let i = 0; i < 40; i++) {
      const dx = Math.random() * size;
      const dy = Math.random() * size;
      const dr = 20 + Math.random() * 40;
      const grad = ctx.createRadialGradient(dx, dy, 0, dx, dy, dr);
      grad.addColorStop(0, Math.random() > 0.5 ? "rgba(165, 128, 86, 0.38)" : "rgba(105, 75, 48, 0.38)");
      grad.addColorStop(1, "transparent");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine pebble and dirt grain
    for (let i = 0; i < 8500; i++) {
      const shade = 85 + Math.floor(Math.random() * 75);
      ctx.fillStyle = `rgba(${shade},${shade - 22},${shade - 42},${0.25 + Math.random() * 0.35})`;
      ctx.fillRect(
        Math.random() * size,
        Math.random() * size,
        1.5 + Math.random() * 2.5,
        1.5 + Math.random() * 2.5,
      );
    }

    // Stone pebbles
    for (let i = 0; i < 350; i++) {
      const px = Math.random() * size;
      const py = Math.random() * size;
      const pr = 1.8 + Math.random() * 2.8;
      ctx.fillStyle = `rgba(140, 134, 122, ${0.4 + Math.random() * 0.3})`;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 256, 16);
  return cachedDirtMap;
};

let cachedRockMap: THREE.Texture | null = null;
export const makeRockMap = () => {
  if (cachedRockMap) return cachedRockMap;
  cachedRockMap = canvasTex((ctx, size) => {
    ctx.fillStyle = "#726b60";
    ctx.fillRect(0, 0, size, size);

    // Stratified color bands
    for (let i = 0; i < 60; i++) {
      const y = Math.random() * size;
      const h = 4 + Math.random() * 12;
      const val = 80 + Math.floor(Math.random() * 45);
      ctx.fillStyle = `rgba(${val},${val - 6},${val - 14},0.28)`;
      ctx.fillRect(0, y, size, h);
    }

    // Mineral flecks and fissures
    for (let i = 0; i < 6000; i++) {
      const s = 65 + Math.floor(Math.random() * 70);
      ctx.fillStyle = `rgba(${s},${s - 5},${s - 15},0.28)`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
  }, 256, 8);
  return cachedRockMap;
};

/**
 * Civ-6 style soft daylight sky dome + atmospheric haze.
 * Warm golden horizon blending into soft azure daylight.
 */
export const installCivSky = (scene: THREE.Scene, renderer: THREE.WebGLRenderer | BattleRenderer) => {
  const top = new THREE.Color(0x5f98d4); // rich daylight blue
  const horizon = new THREE.Color(0xe4d8b8); // warm sunny peach-cream horizon
  const geo = new THREE.SphereGeometry(340, 36, 22);
  const mat = "battleMaterials" in renderer ? renderer.battleMaterials.sky(top, horizon) : new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: top },
      horizonColor: { value: horizon },
    },
    vertexShader: `
      varying vec3 vW;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      varying vec3 vW;
      void main() {
        float h = normalize(vW).y;
        float t = clamp(pow(max(h, 0.0), 0.58), 0.0, 1.0);
        gl_FragColor = vec4(mix(horizonColor, topColor, t), 1.0);
      }
    `,
  });
  const dome = new THREE.Mesh(geo, mat);
  dome.position.set(-24, 0, 0);
  dome.renderOrder = -5;
  scene.add(dome);

  scene.background = new THREE.Color(0x82a9cc);
  scene.fog = new THREE.FogExp2(0xc8d7c2, 0.0072);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  return Object.assign(dome, { userData: { topColor: top, horizonColor: horizon } });
};

export type CivSkyDome = ReturnType<typeof installCivSky>;

/**
 * Strategy-map warm daylight lighting.
 * High-angle warm key sun + soft sky fill + warm meadow ground bounce.
 */
// Keep the field stable while playing. Outside it, move the same shadow map
// in steps so small camera movements cannot shimmer across the roofs.
export function focusKingdomSun(sun: THREE.DirectionalLight, x: number, z: number, zoom: number) {
  const away = sun.shadow.camera.zoom < 1;
  const street = zoom >= (away ? .105 : .12) && Math.hypot(x + 24, z) > (away ? 53 : 57);
  // Recenter only after leaving the inner region, even if the camera oscillates across a grid line.
  if (street && away && Math.abs(x-sun.target.position.x)<9 && Math.abs(z-sun.target.position.z)<9) return;
  const cx = street ? Math.round(x / 12) * 12 : -24;
  const cz = street ? Math.round(z / 12) * 12 : 0;
  if (sun.target.position.x === cx && sun.target.position.z === cz) return;
  const size = street ? 2.65 : 1;
  sun.target.position.set(cx, 0, cz);
  sun.position.set(cx - 13 * size, 65 * size, cz + 52 * size);
  if (sun.userData.valleySun) sun.position.copy(sun.userData.valleySun).multiplyScalar(size).add(sun.target.position);
  const camera = sun.shadow.camera;
  camera.zoom = 1 / size;
  camera.far = 163 * size;
  camera.updateProjectionMatrix();
  sun.shadow.normalBias = .035 * size;
  sun.shadow.needsUpdate = true;
}

export const installCivLights = (scene: THREE.Scene) => {
  // Warm sky daylight down to meadow bounce
  scene.add(new THREE.HemisphereLight(0xd2e4ff, 0x727458, 1.12));

  // Primary directional key sunlight with calibrated shadow frustum
  const sun = new THREE.DirectionalLight(0xfffae2, 1.5);
  sun.position.set(32, 44, 22);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -50;
  sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40;
  sun.shadow.camera.bottom = -40;
  sun.shadow.camera.near = 5;
  sun.shadow.camera.far = 120;
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = 1.5;
  scene.add(sun);

  // Soft sky-blue ambient fill from opposite side
  const fill = new THREE.DirectionalLight(0xaad6ff, 0.52);
  fill.position.set(-35, 25, -25);
  scene.add(fill);

  return sun;
};

/**
 * Civ-style rolling grassland terrain with painted heightmap hills and dirt clearings.
 */
// Keep the original spacing through the board and its margins. Distant hills
// share every fourth grid line, so no separate mesh or seam is needed.
function terrainAxis(size: number, half: number, inner: number) {
  const step = size / (2 * half);
  const center = inner + (half - inner) / 4;
  return {
    segments: center * 2,
    position(index: number) {
      const d = index - center;
      return step * (d + 3 * Math.sign(d) * Math.max(0, Math.abs(d) - inner));
    },
    index(position: number) {
      const d = THREE.MathUtils.clamp(position / step, -half, half);
      return center + d - .75 * Math.sign(d) * Math.max(0, Math.abs(d) - inner);
    },
  };
}
const fieldX = terrainAxis(340, 130, 58);
const fieldZ = terrainAxis(280, 107, 43);

export function sampleCivGround(
  mesh: THREE.Mesh<THREE.PlaneGeometry>, x: number, z: number,
) {
  const { widthSegments, heightSegments } = mesh.geometry.parameters;
  const u = fieldX.index(x - mesh.position.x);
  const v = fieldZ.index(z - mesh.position.z);
  const i = Math.min(widthSegments - 1, Math.floor(u));
  const j = Math.min(heightSegments - 1, Math.floor(v));
  const column = widthSegments + 1, index = j * column + i;
  const pos = mesh.geometry.attributes.position;
  const a = pos.getZ(index), b = pos.getZ(index + 1);
  const c = pos.getZ(index + column), d = pos.getZ(index + column + 1);
  const sx = u - i, sz = v - j;
  return mesh.position.y + (sx + sz < 1
    ? a + (b - a) * sx + (c - a) * sz
    : d + (c - d) * (1 - sx) + (b - d) * (1 - sz));
}

export const layCivTerrain = (world: THREE.Object3D, crossingArt = false,
  scanned?: { turf: THREE.Texture; turfNormal: THREE.Texture }, biome?: typeof import("./island-terrain").realms[number]["biome"], realm = 0) => {
  const grassMap = scanned?.turf ?? (crossingArt ? canvasTex((ctx, size) => {
    ctx.fillStyle = "#aca99f";
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 2500; i++) {
      const x = (i * 171.37) % size;
      const y = (i * 83.91 + Math.floor(i / 29) * 29) % size;
      ctx.fillStyle = i % 3 === 0 ? "#edddc84a" : "#4f4b403b";
      ctx.fillRect(x, y, 1 + i % 4, 1 + i % 2);
    }
  }, 256, 32) : makeGrassMap());
  const dirtMap = crossingArt || scanned ? null : makeDirtMap();
  const width = 340;
  const depth = 280;
  // Dense enough (~1.3 units per quad) to carve a readable river channel.
  const segW = fieldX.segments;
  const segD = fieldZ.segments;
  const geometry = new THREE.PlaneGeometry(width, depth, segW, segD);
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const uv = geometry.attributes.uv;

  const grass = new THREE.Color(scanned ? 0xb9d49a : crossingArt ? 0x68794b : 0x6ca342);
  const grassHill = new THREE.Color(scanned ? 0xe3e8b8 : crossingArt ? 0x869164 : 0x8ec256);
  const earth = new THREE.Color(0x94724b);
  const trailDirt = new THREE.Color(0xb08d5c);
  const rubyWest = new THREE.Color(scanned ? 0xb9ab76 : 0x7c5848);
  const rockFoothill = new THREE.Color(scanned ? 0x9a9575 : 0x625b4e);
  // Linear ground colours compensate for the green tint in the turf scan.
  const soils: Record<number, [number[],number[]]> = {
    5: [[.47,.85,2.2],[2.22,2.98,6.7]], 6: [[1.3,.38,.08],[2.5,1.23,.54]],
    7: [[.21,.49,.28],[.72,.9,.45]], 8: [[.37,.58,.78],[1.46,1.78,3.26]],
    9: [[.18,.45,.12],[.87,1.02,.26]], 10: [[.2,.27,.3],[.72,.7,.34]],
    11: [[.65,.54,.23],[1.24,1.05,.56]], 12: [[.22,.2,.29],[.85,.56,.41]],
    13: [[.26,.68,.39],[2.36,1.6,.83]], 14: [[.19,.23,.31],[.65,.48,.34]],
  }
  const palette = soils[realm]
  const soil = palette ? new THREE.Color().fromArray(palette[0]) : biome === "desert" ? new THREE.Color(1.55, .49, .12)
    : biome === "alpine" ? new THREE.Color(.53, 1.14, 2.55)
    : biome === "volcanic" ? new THREE.Color(.31, .23, .29) : undefined;
  const crest = palette ? new THREE.Color().fromArray(palette[1]) : biome === "desert" ? new THREE.Color(2.9, 1.54, .66)
    : biome === "alpine" ? new THREE.Color(2.12, 2.75, 5.9) : new THREE.Color(1.15, .42, .23);
  const regional = new THREE.Color();
  const riverMud = new THREE.Color(0x8a7353);
  const riverBed = new THREE.Color(0x4e5a4a);
  const wornCrossing = new THREE.Color(0xaa9675);
  const grove = new THREE.Color(0x79a46b);
  const bridge = RIVER_BRIDGES[1];
  const crossCos = Math.cos(bridge.angle);
  const crossSin = Math.sin(bridge.angle);

  for (let i = 0; i < pos.count; i++) {
    const lx = fieldX.position(i % (segW + 1));
    const wz = fieldZ.position(Math.floor(i / (segW + 1)));
    const wx = lx - 24;
    pos.setXY(i, lx, -wz);
    uv.setXY(i, lx / width + .5, .5 - wz / depth);

    // Distance outside rectangular walls (minX = -84, maxX = 36, minZ = -38, maxZ = 38)
    const outX = Math.max(0, wx > -24 ? wx - 36 : -84 - wx);
    const outZ = Math.max(0, Math.abs(wz) - 38);
    const outDist = Math.hypot(outX, outZ);

    const n = fbm(wx, wz, 3.1 + Math.max(0, realm - 1) * 5.38);

    // Keep the original low relief under fixed-height units and hex markers.
    const arenaHills = (Math.max(0, n) * 1.8 + Math.max(0, fbm(wx * 0.4, wz * 0.4, 7.8)) * 1.1) *
      (0.2 + 0.6 * THREE.MathUtils.smoothstep(outDist, 0, 12));

    // Foothill elevation outside the perimeter wall (flat for first 12 units past walls)
    const ridge = biome === "alpine" || biome === "volcanic" ? 7 : biome === "desert" ? 2.8 : 4;
    const spine = 1 - Math.min(1, Math.abs(fbm(wx * .63, wz * .42, realm * 9.4)));
    const foothillRise = THREE.MathUtils.smoothstep(outDist, 7, 37) * ridge * spine * spine +
      THREE.MathUtils.smoothstep(outDist, 12, 55) * 5.0 +
      THREE.MathUtils.smoothstep(outDist, 26, 75) * (Math.max(0, fbm(wx * 0.3, wz * 0.3, 2.5)) * 4.0);

    // Winding river: flatten the hills toward the channel, then carve a bed
    // below the water surface with sloped banks.
    const carve = riverCarve(wx, wz, realm);
    const dryElevation = arenaHills * (1 - THREE.MathUtils.smoothstep(carve, 0, 0.35)) + foothillRise;
    const totalElevation = THREE.MathUtils.lerp(dryElevation, -0.95, carve);
    pos.setZ(i, totalElevation);
    if (scanned) uv.setXY(i, wx / 4.6, wz / 4.6);

    // Color blending
    const c = grass.clone().lerp(grassHill, THREE.MathUtils.clamp(arenaHills * 0.35, 0, 1));

    // Soil blend in lower valleys or high knolls
    c.lerp(earth, THREE.MathUtils.clamp(1 - Math.abs(n) * 2, 0, 0.45) * 0.35);

    // Ruby realm warmer earth tint to the west
    const west = THREE.MathUtils.smoothstep(-wx, -15, 30);
    c.lerp(rubyWest, west * (scanned ? .22 : .35));
    if (scanned) {
      const pattern = fbm(wx * .53 + 44, wz * .53 - 5, 7.4);
      c.lerp(grove, THREE.MathUtils.smoothstep(pattern, -.63, 1.63) * .54);
    }

    // Clearings around settlements
    const distRubyKeep = Math.hypot(wx + 48, wz);
    const distPlayerKeep = Math.hypot(wx - 20, wz);
    if (distRubyKeep < 18) {
      c.lerp(trailDirt, (1 - THREE.MathUtils.smoothstep(distRubyKeep, 4, 18)) * (scanned ? .24 : .55));
    }
    if (distPlayerKeep < 18) {
      c.lerp(trailDirt, (1 - THREE.MathUtils.smoothstep(distPlayerKeep, 4, 18)) * (scanned ? .24 : .52));
    }

    // Blend into rocky earth foothills beyond the wall and tree line
    if (outDist > 12) {
      const rockFactor = THREE.MathUtils.smoothstep(outDist, 12, 55) * 0.82;
      c.lerp(rockFoothill, rockFactor);
    }

    if (scanned && soil) {
      const ripple = Math.sin(.22 * wz - .13 * wx + 5 * n + (palette ? realm : 0));
      regional.copy(soil).lerp(crest, THREE.MathUtils.smoothstep(.5 * ripple + n, -.84, .92));
      const wet = biome === "desert" ? .45 * (1 - THREE.MathUtils.smoothstep(Math.abs(wx - riverCenterX(wz)), 4, 10)) : 0;
      c.lerp(regional, .88 - wet);
    }
    // Broad patches read from the high camera. Cool the hollows and warm the crests.
    if (scanned) {
      const patch = fbm(wx * 1.38 + realm, wz * 1.38, 4);
      const light = THREE.MathUtils.clamp(.38 * patch + .19 * n, -.34, .31);
      c.r *= 1 + light;
      c.g *= (soil ? 1 : 1.12) + .82 * light;
      c.b *= (soil ? 1 : 1.08) + .35 * light;
    }
    // Wet mud and pebble banks, darker silt on the river bed.
    const bank = riverBank(wx, wz, realm);
    if (bank > 0) c.lerp(riverMud, bank * 0.75);
    if (carve > 0.55) c.lerp(riverBed, THREE.MathUtils.smoothstep(carve, 0.55, 0.9) * 0.85);
    if (crossingArt && !scanned && carve < 0.12) {
      const dx = wx - bridge.x;
      const dz = wz - bridge.z;
      const along = Math.abs(dx * crossCos + dz * crossSin);
      const across = Math.abs(-dx * crossSin + dz * crossCos + n * 0.9);
      const track = (1 - THREE.MathUtils.smoothstep(across, 0.9, 2.7))
        * (1 - THREE.MathUtils.smoothstep(along, 10, 16));
      c.lerp(wornCrossing, track * 0.83);
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(
    geometry,
    new MeshStandardNodeMaterial({
      map: grassMap,
      roughnessMap: dirtMap,
      normalMap: scanned?.turfNormal ?? null,
      normalScale: new THREE.Vector2(.75, .75),
      roughness: crossingArt ? 0.98 : 0.88,
      metalness: crossingArt ? 0 : 0.02,
      vertexColors: true,
      flatShading: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(-24, -0.06, 0);
  mesh.receiveShadow = true;
  mesh.userData.fieldGround = true;
  mesh.updateMatrix();
  world.add(mesh);

  return mesh;
};

/**
 * Fortified stone perimeter wall enclosing the entire battleground in a clean rectangle.
 * Batched into 3 merged draw calls (body stone, trim stone, roof slate).
 */
export const layCivPerimeterWalls = (
  world: THREE.Object3D,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number } = BATTLE_BOUNDS,
) => {
  const { minX, maxX, minZ, maxZ } = bounds;
  const group = new THREE.Group();
  group.name = "civ-perimeter-walls";
  world.add(group);

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x9e998d, // warm ashlar stone
    roughness: 0.78,
    metalness: 0.05,
    flatShading: false,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0xbdb8ab, // lighter coping stone
    roughness: 0.72,
    metalness: 0.04,
    flatShading: false,
  });

  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x48647a, // slate blue tile for corner bastions
    roughness: 0.68,
    metalness: 0.08,
    flatShading: false,
  });

  const wallH = 3.6;
  const wallThick = 1.35;
  const baseY = -0.5;
  const topY = baseY + wallH;

  const bodyGeoms: THREE.BufferGeometry[] = [];
  const trimGeoms: THREE.BufferGeometry[] = [];
  const roofGeoms: THREE.BufferGeometry[] = [];

  const addWallSegment = (
    x0: number,
    z0: number,
    x1: number,
    z1: number,
  ) => {
    const dx = x1 - x0;
    const dz = z1 - z0;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);
    const mx = (x0 + x1) / 2;
    const mz = (z0 + z1) / 2;

    // Main wall body
    const body = new THREE.BoxGeometry(wallThick, wallH, len);
    body.applyMatrix4(new THREE.Matrix4().makeRotationY(angle));
    body.applyMatrix4(new THREE.Matrix4().makeTranslation(mx, baseY + wallH / 2, mz));
    bodyGeoms.push(body);

    // Stone coping rail along the top
    const coping = new THREE.BoxGeometry(wallThick + 0.24, 0.28, len + 0.1);
    coping.applyMatrix4(new THREE.Matrix4().makeRotationY(angle));
    coping.applyMatrix4(new THREE.Matrix4().makeTranslation(mx, topY + 0.14, mz));
    trimGeoms.push(coping);

    // Crenellations (merlons) along top
    const merlonSpacing = 2.4;
    const numMerlons = Math.floor(len / merlonSpacing);
    const merlonW = wallThick + 0.08;
    const merlonH = 0.55;
    const merlonD = 1.1;

    for (let i = 0; i < numMerlons; i++) {
      const offset = (i + 0.5 - numMerlons / 2) * merlonSpacing;
      const px = mx + Math.sin(angle) * offset;
      const pz = mz + Math.cos(angle) * offset;

      const merlon = new THREE.BoxGeometry(merlonW, merlonH, merlonD);
      merlon.applyMatrix4(new THREE.Matrix4().makeRotationY(angle));
      merlon.applyMatrix4(new THREE.Matrix4().makeTranslation(px, topY + 0.28 + merlonH / 2, pz));
      trimGeoms.push(merlon);
    }
  };

  // 1. Four rectangular perimeter walls
  addWallSegment(minX, minZ, maxX, minZ);
  addWallSegment(minX, maxZ, maxX, maxZ);
  addWallSegment(minX, minZ, minX, maxZ);
  addWallSegment(maxX, minZ, maxX, maxZ);

  // 2. Four massive corner bastion watchtowers
  const corners: [number, number][] = [
    [minX, minZ],
    [maxX, minZ],
    [maxX, maxZ],
    [minX, maxZ],
  ];

  const towerR = 2.1;
  const towerH = 4.8;
  const towerTopY = baseY + towerH;

  for (const [cx, cz] of corners) {
    const shaft = new THREE.CylinderGeometry(towerR * 0.94, towerR, towerH, 12);
    shaft.applyMatrix4(new THREE.Matrix4().makeTranslation(cx, baseY + towerH / 2, cz));
    bodyGeoms.push(shaft);

    const corbel = new THREE.CylinderGeometry(towerR * 1.18, towerR * 0.96, 0.45, 12);
    corbel.applyMatrix4(new THREE.Matrix4().makeTranslation(cx, towerTopY + 0.22, cz));
    trimGeoms.push(corbel);

    const parapet = new THREE.CylinderGeometry(towerR * 1.15, towerR * 1.15, 0.7, 12);
    parapet.applyMatrix4(new THREE.Matrix4().makeTranslation(cx, towerTopY + 0.8, cz));
    trimGeoms.push(parapet);

    const coneH = 2.4;
    const roof = new THREE.ConeGeometry(towerR * 1.25, coneH, 12);
    roof.applyMatrix4(new THREE.Matrix4().makeTranslation(cx, towerTopY + 1.15 + coneH / 2, cz));
    roofGeoms.push(roof);

    const finial = new THREE.CylinderGeometry(0.06, 0.12, 0.5, 6);
    finial.applyMatrix4(new THREE.Matrix4().makeTranslation(cx, towerTopY + 1.15 + coneH + 0.25, cz));
    trimGeoms.push(finial);
  }

  // Merge into 3 high-performance batched meshes
  const bodyMesh = new THREE.Mesh(mergeSimpleGeometries(bodyGeoms), wallMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.matrixAutoUpdate = false;
  group.add(bodyMesh);

  const trimMesh = new THREE.Mesh(mergeSimpleGeometries(trimGeoms), trimMat);
  trimMesh.castShadow = false;
  trimMesh.receiveShadow = true;
  trimMesh.matrixAutoUpdate = false;
  group.add(trimMesh);

  const roofMesh = new THREE.Mesh(mergeSimpleGeometries(roofGeoms), roofMat);
  roofMesh.castShadow = true;
  roofMesh.receiveShadow = true;
  roofMesh.matrixAutoUpdate = false;
  group.add(roofMesh);
};

export const layCivCliffs = layCivPerimeterWalls;

const treeTrunkMat = new THREE.MeshStandardMaterial({
  color: 0x543924,
  roughness: 0.92,
  flatShading: false,
});

/**
 * Standalone conifer tree builder (for single tree placements like ClashVillageMap).
 */
export const addCivConifer = (
  parent: THREE.Object3D,
  x: number,
  z: number,
  scale = 1,
  colorVariation = 0,
): THREE.Group => {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  parent.add(group);

  const trunkH = 2.4;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.26, trunkH, 8),
    treeTrunkMat,
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  group.add(trunk);

  const pineGreens = [0x224925, 0x2b542c, 0x1d3d20, 0x345e35];
  const tierCount = 4;
  const tierBases = [1.2, 1.0, 0.78, 0.55];
  const tierHeights = [1.25, 1.15, 1.05, 0.95];

  for (let t = 0; t < tierCount; t++) {
    const col = pineGreens[(t + colorVariation) % pineGreens.length];
    const tierMat = new THREE.MeshStandardMaterial({
      color: col,
      roughness: 0.82,
      flatShading: false,
    });
    const tierGeom = new THREE.ConeGeometry(tierBases[t], tierHeights[t], 10);
    const tierMesh = new THREE.Mesh(tierGeom, tierMat);
    tierMesh.position.y = 1.2 + t * 0.72;
    tierMesh.castShadow = true;
    tierMesh.receiveShadow = true;
    group.add(tierMesh);
  }

  return group;
};

/**
 * Standalone deciduous tree builder.
 */
export const addCivDeciduous = (
  parent: THREE.Object3D,
  x: number,
  z: number,
  scale = 1,
  colorVariation = 0,
): THREE.Group => {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.scale.setScalar(scale);
  parent.add(group);

  const trunkH = 2.0;
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.28, trunkH, 8),
    treeTrunkMat,
  );
  trunk.position.y = trunkH / 2;
  trunk.castShadow = true;
  group.add(trunk);

  const leafGreens = [0x4d8234, 0x5e983e, 0x3e7029, 0x6ca546];
  const foliageMat = new THREE.MeshStandardMaterial({
    color: leafGreens[colorVariation % leafGreens.length],
    roughness: 0.85,
    flatShading: false,
  });

  const blobs: [number, number, number, number][] = [
    [0, 2.5, 0, 1.25],
    [-0.75, 2.1, 0.3, 0.9],
    [0.7, 2.15, -0.25, 0.85],
    [0.2, 3.1, 0.15, 0.75],
    [-0.25, 1.9, -0.6, 0.72],
  ];

  for (const [bx, by, bz, br] of blobs) {
    const blob = new THREE.Mesh(
      new THREE.SphereGeometry(br, 10, 8),
      foliageMat,
    );
    blob.position.set(bx, by, bz);
    blob.scale.y = 0.84;
    blob.castShadow = true;
    blob.receiveShadow = true;
    group.add(blob);
  }

  return group;
};

export const addCivTree = (
  world: THREE.Object3D,
  x: number,
  z: number,
  scale = 1,
  kind = 0,
) => {
  if (kind % 2 === 0) {
    return addCivConifer(world, x, z, scale, kind);
  }
  return addCivDeciduous(world, x, z, scale, kind);
};

// Tree geometry batch collector for merging hundreds of forest trees into 9 meshes
interface TreeBatchCollector {
  trunks: THREE.BufferGeometry[];
  coniferTiers: THREE.BufferGeometry[][];
  deciduousBlobs: THREE.BufferGeometry[][];
}

const createTreeBatchCollector = (): TreeBatchCollector => ({
  trunks: [],
  coniferTiers: [[], [], [], []],
  deciduousBlobs: [[], [], [], []],
});

const collectConiferGeometries = (
  collector: TreeBatchCollector,
  x: number,
  y: number,
  z: number,
  scale = 1,
  colorVariation = 0,
) => {
  const trunkH = 2.4 * scale;
  const tg = new THREE.CylinderGeometry(0.12 * scale, 0.26 * scale, trunkH, 8);
  tg.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y + trunkH / 2, z));
  collector.trunks.push(tg);

  const tierBases = [1.2, 1.0, 0.78, 0.55];
  const tierHeights = [1.25, 1.15, 1.05, 0.95];

  for (let t = 0; t < 4; t++) {
    const colIdx = (t + colorVariation) % 4;
    const cg = new THREE.ConeGeometry(tierBases[t] * scale, tierHeights[t] * scale, 10);
    cg.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y + (1.2 + t * 0.72) * scale, z));
    collector.coniferTiers[colIdx].push(cg);
  }
};

const collectDeciduousGeometries = (
  collector: TreeBatchCollector,
  x: number,
  y: number,
  z: number,
  scale = 1,
  colorVariation = 0,
) => {
  const trunkH = 2.0 * scale;
  const tg = new THREE.CylinderGeometry(0.14 * scale, 0.28 * scale, trunkH, 8);
  tg.applyMatrix4(new THREE.Matrix4().makeTranslation(x, y + trunkH / 2, z));
  collector.trunks.push(tg);

  const colIdx = colorVariation % 4;
  const blobs: [number, number, number, number][] = [
    [0, 2.5, 0, 1.25],
    [-0.75, 2.1, 0.3, 0.9],
    [0.7, 2.15, -0.25, 0.85],
    [0.2, 3.1, 0.15, 0.75],
    [-0.25, 1.9, -0.6, 0.72],
  ];

  for (const [bx, by, bz, br] of blobs) {
    const bg = new THREE.SphereGeometry(br * scale, 10, 8);
    const m = new THREE.Matrix4();
    m.makeScale(1, 0.84, 1);
    const m2 = new THREE.Matrix4().makeTranslation(x + bx * scale, y + by * scale, z + bz * scale);
    m2.multiply(m);
    bg.applyMatrix4(m2);
    collector.deciduousBlobs[colIdx].push(bg);
  }
};

const buildTreeBatchMeshes = (collector: TreeBatchCollector, parent: THREE.Object3D) => {
  if (collector.trunks.length > 0) {
    const trunkMesh = new THREE.Mesh(mergeSimpleGeometries(collector.trunks), treeTrunkMat);
    trunkMesh.castShadow = false;
    trunkMesh.receiveShadow = false;
    trunkMesh.matrixAutoUpdate = false;
    parent.add(trunkMesh);
  }

  const pineGreens = [0x224925, 0x2b542c, 0x1d3d20, 0x345e35];
  for (let c = 0; c < 4; c++) {
    if (collector.coniferTiers[c].length > 0) {
      const tierMesh = new THREE.Mesh(
        mergeSimpleGeometries(collector.coniferTiers[c]),
        new THREE.MeshStandardMaterial({
          color: pineGreens[c],
          roughness: 0.82,
          flatShading: false,
        }),
      );
      tierMesh.castShadow = false;
      tierMesh.receiveShadow = false;
      tierMesh.matrixAutoUpdate = false;
      parent.add(tierMesh);
    }
  }

  const leafGreens = [0x4d8234, 0x5e983e, 0x3e7029, 0x6ca546];
  for (let c = 0; c < 4; c++) {
    if (collector.deciduousBlobs[c].length > 0) {
      const blobMesh = new THREE.Mesh(
        mergeSimpleGeometries(collector.deciduousBlobs[c]),
        new THREE.MeshStandardMaterial({
          color: leafGreens[c],
          roughness: 0.85,
          flatShading: false,
        }),
      );
      blobMesh.castShadow = false;
      blobMesh.receiveShadow = false;
      blobMesh.matrixAutoUpdate = false;
      parent.add(blobMesh);
    }
  }
};

/**
 * Dense woodland belts along the scenic bluffs and perimeter.
 * Merged into 9 batched draw calls (1 trunk mesh, 4 conifer tiers, 4 deciduous blobs).
 */
export const plantCivForest = (
  world: THREE.Object3D,
  rim: [number, number][],
) => {
  const group = new THREE.Group();
  group.name = "civ-forest";
  world.add(group);

  const collector = createTreeBatchCollector();

  let count = 0;
  for (let i = 0; i < rim.length; i++) {
    const [x0, z0] = rim[i];
    const [x1, z1] = rim[(i + 1) % rim.length];
    const len = Math.hypot(x1 - x0, z1 - z0);
    const steps = Math.max(6, Math.floor(len / 4.5));
    const dx = (x1 - x0) / len;
    const dz = (z1 - z0) / len;
    const nx = dz;
    const nz = -dx;

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const x = x0 + (x1 - x0) * t;
      const z = z0 + (z1 - z0) * t;
      const offset = 3.5 + Math.abs(Math.sin(count * 1.7)) * 3.5;
      const px = x + nx * offset;
      const pz = z + nz * offset;
      const scale = 1.15 + (count % 4) * 0.14;

      if (count % 2 === 0) {
        collectConiferGeometries(collector, px, 0, pz, scale, count);
      } else {
        collectDeciduousGeometries(collector, px, 0, pz, scale, count);
      }
      count++;
    }
  }

  // Scenic natural groves in non-combat pockets
  const groves: [number, number, number, number][] = [
    [28, 18, 1.25, 0],
    [32, -16, 1.15, 1],
    [-48, 20, 1.35, 0],
    [-54, -18, 1.2, 1],
    [36, 8, 1.05, 0],
    [-60, 6, 1.2, 1],
    [26, -20, 1.1, 0],
    [-38, 24, 1.25, 1],
    [40, -10, 1.0, 0],
    [-64, -10, 1.1, 1],
    [-12, 22, 1.2, 0],
    [-12, -22, 1.2, 1],
    [14, 24, 1.15, 0],
    [14, -24, 1.15, 1],
  ];

  groves.forEach(([x, z, s, k], i) => {
    const kind = (i + k) % 4;
    if (kind % 2 === 0) {
      collectConiferGeometries(collector, x, 0, z, s, kind);
    } else {
      collectDeciduousGeometries(collector, x, 0, z, s, kind);
    }
  });

  buildTreeBatchMeshes(collector, group);
};

/**
 * Natural rock clusters and Civ-6 reference hedge garden.
 * Merged into 2 draw calls (rocks and bushes).
 */
export const scatterCivDetails = (world: THREE.Object3D) => {
  const rockMap = makeRockMap();
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockMap,
    color: 0x8a8476,
    roughness: 0.94,
    flatShading: false,
  });

  const bushMat = new THREE.MeshStandardMaterial({
    color: 0x487a32,
    roughness: 0.88,
    flatShading: false,
  });

  // Rock clusters & flower bushes
  const spots: [number, number][] = [
    [22, 14],
    [30, -12],
    [-42, 16],
    [-48, -14],
    [18, -18],
    [-34, 20],
    [34, 12],
    [-56, 10],
    [-18, -16],
    [2, 18],
    [-2, -18],
  ];

  const bushGeoms: THREE.BufferGeometry[] = [];
  const rockGeoms: THREE.BufferGeometry[] = [];

  for (const [x, z] of spots) {
    // Clumpy bush
    const bg = new THREE.SphereGeometry(0.75, 10, 8);
    const bm = new THREE.Matrix4();
    bm.makeScale(1.35, 0.65, 1.2);
    const bPos = new THREE.Matrix4().makeTranslation(x, 0.38, z);
    bPos.multiply(bm);
    bg.applyMatrix4(bPos);
    bushGeoms.push(bg);

    // Natural multi-boulder rock cluster
    const r1 = new THREE.SphereGeometry(0.55, 8, 6);
    const rm1 = new THREE.Matrix4();
    rm1.makeScale(1.3, 0.7, 1.1);
    const rPos1 = new THREE.Matrix4().makeTranslation(x + 1.2, 0.28, z - 0.4);
    rPos1.multiply(rm1);
    r1.applyMatrix4(rPos1);
    rockGeoms.push(r1);

    const r2 = new THREE.SphereGeometry(0.38, 8, 6);
    const rm2 = new THREE.Matrix4();
    rm2.makeScale(1.1, 0.6, 0.9);
    const rPos2 = new THREE.Matrix4().makeTranslation(x + 1.8, 0.2, z + 0.2);
    rPos2.multiply(rm2);
    r2.applyMatrix4(rPos2);
    rockGeoms.push(r2);
  }

  const mergedBush = new THREE.Mesh(mergeSimpleGeometries(bushGeoms), bushMat);
  mergedBush.castShadow = false;
  mergedBush.receiveShadow = true;
  mergedBush.matrixAutoUpdate = false;
  world.add(mergedBush);

  const mergedRock = new THREE.Mesh(mergeSimpleGeometries(rockGeoms), rockMat);
  mergedRock.castShadow = false;
  mergedRock.receiveShadow = true;
  mergedRock.matrixAutoUpdate = false;
  world.add(mergedRock);

  // The Norway screenshot signature feature:
  // Formal circular hedge garden with central stone fountain basin in the neutral midfield meadow!
  buildCivGardenRing(world, -10, -13, 3.4);
};

/** Soft natural green-tinted atmospheric mist along distant rim. */
export const addCivHaze = (world: THREE.Object3D, rim: [number, number][]) => {
  const mat = new THREE.MeshStandardMaterial({
    color: 0xc4d8be,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    roughness: 1,
  });

  rim.forEach(([x, z], i) => {
    if (i % 2 !== 0) return;
    const cloud = new THREE.Mesh(new THREE.SphereGeometry(6.2, 10, 8), mat);
    cloud.position.set(x * 1.12, 2.5, z * 1.12);
    cloud.scale.set(1.7, 0.42, 1.2);
    world.add(cloud);
  });
};

/**
 * Neutral mineral rock texture map with subtle stratified sediment lines.
 * Uses a white/light-gray base so vertex colors (alpine snow, warm slate, granite)
 * are vibrantly preserved under directional lighting.
 */
let cachedCivMountainRockMap: THREE.Texture | null = null;
export const makeCivMountainRockMap = () => {
  if (cachedCivMountainRockMap) return cachedCivMountainRockMap;
  cachedCivMountainRockMap = canvasTex((ctx, size) => {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, size, size);

    // Diagonal stratified rock fissures (natural geological fault angles)
    for (let i = 0; i < 35; i++) {
      const y0 = Math.random() * size;
      const slope = (Math.random() - 0.5) * 0.35;
      const val = 175 + Math.floor(Math.random() * 55);
      ctx.strokeStyle = `rgba(${val},${val - 6},${val - 14},0.26)`;
      ctx.lineWidth = 1.5 + Math.random() * 4;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      ctx.lineTo(size, y0 + slope * size);
      ctx.stroke();
    }

    // Micro-rock speckle and grain
    for (let i = 0; i < 7000; i++) {
      const s = 140 + Math.floor(Math.random() * 70);
      ctx.fillStyle = `rgba(${s},${s - 5},${s - 12},0.22)`;
      ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
    }
  }, 256, 8);
  return cachedCivMountainRockMap;
};

/**
 * Civ-6 style faceted alpine mountain peak geometry with stratified rock and snow-dusted crests.
 */
export const createCivMountainPeakGeometry = (
  radius: number,
  height: number,
  segments = 8,
  seed = 0,
  snowLine = 0.72,
): THREE.BufferGeometry => {
  const heightSegments = 6;
  const geom = new THREE.ConeGeometry(radius, height, segments, heightSegments);
  const pos = geom.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);

  const colSnow = new THREE.Color(0xf6f9fc); // brilliant alpine snow
  const colFrost = new THREE.Color(0xd0dce4); // ice/frost transition
  const colHighRock = new THREE.Color(0x8e8677); // sunlit warm granite
  const colMidRock = new THREE.Color(0x6a6254); // stratified slate bedrock
  const colBaseMoss = new THREE.Color(0x3e4732); // foothill moss & earth

  const halfH = height / 2;

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Normalized height from 0 (base) to 1 (summit)
    const h = (y + halfH) / height;
    const angle = Math.atan2(z, x);

    // Perturb vertices (except exact apex and bottom ground ring)
    if (h > 0.05 && h < 0.98) {
      // Angular ridges for sharp geological arêtes
      const ridgeNoise =
        Math.sin(angle * 3 + seed * 1.7) * 0.24 +
        Math.cos(angle * 5 + seed * 2.3) * 0.14 +
        Math.sin(angle * 7 + seed * 0.8) * 0.08;
      const verticalBudge = Math.sin(h * Math.PI) * 0.16;
      const flare = Math.pow(Math.max(0, 1 - h), 2.2) * 0.38; // base skirt flare
      const rMult = 1 + ridgeNoise + verticalBudge + flare;

      pos.setX(i, x * rMult);
      pos.setZ(i, z * rMult);

      // Height variation along ridges
      const yBudge = Math.sin(angle * 4 + seed * 3.1) * (1 - h) * height * 0.10;
      pos.setY(i, y + yBudge);
    } else if (h <= 0.05) {
      // Anchor base to ground
      pos.setY(i, -halfH);
    }

    // Vertex color computation
    const snowJitter =
      Math.sin(angle * 4 + seed * 1.5) * 0.07 +
      Math.cos(angle * 7) * 0.04;
    const effSnow = snowLine + snowJitter;

    let c: THREE.Color;
    if (h >= effSnow) {
      const t = Math.min(1, (h - effSnow) / (1 - effSnow + 0.001));
      c = colFrost.clone().lerp(colSnow, t);
    } else if (h >= effSnow - 0.10) {
      const t = (h - (effSnow - 0.10)) / 0.10;
      c = colHighRock.clone().lerp(colFrost, t);
    } else if (h >= 0.22) {
      const t = (h - 0.22) / Math.max(0.01, effSnow - 0.10 - 0.22);
      c = colMidRock.clone().lerp(colHighRock, t);
    } else {
      const t = h / 0.22;
      c = colBaseMoss.clone().lerp(colMidRock, t);
    }

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }

  geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  return geom;
};

/**
 * Civ-6 style faceted alpine mountain peak mesh (individual).
 */
export const createCivMountainPeak = (
  radius: number,
  height: number,
  segments = 8,
  seed = 0,
  snowLine = 0.72,
): THREE.Mesh => {
  const geom = createCivMountainPeakGeometry(radius, height, segments, seed, snowLine);
  const rockMap = makeCivMountainRockMap();
  const mat = new THREE.MeshStandardMaterial({
    map: rockMap,
    roughness: 0.90,
    metalness: 0.04,
    vertexColors: true,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.position.y = height / 2 - 0.2;
  return mesh;
};

/**
 * Civ-6 style mountain massif group containing a main peak, flanking shoulders,
 * rock crags, and lower evergreen conifers nestled on its slopes.
 */
export const createCivMountainMassif = (
  x: number,
  z: number,
  radius: number,
  height: number,
  seed = 0,
  snowLine = 0.70,
): THREE.Group => {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = (seed * 1.43) % (Math.PI * 2);

  // 1. Primary high peak
  const main = createCivMountainPeak(radius, height, 8, seed, snowLine);
  group.add(main);

  // 2. Secondary shoulder peak
  const subR = radius * 0.72;
  const subH = height * 0.74;
  const subAngle = (seed * 2.1) % (Math.PI * 2);
  const subDist = radius * 0.58;
  const subX = Math.cos(subAngle) * subDist;
  const subZ = Math.sin(subAngle) * subDist;
  const subPeak = createCivMountainPeak(
    subR,
    subH,
    7,
    seed + 13,
    Math.min(0.88, snowLine + 0.10),
  );
  subPeak.position.x = subX;
  subPeak.position.z = subZ;
  group.add(subPeak);

  // 3. Lower rock spur / crag
  const cragR = radius * 0.52;
  const cragH = height * 0.46;
  const cragAngle = subAngle + 2.2;
  const cragDist = radius * 0.72;
  const cragX = Math.cos(cragAngle) * cragDist;
  const cragZ = Math.sin(cragAngle) * cragDist;
  const cragPeak = createCivMountainPeak(
    cragR,
    cragH,
    7,
    seed + 29,
    0.94,
  );
  cragPeak.position.x = cragX;
  cragPeak.position.z = cragZ;
  group.add(cragPeak);

  // 4. Conifer trees along foothills
  const treeCount = 3 + (seed % 3);
  for (let t = 0; t < treeCount; t++) {
    const tAngle = cragAngle + 1.2 + t * 0.9;
    const tDist = radius * (0.85 + (t % 3) * 0.15);
    const tx = Math.cos(tAngle) * tDist;
    const tz = Math.sin(tAngle) * tDist;
    addCivConifer(group, tx, tz, 1.1 + (t % 3) * 0.2, (seed + t) % 4);
  }

  return group;
};

/**
 * Majestic Civilization-VI style mountain ranges encircling the entire battleground
 * behind the perimeter walls and forest belts on ALL FOUR SIDES.
 *
 * Performance-optimized:
 * All 44 massifs (132 peaks) merged into 1 single BufferGeometry draw call.
 * Mountain conifer trees merged into 5 batched foliage/trunk meshes.
 * Zero duplicate textures or canvas re-creations.
 */
export const layCivMountains = (
  world: THREE.Object3D,
  _bounds = { minX: -84, maxX: 36, minZ: -38, maxZ: 38 },
) => {
  const group = new THREE.Group();
  group.name = "civ-mountains";
  world.add(group);

  // Specifications: [x, z, radius, height, seed, snowLine]
  const massifs: [number, number, number, number, number, number][] = [
    // === 1. NORTH RANGE (Behind North wall & North trees: z <= -52, wall at z = -38) ===
    // Front Ridge (heights 22-26, radius 13-14, center z ~ -65 to -67, clearance >= 14 units)
    [-90, -66, 13, 23, 1, 0.72],
    [-70, -65, 13, 24, 2, 0.70],
    [-50, -67, 14, 26, 3, 0.68],
    [-30, -65, 13, 24, 4, 0.70],
    [-10, -67, 14, 25, 5, 0.69],
    [10, -65, 13, 24, 6, 0.71],
    [30, -66, 13, 22, 7, 0.74],

    // Back Ridge (Towering snow peaks: heights 32-38, radius 18-22, center z ~ -86 to -91)
    [-100, -86, 19, 33, 10, 0.60],
    [-80, -90, 20, 36, 11, 0.58],
    [-60, -86, 21, 37, 12, 0.56],
    [-40, -91, 22, 38, 13, 0.54],
    [-20, -87, 21, 36, 14, 0.56],
    [0, -90, 20, 35, 15, 0.58],
    [20, -86, 19, 33, 16, 0.62],
    [40, -89, 18, 30, 17, 0.64],

    // === 2. SOUTH RANGE (Behind South wall & South trees: z >= +55, wall at z = +38) ===
    // Front Ridge (heights 14-18, radius 12-13, center z ~ +70 to +72, clearance >= 19 units)
    [-90, 70, 12, 16, 20, 0.78],
    [-70, 69, 12, 17, 21, 0.76],
    [-50, 71, 13, 18, 22, 0.75],
    [-30, 69, 12, 17, 23, 0.76],
    [-10, 71, 13, 18, 24, 0.75],
    [10, 69, 12, 17, 25, 0.77],
    [30, 70, 12, 16, 26, 0.78],

    // Back Ridge (Snow peaks: heights 22-28, radius 16-19, center z ~ +90 to +95)
    [-100, 90, 17, 24, 27, 0.70],
    [-80, 94, 18, 26, 28, 0.68],
    [-60, 90, 19, 27, 29, 0.67],
    [-40, 95, 19, 28, 30, 0.66],
    [-20, 91, 18, 26, 31, 0.68],
    [0, 94, 18, 25, 32, 0.69],
    [20, 90, 17, 23, 33, 0.72],
    [40, 93, 16, 22, 34, 0.74],

    // === 3. WEST RANGE (Behind Ruby Palace & West wall: x <= -98, wall at x = -84) ===
    // Front Ridge (heights 22-26, radius 13-14, center x ~ -112 to -114, clearance >= 15 units)
    [-112, -32, 13, 23, 40, 0.71],
    [-114, -12, 14, 25, 41, 0.69],
    [-112, 8, 14, 24, 42, 0.70],
    [-114, 28, 13, 22, 43, 0.73],

    // Back Ridge (Colossal peaks behind Ruby: heights 33-38, radius 19-22, center x ~ -134 to -138)
    [-134, -36, 20, 34, 45, 0.58],
    [-138, -12, 22, 37, 46, 0.55],
    [-134, 12, 21, 35, 47, 0.57],
    [-138, 36, 19, 32, 48, 0.60],

    // === 4. EAST RANGE (Behind Player Castle & East wall: x >= +50, wall at x = +36) ===
    // Front Ridge (heights 20-23, radius 13-14, center x ~ +64 to +66, clearance >= 15 units)
    [64, -32, 13, 21, 50, 0.74],
    [66, -12, 14, 23, 51, 0.72],
    [64, 8, 13, 22, 52, 0.73],
    [66, 28, 13, 20, 53, 0.76],

    // Back Ridge (Snow peaks: heights 27-32, radius 17-19, center x ~ +84 to +88)
    [84, -36, 18, 29, 55, 0.65],
    [88, -12, 19, 32, 56, 0.62],
    [84, 12, 18, 30, 57, 0.64],
    [88, 36, 17, 27, 58, 0.67],

    // === 5. FOUR CORNER ALPINE JUNCTIONS ===
    // North-West
    [-126, -72, 22, 36, 60, 0.54],
    [-140, -86, 24, 39, 61, 0.50],

    // North-East
    [75, -72, 19, 31, 62, 0.63],
    [86, -86, 20, 33, 63, 0.60],

    // South-West
    [-132, 78, 18, 26, 64, 0.66],
    [-145, 92, 20, 30, 65, 0.63],

    // South-East
    [80, 78, 16, 23, 66, 0.70],
    [92, 92, 17, 26, 67, 0.67],
  ];

  const mountainGeoms: THREE.BufferGeometry[] = [];
  const treeCollector = createTreeBatchCollector();

  for (const [x, z, radius, height, seed, snowLine] of massifs) {
    const rotY = (seed * 1.43) % (Math.PI * 2);

    // 1. Primary high peak
    const mainGeom = createCivMountainPeakGeometry(radius, height, 8, seed, snowLine);
    mainGeom.applyMatrix4(new THREE.Matrix4().makeTranslation(0, height / 2 - 0.2, 0));
    mainGeom.applyMatrix4(new THREE.Matrix4().makeRotationY(rotY));
    mainGeom.applyMatrix4(new THREE.Matrix4().makeTranslation(x, 0, z));
    mountainGeoms.push(mainGeom);

    // 2. Secondary shoulder peak
    const subR = radius * 0.72;
    const subH = height * 0.74;
    const subAngle = (seed * 2.1) % (Math.PI * 2);
    const subDist = radius * 0.58;
    const subX = Math.cos(subAngle) * subDist;
    const subZ = Math.sin(subAngle) * subDist;
    const subGeom = createCivMountainPeakGeometry(
      subR,
      subH,
      7,
      seed + 13,
      Math.min(0.88, snowLine + 0.10),
    );
    subGeom.applyMatrix4(new THREE.Matrix4().makeTranslation(subX, subH / 2 - 0.2, subZ));
    subGeom.applyMatrix4(new THREE.Matrix4().makeRotationY(rotY));
    subGeom.applyMatrix4(new THREE.Matrix4().makeTranslation(x, 0, z));
    mountainGeoms.push(subGeom);

    // 3. Lower rock spur / crag
    const cragR = radius * 0.52;
    const cragH = height * 0.46;
    const cragAngle = subAngle + 2.2;
    const cragDist = radius * 0.72;
    const cragX = Math.cos(cragAngle) * cragDist;
    const cragZ = Math.sin(cragAngle) * cragDist;
    const cragGeom = createCivMountainPeakGeometry(
      cragR,
      cragH,
      7,
      seed + 29,
      0.94,
    );
    cragGeom.applyMatrix4(new THREE.Matrix4().makeTranslation(cragX, cragH / 2 - 0.2, cragZ));
    cragGeom.applyMatrix4(new THREE.Matrix4().makeRotationY(rotY));
    cragGeom.applyMatrix4(new THREE.Matrix4().makeTranslation(x, 0, z));
    mountainGeoms.push(cragGeom);

    // 4. Conifer trees along foothills
    const treeCount = 3 + (seed % 3);
    for (let t = 0; t < treeCount; t++) {
      const tAngle = cragAngle + 1.2 + t * 0.9;
      const tDist = radius * (0.85 + (t % 3) * 0.15);
      const lx = Math.cos(tAngle) * tDist;
      const lz = Math.sin(tAngle) * tDist;
      const treePos = new THREE.Vector3(lx, 0, lz).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
      collectConiferGeometries(
        treeCollector,
        x + treePos.x,
        0,
        z + treePos.z,
        1.1 + (t % 3) * 0.2,
        (seed + t) % 4,
      );
    }
  }

  // 1 single merged mesh for all 132 mountain peaks!
  const mergedMountainGeom = mergeSimpleGeometries(mountainGeoms);
  const mountainMat = new THREE.MeshStandardMaterial({
    map: makeCivMountainRockMap(),
    roughness: 0.90,
    metalness: 0.04,
    vertexColors: true,
    flatShading: true,
  });
  const mountainMesh = new THREE.Mesh(mergedMountainGeom, mountainMat);
  mountainMesh.castShadow = false;
  mountainMesh.receiveShadow = false;
  mountainMesh.matrixAutoUpdate = false;
  group.add(mountainMesh);

  // Batched mountain conifer trees
  buildTreeBatchMeshes(treeCollector, group);

  return group;
};

/**
 * Cheap drifting fog bank that fills everything outside the battlefield walls
 * (replaces the mountain ranges). Two stacked layers, each a single flat mesh
 * with the playable rectangle cut out, so the arena costs nothing to draw.
 */
export const addCivFogBank = (
  world: THREE.Object3D,
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
  createMaterial: BattleMaterials["fog"],
  color = 0xc8d7c2,
) => {
  const { minX, maxX, minZ, maxZ } = bounds;
  const outer = 190;
  const shape = new THREE.Shape();
  shape.moveTo(minX - outer, -(minZ - outer));
  shape.lineTo(maxX + outer, -(minZ - outer));
  shape.lineTo(maxX + outer, -(maxZ + outer));
  shape.lineTo(minX - outer, -(maxZ + outer));
  shape.closePath();
  const hole = new THREE.Path();
  hole.moveTo(minX, -minZ);
  hole.lineTo(maxX, -minZ);
  hole.lineTo(maxX, -maxZ);
  hole.lineTo(minX, -maxZ);
  hole.closePath();
  shape.holes.push(hole);
  const geometry = new THREE.ShapeGeometry(shape);

  const layers: ReturnType<BattleMaterials["fog"]>[] = [];
  const group = new THREE.Group();
  group.name = "civ-fog-bank";
  (
    [
      [1.6, 0.92, 0.0],
      [6.5, 0.6, 7.3],
    ] as const
  ).forEach(([y, density, seed], i) => {
    const layer = createMaterial(bounds, color, density, seed);
    const mesh = new THREE.Mesh(geometry, layer.material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = y;
    mesh.renderOrder = 2 + i;
    mesh.raycast = () => {};
    group.add(mesh);
    layers.push(layer);
  });
  world.add(group);
  return {
    group,
    update: (time: number) => {
      layers.forEach((layer) => layer.update(time));
    },
    dispose: () => {
      geometry.dispose();
      layers.forEach((layer) => layer.material.dispose());
    },
  };
};
