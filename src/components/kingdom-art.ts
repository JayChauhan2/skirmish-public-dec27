import {frontierKeep, guildHouses, watchCrown} from "./sea-courts"
import * as THREE from "three";
import { loadMapModel } from './map-model'
import { RIVER_BRIDGES } from "../../server/hex-board";
import { getSurfaceMat, waveStandard, type CivBuildingPalette } from "./civ-buildings";
import { districtLayout, type KingdomRoad, type KingdomSite } from "./kingdom-roads";

type CourtSignal = "truce" | "alarm" | "watch" | "defiance";
export function keepSignal(held: boolean, troops: number, truce: boolean, anger = 0): CourtSignal {
  if (!held) return "watch";
  return truce ? "truce" : troops <= 2 ? "alarm" : anger >= .12 ? "defiance" : "watch";
}

type Owner = "player" | "ruby";
type Landmark = "home" | "outpost";
const base = `${import.meta.env.BASE_URL}models/kingdom/`;
const colors = { player: 0x3b73b1, ruby: 0xa63142 };
export const rubyMasonry = {
  foundation: 0x8b8070, wall: 0xb1a48b, trim: 0xd1bd9e, timber: 0x4b3031,
  roof: 0x8d3945, window: 0xe7bd7d, door: 0x493436, flag: 0xa63142, accent: 0xd9b166,
} satisfies CivBuildingPalette;

export function buildRegionalKeep(group: THREE.Group, index: number) {
  group.add(frontierKeep(index))
}

