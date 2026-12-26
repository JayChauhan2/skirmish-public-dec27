import { batchKeep } from "./kingdom-keep-details";
import * as THREE from "three";
import { buildCivCottage, buildCivOutpost, fillCivCastle, getSurfaceMat } from "./civ-buildings";

const STONE = 0xb9b4a8;
const STONE_DARK = 0x8d887c;
const WOOD = 0x7a5536;
const WOOD_DARK = 0x5a3d27;
const createMaterial = (color: number, roughness = 0.78) => {
  if (color === STONE || color === STONE_DARK || color === 0xe6d2a6)
    return getSurfaceMat(color, "stone", 3, 2).clone();
  if (color === WOOD || color === WOOD_DARK || color === 0x8f7658)
    return getSurfaceMat(color, "plank", 2, 1).clone();
  if (color === 0x386ba3) return getSurfaceMat(color, "shingle", 4, 2).clone();
  return new THREE.MeshStandardMaterial({ color, roughness, flatShading: false });
};

// The same pieces the kingdom map places. The builder list renders this group
// instead of a separate drawing.
export const buildBuilderMonumentGroup = (type: string, x = 0, z = 0) => {
  const group = makeMonument(type, x, z, false);
  batchKeep(group);
  return group;
};

function makeMonument(type: string, x: number, z: number, icon: boolean) {
  const materials = new Map<number, THREE.MeshStandardMaterial>();
  const mat = (color: number) => {
    if (!materials.has(color)) materials.set(color, createMaterial(color));
    return materials.get(color)!;
  };
  const group = new THREE.Group();
  const add = (geometry: THREE.BufferGeometry, color: number, y = 0) => {
    const mesh = new THREE.Mesh(geometry, mat(color));
    mesh.position.y = y;
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  if (icon && !type.startsWith("station"))
    add(new THREE.CylinderGeometry(1.45, 1.62, 0.18, 12), 0x8f7658, 0.09);

  // ---- Map Builder flair: each piece is a small diorama, not a placeholder ----
  const put = (
    geometry: THREE.BufferGeometry,
    color: number,
    x: number,
    y: number,
    z: number,
    emissive = 0,
  ) => {
    const material = emissive ? createMaterial(color) : mat(color);
    if (emissive) {
      material.emissive = new THREE.Color(emissive);
      material.emissiveIntensity = 0.9;
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  const GOLD = 0xe8b84a;
  const LEAF = 0x4f9a3c;
  const LEAF_LIGHT = 0x7cc152;
  const B = icon ? 0.18 : 0; // Only inventory icons sit on a base disc.

  if (type === "forge" || type === "guildhall") {
    const gate = type === "forge";
    const tint = gate ? 0x255688 : 0x883c89;
    put(new THREE.CylinderGeometry(1.36, 1.52, .25, 8), STONE_DARK, 0, B + .125, 0);
    for (const x of gate ? [-.83, .83] : [0]) {
      const h = gate ? 1.58 : 1.95;
      const r = gate ? .49 : .82;
      put(new THREE.CylinderGeometry(r, r + .09, h, 8), 0xe6d2a6, x, B + .25 + h/2, 0);
      for (const y of [.34, h + .18])
        put(new THREE.CylinderGeometry(r + .12, r + .12, .16, 8), GOLD, x, B + y, 0);
      put(new THREE.ConeGeometry(r + .19, .86, 8), tint, x, B + h + .69, 0);
      put(new THREE.OctahedronGeometry(.19), GOLD, x, B + h + 1.2, 0, 0x934b04);
      for (let i = 0; i < 8; i++) {
        const a = Math.PI * (i + .5) / 4;
        put(new THREE.BoxGeometry(.17, .56, .09), tint, x + r*Math.cos(a), B + 1.09, r*Math.sin(a)).rotation.y = Math.PI/2-a;
      }
    }
    if (gate) {
      put(new THREE.BoxGeometry(1.65,.31,.65), STONE_DARK, 0,B+1.54,0);
      for (const x of [-.22,0,.22]) put(new THREE.CylinderGeometry(.04,.04,1.18,6), GOLD, x,B+.83,0);
    }
    put(new THREE.OctahedronGeometry(.37), gate ? 0x65eaff : 0xffcb46, 0, B + (gate ? 1.55 : 1.24), gate ? .36 : .85, gate ? 0x197fa9 : 0xa95500);
    return group;
  }

  if (type === "bannerpost") {
    put(new THREE.CylinderGeometry(0.5, 0.6, 0.22, 10), STONE_DARK, 0, B + 0.11, 0);
    put(new THREE.CylinderGeometry(0.36, 0.44, 0.2, 10), STONE, 0, B + 0.32, 0);
    put(new THREE.CylinderGeometry(0.06, 0.08, 3.1, 8), WOOD_DARK, 0, B + 1.95, 0);
    const bar = put(new THREE.CylinderGeometry(0.045, 0.045, 1.3, 8), WOOD_DARK, 0, B + 3.3, 0);
    bar.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.08, 10, 8), GOLD, s * 0.65, B + 3.3, 0);
    put(new THREE.ConeGeometry(0.1, 0.3, 8), GOLD, 0, B + 3.65, 0);
    // Swallow-tailed cloth with a gold border and sun emblem.
    const cloth = new THREE.Shape();
    cloth.moveTo(-0.55, 0);
    cloth.lineTo(0.55, 0);
    cloth.lineTo(0.55, -1.7);
    cloth.lineTo(0, -1.35);
    cloth.lineTo(-0.55, -1.7);
    cloth.closePath();
    const banner = put(new THREE.ExtrudeGeometry(cloth, { depth: 0.04, bevelEnabled: false }), 0x2b5784, 0, B + 3.26, 0.04);
    banner.rotation.x = 0.06;
    const trim = new THREE.Shape();
    trim.moveTo(-0.55, 0);
    trim.lineTo(0.55, 0);
    trim.lineTo(0.55, -0.16);
    trim.lineTo(-0.55, -0.16);
    trim.closePath();
    put(new THREE.ExtrudeGeometry(trim, { depth: 0.05, bevelEnabled: false }), GOLD, 0, B + 3.26, 0.045);
    put(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 16), GOLD, 0, B + 2.55, 0.1).rotation.x = Math.PI / 2;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const ray = put(new THREE.ConeGeometry(0.05, 0.14, 4), GOLD, Math.cos(a) * 0.29, B + 2.55 + Math.sin(a) * 0.29, 0.1);
      ray.rotation.z = a - Math.PI / 2;
    }
    return group;
  }
  if (type === "garden") {
    // Clipped hedge ring with a gap, flower beds and a small ornamental tree.
    const hedge = put(new THREE.TorusGeometry(1.08, 0.2, 8, 28, Math.PI * 1.7), LEAF, 0, B + 0.2, 0);
    hedge.rotation.set(Math.PI / 2, 0, Math.PI * 0.65);
    hedge.scale.z = 1.25;
    put(new THREE.CylinderGeometry(0.86, 0.86, 0.06, 20), 0x6a4a30, 0, B + 0.03, 0);
    const petals = [0xf06aa0, 0xffd84a, 0xf2f2f2, 0xe2553f, 0xb07af0];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const r = 0.52 + (i % 2) * 0.18;
      put(new THREE.SphereGeometry(0.07, 8, 6), 0x3f8f35, Math.cos(a) * r, B + 0.1, Math.sin(a) * r);
      put(new THREE.SphereGeometry(0.075, 8, 6), petals[i % petals.length], Math.cos(a) * r, B + 0.19, Math.sin(a) * r);
    }
    put(new THREE.CylinderGeometry(0.07, 0.1, 0.8, 8), WOOD, 0, B + 0.4, 0);
    put(new THREE.IcosahedronGeometry(0.46, 1), LEAF_LIGHT, 0, B + 1.0, 0);
    put(new THREE.IcosahedronGeometry(0.32, 1), LEAF, 0.22, B + 1.28, 0.1);
    put(new THREE.IcosahedronGeometry(0.28, 1), LEAF_LIGHT, -0.2, B + 1.3, -0.12);
    return group;
  }
  if (type === "fountain") {
    put(new THREE.CylinderGeometry(1.12, 1.2, 0.34, 20), STONE_DARK, 0, B + 0.17, 0);
    const rim = put(new THREE.TorusGeometry(1.06, 0.1, 8, 28), STONE, 0, B + 0.36, 0);
    rim.rotation.x = Math.PI / 2;
    put(new THREE.CylinderGeometry(0.96, 0.96, 0.04, 24), 0x58c4ee, 0, B + 0.33, 0, 0x1f7fc0);
    put(new THREE.CylinderGeometry(0.16, 0.24, 0.8, 12), STONE, 0, B + 0.72, 0);
    put(new THREE.CylinderGeometry(0.52, 0.2, 0.2, 16), STONE, 0, B + 1.2, 0);
    put(new THREE.CylinderGeometry(0.46, 0.46, 0.03, 20), 0x7fd6f5, 0, B + 1.3, 0, 0x1f7fc0);
    put(new THREE.CylinderGeometry(0.07, 0.11, 0.34, 10), STONE, 0, B + 1.46, 0);
    // Water jet and falling arcs.
    const water = createMaterial(0xbfeaff);
    water.transparent = true;
    water.opacity = 0.75;
    water.emissive = new THREE.Color(0x3fa8e0);
    water.emissiveIntensity = 0.6;
    const jet = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.6, 10), water);
    jet.position.set(0, B + 1.9, 0);
    group.add(jet);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 6, 12, Math.PI * 0.55), water);
      arc.position.set(Math.cos(a) * 0.36, B + 1.25, Math.sin(a) * 0.36);
      arc.rotation.set(0, -a, 0.35);
      group.add(arc);
      put(new THREE.SphereGeometry(0.05, 8, 6), 0xdff4ff, Math.cos(a) * 0.72, B + 0.42, Math.sin(a) * 0.72, 0x3fa8e0);
    }
    return group;
  }
  if (type === "lantern") {
    put(new THREE.CylinderGeometry(0.34, 0.42, 0.2, 10), STONE_DARK, 0, B + 0.1, 0);
    put(new THREE.CylinderGeometry(0.22, 0.3, 0.16, 10), STONE, 0, B + 0.28, 0);
    put(new THREE.CylinderGeometry(0.055, 0.075, 2.4, 8), 0x2e2a2c, 0, B + 1.55, 0);
    const arm = put(new THREE.TorusGeometry(0.42, 0.035, 6, 14, Math.PI / 2), 0x2e2a2c, 0, B + 2.4, 0);
    arm.rotation.z = Math.PI / 2 - Math.PI / 2;
    put(new THREE.CylinderGeometry(0.012, 0.012, 0.22, 4), 0x2e2a2c, 0.42, B + 2.3, 0);
    // Glowing lamp: iron frame, warm panes, pointed cap.
    put(new THREE.BoxGeometry(0.3, 0.38, 0.3), 0xffd76a, 0.42, B + 2.0, 0, 0xffa62a);
    for (const [fx, fz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      put(new THREE.BoxGeometry(0.04, 0.42, 0.04), 0x2e2a2c, 0.42 + fx * 0.15, B + 2.0, fz * 0.15);
    }
    put(new THREE.BoxGeometry(0.36, 0.04, 0.36), 0x2e2a2c, 0.42, B + 1.8, 0);
    const cap = put(new THREE.ConeGeometry(0.3, 0.24, 4), 0x2e2a2c, 0.42, B + 2.33, 0);
    cap.rotation.y = Math.PI / 4;
    return group;
  }
  if (type === "campfire") {
    put(new THREE.CylinderGeometry(0.78, 0.86, 0.06, 14), 0x4a443c, 0, B + 0.03, 0);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const rock = put(new THREE.DodecahedronGeometry(0.15 + (i % 3) * 0.03, 0), i % 2 ? STONE : STONE_DARK, Math.cos(a) * 0.66, B + 0.12, Math.sin(a) * 0.66);
      rock.rotation.set(a, a * 2, 0);
      rock.scale.y = 0.75;
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI + 0.3;
      const log = put(new THREE.CylinderGeometry(0.075, 0.085, 0.95, 8), i % 2 ? WOOD : WOOD_DARK, 0, B + 0.2 + i * 0.03, 0);
      log.rotation.set(Math.PI / 2 - 0.28, 0, 0);
      log.rotation.y = a;
      log.rotation.order = "YXZ";
    }
    const flameProfile = [
      new THREE.Vector2(0.001, 0),
      new THREE.Vector2(0.3, 0.14),
      new THREE.Vector2(0.27, 0.42),
      new THREE.Vector2(0.14, 0.72),
      new THREE.Vector2(0.001, 1.1),
    ];
    put(new THREE.LatheGeometry(flameProfile, 12), 0xff5a1f, 0, B + 0.18, 0, 0xff3a00);
    put(new THREE.LatheGeometry(flameProfile, 12), 0xffb52e, 0.03, B + 0.2, 0.02, 0xff9a00).scale.setScalar(0.66);
    put(new THREE.LatheGeometry(flameProfile, 12), 0xfff0a0, -0.02, B + 0.22, 0, 0xffe070).scale.setScalar(0.36);
    for (const [ex, ey, ez] of [[0.2, 1.25, 0.1], [-0.15, 1.45, -0.1], [0.05, 1.65, 0.15]]) {
      put(new THREE.SphereGeometry(0.035, 6, 5), 0xffd060, ex, B + ey, ez, 0xffa020);
    }
    return group;
  }
  if (type === "farm") {
    put(new THREE.BoxGeometry(2.2, 0.12, 1.7), 0x6a4a30, 0, B + 0.06, 0);
    for (let r = 0; r < 4; r++) {
      const z = -0.6 + r * 0.4;
      put(new THREE.BoxGeometry(2.0, 0.07, 0.2), 0x7d5a3a, 0, B + 0.14, z);
      for (let c = 0; c < 7; c++) {
        const x = -0.84 + c * 0.28;
        if (r % 2) {
          // Wheat: a stalk with a golden head.
          put(new THREE.CylinderGeometry(0.015, 0.02, 0.36, 5), 0x9fb04a, x, B + 0.34, z);
          put(new THREE.CapsuleGeometry(0.04, 0.12, 3, 6), 0xe6c44a, x, B + 0.58, z);
        } else {
          // Cabbage rows.
          put(new THREE.IcosahedronGeometry(0.1, 1), c % 2 ? LEAF_LIGHT : LEAF, x, B + 0.24, z).scale.y = 0.8;
        }
      }
    }
    // Post-and-rail fence on three sides.
    const post = (x: number, z: number) => put(new THREE.BoxGeometry(0.09, 0.5, 0.09), WOOD_DARK, x, B + 0.25, z);
    for (const x of [-1.15, -0.4, 0.4, 1.15]) post(x, -0.9);
    for (const z of [-0.9, 0, 0.9]) {
      post(-1.15, z);
      post(1.15, z);
    }
    for (const y of [0.2, 0.4]) {
      put(new THREE.BoxGeometry(2.3, 0.05, 0.05), WOOD, 0, B + y, -0.9);
      for (const x of [-1.15, 1.15]) put(new THREE.BoxGeometry(0.05, 0.05, 1.8), WOOD, x, B + y, 0);
    }
    const bale = put(new THREE.CylinderGeometry(0.22, 0.22, 0.36, 14), 0xe0c060, 0.8, B + 0.3, 0.98);
    bale.rotation.z = Math.PI / 2;
    return group;
  }
  if (type === "windmill") {
    put(new THREE.CylinderGeometry(0.62, 0.98, 2.6, 16), 0xe6d2a6, 0, B + 1.3, 0);
    put(new THREE.CylinderGeometry(1.02, 1.06, 0.2, 16), STONE_DARK, 0, B + 0.1, 0);
    put(new THREE.CylinderGeometry(0.7, 0.66, 0.14, 16), WOOD_DARK, 0, B + 2.62, 0);
    put(new THREE.ConeGeometry(0.82, 0.95, 16), 0x386ba3, 0, B + 3.15, 0);
    put(new THREE.SphereGeometry(0.07, 8, 6), GOLD, 0, B + 3.66, 0);
    put(new THREE.BoxGeometry(0.4, 0.66, 0.08), WOOD_DARK, 0, B + 0.5, 0.94);
    put(new THREE.BoxGeometry(0.24, 0.3, 0.06), 0xffe699, 0, B + 1.7, 0.74, 0xffb040);
    // Sails: a hub with four lattice blades, tilted off vertical.
    const hub = new THREE.Group();
    hub.position.set(0, B + 2.3, 0.78);
    hub.rotation.z = 0.5;
    hub.name = "mill-sails";
    group.add(hub);
    const hubAdd = (geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number) => {
      const mesh = new THREE.Mesh(geometry, mat(color));
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      hub.add(mesh);
      return mesh;
    };
    hubAdd(new THREE.CylinderGeometry(0.12, 0.12, 0.3, 10), WOOD_DARK, 0, 0, 0).rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Group();
      blade.rotation.z = (i * Math.PI) / 2;
      blade.position.z = 0.12;
      hub.add(blade);
      const spar = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.5, 0.05), mat(WOOD_DARK));
      spar.position.y = 0.75;
      blade.add(spar);
      const sail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.1, 0.02), mat(0xf4ecd8));
      sail.position.set(0.24, 0.9, 0);
      sail.castShadow = true;
      blade.add(sail);
      for (let k = 0; k < 4; k++) {
        const slat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.03, 0.04), mat(WOOD));
        slat.position.set(0.24, 0.42 + k * 0.32, 0.01);
        blade.add(slat);
      }
    }
    return group;
  }
  if (type === "well") {
    put(new THREE.CylinderGeometry(0.66, 0.72, 0.6, 14), STONE, 0, B + 0.3, 0);
    const lip = put(new THREE.TorusGeometry(0.66, 0.08, 8, 20), STONE_DARK, 0, B + 0.6, 0);
    lip.rotation.x = Math.PI / 2;
    put(new THREE.CylinderGeometry(0.56, 0.56, 0.04, 16), 0x3f9fd0, 0, B + 0.5, 0, 0x1a5f9a);
    for (const s of [-1, 1]) put(new THREE.BoxGeometry(0.11, 1.5, 0.11), WOOD_DARK, s * 0.62, B + 1.05, 0);
    const axle = put(new THREE.CylinderGeometry(0.06, 0.06, 1.3, 8), WOOD, 0, B + 1.5, 0);
    axle.rotation.z = Math.PI / 2;
    const crank = put(new THREE.BoxGeometry(0.05, 0.3, 0.05), 0x2e2a2c, 0.72, B + 1.4, 0);
    crank.rotation.z = 0.3;
    put(new THREE.CylinderGeometry(0.015, 0.015, 0.55, 5), 0xcdb98a, 0, B + 1.22, 0);
    put(new THREE.CylinderGeometry(0.15, 0.12, 0.22, 10), WOOD, 0, B + 0.88, 0);
    // Little gabled roof.
    for (const s of [-1, 1]) {
      const slope = put(new THREE.BoxGeometry(1.6, 0.07, 0.72), 0xb5523c, 0, B + 2.0, s * 0.27);
      slope.rotation.x = s * 0.72;
    }
    put(new THREE.BoxGeometry(1.64, 0.08, 0.1), WOOD_DARK, 0, B + 2.24, 0);
    return group;
  }
  if (type === "market") {
    put(new THREE.BoxGeometry(1.9, 0.55, 0.8), WOOD, 0, B + 0.28, 0.1);
    put(new THREE.BoxGeometry(2.0, 0.07, 0.9), 0xcaa46a, 0, B + 0.58, 0.1);
    for (const [px, pz] of [[-0.92, -0.42], [0.92, -0.42], [-0.92, 0.6], [0.92, 0.6]]) {
      put(new THREE.CylinderGeometry(0.05, 0.06, 1.75, 8), WOOD_DARK, px, B + 0.88, pz);
    }
    // Striped awning sloping toward the front.
    const awning = new THREE.Group();
    awning.position.set(0, B + 1.78, 0.1);
    awning.rotation.x = 0.28;
    group.add(awning);
    for (let i = 0; i < 8; i++) {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.265, 0.06, 1.35), mat(i % 2 ? 0xf4ecd8 : 0xd8453a));
      stripe.position.x = -0.93 + i * 0.265;
      stripe.castShadow = true;
      awning.add(stripe);
      const scallop = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.132, 0.04, 10, 1, false, 0, Math.PI), mat(i % 2 ? 0xf4ecd8 : 0xd8453a));
      scallop.rotation.set(Math.PI / 2, 0, Math.PI / 2);
      scallop.rotation.order = "ZXY";
      scallop.position.set(-0.93 + i * 0.265, -0.03, 0.68);
      awning.add(scallop);
    }
    // Goods on the counter, crates and a barrel beside it.
    const fruit = [0xe2553f, 0xf2a03a, 0x7cc152, 0xf0d04a];
    for (let i = 0; i < 12; i++) {
      put(new THREE.SphereGeometry(0.075, 8, 6), fruit[i % 4], -0.75 + (i % 6) * 0.3, B + 0.69, -0.02 + Math.floor(i / 6) * 0.24);
    }
    put(new THREE.BoxGeometry(0.4, 0.34, 0.4), 0x9c7447, -1.15, B + 0.17, 0.75).rotation.y = 0.3;
    put(new THREE.CylinderGeometry(0.2, 0.18, 0.46, 12), WOOD, 1.2, B + 0.23, 0.72);
    put(new THREE.TorusGeometry(0.2, 0.02, 6, 16), 0x2e2a2c, 1.2, B + 0.34, 0.72).rotation.x = Math.PI / 2;
    return group;
  }

  if (type === "house" || type === "cottage") {
    const roofs = [0xc85b43, 0x456c8c, 0x5c8f4a, 0xe0a23a, 0x7a4e9a, 0xc46b8a];
    const paint = Math.abs(Math.round(x * 3 + z * 5)) % roofs.length;
    buildCivCottage(group, "player", { roofColor: roofs[paint], scale: 0.95 });
  } else if (type.startsWith("station")) {
    const variant = Number(type.slice(7)) || 1;
    buildCivOutpost(group, "player", { variant, scale: 0.85 });
  } else if (type === "watchtower") {
    buildCivOutpost(group, "player", { variant: 1, scale: 0.85 });
  } else if (type === "castle") {
    fillCivCastle(group, "player");
    group.scale.setScalar(0.55);
  } else if (type === "cottage") {
    add(new THREE.CylinderGeometry(0.98, 1.12, 1.34, 8), 0xe0bd78, 0.76);
    add(new THREE.ConeGeometry(1.36, 1.24, 7), 0xc85b43, 1.98);
  } else if (type === "stable") {
    add(new THREE.BoxGeometry(2.5, 0.18, 1.75), 0x9b7b58, 0.18);
    const back = add(new THREE.BoxGeometry(2.3, 1.48, 0.16), 0xb18d63, 0.92);
    back.position.z = -0.78;
    add(new THREE.ConeGeometry(1.76, 0.8, 4), 0x6f8fa0, 1.86);
  } else if (type === "storage") {
    add(new THREE.CylinderGeometry(1.04, 1.22, 1.42, 10), 0x9d6a3d, 0.81);
    const fill = add(new THREE.SphereGeometry(0.95, 10, 7), 0xe568d3, 1.46);
    fill.scale.y = 0.55;
  } else if (type === "trainingyard") {
    add(new THREE.CylinderGeometry(1.56, 1.56, 0.13, 12), 0xbda978, 0.13);
    for (let i = 0; i < 4; i++) {
      const post = add(new THREE.CylinderGeometry(0.07, 0.09, 1.12, 5), 0x765139, 0.65);
      post.position.set(Math.cos(i * Math.PI / 2) * 1.18, 0.65, Math.sin(i * Math.PI / 2) * 1.18);
    }
  } else if (type === "signpost") {
    add(new THREE.CylinderGeometry(0.06, 0.09, 1.5, 6), 0x755038, 0.81);
    const arm = add(new THREE.BoxGeometry(1.12, 0.25, 0.1), 0xceb16c, 1.23);
    arm.position.x = 0.28;
    arm.rotation.y = 0.2;
  } else {
    add(new THREE.CylinderGeometry(0.045, 0.06, 1.55, 6), 0x5e4b3b, 0.84);
    add(new THREE.OctahedronGeometry(0.19), 0xf2d77b, 1.62);
  }
  return group;
};

