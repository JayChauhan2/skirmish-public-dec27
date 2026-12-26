import * as THREE from "three";
import { buildGemGeometry, createGemMaterial, makeSparkleTexture } from "./icons3d";

/**
 * Reward gems that burst out of a spot on the battlefield, hang for a beat,
 * then streak into the gem counter (or off the top-right corner without one).
 */

type FlyingGem = {
  mesh: THREE.Mesh;
  glint: THREE.Sprite;
  origin: THREE.Vector3;
  pop: THREE.Vector3;
  hang: THREE.Vector3;
  delay: number;
  t: number;
  spin: THREE.Vector3;
  size: number;
  onArrive?: () => void;
};

const POP_TIME = 0.5;
const HANG_TIME = 0.22;
const FLY_TIME = 0.62;

export type GemFx = {
  /** Spawn `count` gems at a world position. `onArrive` fires as each leaves the screen. */
  burst: (origin: THREE.Vector3, count: number, onArrive?: () => void) => void;
  update: (dt: number) => void;
  dispose: () => void;
};

export const createGemFx = (
  scene: THREE.Scene,
  camera: THREE.Camera,
  /**
   * Where gems fly to, in normalised screen coordinates (-1..1, +Y up).
   * Defaults to just past the top-right corner.
   */
  getTarget: () => { x: number; y: number } = () => ({ x: 1.18, y: 1.22 }),
): GemFx => {
  const geometry = buildGemGeometry();
  const material = createGemMaterial();
  // Reward gems read as UI: always drawn on top of the battlefield. A convex
  // gem with back faces culled renders correctly without the depth buffer.
  material.depthTest = false;
  material.depthWrite = false;
  material.emissiveIntensity = 0.75;
  const sparkleTex = makeSparkleTexture();
  const glintMat = new THREE.SpriteMaterial({
    map: sparkleTex,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const gems: FlyingGem[] = [];
  const target = new THREE.Vector3();
  const tmp = new THREE.Vector3();

  const release = (gem: FlyingGem) => {
    scene.remove(gem.mesh);
  };

  return {
    burst: (origin, count, onArrive) => {
      // Size everything from how much world the screen currently shows, so
      // gems look the same whether the player is zoomed in or out.
      const ortho = camera as THREE.OrthographicCamera;
      const viewHeight = (ortho.top - ortho.bottom) / (ortho.zoom || 1) || 27;
      const unit = viewHeight / 27;
      for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.renderOrder = 999;
        mesh.raycast = () => {};
        mesh.frustumCulled = false;
        const glint = new THREE.Sprite(glintMat);
        glint.renderOrder = 1000;
        glint.raycast = () => {};
        mesh.add(glint);
        mesh.visible = false;
        scene.add(mesh);
        const a = (i / Math.max(1, count)) * Math.PI * 2 + Math.random() * 0.8;
        const spread = (1.8 + Math.random() * 2.0) * unit;
        const start = origin.clone();
        start.y += 2.2 * unit;
        // If the source is off screen, start at the nearest edge so the
        // gems are still seen bursting out before they fly away.
        tmp.copy(start).project(camera);
        if (Math.abs(tmp.x) > 0.86 || Math.abs(tmp.y) > 0.8) {
          tmp.x = THREE.MathUtils.clamp(tmp.x, -0.86, 0.86);
          tmp.y = THREE.MathUtils.clamp(tmp.y, -0.8, 0.8);
          start.copy(tmp).unproject(camera);
        }
        gems.push({
          mesh,
          glint,
          origin: start,
          pop: new THREE.Vector3(Math.cos(a) * spread, (3.4 + Math.random() * 2.4) * unit, Math.sin(a) * spread),
          hang: new THREE.Vector3(),
          delay: i * 0.055,
          t: 0,
          spin: new THREE.Vector3(2 + Math.random() * 3, 3 + Math.random() * 4, 1 + Math.random() * 2),
          size: (1.3 + Math.random() * 0.3) * unit,
          onArrive,
        });
      }
    },
    update: (dt) => {
      for (let i = gems.length - 1; i >= 0; i--) {
        const gem = gems[i];
        if (gem.delay > 0) {
          gem.delay -= dt;
          continue;
        }
        gem.t += dt;
        const { mesh } = gem;
        mesh.visible = true;
        mesh.rotation.x += gem.spin.x * dt;
        mesh.rotation.y += gem.spin.y * dt;
        mesh.rotation.z += gem.spin.z * dt;
        let scale = gem.size;
        if (gem.t < POP_TIME) {
          // Burst up and outward, easing to a stop.
          const k = gem.t / POP_TIME;
          const e = 1 - Math.pow(1 - k, 3);
          mesh.position.copy(gem.origin).addScaledVector(gem.pop, e);
          mesh.position.y -= Math.sin(k * Math.PI) * -0.6 * gem.size;
          scale *= 0.2 + 0.8 * Math.min(1, k * 3);
          gem.hang.copy(mesh.position);
        } else if (gem.t < POP_TIME + HANG_TIME) {
          const k = (gem.t - POP_TIME) / HANG_TIME;
          mesh.position.copy(gem.hang);
          mesh.position.y += Math.sin(k * Math.PI) * 0.25 * gem.size;
          scale *= 1 + 0.18 * Math.sin(k * Math.PI);
        } else {
          const k = Math.min(1, (gem.t - POP_TIME - HANG_TIME) / FLY_TIME);
          const e = k * k * k;
          // Aim at the target screen point, at this gem's own depth.
          tmp.copy(gem.hang).project(camera);
          const aim = getTarget();
          target.set(aim.x, aim.y, tmp.z).unproject(camera);
          mesh.position.lerpVectors(gem.hang, target, e);
          scale *= 1 - 0.6 * k;
          if (k >= 1) {
            gem.onArrive?.();
            release(gem);
            gems.splice(i, 1);
            continue;
          }
        }
        mesh.scale.setScalar(scale);
        const twinkle = 0.75 + 0.5 * Math.abs(Math.sin(gem.t * 9 + i));
        gem.glint.scale.setScalar(1.25 * twinkle);
      }
    },
    dispose: () => {
      gems.forEach(release);
      gems.length = 0;
      geometry.dispose();
      material.dispose();
      glintMat.dispose();
      sparkleTex.dispose();
    },
  };
};
