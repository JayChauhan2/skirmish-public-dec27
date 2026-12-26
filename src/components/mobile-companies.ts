import * as THREE from "three";
import {
  units,
  type Side,
  type Dispatch,
  type Field,
  type Expedition,
  type Battalion,
} from "../../server/expedition";
import {
  marchHeight,
  riverCenterX,
  riverHalfWidth,
} from "../../server/hex-board";

const figures = { cavalry: "knight", engines: "catapult", rangers: "scout" };
type Detachment = {
  actor: THREE.Group;
  side: Side;
  unit: Battalion;
  path?: THREE.Vector3[];
  start: number;
  returns: boolean;
  station?: string;
};
export function mobileCompanies(
  create: (kind: string, side: Side) => THREE.Group,
  height: (x: number, z: number) => number,
  reduced: boolean,
) {
  const groups: Detachment[] = [];
  const place = (d: Detachment, field: Field, id?: string) => {
    const p = field.posts.find((a) => a.id === id && a.owner === d.side);
    d.actor.visible = !!p;
    if (!p) return;
    const { x, z } = p.position,
      r = p.kind === "castle" ? 6.6 : 3.1;
    for (let i = 0; i < 12; i++) {
      const angle = ((i + units.indexOf(d.unit) * 4) * Math.PI) / 6;
      const a = x + r * Math.cos(angle),
        b = z + r * Math.sin(angle);
      if (
        Math.abs(a - riverCenterX(b)) < riverHalfWidth(b) + 0.8 ||
        field.posts.some(
          (q) =>
            q !== p && Math.hypot(a - q.position.x, b - q.position.z) < 2.6,
        )
      )
        continue;
      return new THREE.Vector3(a, height(a, b) + 0.04, b);
    }
    return new THREE.Vector3(x, height(x, z) + 0.04, z + r);
  };
  return {
    actor(side: Side, unit: Battalion) {
      return groups.find(d => d.side === side && d.unit === unit)?.actor;
    },
    sync(w: Expedition, f: Field, event?: Dispatch) {
      if (!groups.length)
        for (const side of ["player", "ruby"] as const)
          for (const unit of units) {
            const actor = create(figures[unit], side);
            actor.name = side + "-" + unit;
            actor.scale.setScalar(unit === "engines" ? 1.48 : 1.32);
            groups.push({ actor, side, unit, start: 0, returns: false });
          }
      for (const d of groups) {
        const id = w.stations[d.side][d.unit];
        const motion =
          event?.side === d.side && event.unit === d.unit && event.route;
        if (!motion && id && d.station === id) continue;
        const dest = place(d, f, id);
        d.station = id;
        d.path = undefined;
        d.actor.userData.moving = false;
        if (!dest) continue;
        if (!motion || reduced) {
          d.actor.position.copy(dest);
          d.actor.rotation.y = d.side === "player" ? -1.57 : 1.57;
          continue;
        }
        d.returns = event.action === "strike";
        const pts = motion.map(
          (p) => new THREE.Vector3(p.x, marchHeight(p), p.z),
        );
        const trim = Math.min(Math.floor(pts.length / 3), 8);
        d.path = [
          d.actor.position.clone(),
          ...pts.slice(trim, pts.length - trim),
        ];
        if (!d.returns) d.path.push(dest);
        d.actor.userData.moving = true;
        d.start = performance.now();
      }
    },
    update(dt: number, animate: (g: THREE.Group, dt: number) => void) {
      for (const d of groups) {
        const a = d.actor;
        if (!a.visible) continue;
        if (d.path) {
          const t = Math.min(
            1,
            (performance.now() - d.start) / (d.returns ? 1100 : 880),
          );
          const k =
            (d.returns ? 1 - Math.abs(2 * t - 1) : t) * (d.path.length - 1);
          const i = Math.min(Math.floor(k), d.path.length - 2),
            p = d.path[i],
            q = d.path[i + 1];
          a.position.lerpVectors(p, q, k - i);
          a.rotation.y =
            Math.atan2(q.x - p.x, q.z - p.z) +
            (d.returns && t > 0.5 ? Math.PI : 0);
          if (t === 1) {
            d.path = undefined;
            a.userData.moving = false;
            a.rotation.y = d.side === "player" ? -1.57 : 1.57;
          }
        }
        if (!reduced) animate(a, dt);
      }
    },
  };
}
