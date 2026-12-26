import { Vector3, type Object3D, type OrthographicCamera } from "three";
import { projectedFootprint } from "./HexGeometry";

// Project the same footprint as the selection marker. Roofs and troop badges
// extend above the tile, so soften the shade behind them separately.
export function createPracticeSpotlight(layer: HTMLElement, camera: OrthographicCamera) {
  const shade = document.createElement("div");
  shade.className = "ruby-practice-spotlight";
  shade.hidden = true;
  shade.innerHTML = `<svg width="100%" height="100%" aria-hidden="true">
    <defs>
      <radialGradient id="practice-roof">
        <stop offset=".55" stop-opacity="1"/><stop offset="1" stop-opacity="0"/>
      </radialGradient>
      <mask id="practice-field">
        <rect width="100%" height="100%" fill="white"/>
        <polygon stroke="black" stroke-width="5" stroke-linejoin="round"/>
        <ellipse fill="url(#practice-roof)"/>
      </mask>
    </defs>
    <rect width="100%" height="100%" fill="#080e21" opacity=".62" mask="url(#practice-field)"/>
  </svg>`;
  layer.append(shade);
  const aperture = shade.querySelector("mask polygon")!;
  const roof = shade.querySelector("ellipse")!;
  const point = new Vector3();
  let previous = "";
  return {
    shade,
    align(position: Vector3, site: Object3D, label: HTMLElement, x: number, y: number) {
      const width = layer.clientWidth, height = layer.clientHeight;
      const pixels = height * camera.zoom / (camera.top - camera.bottom);
      const badge = site.children.find(child => child.visible && child.userData.fieldTroops);
      let top = y - 4 * pixels;
      if (badge) {
        badge.getWorldPosition(point).project(camera);
        top = (1 - point.y) * height / 2 - badge.scale.y * pixels / 2;
      }
      const castle = site.userData.monumentKind === "castle";
      if (castle) top = Math.min(top, y - 10.5 * pixels);
      const key = [site.id, x, y, Math.round(top), width, height, pixels.toFixed(2)].join(",");
      if (previous === key) return;
      previous = key;
      const points = projectedFootprint(camera, width, height, position, site.userData.monumentKind, position.y);
      aperture.setAttribute("points", points);
      roof.setAttribute("cx", String(x));
      roof.setAttribute("cy", String((top + y) / 2));
      roof.setAttribute("rx", String((castle ? 9.5 : 3.1) * pixels));
      roof.setAttribute("ry", String((y - top) * .8));
      const half = label.offsetWidth / 2 + 8;
      const left = Math.max(half, Math.min(x, width - half));
      const above = top - label.offsetHeight - 8;
      const labelY = castle ? Math.max(8, above) : above >= 8 ? above : y + 2.8 * pixels + 8;
      label.style.transform = `translate(${left}px,${labelY}px) translateX(-50%)`;
    },
  };
}
