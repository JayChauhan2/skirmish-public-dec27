import * as THREE from "three";
import type { Dispatch } from "../../server/expedition";

// A single draw call per live signal. Depth testing keeps the far arc behind towers.
export function orderSignal(
  scene: THREE.Scene,
  site: THREE.Object3D,
  event: Dispatch,
) {
  const scan = event.action === "watch";
  const stealth = event.action === "plant" || event.action === "defect";
  const attack =
    event.alarm ||
    ["strike", "raid", "wreck", "ambush", "siege"].includes(event.action);
  const material = new THREE.MeshBasicMaterial({
    color: attack ? 0xffac57 : stealth || scan ? 0xc5d4ff : 0xffe49a,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(
    new THREE.OctahedronGeometry(1),
    material,
    48,
  );
  site.getWorldPosition(mesh.position);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const spark = new THREE.Object3D();
  return (age: number) => {
    if (age >= 1400) {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      material.dispose();
      return;
    }
    const t = age / 1400;
    material.opacity = Math.min(1, (1 - t) * 3);
    for (let i = 0; i < mesh.count; i++) {
      const spread = ((i * 17) % 47) / 47;
      const angle = (i * Math.PI) / 24 + (stealth ? 4 * t : scan ? 2 * t : 0);
      const r = scan
        ? 1 + 6 * t
        : stealth
          ? 5 - 4 * t
          : attack
            ? 1 + t * (3 + spread * 4)
            : 3.4;
      const h = scan
        ? 0.32
        : attack
          ? 1 + 4 * t * (1 - t) * (1 + spread * 3)
          : t * (2 + spread * 3);
      spark.position.set(Math.sin(angle) * r, 0.25 + h, Math.cos(angle) * r);
      spark.rotation.set(attack ? angle : 0, angle, scan ? Math.PI / 2 : 0);
      spark.scale.set(0.08, scan ? 0.35 : 0.12 + 0.3 * spread, 0.08);
      spark.updateMatrix();
      mesh.setMatrixAt(i, spark.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
}
