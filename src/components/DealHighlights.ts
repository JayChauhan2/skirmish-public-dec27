import * as THREE from 'three';
import { createHexMarker, foundationHeight } from './HexGeometry';

/** A separate preview layer: inspecting a treaty never selects or orders troops. */
export function createDealHighlights(scene: THREE.Scene, layer: HTMLElement) {
  const point = new THREE.Vector3();
  const label = document.createElement('div');
  label.className = 'ruby-deal-map-label';
  label.hidden = true;
  layer.appendChild(label);
  let target: THREE.Object3D | undefined;
  let fill: ReturnType<typeof createHexMarker> | undefined;
  let border: ReturnType<typeof createHexMarker> | undefined;
  const clear = () => {
    for (const marker of [fill, border]) {
      if (!marker) continue;
      scene.remove(marker);
      marker.geometry.dispose();
      marker.material.dispose();
    }
    fill = border = undefined;
    target = undefined;
    label.hidden = true;
  };
  return {
    update(id: string | undefined, buildings: THREE.Object3D[], camera: THREE.Camera, width: number, height: number) {
      const next = id ? buildings.find(building => building.userData.monumentId === id && building.visible) : undefined;
      if (next !== target) {
        clear();
        target = next;
        if (target) {
          fill = createHexMarker(target.userData.monumentKind, 0xffd45c, true);
          border = createHexMarker(target.userData.monumentKind, 0xffd45c, false, .85);
          fill.name = 'deal-location-fill'; border.name = 'deal-location-outline';
          fill.material.opacity = .48;
          for (const marker of [fill, border]) {
            marker.material.toneMapped = false;
            marker.renderOrder += 10;
            marker.userData.dealLocation = id;
            scene.add(marker);
          }
          label.textContent = String(target.userData.displayName);
        }
      }
      if (!target || !fill || !border) return;
      target.getWorldPosition(point);
      const base = foundationHeight(target);
      fill.position.set(point.x, point.y + base + .08, point.z);
      border.position.copy(fill.position);
      point.y += target.userData.monumentKind === 'castle' ? 10 : 5;
      point.project(camera);
      label.hidden = point.z < -1 || point.z > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1;
      label.style.left = `${(point.x + 1) * width / 2}px`;
      label.style.top = `${(1 - point.y) * height / 2}px`;
    },
    dispose() { clear(); label.remove(); },
  };
}
