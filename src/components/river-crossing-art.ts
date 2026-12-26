import * as THREE from "three";
import { loadMapModel } from './map-model'
import type { RIVER_BRIDGES } from "../../server/hex-board";

type Faction = "player" | "ruby";
type Model = "Outpost" | "Bridge" | "Pikeman" | "Archer" | "Boot";

const factionColor = { player: 0x5f9bdc, ruby: 0xcc5159 };
const names: Model[] = ["Outpost", "Bridge", "Pikeman", "Archer", "Boot"];

function grip(model: THREE.Object3D, name: string, x: number, y: number, z: number) {
  const part = model.getObjectByName(name);
  if (!part) return;
  const pivot = new THREE.Group();
  pivot.position.set(x, y, z);
  model.add(pivot);
  pivot.add(part);
  part.position.sub(pivot.position);
  return pivot;
}

export function poseDuel(group: THREE.Group, progress: number, side: number, attacking: boolean) {
  const t = attacking ? progress : Math.max(0, (progress - .16) / .84);
  const weight = t >= 1 ? 0 : Math.sin(t * Math.PI);
  const { pikeGrip, shieldGrip, scoutLegs } = group.userData;
  group.rotation.z = (attacking ? .07 : -.11) * side * weight;
  group.position.y = .03;
  if (pikeGrip) {
    pikeGrip.rotation.x = (attacking ? 1.56 : .31) * weight;
    // Slide the shaft through the hand as it lowers into the short duel lane.
    pikeGrip.children[0].position.y = -.94 - (attacking ? .8 : .12) * weight;
  }
  if (shieldGrip) {
    shieldGrip.rotation.y = side * weight * (attacking ? .4 : .16);
    shieldGrip.position.y = .89 + weight * (attacking ? -.045 : .105);
  }
  if (scoutLegs) {
    for (let i = 0; i < scoutLegs.length; i++) scoutLegs[i].rotation.x = (i % 2 ? -.22 : .22) * weight;
  }
}

let templates: Promise<Map<Model, THREE.Object3D>> | undefined;

