import * as THREE from 'three';
import { batchKeep } from './kingdom-keep-details';
import { isStrongholdRole, type StrongholdRole } from '../../server/stronghold-roles';
import { RIVER_BRIDGES } from '../../server/hex-board';

type Surface = THREE.MeshStandardMaterial;
type Cue = { role: StrongholdRole; volume: number; pan: number };

export const buildStronghold = (role: StrongholdRole, detailsOnly = false, warded = false) => {
  const root = new THREE.Group();
  root.name = `stronghold-${role}`;
  root.userData.strongholdVisual = true;
  const materials: THREE.Material[] = [];

  const surface = (color: number, emissive = 0) => {
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.85, emissive, emissiveIntensity: 0.7 });
    materials.push(material);
    return material;
  };
  const stone = surface(0xbba98a), darkStone = surface(0x63574b), wood = surface(0x68472e);
  const gold = surface(0xd9ad55), iron = surface(0x424d55), canvas = surface(0xe5d3a0);
  const team = surface(0x397db1), glow = surface(0xffb857, 0xff6c18);
  const mesh = (geometry: THREE.BufferGeometry, material: Surface, position: number[], parent: THREE.Object3D = root) => {
    const object = new THREE.Mesh(geometry, material);
    object.position.set(position[0], position[1], position[2]);
    object.castShadow = true;
    object.receiveShadow = true;
    parent.add(object);
    return object;
  };
  const box = (width: number, height: number, depth: number, material: Surface, position: number[], parent?: THREE.Object3D) =>
    mesh(new THREE.BoxGeometry(width, height, depth), material, position, parent);
  const cylinder = (top: number, bottom: number, height: number, material: Surface, position: number[]) =>
    mesh(new THREE.CylinderGeometry(top, bottom, height, 8), material, position);
  const roof = (radius: number, height: number, position: number[]) => {
    const object = mesh(new THREE.ConeGeometry(radius, height, 4), team, position);
    object.rotation.y = Math.PI / 4;
    return object;
  };
  const banner = new THREE.Group();
  root.add(banner);
  let flag: THREE.Mesh | undefined;
  if (!detailsOnly) {
    cylinder(1.65, 1.8, 0.22, darkStone, [0, 0.2, 0]);
    box(0.07, 1.25, 0.07, wood, [-1.3, 1.6, 0.65]);
    flag = box(0.65, 0.38, 0.025, team, [-0.96, 2.03, 0.65], banner);
    box(0.65, 0.045, 0.035, gold, [-0.96, 1.86, 0.65], banner);
  }
  let rotor: THREE.Group | undefined;
  let hammer: THREE.Group | undefined;
  let bell: THREE.Mesh | undefined;
  let beacon: THREE.Mesh | undefined;
  const source = new THREE.Vector3();
  if (role === 'granary') {
    if (!detailsOnly) {
      box(1.8, 1.25, 1.35, canvas, [0, 0.95, 0]);
      roof(1.6, 0.95, [0, 2.02, 0]);
      for (const offset of [-0.65, 0, 0.65]) box(0.08, 1.3, 1.4, wood, [offset, 0.95, 0]);
    }
    cylinder(0.4, 0.45, 1.65, wood, [1.05, 1.1, -0.2]);
    cylinder(0.44, 0.44, 0.07, iron, [1.05, 1.55, -0.2]);
    for (let index = 0; index < 3; index++) {
      const sack = mesh(new THREE.SphereGeometry(0.3, 8, 6), gold, [-0.7 + index * 0.55, 0.48, 0.95]);
      sack.scale.set(0.85, 1.25, 0.8);
      cylinder(0.08, 0.12, 0.1, wood, [-0.7 + index * 0.55, 0.86, 0.95]);
    }
    rotor = new THREE.Group();
    rotor.position.set(0, 1.8, 1.24);
    root.add(rotor);
    for (let index = 0; index < 4; index++) {
      const spin = new THREE.Matrix4().makeRotationZ(index * Math.PI / 2);
      box(0.12, 0.85, 0.07, wood, [0, 0.35, 0], rotor).applyMatrix4(spin);
      box(0.23, 0.5, 0.04, canvas, [0.12, 0.48, 0.02], rotor).applyMatrix4(spin);
    }
    source.set(1.05, 2, -0.2);
  } else if (role === 'armoury') {
    if (!detailsOnly) {
      box(1.65, 1.15, 1.35, stone, [-0.25, 0.9, -0.15]);
      roof(1.5, 0.65, [-0.25, 1.78, -0.15]);
    }
    box(0.5, 1.95, 0.5, darkStone, [0.65, 1.3, -0.6]);
    box(0.55, 0.65, 0.06, iron, [-0.25, 0.7, 0.55]);
    box(0.39, 0.4, 0.07, glow, [-0.25, 0.65, 0.6]);
    box(0.65, 0.18, 0.35, iron, [0.7, 0.85, 0.85]);
    box(0.3, 0.4, 0.28, iron, [0.7, 0.57, 0.85]);
    hammer = new THREE.Group();
    hammer.position.set(0.7, 1.2, 0.85);
    root.add(hammer);
    box(0.06, 0.55, 0.06, wood, [0, 0.18, 0], hammer);
    box(0.32, 0.2, 0.2, iron, [0, -0.15, 0], hammer);
    for (let index = 0; index < 3; index++) {
      const weapon = box(0.055, 1.1, 0.055, iron, [-1.1 + index * 0.2, 0.85, 0.65]);
      weapon.rotation.z = -0.2;
      box(0.2, 0.06, 0.07, gold, [-1.08 + index * 0.2, 0.65, 0.65]);
    }
    source.set(0.7, 0.98, 0.85);
  } else if (role === 'watchtower') {
    if (!detailsOnly) {
      for (const horizontal of [-0.65, 0.65]) for (const depth of [-0.65, 0.65]) {
        box(0.2, 2.6, 0.2, wood, [horizontal, 1.55, depth]);
      }
      for (const height of [0.65, 1.1, 1.55, 2]) box(1.25, 0.07, 0.12, gold, [0, height, 0.72]);
      box(1.8, 0.22, 1.8, wood, [0, 2.55, 0]);
      for (const depth of [-0.8, 0.8]) box(1.8, 0.32, 0.12, stone, [0, 2.85, depth]);
      roof(1.5, 0.95, [0, 3.48, 0]);
    }
    const bellPosition = detailsOnly ? [0, 3.58, 1.30] : [0, 2.95, 0.55];
    bell = cylinder(0.1, 0.23, 0.28, gold, bellPosition);
    // A small beacon so watchtower pulses read even without particles.
    beacon = mesh(new THREE.SphereGeometry(0.18, 10, 8), glow, detailsOnly ? [0, 3.86, 1.30] : [0, 3.22, 0.05]);
    source.set(0, detailsOnly ? 3.58 : 3, detailsOnly ? 1.30 : 0.55);
    banner.position.y = 1.75;
  } else if (role === 'shrine') {
    cylinder(1.15, 1.35, 0.25, stone, [0, 0.45, 0]);
    cylinder(0.65, 0.85, 0.35, stone, [0, 0.75, 0]);
    for (const horizontal of [-0.9, 0.9]) {
      cylinder(0.15, 0.23, 1.7, stone, [horizontal, 1.3, -0.4]);
      cylinder(0.26, 0.26, 0.14, gold, [horizontal, 2.15, -0.4]);
    }
    box(2.1, 0.25, 0.55, stone, [0, 2.35, -0.4]);
    const crystal = mesh(new THREE.OctahedronGeometry(0.46), glow, [0, 1.3, 0]);
    crystal.scale.y = 1.35;
    for (const horizontal of [-1, 1]) {
      cylinder(0.1, 0.1, 0.35, canvas, [horizontal, 0.6, 0.65]);
      mesh(new THREE.ConeGeometry(0.09, 0.24, 6), glow, [horizontal, 0.88, 0.65]);
    }
    source.set(0, 1.3, 0);
  } else {
    for (const horizontal of [-1.1, 1.1]) {
      const z = detailsOnly ? 1.32 : 0;
      if (detailsOnly) cylinder(0.15, 0.23, .82, darkStone, [horizontal, .49, z]);
      else {
        box(0.65, 1.35, 1.05, stone, [horizontal, 0.95, 0]);
        for (const depth of [-0.4, 0.4]) box(0.7, 0.3, 0.25, darkStone, [horizontal, 1.75, depth]);
      }
      const top = detailsOnly ? 1.02 : 1.9;
      cylinder(0.28, 0.13, 0.24, iron, [horizontal, top, z]);
      mesh(new THREE.ConeGeometry(0.2, 0.55, 7), glow, [horizontal, top + .3, z]);
    }
    if (!detailsOnly) {
      for (let index = 0; index < 5; index++) box(0.25, 0.16, 1.8, wood, [-0.6 + index * 0.3, 0.4, 0]);
      box(1.5, 0.2, 0.25, iron, [0, 1.65, -0.45]);
    }
    source.set(1.1, detailsOnly ? 1.32 : 2.2, detailsOnly ? 1.32 : 0);
  }
  // Hinged parts must stay independent from masonry using the same material.
  bell?.removeFromParent();
  beacon?.removeFromParent();
  batchKeep(root);
  if (bell) root.add(bell);
  if (beacon) root.add(beacon);
  // Follow the site's scale and bridge bearing, inside the two-unit hex radius.
  const ward = warded ? new THREE.Group() : undefined;
  if (ward) {
    ward.name = 'landmark-ward';
    const gate = role === 'bridge_head';
    const light = surface(0xffeb98, gate ? 0x35cdff : 0xff9d25);
    const enamel = surface(gate ? 0x255688 : 0x883c89);
    const rim = mesh(new THREE.TorusGeometry(1.78, .065, 6, 24), light, [0, .22, 0], ward);
    rim.rotation.x = Math.PI / 2;
    for (const x of [-1.62, 1.62]) {
      mesh(new THREE.CylinderGeometry(.18, .26, .78, 8), enamel, [x, .5, 0], ward);
      mesh(new THREE.CylinderGeometry(.24, .21, .12, 8), gold, [x, .91, 0], ward);
      mesh(new THREE.OctahedronGeometry(.21), light, [x, 1.22, 0], ward).scale.y = 1.55;
    }
    root.add(ward);
  }
  const geometries = new Set<THREE.BufferGeometry>();
  root.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.userData.strongholdVisual = true;
      geometries.add(node.geometry);
    }
  });
  const particles: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>[] = [];
  const count = role === 'granary' ? 5 : role === 'armoury' ? 7 : role === 'watchtower' ? 0 : 4;
  const particleGeometry = new THREE.SphereGeometry(role === 'granary' ? 0.16 : 0.035, 6, 4);
  geometries.add(particleGeometry);
  for (let index = 0; index < count; index++) {
    const material = new THREE.MeshBasicMaterial({ color: role === 'granary' ? 0xcbb78b : 0xffcc72,
      transparent: true, opacity: 0, depthWrite: false });
    materials.push(material);
    const particle = new THREE.Mesh(particleGeometry, material);
    particle.userData.strongholdVisual = true;
    particle.raycast = () => {};
    root.add(particle);
    particles.push(particle);
  }
  return {
    root,
    update(time: number, reducedMotion: boolean, owner: string, pulse = 0) {
      if (ward) ward.visible = owner === 'player';
      team.color.setHex(owner === 'ruby' ? 0xa63146 : 0x397db1);
      const motionTime = reducedMotion ? 0 : time;
      if (flag) flag.rotation.y = Math.sin(motionTime * 1.8) * 0.14;
      if (rotor) rotor.rotation.z = motionTime * 0.35;
      if (bell) bell.rotation.z = Math.sin(motionTime * 1.8) * 0.12;
      const pulseStrength = Math.max(0, Math.min(1, Number(pulse) || 0));
      if (beacon) beacon.scale.setScalar(1 + pulseStrength * 0.45);
      const strike = motionTime % 4;
      if (hammer) hammer.rotation.z = strike < 0.4 ? -Math.sin(strike / 0.4 * Math.PI) * 0.9 : 0;
      glow.emissiveIntensity = reducedMotion
        ? 0.65
        : 0.65 + Math.sin(time * (role === 'shrine' ? 1 : 6)) * 0.12 + pulseStrength * 0.8;
      particles.forEach((particle, index) => {
        const progress = role === 'armoury' ? (strike - 0.4) / 0.65 : (motionTime * 0.22 + index / count) % 1;
        particle.visible = !reducedMotion && progress >= 0 && progress < 1;
        if (!particle.visible) return;
        const angle = index * 2.4;
        particle.position.copy(source);
        if (role === 'armoury') {
          particle.position.x += Math.cos(angle) * progress * 0.55;
          particle.position.z += Math.sin(angle) * progress * 0.55;
          particle.position.y += 1.4 * progress - 1.5 * progress * progress;
        } else {
          particle.position.x += Math.sin(angle + progress * 2) * progress * 0.3;
          particle.position.z += Math.cos(angle) * 0.25;
          particle.position.y += progress * (role === 'granary' ? 1.2 : 0.8);
        }
        particle.scale.setScalar(role === 'granary' ? 0.5 + progress * 1.4 : 1);
        const baseOpacity = Math.sin(progress * Math.PI) * (role === 'granary' ? 0.18 : 0.75);
        particle.material.opacity = baseOpacity * (1 + pulseStrength * 0.6);
      });
    },
    dispose() {
      root.removeFromParent();
      geometries.forEach((geometry) => geometry.dispose());
      materials.forEach((material) => material.dispose());
    },
  };
};

