import * as THREE from 'three';
import { HEX_SIZE } from '../../server/hex-board';
import { footprintShape } from './HexGeometry';

/** Fit the actual model vertices inside its world-space hex, regardless of realm rotation. */
export const fitMonumentToHex = (building: THREE.Object3D) => {
  building.updateWorldMatrix(true, true);
  const castle = building.userData.monumentKind === 'castle';
  const origin = building.getWorldPosition(new THREE.Vector3());
  const vertex = new THREE.Vector3();
  let extent = 0;
  if (!castle) building.traverse(node => {
    if (!(node instanceof THREE.Mesh) || node.userData.hexFoundation || node.userData.strongholdVisual || node.userData.riverArt) return;
    const positions = node.geometry.getAttribute('position');
    if (!positions) return;
    for (let i = 0; i < positions.count; i++) {
      vertex.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld).sub(origin);
      // Opposite hex edges share the same absolute projection.
      const x = Math.abs(vertex.x);
      extent = Math.max(extent, x, .5 * x + (Math.sqrt(3) / 2) * Math.abs(vertex.z));
    }
  });
  const factor = castle ? 1 : Math.min(1, HEX_SIZE * Math.sqrt(3) / 2 * 0.88 / Math.max(extent, 0.001));
  if (factor < 1) {
    building.scale.multiplyScalar(factor);
    // Placards keep their readable screen size while their anchors follow the smaller model.
    building.traverse(node => {
      if (node instanceof THREE.Sprite && node.userData.fieldTroops) {
        node.userData.baseScaleX /= factor;
        node.userData.baseScaleY /= factor;
      }
    });
    building.updateWorldMatrix(true, true);
    building.children.filter(child => child.userData.hexFoundation).forEach(child => {
      building.remove(child);
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        (child.material as THREE.Material).dispose();
      }
    });
  }
  if (!building.children.some(child => child.userData.hexFoundation)) {
    const worldScale = building.getWorldScale(new THREE.Vector3()).x;
    const axis = new THREE.Vector3(1,0,0).applyQuaternion(building.getWorldQuaternion(new THREE.Quaternion()));
    const wing = building.userData.hexSiteKind === 'wing';
    const height = castle ? Number(building.userData.hexBaseHeight) || 0.65 : wing ? 0.28 : 0.18;
    const geometry = new THREE.ExtrudeGeometry(footprintShape(castle ? 'castle' : 'node',castle ? 1 : 0.96), {
      depth:height, bevelEnabled:false, steps:1,
    }).rotateX(-Math.PI/2).scale(1/worldScale,1/worldScale,1/worldScale);
    const base = new THREE.Mesh(
      geometry,
      new THREE.MeshStandardMaterial({color:building.userData.owner === 'ruby' ? 0x63313f : 0x9b9176, roughness:0.9}),
    );
    base.position.y = castle || wing ? 0 : -0.07/worldScale;
    base.rotation.y = -Math.atan2(-axis.z, axis.x);
    base.userData.hexFoundation = true;
    base.receiveShadow = true;
    building.add(base);
  }
  building.userData.hexFitted = true;
};
