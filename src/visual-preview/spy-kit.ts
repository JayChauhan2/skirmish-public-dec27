import * as THREE from "three";

const gold = new THREE.MeshStandardMaterial({ color: 0xcb9751, metalness: 0.48, roughness: 0.36 });
const wax = new THREE.MeshStandardMaterial({ color: 0x963345, roughness: 0.48 });
const paper = new THREE.MeshStandardMaterial({ color: 0xe3c58d, roughness: 0.86 });

export function dispatchSeal() {
  const group = new THREE.Group();
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.75, 12), paper.clone());
  roll.rotation.z = Math.PI / 2;
  group.add(roll);
  const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.1, 16), wax.clone());
  clasp.rotation.z = Math.PI / 2;
  group.add(clasp);
  const stamp = new THREE.Mesh(new THREE.OctahedronGeometry(0.075), gold.clone());
  stamp.position.z = 0.16;
  group.add(stamp);
  return group;
}

export function spyLantern() {
  const group = new THREE.Group();
  const light = new THREE.Mesh(
    new THREE.BoxGeometry(0.2, 0.27, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xffd478, emissive: 0xff9b36, emissiveIntensity: 0.8 }),
  );
  light.position.y = 0.18;
  group.add(light);
  for (const y of [0.02, 0.34]) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.28), gold.clone());
    cap.position.y = y;
    group.add(cap);
  }
  return group;
}
