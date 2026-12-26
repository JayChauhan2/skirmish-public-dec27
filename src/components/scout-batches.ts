import * as THREE from "three";

// The simulation still owns each rig. Copy its pose after Three updates the world matrices.
export function batchScouts(scene: THREE.Scene, scouts: THREE.Group[], view: THREE.Camera, models: THREE.Object3D[] = []) {
  const parts = new WeakMap<THREE.Group, THREE.Mesh[]>();
  const batches = new Map<string, THREE.InstancedMesh>();
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  const bounds = new THREE.Sphere(new THREE.Vector3(), 4);
  function batchFor(mesh: THREE.Mesh) {
    const key = mesh.geometry.id + "/" + (mesh.material as THREE.Material).uuid;
    let batch = batches.get(key);
    if (!batch || batch.count === batch.instanceMatrix.count) {
      const old = batch;
      batch = new THREE.InstancedMesh(mesh.geometry, mesh.material, old ? old.count * 2 : 128);
      batch.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      batch.frustumCulled = false;
      batch.castShadow = mesh.castShadow;
      batch.receiveShadow = mesh.receiveShadow;
      batch.raycast = () => {};
      batch.count = old?.count ?? 0;
      if (old) {
        batch.instanceMatrix.array.set(old.instanceMatrix.array);
        scene.remove(old);
        old.dispose();
      }
      scene.add(batch);
      batches.set(key, batch);
    }
    return batch;
  }
  // Prepare render pipelines with zero instances before the first reinforcements arrive.
  for (const model of models) model.traverse(node => {
    if (node instanceof THREE.Mesh && node.userData.riverArt) batchFor(node);
  });
  let warming = models.length > 0;
  const previous = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    previous.apply(this, args);
    // Shadow rendering re-enters this hook. Keep the player’s visible instances intact.
    const camera = args[2];
    if (camera !== view) return;
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(projection, camera.coordinateSystem, camera.reversedDepth);
    for (const batch of batches.values()) batch.count = 0;
    for (const scout of scouts) {
      let meshes = parts.get(scout);
      if (!meshes) {
        const found: THREE.Mesh[] = [];
        scout.traverse(node => {
          if (node instanceof THREE.Mesh && node.visible && !Array.isArray(node.material) && node.userData.riverArt) {
            found.push(node);
            node.visible = false;
          }
        });
        parts.set(scout, found);
        meshes = found;
      }
      if (!meshes.length) continue;
      let parent: THREE.Object3D | null = scout;
      while (parent && parent !== scene && parent.visible) parent = parent.parent;
      if (parent !== scene) continue;
      bounds.center.setFromMatrixPosition(scout.matrixWorld);
      if (!frustum.intersectsSphere(bounds)) continue;
      for (const mesh of meshes) {
        const batch = batchFor(mesh);
        batch.setMatrixAt(batch.count++, mesh.matrixWorld);
      }
    }
    for (const batch of batches.values()) {
      batch.visible = warming || batch.count > 0;
      if (batch.visible) batch.instanceMatrix.needsUpdate = true;
    }
    warming = false;
  };
  return () => {
    scene.onBeforeRender = previous;
    for (const scout of scouts) for (const mesh of parts.get(scout) ?? []) mesh.visible = true;
    for (const batch of batches.values()) {
      scene.remove(batch);
      batch.dispose();
    }
  };
}
