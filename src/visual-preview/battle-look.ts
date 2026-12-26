import * as THREE from "three";
import { marchHeight, riverCenterX } from "../../server/hex-board";
import type { BattleRenderer } from "../components/battle-renderer";
import type { CivSkyDome } from "../components/civ-battlefield";
import { dispatchSeal, spyLantern } from "./spy-kit";

export const LIGHT_NAMES = ["Dawn", "Daylight", "Dusk"] as const;
const lighting = [
  { sky: 0xa3afcb, horizon: 0xe1a88a, fog: 0xc4b0ab, sun: 0xffbb86, ambient: 0xa4b9e1, energy: 1.68, exposure: 1.06 },
  { sky: 0x5f98d4, horizon: 0xe4d8b8, fog: 0xc8d7c2, sun: 0xfffae2, ambient: 0xfff8e8, energy: 1.50, exposure: 1.08 },
  { sky: 0x656687, horizon: 0xd09181, fog: 0xb8a1b0, sun: 0xef9a73, ambient: 0x9caddb, energy: 1.43, exposure: 1.03 },
];

export const dispatchLocation = { x: riverCenterX(19), z: 19 };

export function createBattleLook(
  scene: THREE.Scene,
  dome: CivSkyDome,
  sun: THREE.DirectionalLight,
  renderer: BattleRenderer,
) {
  const hemisphere = scene.children.find((child): child is THREE.HemisphereLight => child instanceof THREE.HemisphereLight);
  const scratch = new THREE.Color();
  const tint = (color: THREE.Color, next: number, blend: number) => color.lerp(scratch.setHex(next), blend);
  const markers = new THREE.Group();
  scene.add(markers);
  const start = new THREE.Vector3(dispatchLocation.x - 17, 0, 12);
  const crossing = new THREE.Vector3(dispatchLocation.x, 0, dispatchLocation.z);
  const end = new THREE.Vector3(dispatchLocation.x + 14, 0, 13);
  const ground = (point: THREE.Vector3, lift: number) => point.y = marchHeight(point) + lift;
  const curve = new THREE.CatmullRomCurve3([start, crossing, end]);
  const samples = curve.getPoints(48);
  samples.forEach(point => ground(point, 0.28));
  const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(samples),
    new THREE.LineDashedMaterial({ color: 0xffcc74, dashSize: 1.1, gapSize: 0.55 }));
  line.computeLineDistances();
  line.renderOrder = 12;
  markers.add(line);
  const beaconFinish = new THREE.MeshBasicMaterial({ color: 0xffd187, side: THREE.DoubleSide });
  for (const point of [start, crossing, end]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.95, 20), beaconFinish);
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(point);
    ground(ring.position, 0.31);
    ring.renderOrder = 13;
    const beacon = spyLantern();
    beacon.position.copy(point);
    ground(beacon.position, 0.32);
    markers.add(ring, beacon);
  }
  const courier = dispatchSeal();
  courier.scale.setScalar(1.7);
  markers.add(courier);
  let lightIndex = 0;
  let styleTime = 0;

  return {
    update(time: number, dt: number, played: number, forced: number | null, dispatch: boolean, reduced: boolean) {
      const next = forced ?? (played < 7 ? 0 : played < 17 ? 1 : 2);
      if (next !== lightIndex) { lightIndex = next; styleTime = 0; }
      const look = lighting[next];
      if (styleTime < 2) {
        const blend = reduced ? 1 : Math.min(1, dt * 3.2);
        tint(dome.userData.topColor, look.sky, blend);
        tint(dome.userData.horizonColor, look.horizon, blend);
        tint(sun.color, look.sun, blend);
        if (hemisphere) tint(hemisphere.color, look.ambient, blend);
        if (scene.fog instanceof THREE.FogExp2) tint(scene.fog.color, look.fog, blend);
        sun.intensity += (look.energy - sun.intensity) * blend;
        renderer.toneMappingExposure += (look.exposure - renderer.toneMappingExposure) * blend;
        styleTime += dt;
      }
      markers.visible = dispatch;
      if (!dispatch) return;
      curve.getPointAt(reduced ? 0.5 : 0.08 + ((time * 0.11) % 0.84), courier.position);
      ground(courier.position, 1.15);
      courier.rotation.y = reduced ? 0.4 : time * 0.75;
    },
    dispose() {
      scene.remove(markers);
      const geometries = new Set<THREE.BufferGeometry>();
      const materials = new Set<THREE.Material>();
      markers.traverse(object => {
        if (object instanceof THREE.Mesh || object instanceof THREE.Line) {
          geometries.add(object.geometry);
          for (const value of Array.isArray(object.material) ? object.material : [object.material]) materials.add(value);
        }
      });
      geometries.forEach(value => value.dispose());
      materials.forEach(value => value.dispose());
    },
  };
}
