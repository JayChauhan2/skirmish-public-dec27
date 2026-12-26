import * as THREE from "three";
import { riverCenterX } from "../../server/hex-board";
import { RIVER_WATER_Y } from "./civ-river";

// Keep each patrol in a single reach. Bridge decks at ±19 don't clear the mast.
export function patrolRoute(z: number, rival: boolean) {
  const bank = rival ? -1 : 1;
  return {
    end: bank * (3.8 + Math.min(1.5, Math.abs(z) / 25)),
    heading: -bank,
    start: bank * 14,
  };
}

export function patrolShip(
  ship: THREE.Mesh,
  z: number,
  rival: boolean,
  color: number,
  start: number,
  still: boolean,
) {
  const route = patrolRoute(z, rival);
  ship.scale.set(1.08, 1.48, 1.45);
  const flag = new THREE.PlaneGeometry(3.3, 1.28, 14, 2);
  flag.translate(1.65, 3.63, 0);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#" + new THREE.Color(color).getHexString();
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = ctx.fillStyle = "#ffe3a0";
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 120);
  ctx.fill(
    new Path2D(
      "M66 34 L97 57 L128 21 L159 57 L190 34 L177 87 H79Z M80 94H176V102H80Z",
    ),
  );
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const silk = new THREE.MeshBasicMaterial({
    map: texture,
    side: THREE.DoubleSide,
  });
  const banner = new THREE.Mesh(flag, silk);
  banner.name = "Fleet colours";
  ship.add(banner);
  const foam = new THREE.BufferGeometry();
  foam.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(
      [-0.52, 0, 0, -1, 0, 2, -0.61, 0, 1.5, 0.52, 0, 0, 0.61, 0, 1.5, 1, 0, 2],
      3,
    ),
  );
  const water = new THREE.MeshBasicMaterial({
    color: 0xc5f7ed,
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
  });
  const wake = new THREE.Mesh(foam, water);
  ship.add(wake);
  const cloth = flag.attributes.position;
  function update(t: number) {
    const progress = still ? 1 : THREE.MathUtils.clamp((t - start) / 2.5, 0, 1);
    const at = route.end + (route.start - route.end) * (1 - progress) ** 2;
    ship.position.set(
      riverCenterX(at),
      RIVER_WATER_Y + 0.045 * Math.sin(t * 1.8),
      at,
    );
    ship.rotation.y =
      Math.atan2(riverCenterX(at + 1) - riverCenterX(at - 1), 2) +
      (route.heading > 0 ? Math.PI : 0);
    ship.rotation.z = 0.035 * Math.sin(t * 1.5);
    wake.position.y = 0.09 + RIVER_WATER_Y - ship.position.y;
    water.opacity = 0.65 * (1 - progress);
    wake.visible = progress < 1;
    for (let i = 0; i < cloth.count; i++) {
      const x = cloth.getX(i);
      cloth.setZ(
        i,
        x * 0.13 * Math.sin(x * 3.7 - t * 5 + cloth.getY(i) * 0.44),
      );
    }
    cloth.needsUpdate = true;
  }
  update(performance.now() / 1000);
  return {
    ship,
    start,
    update,
    dispose() {
      flag.dispose();
      silk.dispose();
      texture.dispose();
      foam.dispose();
      water.dispose();
    },
  };
}