export const createStrongholdVisuals = (buildings: THREE.Object3D[], authoredOutposts?: ReadonlySet<THREE.Object3D>) => {
  const records = new Map<THREE.Object3D, {
    role: StrongholdRole; model: ReturnType<typeof buildStronghold>;
    hidden: Map<THREE.Mesh, boolean>; children: THREE.Object3D[]; cycle: number;
  }>();
  const worldScale = new THREE.Vector3(), worldRotation = new THREE.Quaternion();
  const projected = new THREE.Vector3();
  const position = new THREE.Vector3(), facing = new THREE.Quaternion();
  const vertical = new THREE.Vector3(0, 1, 0);
  const restore = (record: NonNullable<ReturnType<typeof records.get>>) => {
    record.hidden.forEach((visible, mesh) => { mesh.visible = visible; });
    record.model.dispose();
  };
  return {
    update(time: number, camera: THREE.Camera, reducedMotion: boolean, cue?: (event: Cue) => void) {
      camera.updateMatrixWorld();
      buildings.forEach((building, index) => {
        const role = building.userData.strongholdRole;
        let record = records.get(building);
        if (record && record.role !== role) {
          restore(record);
          records.delete(building);
          record = undefined;
        }
        if (!isStrongholdRole(role)) return;
        if (!record) {
          record = { role, model: buildStronghold(role, authoredOutposts?.has(building), !!building.userData.potionWard), hidden: new Map(), children: [], cycle: -1 };
          building.add(record.model.root);
          records.set(building, record);
        }
        if (record.children.length !== building.children.length || record.children.some((child, childIndex) => child !== building.children[childIndex])) {
          const hidden = new Map<THREE.Mesh, boolean>();
          const conceal = (node: THREE.Object3D) => {
            if (node.userData.strongholdVisual || node.userData.hexFoundation || node.userData.truceMarker || node.userData.riverArt ||
                node.userData.fieldBadge || node.userData.fieldTroops || node.userData.fieldName || node.userData.monumentPill) return;
            if (node instanceof THREE.Mesh) {
              hidden.set(node, record!.hidden.get(node) ?? node.visible);
              node.visible = false;
            }
            node.children.forEach(conceal);
          };
          building.children.forEach(conceal);
          record.hidden = hidden;
          record.children = [...building.children];
        }
        building.getWorldScale(worldScale);
        record.model.root.scale.set(1 / worldScale.x, 1 / worldScale.y, 1 / worldScale.z);
        building.getWorldQuaternion(worldRotation);
        record.model.root.quaternion.copy(worldRotation.invert());
        if (role === 'bridge_head') {
          building.getWorldPosition(position);
          const bridge = RIVER_BRIDGES.reduce((nearest, candidate) =>
            Math.abs(candidate.z - position.z) < Math.abs(nearest.z - position.z) ? candidate : nearest);
          facing.setFromAxisAngle(vertical, Math.PI / 2 - bridge.angle);
          record.model.root.quaternion.multiply(facing);
        }
        record.model.root.position.y = 0.15 / worldScale.y;
        building.getWorldPosition(projected).project(camera);
        const visible = building.visible && !building.userData.lessonHidden && Math.abs(projected.x) < 1.1 &&
          Math.abs(projected.y) < 1.1 && projected.z > -1 && projected.z < 1;
        record.model.root.visible = visible;
        const phase = time + index * 1.37;
        const cycle = Math.floor((phase - 0.4) / 4);
        const pulseUntil = Number(building.userData.strongholdPulseUntil) || 0;
        const pulse = pulseUntil > time ? Math.min(1, (pulseUntil - time) / 1.1) : 0;
        if (visible) record.model.update(phase, reducedMotion, building.userData.owner, pulse);
        const cueEvery = role === 'watchtower' || role === 'shrine' ? 3 : 2;
        const proximity = camera instanceof THREE.OrthographicCamera ? Math.min(1, camera.zoom * camera.zoom) : 1;
        if (visible && cycle !== record.cycle && record.cycle >= 0 && cycle % cueEvery === 0) cue?.({ role,
          volume: Math.max(0, 1 - Math.hypot(projected.x, projected.y)) * proximity * 0.35,
          pan: projected.x,
        });
        record.cycle = cycle;
      });
    },
    dispose() {
      records.forEach(restore);
      records.clear();
    },
  };
};
