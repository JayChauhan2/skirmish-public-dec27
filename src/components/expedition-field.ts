import * as THREE from "three";
import { riverCenterX, riverHalfWidth } from "../../server/hex-board";
import { rulers, worldRealms } from "../../server/realm-atlas";
import { patrolShip } from "./blockadeFleet";
import { loadMapModel } from "./map-model";
import type { Expedition, Field } from "../../server/expedition";

// One shared geometry per company. Only the fleet needs a frame update.
export function expeditionField(
  scene: THREE.Scene,
  height: (x: number, z: number) => number,
  reducedMotion: boolean,
) {
  const group = new THREE.Group();
  group.name = "Field companies";
  scene.add(group);
  const templates = new Map<string, THREE.Mesh>();
  let disposed = false,
    started = false,
    boats = new Map<string, ReturnType<typeof patrolShip>>();
  const sync = (war: Expedition, field: Field) => {
    group.clear();
    for (const [id, boat] of boats) {
      if (
        !war.effects.some(
          (e) =>
            e.kind === "blockade" &&
            e.side === id &&
            e.target === boat.ship.userData.target,
        )
      ) {
        boat.dispose();
        boats.delete(id);
      }
    }
    const visible = war.effects.filter((e) =>
      ["guard", "blockade", "siege"].includes(e.kind),
    );
    if (!visible.length) return;
    if (!started) {
      started = true;
      loadMapModel("models/kingdom/expedition.glb")
        .then(({ scene: models }) => {
          models.traverse((m) => {
            if (!(m instanceof THREE.Mesh)) return;
            m.material.dispose();
            if (disposed) {
              m.geometry.dispose();
              return;
            }
            m.material = new THREE.MeshStandardMaterial({
              vertexColors: true,
              side: THREE.DoubleSide,
              roughness: 0.82,
            });
            m.castShadow = m.receiveShadow = true;
            templates.set(m.name, m);
            // Dye only the blue pennants and canvas. Keep timber, brass and linen intact.
            const rival = m.clone();
            rival.name = "ruby-" + m.name;
            rival.geometry = m.geometry.clone();
            const color = rival.geometry.getAttribute("color");
            const dye = new THREE.Color(
              worldRealms[rulers.indexOf(war.ruler) + 1].color,
            );
            for (let i = 0; i < color.count; i++) {
              if (color.getZ(i) > color.getX(i) * 3)
                color.setXYZ(i, dye.r, dye.g, dye.b);
            }
            templates.set("ruby-" + m.name, rival);
          });
          if (!disposed) sync(war, field);
        })
        .catch(() => {
          started = false;
        });
      return;
    }
    for (const e of visible) {
      const site = field.posts.find((p) => p.id === e.target);
      const origin = field.posts.find((p) => p.id === e.from);
      const model = templates
        .get((e.side === "ruby" ? "ruby-" : "") + e.kind)
        ?.clone();
      if (!site || !model) continue;
      const { x, z } = site.position;
      if (e.kind === "blockade") {
        let patrol = boats.get(e.side);
        if (!patrol) {
          model.userData.target = e.target;
          const rival = e.side === "ruby";
          const realm = worldRealms[rival ? rulers.indexOf(war.ruler) + 1 : 0];
          patrol = patrolShip(
            model,
            z,
            rival,
            realm.color,
            performance.now() / 1000,
            reducedMotion,
          );
          boats.set(e.side, patrol);
        }
        group.add(patrol.ship);
        continue;
      } else {
        const angle = origin
          ? Math.atan2(origin.position.x - x, origin.position.z - z)
          : Math.PI * 0.22;
        const radius =
          site.kind === "castle" ? 6 : site.kind === "home" ? 3.25 : 3.8;
        for (const offset of [0, 0.8, -0.8, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
          const a = angle + offset;
          const u = x + radius * Math.sin(a),
            v = z + radius * Math.cos(a);
          if (
            Math.abs(u - riverCenterX(v)) < riverHalfWidth(v) + 1.6 ||
            field.posts.some(
              (p) =>
                p !== site &&
                Math.hypot(u - p.position.x, v - p.position.z) <
                  (p.kind === "castle" ? 6 : 3),
            ) ||
            group.children.some(
              (p) => Math.hypot(u - p.position.x, v - p.position.z) < 3,
            )
          )
            continue;
          model.position.set(u, height(u, v), v);
          model.rotation.y = a;
          break;
        }
        if (model.position.lengthSq() === 0) continue;
      }
      group.add(model);
    }
  };
  return {
    sync,
    ship: (side: string) => boats.get(side)?.ship,
    update(t: number) {
      for (const boat of boats.values()) boat.update(t);
    },
    dispose() {
      for (const boat of boats.values()) boat.dispose();
      boats.clear();
      disposed = true;
      group.removeFromParent();
      for (const m of templates.values()) {
        m.geometry.dispose();
        if (!m.name.startsWith("ruby-"))
          (m.material as THREE.Material).dispose();
      }
    },
  };
}