export async function loadRiverCrossingArt() {
  templates ??= loadMapModel("models/river-crossing.glb").then(({ scene }) =>
    new Map(names.map(name => {
      const model = scene.getObjectByName(name);
      if (!model) throw new Error(`Missing river-crossing model: ${name}`);
      return [name, model];
    })),
  ).catch(error => {
    templates = undefined;
    throw error;
  });

  const assets = await templates;
  const palette = new Map<THREE.Material, Partial<Record<Faction, THREE.MeshStandardMaterial>>>();
  const troopMaterials = new Map<THREE.MeshStandardMaterial, THREE.MeshStandardMaterial>();
  const rigParts = new Map<string, { geometry: THREE.BufferGeometry; material: THREE.MeshStandardMaterial }>();
  const archerSleeve = new THREE.MeshStandardMaterial({ color: 0x615445, roughness: .86 });
  let scoutLivery: THREE.MeshStandardMaterial | undefined;

  function livery(source: THREE.MeshStandardMaterial, owner: Faction) {
    let colors = palette.get(source);
    if (!colors) palette.set(source, colors = {});
    if (!colors[owner]) {
      colors[owner] = source.clone();
      colors[owner].color.setHex(factionColor[owner]);
      colors[owner].emissive.setHex(factionColor[owner]).multiplyScalar(.07);
    }
    return colors[owner];
  }

  function instance(name: Model, owner?: Faction, independent = false) {
    const root = assets.get(name)!.clone();
    root.userData.riverArt = name;
    root.traverse(node => {
      if (!(node instanceof THREE.Mesh) || !(node.material instanceof THREE.MeshStandardMaterial)) return;
      node.raycast = () => {};
      node.userData.riverArt = true;
      const source = node.material;
      const heraldry = owner && source.name === "Heraldry";
      if (independent) {
        node.geometry = node.geometry.clone();
        node.material = source.clone();
        if (heraldry) node.material.color.setHex(factionColor[owner]);
      } else if (owner && heraldry) {
        scoutLivery = source;
        node.userData.riverHeraldry = true;
        node.material = livery(source, owner);
      } else if (!independent && name !== "Boot") {
        let material = troopMaterials.get(source);
        if (!material) {
          material = source.clone();
          material.color.multiplyScalar(1.24);
          material.emissive.setRGB(.026, .027, .029);
          troopMaterials.set(source, material);
        }
        node.material = material;
      }
      node.castShadow = name !== "Boot" && source.name === "Historic";
      node.receiveShadow = independent;
    });
    return root;
  }

  return {
    sentry() {
      const guard = new THREE.Group();
      const soldier = instance("Pikeman", undefined, true);
      soldier.traverse(node => {
        if (node instanceof THREE.Mesh && node.material.name === "Heraldry") node.material.color.setHex(0xffffff);
      });
      guard.add(soldier);
      const boot = instance("Boot", undefined, true);
      for (const x of [-.12, .12]) {
        const leg = boot.clone();
        leg.position.set(x, .24, 0);
        guard.add(leg);
      }
      return guard;
    },
    bridge(bridge: typeof RIVER_BRIDGES[number]) {
      const model = instance("Bridge", undefined, true);
      model.scale.set(bridge.span / 8, 1, bridge.width / 2.1);
      model.position.set(bridge.x, 0, bridge.z);
      model.rotation.y = -bridge.angle;
      return model;
    },
    outpost(parent: THREE.Object3D, owner: Faction) {
      // Keep the current geometry as the pick and fit surface. The new silhouette is visual only.
      parent.traverse(node => {
        if (node instanceof THREE.Mesh && !node.userData.hexFoundation) {
          node.visible = false;
          node.userData.riverPickSurface = true;
        }
      });
      parent.add(instance("Outpost", owner, true));
    },
    scout(group: THREE.Group, troop: string, owner: Faction, legacyLivery?: number) {
      if (troop !== "pikeman" && troop !== "archer") return;
      // Preserve the legacy arm/bow rig and the leg pivots the march animator drives.
      const legs = group.userData.scoutLegs as THREE.Object3D[];
      for (const node of group.children) {
        if (legs.includes(node)) {
          node.add(instance("Boot"));
        } else if (node instanceof THREE.Mesh && node.material instanceof THREE.MeshStandardMaterial) {
          // Share rigid primitives only. Nested animation rigs toggle their own visibility.
          const geometry = node.geometry;
          if (!(geometry instanceof THREE.BoxGeometry || geometry instanceof THREE.CylinderGeometry ||
            geometry instanceof THREE.SphereGeometry)) continue;
          const material = node.material.color.getHex() === legacyLivery ? archerSleeve : node.material;
          const key = geometry.type + JSON.stringify(geometry.parameters) + material.color.getHexString();
          const part = rigParts.get(key);
          if (!part) rigParts.set(key, { geometry, material });
          else node.geometry = part.geometry;
          node.material = part?.material ?? material;
          node.userData.riverArt = true;
        }
      }
      const model = instance(troop === "archer" ? "Archer" : "Pikeman", owner);
      model.scale.set(1.17, troop === "archer" ? 1.05 : 1.09, 1.14);
      if (troop === "pikeman") {
        group.userData.pikeGrip = grip(model, "AshPike", .36, .94, .15);
        group.userData.shieldGrip = grip(model, "Heater", -.36, .89, .19);
      }
      group.add(model);
    },
    scoutOwner(group: THREE.Group, owner: Faction) {
      if (!scoutLivery) return;
      const color = livery(scoutLivery, owner);
      group.traverse(node => {
        if (node instanceof THREE.Mesh && node.userData.riverHeraldry) node.material = color;
      });
    },
    dispose() {
      for (const { geometry, material } of rigParts.values()) {
        geometry.dispose();
        if (material !== archerSleeve) material.dispose();
      }
      archerSleeve.dispose();
      palette.forEach(colors => Object.values(colors).forEach(material => material.dispose()));
      troopMaterials.forEach(material => material.dispose());
    },
  };
}

export type RiverCrossingArt = Awaited<ReturnType<typeof loadRiverCrossingArt>>;
