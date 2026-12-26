import { createBattleParticles } from "./battleFx";
import * as THREE from "three";

/**
 * Visible destruction when a monument is struck — debris chunks, dust, and a
 * brief shake. Used for dragon conjure hits and troop attacks on castles.
 */

export type MonumentImpact = {
  building: THREE.Object3D | null;
  origin: THREE.Vector3;
  started: number;
  duration: number;
  shake: number;
  update: (time: number, dt: number) => boolean;
};

type Chunk = {
  mesh: THREE.Object3D;
  velocity: THREE.Vector3;
  spin: THREE.Vector3;
};

/**
 * Spray rubble + dust at `at` (local to `parent`). If `building` is given the
 * monument briefly shakes. `intensity` ~1 for a station hit, ~1.6 for a castle.
 */
export const spawnMonumentImpact = (
  parent: THREE.Object3D,
  at: THREE.Vector3,
  opts: {
    particles?: ReturnType<typeof createBattleParticles>;
    building?: THREE.Object3D;
    intensity?: number;
    stone?: number;
    dust?: number;
  } = {},
): MonumentImpact => {
  const intensity = opts.intensity ?? 1;
  const stone = new THREE.Color(opts.stone ?? 0x6a5a4a);
  const dustColor = new THREE.Color(opts.dust ?? 0xb8a890);
  const particles = opts.particles ?? createBattleParticles();
  const ring = at.clone().setY(at.y + .08);
  const chunks: Chunk[] = [];
  const count = Math.round(10 + intensity * 8);
  for (let i = 0; i < count; i++) {
    const piece = new THREE.Object3D();
    const s = 0.25 + Math.random() * 0.55 * intensity;
    piece.scale.set(s, s * (0.6 + Math.random() * 0.8), s * (0.5 + Math.random()));
    piece.position.set(
      (Math.random() - 0.5) * 1.2,
      1.2 + Math.random() * 2.2 * intensity,
      (Math.random() - 0.5) * 1.2,
    );
    piece.rotation.set(Math.random() * 2, Math.random() * 2, Math.random() * 2);
    piece.position.add(at);
    const outward = new THREE.Vector3(
      (Math.random() - 0.5) * 2,
      0.4 + Math.random(),
      (Math.random() - 0.5) * 2,
    ).normalize();
    chunks.push({
      mesh: piece,
      velocity: outward.multiplyScalar(4.5 + Math.random() * 5.5 * intensity),
      spin: new THREE.Vector3(
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
        (Math.random() - 0.5) * 8,
      ),
    });
  }

  // Dust puffs that rise and fade.
  const dusts: { mesh: THREE.Object3D; radius: number; drift: THREE.Vector3 }[] = [];
  for (let i = 0; i < Math.round(5 + intensity * 3); i++) {
    const puff = new THREE.Object3D();
    const s = .36 + Math.random() * .48 * Math.min(intensity, 1.7);
    puff.position.set(
      (Math.random() - 0.5) * 2,
      1.5 + Math.random(),
      (Math.random() - 0.5) * 2,
    );
    puff.position.add(at);
    dusts.push({
      mesh: puff,
      radius: s,
      drift: new THREE.Vector3(
        (Math.random() - 0.5) * 1.2,
        1.5 + Math.random(),
        (Math.random() - 0.5) * 1.2,
      ),
    });
  }

  const building = opts.building ?? null;
  const basePos = building ? building.position.clone() : null;
  const started = performance.now() * 0.001;
  const duration = 1.15 + intensity * 0.35;
  const shake = 0.18 * intensity;

  const update = (time: number, dt: number) => {
    const age = time - started;
    const t = age / duration;
    if (t >= 1) {
      if (!opts.particles) particles.dispose();
      if (building && basePos) building.position.copy(basePos);
      return false;
    }

    if (!opts.particles) particles.beginFrame();
    const fade = THREE.MathUtils.clamp((1 - t) / .55, 0, 1);
    for (const chunk of chunks) {
      chunk.velocity.y -= 18 * dt;
      chunk.mesh.position.addScaledVector(chunk.velocity, dt);
      chunk.mesh.rotation.x += chunk.spin.x * dt;
      chunk.mesh.rotation.y += chunk.spin.y * dt;
      chunk.mesh.rotation.z += chunk.spin.z * dt;
      if (chunk.mesh.position.y < at.y + 0.05) {
        chunk.mesh.position.y = at.y + 0.05;
        chunk.velocity.y *= -0.25;
        chunk.velocity.x *= 0.7;
        chunk.velocity.z *= 0.7;
      }
      chunk.mesh.scale.multiplyScalar(Math.pow(.995, dt * 60));
      particles.drawStone(parent, chunk.mesh, stone, fade);
    }

    // Keep the garrison readable throughout the duel, even on a castle hit.
    const dustAge = THREE.MathUtils.clamp(age / .85, 0, 1);
    if (dustAge < 1) {
      for (const dust of dusts) {
        dust.mesh.position.addScaledVector(dust.drift, dt);
        particles.drawDust(parent, dust.mesh.position, dust.radius * (1 + dustAge * .7), dustColor, .26 * (1 - dustAge));
      }
    }

    const ringT = Math.min(1, t * 2.2);
    if (ringT < 1) particles.drawShock(parent, ring, 1 + ringT * 4.5 * intensity, dustColor, .7 * (1 - ringT));

    if (building && basePos && age < 0.45) {
      const damp = 1 - age / 0.45;
      building.position.x =
        basePos.x + Math.sin(age * 55) * shake * damp;
      building.position.z =
        basePos.z + Math.cos(age * 48) * shake * damp * 0.7;
    } else if (building && basePos) {
      building.position.copy(basePos);
    }

    return true;
  };

  return {
    building,
    origin: at.clone(),
    started,
    duration,
    shake,
    update,
  };
};