async function map(path: string, color = true) {
  const url = base + path + ".webp";
  // Decode off the render thread and orient the bitmap before the first GPU upload.
  const bitmap = typeof createImageBitmap === "function"
    ? await new THREE.ImageBitmapLoader().setOptions({ imageOrientation: "flipY" }).loadAsync(url).catch(() => null)
    : null;
  const texture = bitmap ? new THREE.Texture(bitmap) : await new THREE.TextureLoader().loadAsync(url);
  if (bitmap) {
    texture.flipY = false;
    texture.needsUpdate = true;
    texture.addEventListener("dispose", () => bitmap.close());
  }
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  if (color) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export const LANDMARK_SHADOW_LAYER = 1;

export async function loadKingdomArt({ bridge: includeBridge = true, battleShadows = false } = {}) {
  const [cottage, distantCottage, tower, bridge, turf, turfNormal, track, trackNormal, rockNormal, bark, boulder, shadows] = await Promise.all([
    loadMapModel("models/kingdom/cottage.glb"), loadMapModel("models/kingdom/cottage-distance.glb"),
    loadMapModel("models/kingdom/watchtower.glb"), includeBridge ? loadMapModel("models/kingdom/bridge.glb") : { scene: new THREE.Group() },
    map("turf"), map("turf-normal", false), map("track"), map("track-normal", false), map("boulder-normal", false), map("bark"), map("boulder"),
    battleShadows ? loadMapModel("models/kingdom/landmark-shadows.glb").catch(() => null) : null,
  ]);
  const sources = { cottage: cottage.scene, tower: tower.scene, bridge: bridge.scene };
  // The shadow camera sees both layers. Preserve the detailed meshes for picking and color.
  const casters = new Map<string, THREE.Mesh>();
  for (const name of ["tower", "cottage"] as const) {
    const caster = shadows?.scene.getObjectByName(name === "tower" ? "watchtower" : name);
    if (!(caster instanceof THREE.Mesh)) continue;
    caster.geometry.computeVertexNormals();
    caster.layers.set(LANDMARK_SHADOW_LAYER);
    caster.castShadow = true;
    caster.userData.riverArt = caster.userData.kingdomTemplate = true;
    casters.set(name, caster);
  }
  const clonedSurfaces = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  const cloth: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>[] = [];
  const surfaces = Object.fromEntries((["player", "ruby"] as const).map(owner => [owner, new THREE.MeshStandardMaterial({
    color: colors[owner], roughness: .91, side: THREE.DoubleSide,
  })])) as Record<Owner, THREE.MeshStandardMaterial>;
  const pole = new THREE.MeshStandardMaterial({ color: 0x544336, roughness: .94 });

  const instance = (name: keyof typeof sources) => {
    const result = sources[name].clone();
    result.name = "Kingdom " + name;
    result.userData.riverArt = true;
    const caster = casters.get(name);
    result.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      // Bridges own their resources. Capturable landmarks share immutable meshes
      // and one shadow shader per surface until the battle art is disposed.
      if (name === "bridge") {
        node.geometry = node.geometry.clone();
        node.material = node.material.clone();
      } else {
        node.userData.kingdomTemplate = true;
      }
      node.userData.riverArt = true;
      node.castShadow = !caster && name !== "bridge";
      node.receiveShadow = true;
    });
    if (caster) result.add(caster.clone());
    return result;
  };

  function banner(parent: THREE.Object3D, owner: Owner, x: number, y: number, z: number, size: number, rivalFill?: string, standard = false) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(.028, .028, size * .86, 6), pole.clone());
    bar.rotation.z = Math.PI / 2;
    bar.position.set(x, y + size * .45, z);
    bar.raycast = () => {};
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(size * .68, size, 4, 5), surfaces[owner].clone());
    if (owner === "ruby" && rivalFill) flag.material.color.set(rivalFill);
    flag.position.set(x, y, z);
    flag.raycast = () => {};
    flag.receiveShadow = true;
    flag.userData.riverArt = bar.userData.riverArt = true;
    if (standard) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(.043, .08, y + size * .45, 6), bar.material);
      mast.position.set(x, (y + size * .45) / 2, z - .09);
      mast.userData.riverArt = true;
      mast.raycast = () => {};
      parent.add(mast);
      flag.userData.courtColor = flag.material.color.getHex();
    }
    parent.add(bar, flag);
    trackCloth(flag);
  }

  function trackCloth(flag: typeof cloth[number]) {
    if (cloth.includes(flag)) return;
    cloth.push(flag);
    flag.geometry.addEventListener("dispose", () => {
      const index = cloth.indexOf(flag);
      if (index !== -1) cloth.splice(index, 1);
    });
  }

  // Share one cut shell and one regional roof across all towers, including rebuilt sites.
  let shell: THREE.BufferGeometry | undefined;
  let shadowShell: THREE.BufferGeometry | undefined;
  const roofs = new Map<number, ReturnType<typeof watchCrown>>();
  function towerShell(geometry: THREE.BufferGeometry) {
    const cut = geometry.clone();
    const ids = cut.index!, pos = cut.attributes.position;
    const keep: number[] = [];
    for (let i = 0; i < ids.count; i += 3) {
      const a = ids.getX(i), b = ids.getX(i+1), c = ids.getX(i+2);
      if (Math.max(pos.getY(a), pos.getY(b), pos.getY(c)) < 5.64) keep.push(a,b,c);
    }
    cut.setIndex(keep);
    return cut;
  }

  function fitRoof(model: THREE.Group, realm: number) {
    if (!realm) return;
    const top = model.getObjectByName("Weathered_Watchtower");
    if (!(top instanceof THREE.Mesh) || !top.geometry.index) return;
    shell ??= towerShell(top.geometry);
    top.geometry = shell;
    // The old shadow proxy includes the pitched roof.
    const proxy = model.getObjectByName("watchtower");
    if (proxy instanceof THREE.Mesh && proxy.geometry.index && proxy.layers.isEnabled(LANDMARK_SHADOW_LAYER)) {
      shadowShell ??= towerShell(proxy.geometry);
      proxy.geometry = shadowShell;
    }
    let roof = roofs.get(realm);
    if (!roof) {
      roof = watchCrown(realm);
      roofs.set(realm, roof);
    }
    model.add(roof.clone());
  }

  function districtTower(realm: number) {
    const model = sources.tower.clone();
    fitRoof(model, realm);
    return model;
  }

  function dressLandmark(parent: THREE.Object3D, kind: Landmark, owner: Owner, rivalFill?: string, realm = 0) {
    parent.traverse(node => {
      if (node instanceof THREE.Mesh && !node.userData.hexFoundation && !node.userData.riverArt) {
        node.visible = false;
        node.userData.riverPickSurface = true;
        // Picks follow the moving parent. Each hidden piece keeps its local pose.
        node.updateMatrix();
        node.matrixAutoUpdate = false;
      }
    });
    const model = instance(kind === "home" ? "cottage" : "tower");
    const box = new THREE.Box3().setFromObject(model);
    const actual = box.getSize(new THREE.Vector3());
    const desired = kind === "home" ? 3.48 : 3.16;
    const footprint = Math.max(actual.x, actual.z);
    model.scale.set(desired / footprint, kind === "home" ? 1.05 : .82, desired / footprint);
    model.position.y = .10;
    if (kind === "outpost") fitRoof(model, realm);
    parent.add(model);
    dressArchitecture(parent);
    banner(model, owner, .37, kind === "home" ? 1.68 : 4.42, kind === "home" ? 1.30 : 1.49, kind === "home" ? .93 : 1.26, rivalFill);
  }

  function dressArchitecture(group: THREE.Object3D) {
    group.traverse(node => {
      if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
      if (node.name === "royal-standard") trackCloth(node);
      const source = node.material;
      if (source.userData.kingdomCoating) return;
      const kind = node.userData.hexFoundation ? "plinth" : source.userData.architectureSurface;
      if (kind !== "stone" && kind !== "shingle" && kind !== "plinth") return;
      let surface = clonedSurfaces.get(source);
      if (!surface) {
        surface = source.clone();
        surface.userData.kingdomCoating = true;
        surface.normalMap = rockNormal;
        surface.normalScale.setScalar(kind === "shingle" ? .44 : .88);
        surface.roughness = kind === "shingle" ? .86 : .92;
        if (kind === "plinth") {
          const ruby = source.color.getHex() === 0x63313f;
          surface.color.setHex(ruby ? 0x81705e : 0x837d6b);
          // Extruded foundations use world-space UVs. Keep paving visible at battle zoom.
          surface.map = getSurfaceMat(0xffffff, "stone", .24, .19).map;
        }
        surface.metalness = .02;
        clonedSurfaces.set(source, surface);
      }
      node.material = surface;
    });
  }

  const bridgeModel = (crossing: typeof RIVER_BRIDGES[number]) => {
    const model = instance("bridge");
    model.position.set(crossing.x, -.13, crossing.z);
    model.rotation.y = -crossing.angle;
    model.scale.set(crossing.span / 9.54, .80, crossing.width / 2.27);
    return model;
  };

  const windows = new Set<THREE.MeshStandardMaterial>();
  for (const model of [sources.cottage, sources.tower, distantCottage.scene]) {
    model.traverse(node => {
      if (node instanceof THREE.Mesh && node.material.name === "Amber behind iron") windows.add(node.material);
    });
  }

  function update(time: number, reducedMotion: boolean, night = 0, signal: CourtSignal = "watch") {
    for (const roof of roofs.values()) roof.material.emissiveIntensity = .53 + night * 3.6
    for (const pane of windows) pane.emissiveIntensity = 1 + night * 5;
    for (let i = cloth.length - 1; i >= 0; i--) {
      const flag = cloth[i];
      const defiant = flag.userData.courtColor !== undefined && signal === "defiance";
      if (flag.userData.courtColor !== undefined) {
        flag.userData.signal = signal;
        flag.material.color.setHex(signal === "truce" ? 0xeee3c1 : defiant ? 0xb41a14 : flag.userData.courtColor);
        flag.material.emissive.setHex(signal === "alarm" ? 0xff4e12 : 0);
        flag.material.emissiveIntensity = reducedMotion ? .26 : .26 + .14 * Math.sin(time * 4);
      }
      if (reducedMotion) continue;
      if (flag.name === "royal-standard") {
        waveStandard(flag.geometry, time + i);
        continue;
      }
      const position = flag.geometry.attributes.position;
      const height = flag.geometry.parameters.height;
      for (let j = 0; j < position.count; j++) {
        const drop = .5 - position.getY(j) / height;
        position.setZ(j, Math.sin(time * (defiant ? 4 : 2.6) + position.getX(j) * 6.4 - drop * 2.5 + i) * (defiant ? .19 : .11) * drop);
      }
      position.needsUpdate = true;
    }
  }

  return { districtTower, cottage: sources.cottage, distantCottage: distantCottage.scene, turf, turfNormal, track, trackNormal, rockNormal, bark, boulder, bridge: bridgeModel,
    dressLandmark, dressArchitecture, banner, update,
    dispose() {
      for (const source of [shadows?.scene, cottage.scene, distantCottage.scene, tower.scene, bridge.scene]) {
        if (!source) continue;
        const maps = new Set<THREE.Texture>();
        source.traverse(node => {
          if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
          node.geometry.dispose();
          for (const texture of [node.material.map, node.material.normalMap, node.material.emissiveMap]) {
            if (texture) maps.add(texture);
          }
          node.material.dispose();
        });
        for (const texture of maps) texture.dispose();
      }
      for (const texture of [turf, turfNormal, track, trackNormal, rockNormal, bark, boulder]) texture.dispose();
      for (const material of clonedSurfaces.values()) material.dispose();
      for (const material of Object.values(surfaces)) material.dispose();
      shell?.dispose();
      shadowShell?.dispose();
      for (const roof of roofs.values()) {
        roof.geometry.dispose();
        roof.material.dispose();
      }
      pole.dispose();
    },
  };
}

