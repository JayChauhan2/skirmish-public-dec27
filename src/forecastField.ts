import * as THREE from "three";
import type { ThreatForecast } from "../server/player-trajectory";

// A forecast has a different visual grammar from an order: dashed gold paths,
// hollow rings and orbiting scouts. It never spawns troops or changes ownership.
export const createForecastField = (scene: THREE.Scene) => {
  const group = new THREE.Group();
  group.name = "sovereign-forecast";
  scene.add(group);
  let paths: { curve: THREE.QuadraticBezierCurve3; scout: THREE.Mesh; ring: THREE.Mesh; target: THREE.Object3D }[] = [];
  const clear = () => {
    group.traverse(object => {
      if (object instanceof THREE.Mesh || object instanceof THREE.Line || object instanceof THREE.Sprite) {
        // Three sprites share geometry with every other sprite in the scene.
        if (!(object instanceof THREE.Sprite)) object.geometry.dispose();
        const materials = Array.isArray(object.material) ? object.material : [object.material];
        materials.forEach(material => {
          if ("map" in material && material.map instanceof THREE.Texture) material.map.dispose();
          material.dispose();
        });
      }
    });
    group.clear();
    paths = [];
  };
  return {
    set(forecast: ThreatForecast, buildings: THREE.Object3D[]) {
      clear();
      if (forecast.readiness !== "tracking") return;
      const source = buildings.filter(b => b.userData.owner === "player" && b.userData.monumentKind !== "home")
        .sort((a, b) => Number(b.userData.troops) - Number(a.userData.troops))[0];
      if (!source || !source.userData.troops) return;
      for (const [index, prediction] of forecast.targets.slice(0, 2).entries()) {
        const target = buildings.find(b => (b.userData.monumentId ?? b.userData.buildingName) === prediction.name && b.userData.owner === "ruby");
        if (!target) continue;
        const start = source.getWorldPosition(new THREE.Vector3());
        const end = target.getWorldPosition(new THREE.Vector3());
        start.y += 1.2; end.y += 1.2;
        const middle = start.clone().lerp(end, .5);
        middle.y += Math.min(12, start.distanceTo(end) * .2);
        const curve = new THREE.QuadraticBezierCurve3(start, middle, end);
        const color = index ? 0x83dbc5 : 0xffd684;
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(curve.getPoints(48)), new THREE.LineDashedMaterial({
          color, dashSize: .8, gapSize: .65, transparent: true, opacity: index ? .38 : .7, depthWrite: false,
        }));
        line.computeLineDistances();
        group.add(line);
        const ring = new THREE.Mesh(new THREE.RingGeometry(3.8, 3.95, 48), new THREE.MeshBasicMaterial({
          color, side: THREE.DoubleSide, transparent: true, opacity: .8, depthWrite: false,
        }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.copy(end); ring.position.y -= 1;
        group.add(ring);
        const scout = new THREE.Mesh(new THREE.SphereGeometry(.22, 8, 6), new THREE.MeshBasicMaterial({ color }));
        group.add(scout);
        const canvas = document.createElement("canvas");
        canvas.width = 320; canvas.height = 64;
        const context = canvas.getContext("2d");
        if (context) {
          context.fillStyle = "rgba(29,24,39,.9)";
          context.fillRect(0, 0, 320, 64);
          context.strokeStyle = index ? "#83dbc5" : "#ffd684";
          context.lineWidth = 3; context.strokeRect(2, 2, 316, 60);
          context.font = "bold 22px sans-serif";
          context.textAlign = "center"; context.textBaseline = "middle";
          context.fillStyle = index ? "#b9f5e5" : "#ffe1a8";
          const label = prediction.name.length > 16 ? prediction.name.slice(0, 15) + "…" : prediction.name;
          context.fillText(`WATCHING ${label}`, 160, 32);
        }
        const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false, depthWrite: false }));
        label.position.copy(end); label.position.y += 4;
        label.scale.set(5, 1, 1);
        group.add(label);
        paths.push({ curve, scout, ring, target });
      }
    },
    update(time: number, visible: boolean, reducedMotion = false) {
      // Immediately retire a forecast whose target changed hands, even if a
      // network response or an animation completes between model refreshes.
      group.visible = visible && paths.every(path => path.target.userData.owner === "ruby");
      paths.forEach((path, index) => {
        path.scout.position.copy(path.curve.getPoint(reducedMotion ? .5 : (time * .22 + index * .4) % 1));
        path.ring.scale.setScalar(reducedMotion ? 1 : 1 + Math.sin(time * 2 + index) * .05);
      });
    },
    dispose() { clear(); scene.remove(group); },
  };
};
