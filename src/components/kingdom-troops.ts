import * as THREE from "three";
import { loadMapModel } from './map-model'
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

type Owner = "player" | "ruby";
const livery = { player: 0x477baa, ruby: 0xad454d };

export async function loadKingdomTroops() {
  const [walker, horse] = await Promise.all([
    loadMapModel("models/kingdom/walker.glb"), loadMapModel("models/kingdom/horse.glb"),
  ]);
  const uniforms = new Map<Owner, THREE.MeshStandardMaterial>();
  const wood = new THREE.MeshStandardMaterial({ color: 0x7d5e42, roughness: .91 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x64625d, roughness: .67, metalness: .4 });
  const cartBody = new RoundedBoxGeometry(1.05, .20, 1.43, 1, .035);
  const beam = new THREE.BoxGeometry(.095, .10, 1.39);
  const rim = new THREE.TorusGeometry(.32, .045, 5, 11).rotateY(Math.PI / 2);
  const spoke = new THREE.BoxGeometry(.047, .62, .054);
  const wheelHub = new THREE.CylinderGeometry(.083, .083, .24, 8).rotateZ(Math.PI / 2);
  const cloth = (source: THREE.MeshStandardMaterial, owner: Owner) => {
    if (!uniforms.has(owner)) {
      const material = source.clone();
      material.color.setHex(livery[owner]);
      uniforms.set(owner, material);
    }
    return uniforms.get(owner)!;
  };

  function actor(asset: GLTF, parent: THREE.Group) {
    const rig = asset.scene.clone(true);
    rig.rotation.y = -Math.PI / 2;
    parent.add(rig);
    const mixer = new THREE.AnimationMixer(rig);
    const clip = asset.animations[0];
    if (clip) mixer.clipAction(clip).play();
    return { rig, mixer };
  }

  const gear = (geometry: THREE.BufferGeometry, material: THREE.Material) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    return mesh;
  };

  function dress(group: THREE.Group, troop: string, owner: Owner) {
    const mounted = troop === "lancer" || troop === "knight";
    if (!mounted && troop !== "scout" && troop !== "medic" && troop !== "catapult") return;
    if (troop === "catapult") {
      const chassis = gear(cartBody, wood);
      chassis.position.y = .40;
      for (const x of [-.46, .46]) {
        const support = gear(beam, metal);
        support.position.set(x, .42, 0);
        chassis.add(support);
        for (const z of [-.49,.44]) {
          const wheel = new THREE.Group();
          wheel.position.set(x * 1.32, -.05, z);
          wheel.add(gear(rim, metal), gear(wheelHub, wood));
          for (let i = 0; i < 4; i++) {
            const slat = gear(spoke, wood);
            slat.rotation.x = i * Math.PI / 4;
            wheel.add(slat);
          }
          chassis.add(wheel);
          (group.userData.siegeWheels ??= []).push(wheel);
        }
      }
      group.children[4].visible = false;
      group.add(chassis);
      return;
    }
    const { rig, mixer } = actor(walker, group);
    rig.scale.setScalar(mounted ? .82 : 1.02);
    rig.position.y = mounted ? .82 : 0;
    rig.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      if (node.name === "Tunic" && node.material instanceof THREE.MeshStandardMaterial) {
        node.userData.kingdomTunic = node.material;
        node.material = cloth(node.material, owner);
      }
      node.castShadow = node.name === "Tunic";
      if (mounted && node.name.endsWith("leg")) node.rotation.y = .28;
    });
    group.userData.kingdomRider = rig;
    group.userData.kingdomWalk = mounted ? null : mixer;
    for (const mesh of group.children.slice(0, mounted ? 5 : 4)) mesh.visible = false;
    if (!mounted) return;
    mixer.stopAllAction();
    const stable = actor(horse, group);
    stable.rig.scale.setScalar(.79);
    stable.rig.position.z = .05;
    stable.rig.traverse(node => { if (node instanceof THREE.Mesh) node.castShadow = node.name === "Barrel, shoulder and rump"; });
    group.userData.kingdomHorse = stable.mixer;
  }

  return {
    walker,
    dress,
    recolor(group: THREE.Group, owner: Owner) {
      (group.userData.kingdomRider as THREE.Object3D | undefined)?.traverse(node => {
        if (node instanceof THREE.Mesh && node.userData.kingdomTunic) node.material = cloth(node.userData.kingdomTunic, owner);
      });
    },
    update(group: THREE.Group, dt: number, reducedMotion: boolean) {
      const { moving, inFight, kingdomWalk, kingdomHorse, kingdomRider, siegeWheels } = group.userData;
      if (reducedMotion && !moving && !inFight) return;
      const active = moving || inFight;
      if (kingdomWalk) (kingdomWalk as THREE.AnimationMixer).update(dt * (active ? 1.17 : .36));
      if (kingdomHorse) {
        (kingdomHorse as THREE.AnimationMixer).update(dt * (active ? 1.36 : .20));
        kingdomRider.position.y = .82 + Math.sin(kingdomHorse.time * 7.7) * (active ? .050 : .016);
      }
      if (active) for (const wheel of siegeWheels ?? []) wheel.rotation.x -= dt * 6;
    },
    dispose() {
      const seen = new Set<THREE.Material | THREE.BufferGeometry | THREE.Texture>();
      for (const { scene } of [walker, horse]) scene.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        seen.add(node.geometry);
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) {
          seen.add(material);
          for (const value of Object.values(material)) if (value instanceof THREE.Texture) seen.add(value);
        }
      });
      for (const asset of [...seen, ...uniforms.values(), wood, metal, cartBody, beam, rim, spoke, wheelHub]) asset.dispose();
    },
  };
}

export type KingdomTroops = Awaited<ReturnType<typeof loadKingdomTroops>>;
