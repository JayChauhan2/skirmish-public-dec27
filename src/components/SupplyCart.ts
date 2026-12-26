import { battleHudPosition } from "./battleHudPosition";
import * as THREE from "three";
import type { SupplyEvent } from "../../server/soverin/supply-events";

import { opponentProfile, type OpponentId } from "../../server/rival-profiles";
import { worldRealms as realms, rulers, supplyRealm, type Geography, scale } from "./island-terrain";

import { riverCenterX, riverHalfWidth } from "../../server/hex-board";

type Point = {x: number; z: number};

// Keep the escort on the destination bank, approaching from the donor's direction when possible.
export function supplyApproach(anchor: Point, bearing: number, neighbors: Point[]) {
  const bank = Math.sign(anchor.x - riverCenterX(anchor.z));
  let dry: number | undefined;
  for (let i = 0; i < 16; i++) {
    const angle = bearing + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * Math.PI / 8;
    let clear = true, land = true;
    for (let step = 0; step <= 18; step++) {
      const distance = 3.8 + step / 2;
      const x = anchor.x + Math.cos(angle) * distance;
      const z = anchor.z - Math.sin(angle) * distance;
      if (bank * (x - riverCenterX(z)) < riverHalfWidth(z) + 3.2) { land = false; break; }
      if (clear && neighbors.some(p => Math.hypot(x - p.x, z - p.z) < 4)) clear = false;
    }
    if (land && clear) return angle;
    if (land) dry ??= angle;
  }
  return dry ?? (bank > 0 ? 0 : Math.PI);
}