const thumbs = new Map<string, string>();
let thumbRenderer: THREE.WebGLRenderer | undefined;
let thumbScene: THREE.Scene | undefined;
let thumbCamera: THREE.OrthographicCamera | undefined;
let thumbLighted = false;

const disposeGroup = (group: THREE.Object3D) => {
  group.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return;
    node.geometry.dispose();
    const materials = Array.isArray(node.material) ? node.material : [node.material];
    materials.forEach((material) => material.dispose());
  });
};

// One still of the map model, from the same corner the kingdom camera uses.
export const builderMonumentThumbnail = (type: string) => {
  const cached = thumbs.get(type);
  if (cached) return cached;
  if (typeof document === "undefined") return "";
  try {
    if (!thumbRenderer) {
      thumbRenderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
      });
      thumbRenderer.setPixelRatio(2);
      thumbRenderer.setSize(196, 144, false);
      thumbRenderer.setClearColor(0x000000, 0);
      thumbRenderer.outputColorSpace = THREE.SRGBColorSpace;
      thumbScene = new THREE.Scene();
      thumbCamera = new THREE.OrthographicCamera(-2, 2, 1.6, -1.6, 0.1, 80);
    }
    const scene = thumbScene!;
    const camera = thumbCamera!;
    if (!thumbLighted) {
      scene.add(new THREE.HemisphereLight(0xf3f1e8, 0x557750, 2.0));
      const sun = new THREE.DirectionalLight(0xfff4d4, 2.5);
      sun.position.set(12, 18, 14);
      scene.add(sun);
      thumbLighted = true;
    }
    const previous = scene.getObjectByName("thumb-subject");
    if (previous) {
      scene.remove(previous);
      disposeGroup(previous);
    }
    const subject = new THREE.Group();
    subject.name = "thumb-subject";
    const model = makeMonument(type, 1, -2, true);
    batchKeep(model);
    subject.add(model);
    scene.add(subject);
    subject.updateMatrixWorld(true);
    // Fit the projected silhouette including the front lip of the base.
    camera.position.set(21, 24, 22);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    const bounds = new THREE.Box3();
    const vertex = new THREE.Vector3();
    model.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const view = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, node.matrixWorld);
      const position = node.geometry.attributes.position;
      for (let i = 0; i < position.count; i++) {
        bounds.expandByPoint(vertex.fromBufferAttribute(position, i).applyMatrix4(view));
      }
    });
    const center = bounds.getCenter(new THREE.Vector3());
    const size = bounds.getSize(new THREE.Vector3());
    const aspect = thumbRenderer.domElement.width / thumbRenderer.domElement.height;
    const halfHeight = Math.max(size.x / aspect, size.y) * .54;
    camera.left = center.x - halfHeight * aspect;
    camera.right = center.x + halfHeight * aspect;
    camera.top = center.y + halfHeight;
    camera.bottom = center.y - halfHeight;
    camera.updateProjectionMatrix();
    thumbRenderer.render(scene, camera);
    const url = thumbRenderer.domElement.toDataURL("image/png");
    thumbs.set(type, url);
    return url;
  } catch {
    return "";
  }
};