export type KingdomArt = Awaited<ReturnType<typeof loadKingdomArt>>;

export function buildKingdomFarms(
  group: THREE.Group, art: KingdomArt, plots: readonly KingdomSite[],
  heightAt: (x: number, z: number) => number, rng: () => number, realm = 1,
) {
  const transform = new THREE.Object3D();
  const color = new THREE.Color();
  const soil = new THREE.InstancedMesh(new THREE.BoxGeometry(4.45, .14, 3.6),
    new THREE.MeshStandardMaterial({ map: art.track, color: 0x988057, roughness: .96 }), plots.length);
  const crops = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.19, 0),
    new THREE.MeshStandardMaterial({ roughness: .96 }), plots.length * 48);
  const rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x79664b, roughness: .94 }), plots.length * 10);
  const snow = [3,5,8].includes(realm);
  const mineral = [4,12,14].includes(realm);
  const flooded = realm === 9 || realm === 13;
  if (snow) soil.material.color.setHex(0xbecbd4);
  if (mineral) soil.material.color.setHex(0x554943);
  if (flooded) soil.material.color.setHex(0x468785);
  const harvest: Record<number,number[]> = {
    2: [0xe99f38,0x98a455,0x998547], 6: [0xbca154,0xa5a762,0xb37d44],
    7: [0x82ac5a,0x6f8563,0xbcbc79], 9: [0x9ac64b,0x67a869,0xd2d65b],
    10: [0x939c6c,0xa8a5c2,0x678344], 11: [0xb97799,0xb596ca,0xf0d599],
    13: [0xede4cc,0xbdd4bf,0xf7f7e7],
  }
  for (let i = 0; i < plots.length; i++) {
    const { x, z } = plots[i], y = heightAt(x, z);
    transform.position.set(x, y, z);
    transform.rotation.set(0, 0, 0);
    transform.scale.setScalar(1);
    transform.updateMatrix();
    soil.setMatrixAt(i, transform.matrix);
    const grain = !snow && !mineral && !flooded && i % 3 === 0;
    const tint = snow ? 0xe7f3ff : mineral ? [0x443f3f,0x987369,0x716968][i%3]
      : (harvest[realm] ?? [0xd1ac52,0x97ac53,0x668942])[i%3];
    for (let j = 0; j < 48; j++) {
      transform.position.set(x + (j % 12 - 5.5) * .30, y + (grain ? .26 : .17), z + (Math.floor(j / 12) - 1.5) * .69 + .05 * Math.sin(j * 13));
      const size = .87 + rng() * .48;
      transform.rotation.y = j * 2.4;
      const height = snow ? .5 : mineral ? .8 + .92 * Math.sin(j * 19 + i)**2 : grain ? 1.55 : realm === 13 ? .52 : .87;
      transform.scale.set(size, size * height, size * (mineral || snow ? 1.64 : 1.16));
      transform.updateMatrix();
      crops.setMatrixAt(i * 48 + j, transform.matrix);
      crops.setColorAt(i * 48 + j, color.setHex(tint).multiplyScalar(.88 + rng() * .28));
    }
    transform.rotation.y = 0;
    for (let j = 0; j < 10; j++) {
      const post = j >= 4;
      const dx = post ? (Math.floor(j / 2) - 3) * 2.12 : 0;
      const dy = post ? .27 : j > 1 ? .51 : .29;
      transform.position.set(x + dx, y + dy, z + (j % 2 === 0 ? 1.82 : -1.82));
      if (post) transform.scale.set(.125, .79, .145);
      else transform.scale.set(4.5, .07, .095);
      transform.updateMatrix();
      rails.setMatrixAt(i * 10 + j, transform.matrix);
    }
  }
  for (const batch of [soil, crops, rails]) {
    batch.receiveShadow = true;
    batch.raycast = () => {};
    group.add(batch);
  }

  return [soil, crops, rails];
}