export const createSupplyCart = (scene: THREE.Scene, layer: HTMLElement, opponent: OpponentId, geo: Geography, guard?: THREE.Group) => {
  const rivalName = opponentProfile(opponent).shortName;
  const donor = (event: SupplyEvent) => {
    const id = supplyRealm(event.warnedTurn, opponent);
    return { name: rulers[id-1], color: realms[id].color, origin: realms[id] };
  };
  const root = new THREE.Group();
  root.name = "supply-cart";
  root.visible = false;
  scene.add(root);
  const wood = new THREE.MeshStandardMaterial({ color: 0x80532b, roughness: 0.9 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xe7bb56, emissive: 0x714713, emissiveIntensity: 0.35 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x39312a, roughness: 0.7 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0xf5dfad, roughness: 1 });
  const geometries: THREE.BufferGeometry[] = [];
  const cart = new THREE.Group();
  const convoy = new THREE.Group();
  root.add(convoy);
  // The convoy's positive X points back toward the donor. Face the shafts into town.
  cart.rotation.y = Math.PI;
  convoy.add(cart);
  const escort = new THREE.Group();
  escort.name = "supply-escort";
  convoy.add(escort);
  if (guard) for (const x of [-1.25, 1.25]) for (const z of [-1.3, 1.3]) {
    const soldier = guard.clone();
    soldier.position.set(x, 0, z);
    soldier.rotation.y = -Math.PI / 2;
    soldier.scale.setScalar(1.15);
    escort.add(soldier);
  }
  const part = (geometry: THREE.BufferGeometry, material: THREE.Material, position: number[], parent: THREE.Object3D = cart) => {
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(position[0], position[1], position[2]);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };
  part(new THREE.BoxGeometry(2.1, 0.24, 1.35), wood, [0, 0.8, 0]);
  for (const side of [-1, 1]) {
    part(new THREE.BoxGeometry(2.1, 0.55, 0.12), wood, [0, 1.1, side * 0.68]);
    part(new THREE.BoxGeometry(2.15, 0.08, 0.16), gold, [0, 1.38, side * 0.68]);
  }
  part(new THREE.BoxGeometry(1.3, 0.8, 1.1), cloth, [-0.25, 1.35, 0]);
  const crates = [-0.32, 0.32].map(offset => part(new THREE.BoxGeometry(0.5, 0.5, 0.48), gold, [0.65, 1.2, offset]));
  for (const offset of [-0.6, 0.15]) part(new THREE.BoxGeometry(0.09, 0.85, 1.16), wood, [offset, 1.35, 0]);
  part(new THREE.BoxGeometry(1.4, 0.12, 0.12), wood, [1.6, 0.65, -0.5]);
  part(new THREE.BoxGeometry(1.4, 0.12, 0.12), wood, [1.6, 0.65, 0.5]);
  const spokes: THREE.Mesh[] = [];
  for (const along of [-0.7, 0.7]) for (const side of [-1, 1]) {
    const wheel = part(new THREE.CylinderGeometry(0.42, 0.42, 0.15, 12), iron, [along, 0.48, side * 0.85]);
    wheel.rotation.x = Math.PI / 2;
    spokes.push(part(new THREE.BoxGeometry(0.65, 0.08, 0.08), gold, [along, 0.48, side * 0.94]));
  }
  const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xffd66e, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false });
  const ring = part(new THREE.RingGeometry(3.05, 3.3, 6), ringMaterial, [0, 0.15, 0], root);
  ring.rotation.x = -Math.PI / 2;
  const sparks = Array.from({ length: 8 }, () => part(new THREE.OctahedronGeometry(0.12), gold, [0, 0, 0], root));
  const label = document.createElement("div");
  label.className = "ruby-supply-marker";
  label.hidden = true;
  label.setAttribute("role", "status");
  layer.append(label);
  const anchor = new THREE.Vector3();
  const labelPosition = new THREE.Vector3();
  const source = new THREE.Vector3();
  let routed: string | undefined;
  let showing = "";
  let changedAt = 0;
  return {
    donor,
    update(building: THREE.Object3D | undefined, siteName: string, event: SupplyEvent | undefined, amount: number, camera: THREE.Camera, time: number, reducedMotion: boolean, badges: DOMRect[], buildings: THREE.Object3D[], truce: boolean) {
      const key = event ? `${event.id}:${event.status}` : "";
      if (key !== showing) {
        showing = key;
        changedAt = time;
        if (event) {
          const { name, color, origin } = donor(event);
          source.set(origin.x * scale + geo.x, 0, origin.z * scale + geo.z);
          guard?.traverse(node => {
            if (node instanceof THREE.Mesh && node.material.name === "Heraldry") node.material.color.setHex(color);
          });
          label.dataset.escort = name;
        }
      }
      const age = time - changedAt;
      const visible = !!building && !!event && (event.status === "warning" || age < 3);
      root.visible = visible;
      if (!visible || !building || !event) { label.hidden = true; return; }
      building.getWorldPosition(anchor);
      root.position.copy(anchor);
      if (routed !== key) {
        routed = key;
        const neighbors = buildings.filter(b => b !== building).map(b => b.getWorldPosition(new THREE.Vector3()));
        convoy.rotation.y = supplyApproach(anchor, Math.atan2(anchor.z - source.z, source.x - anchor.x), neighbors);
      }
      const travel = event.status === "warning" && !reducedMotion ? Math.max(0, 1 - age / 3) : 0;
      convoy.position.set(3.8 + travel * 9, 0, 0).applyQuaternion(convoy.quaternion);
      escort.children.forEach((soldier, index) => {
        const step = travel ? Math.sin(age * 12 + index * 2) : 0;
        soldier.children[1].rotation.x = step * .58;
        soldier.children[2].rotation.x = -step * .58;
        soldier.position.y = Math.abs(step) * .055;
      });
      cart.position.y = travel ? Math.sin(age * 12) * 0.035 : 0;
      for (const spoke of spokes) spoke.rotation.z = travel * 9 / 0.42;
      for (const [index, crate] of crates.entries()) {
        const unloading = event.status === "delivered" ? (reducedMotion ? 1 : Math.min(age, 1)) : 0;
        crate.position.set(0.65 + unloading * 0.6, 1.2 - unloading * 0.9, (index === 0 ? -1 : 1) * (0.32 + unloading * 0.8));
      }
      ringMaterial.opacity = reducedMotion ? 0.65 : 0.55 + Math.sin(time * 2.5) * 0.15;
      ring.scale.setScalar(event.status === "warning" ? 1 : 1 + Math.min(age, 2) * 0.3);
      for (const [index, spark] of sparks.entries()) {
        spark.visible = event.status === "delivered" && (event.amount ?? 0) > 0;
        const angle = index * Math.PI / 4;
        const travel = reducedMotion ? 0 : age;
        spark.position.set(Math.cos(angle) * (1 + travel), 0.7 + travel, Math.sin(angle) * (1 + travel));
        spark.scale.setScalar(Math.max(0, 1 - age / 3));
      }
      const owner = event.status === "warning" ? building.userData.owner : event.owner;
      const reward = event.status === "warning" ? amount : event.amount ?? 0;
      const side = owner === "player" ? "You" : rivalName;
      const units = `${reward} ${reward === 1 ? "pikeman" : "pikemen"}`;
      const result = event.status === "cancelled" ? "The site is unavailable, so no one received pikemen."
        : event.status === "warning"
          ? owner !== "player" ? truce
            ? `${rivalName} holds ${siteName} and can receive up to 3 pikemen. The truce blocks attacks.`
            : `Capture ${siteName} or ${rivalName} could get up to 3 pikemen.`
          : reward ? `Hold ${siteName} for up to 3 pikemen. There’s room for ${reward} now.` : "There’s no room for more pikemen here."
          : reward ? `${side} received ${units}.` : "The site was full, so no pikemen joined.";
      const message = event.status === "warning" && reward ? `${label.dataset.escort}’s supply cart arrives next turn.\n${result}` : `${siteName} · Reinforcements from ${label.dataset.escort}\n${result}`;
      if (label.textContent !== message) label.textContent = message;
      if (label.dataset.owner !== owner) label.dataset.owner = owner;
      labelPosition.copy(anchor);
      labelPosition.y += 4;
      labelPosition.project(camera);
      label.hidden = labelPosition.z < -1 || labelPosition.z > 1 || Math.abs(labelPosition.x) > 1 || Math.abs(labelPosition.y) > 1;
      if (label.hidden) return;
      const rect = layer.getBoundingClientRect();
      const halfHeight = label.offsetHeight / 2;
      // Keep the shield clear when the scoreboard and notifications fill the sky above it.
      const shield = new DOMRect(rect.left + (labelPosition.x + 1) * rect.width / 2 - 30,
        rect.top + (1 - labelPosition.y) * rect.height / 2 - 54, 60, 96);
      const below = labelPosition.y > -0.1;
      if (below) {
        labelPosition.copy(anchor);
        labelPosition.y -= 4;
        labelPosition.project(camera);
      }
      const point = battleHudPosition(layer, rect, (labelPosition.x + 1) * rect.width / 2,
        (1 - labelPosition.y) * rect.height / 2 + (below ? halfHeight + 8 : -halfHeight - 28), label.offsetWidth / 2, halfHeight, shield, badges);
      label.style.left = `${point.left}px`;
      label.style.top = `${point.top + halfHeight}px`;
    },
    dispose() {
      scene.remove(root);
      guard?.traverse(node => {
        if (node instanceof THREE.Mesh) { node.material.dispose(); node.geometry.dispose(); }
      });
      label.remove();
      geometries.forEach(geometry => geometry.dispose());
      [wood, gold, iron, cloth, ringMaterial].forEach(material => material.dispose());
    },
  };
};