export function buildKingdomDistricts(
  parent: THREE.Object3D, art: KingdomArt, sites: readonly KingdomSite[],
  roads: readonly KingdomRoad[], heightAt: (x: number, z: number) => number, camera: THREE.Camera, realm = 1,
) {
  const group = new THREE.Group();
  group.name = "Kingdom districts";
  group.userData.fieldGround = true;
  let seed = 4311;
  const rng = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const { districts, plots, paths } = districtLayout(sites, roads, realm);
  const lots = districts.flatMap(district => district.lots);
  const matrix = new THREE.Matrix4(), transform = new THREE.Object3D();
  // One low-cost shadow silhouette per house, independent of the visible detail tier.
  const gable = new THREE.Shape();
  gable.moveTo(-1, 0);
  gable.lineTo(1, 0);
  gable.lineTo(1, 2);
  gable.lineTo(0, 3.16);
  gable.lineTo(-1, 2);
  const shadows = new THREE.InstancedMesh(
    new THREE.ExtrudeGeometry(gable, { depth: 2.9, bevelEnabled: false }).translate(0, 0, -1.45).rotateY(Math.PI / 2),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), lots.length);
  shadows.castShadow = true;
  shadows.raycast = () => {};
  group.add(shadows);
  let shadowIndex = 0;
  const cottageBounds = new THREE.Box3().setFromObject(art.cottage).expandByObject(art.distantCottage);
  const houses: THREE.Matrix4[] = [];
  const cottages = districts.flatMap(({ lots }) =>
    lots.map(({ x, z, scale, yaw, owner }, i) => {
      transform.position.set(x, heightAt(x, z) - .08, z);
      transform.rotation.y = yaw;
      transform.scale.set(scale * (i % 3 === 1 ? 1.13 : 1), scale, scale);
      transform.updateMatrix();
      shadows.setMatrixAt(shadowIndex++, transform.matrix);
      const tint = new THREE.Color(owner === "ruby" ? 0xf2d3bd : 0xd8e5fa).multiplyScalar(1.06 + (i % 4) * .19);
      const placement = transform.matrix.clone();
      if (realm >= 2 && owner === "ruby" && i % 3 !== 1) {
        houses.push(placement);
        return null;
      }
      return { placement, tint, bounds: cottageBounds.clone().applyMatrix4(placement), visible: false };
    })).filter(cottage => cottage !== null);
  const regional = houses.length ? guildHouses(group, realm, houses, new THREE.MeshStandardMaterial({
    vertexColors: true, normalMap: art.rockNormal, roughness: .92,
  })) : undefined;
  let detail = false;

  // Three keys instance shaders by mesh. Share each tier across the visible districts.
  function makeTier(source: THREE.Object3D, detailed: boolean) {
    const parts: { batch: THREE.InstancedMesh; local: THREE.Matrix4 }[] = [];
    source.updateMatrixWorld(true);
    source.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const batch = new THREE.InstancedMesh(node.geometry, node.material, lots.length);
      batch.receiveShadow = true;
      batch.raycast = () => {};
      batch.frustumCulled = false;
      batch.setColorAt(0, new THREE.Color());
      batch.visible = false;
      group.add(batch);
      parts.push({ batch, local: node.matrixWorld });
    });
    return () => {
      for (const { batch, local } of parts) {
        let count = 0;
        if (detail === detailed) {
          for (const { placement, tint, visible } of cottages) {
            if (!visible) continue;
            batch.setMatrixAt(count, matrix.multiplyMatrices(placement, local));
            batch.setColorAt(count++, tint);
          }
        }
        batch.count = count;
        batch.visible = count > 0;
        batch.instanceMatrix.needsUpdate = true;
        if (batch.instanceColor) batch.instanceColor.needsUpdate = true;
      }
    };
  }
  const updateDetail = makeTier(art.cottage, true);
  const updateDistant = makeTier(art.distantCottage, false);
  const frustum = new THREE.Frustum();
  const farms = buildKingdomFarms(group, art, plots, heightAt, rng, realm);

  const puff = document.createElement("canvas");
  puff.width = puff.height = 64;
  const ctx = puff.getContext("2d")!, gradient = ctx.createRadialGradient(29, 32, 0, 32, 32, 31);
  gradient.addColorStop(0, "rgba(221,226,215,.48)");
  gradient.addColorStop(.5, "rgba(219,223,216,.17)");
  gradient.addColorStop(1, "rgba(218,224,219,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const smokeTexture = new THREE.CanvasTexture(puff);
  smokeTexture.colorSpace = THREE.SRGBColorSpace;
  const smoking = lots.filter((_, i) => i % 5 === 2);
  const smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({ map: smokeTexture, transparent: true, opacity: .52, depthWrite: false }), smoking.length * 4);
  smoke.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  smoke.frustumCulled = false;
  smoke.raycast = () => {};
  smoke.count = 0;
  group.add(smoke);
  // One static batch for lantern light spilling across the actual doorways.
  // Depth testing keeps it behind houses. No per-house lights or shadow passes.
  const lanterns = new THREE.InstancedMesh(new THREE.PlaneGeometry().rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({map: smokeTexture, transparent: true, depthWrite: false,
      color: 0xff9c38, blending: THREE.AdditiveBlending, toneMapped: false}), paths.length);
  lanterns.name = "Lantern spill";
  lanterns.visible = false;
  lanterns.raycast = () => {};
  paths.forEach(({points: [door, lane]}, i) => {
    const x = door.x + (lane.x - door.x) * .28, z = door.z + (lane.z - door.z) * .28;
    transform.position.set(x, heightAt(x,z) + .14, z);
    transform.rotation.set(0, Math.atan2(lane.x-door.x, lane.z-door.z), 0);
    transform.scale.set(2.8, 1, 3.3 + i % 3 * .45);
    transform.updateMatrix();
    lanterns.setMatrixAt(i, transform.matrix);
  });
  group.add(lanterns);
  parent.add(group);
  let lastSmoke = -1;
  const smokeOrigin = smoking.map(({ x, z, scale, yaw }) => {
    const px = x - .3 * Math.sin(yaw), pz = z - .3 * Math.cos(yaw);
    return { x: px, y: heightAt(x,z) + 3.1 * scale, z: pz };
  });
  return {
    paths,
    sites: [...lots, ...plots],
    update(time: number, reducedMotion: boolean, night = 0) {
      lanterns.material.opacity = .86 * THREE.MathUtils.smoothstep(night, .18, .91);
      lanterns.visible = lanterns.material.opacity > 0;
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
      const close = (camera as THREE.OrthographicCamera).zoom > (detail ? .68 : .76);
      let changed = close !== detail;
      detail = close;
      for (const cottage of cottages) {
        const visible = frustum.intersectsBox(cottage.bounds);
        if (visible !== cottage.visible) {
          cottage.visible = visible;
          changed = true;
        }
      }
      if (changed) {
        updateDetail();
        updateDistant();
      }
      if (reducedMotion || time - lastSmoke < 1 / 24) return;
      lastSmoke = time;
      transform.quaternion.copy(camera.quaternion);
      let index = 0;
      for (const { x, y, z } of smokeOrigin) for (let j = 0; j < 4; j++) {
        const age = (time * .24 + j * .25 + Math.abs(x) * .031) % 1;
        transform.position.set(x + age * 1.7, y + age * 2.6, z - age * .75 + Math.sin(age * 6 + j) * .15);
        transform.scale.setScalar((.17 + age * .8) * (1 - THREE.MathUtils.smoothstep(age, .8, 1)));
        transform.updateMatrix();
        smoke.setMatrixAt(index++, transform.matrix);
      }
      smoke.count = index;
      smoke.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      group.removeFromParent();
      group.traverse(node => { if (node instanceof THREE.InstancedMesh) node.dispose(); });
      for (const batch of [...farms, shadows, smoke, lanterns]) {
        batch.geometry.dispose();
        batch.material.dispose();
      }
      regional?.geometry.dispose();
      regional?.material.dispose();
      smokeTexture.dispose();
    },
  };
}
