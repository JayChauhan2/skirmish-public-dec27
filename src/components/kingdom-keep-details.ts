import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const hexTowers = [
  [-3.75, -2.165063509], [3.75, -2.165063509], [-3.75, 2.165063509], [3.75, 2.165063509],
] as const;
const tau = Math.PI * 2;

/** Relief masonry for the four-turret keeps. */
export function addKingdomKeepDetails(keep: THREE.Object3D, faction: "ruby" | "player", hexFootprint = true, roofColor?: number) {
  const ruby = faction === "ruby";
  const half = ruby ? 3.6 : 3.2;
  const towers = hexFootprint ? hexTowers : [[-half,-half],[half,-half],[-half,half],[half,half]];
  const shaftBottom = ruby ? .85 : .65;
  const shaftHeight = ruby ? 6.2 : 5.2;
  const towerRadius = ruby ? 1.45 : 1.35;
  const top = shaftBottom + shaftHeight;
  const parapetDepth = ruby ? .45 : .42;
  const roofBase = top + parapetDepth + (ruby ? .72 : .65);
  const roofRadius = towerRadius * (ruby ? 1.3 : 1.25);
  const roofHeight = ruby ? 2.6 : 2.1;
  const stone = ruby ? 0xb7a18b : 0xb7af97;
  const wornStone = ruby ? 0x9b806b : 0x999485;
  const brightStone = ruby ? 0xcab39a : 0xcec6ad;
  const crevice = ruby ? 0x3f2b24 : 0x37312b;
  const roofStone = roofColor === undefined ? (ruby ? 0x753f3a : 0x3f5470) : new THREE.Color(roofColor).multiplyScalar(.74).getHex();
  const roofShadow = roofColor === undefined ? (ruby ? 0x592f2e : 0x303e50) : new THREE.Color(roofColor).multiplyScalar(.46).getHex();
  const surfaces: THREE.BufferGeometry[] = [];
  const colors = new THREE.Color();

  function add(geometry: THREE.BufferGeometry, color: number) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (part !== geometry) geometry.dispose();
    const count = part.attributes.position.count;
    const values = new Float32Array(count * 3);
    colors.setHex(color);
    for (let i = 0; i < count; i++) colors.toArray(values, i * 3);
    part.setAttribute("color", new THREE.BufferAttribute(values, 3));
    part.deleteAttribute("uv");
    surfaces.push(part);
  }

  function block(x: number, y: number, z: number, width: number, height: number, depth: number,
    color: number, angle = 0) {
    add(new THREE.BoxGeometry(width, height, depth).rotateY(angle).translate(x, y, z), color);
  }

  function around(tx: number, tz: number, angle: number, y: number, radius: number,
    width: number, height: number, depth: number, color: number) {
    block(tx + Math.sin(angle) * radius, y, tz + Math.cos(angle) * radius, width, height, depth, color, angle);
  }

  for (const [tx, tz] of towers) {
    const segments = ruby ? 22 : 20;
    for (const [rise, thickness, tone] of [
      [-.035, .091, roofShadow], [.045, .062, roofStone], [.265, .051, roofStone], [.50, .046, roofStone],
    ] as const) {
      const radiusAtCourse = roofRadius * (1 - Math.max(0, rise) / roofHeight);
      add(new THREE.CylinderGeometry(radiusAtCourse - .018, radiusAtCourse + .058, thickness, segments)
        .translate(tx, roofBase + rise, tz), tone);
    }

    for (let i = 0; i < 14; i++) {
      const angle = i * tau / 14;
      const firstCourse = i % 3 === 0 ? wornStone : stone;
      around(tx, tz, angle, top + .12, towerRadius * 1.035, .24, .48, .22, firstCourse);
      around(tx, tz, angle, top + .31, towerRadius * 1.12, .31, .26, .19, brightStone);
      if (i % 2 === 0) around(tx, tz, angle, roofBase - .17, towerRadius * 1.17, .35, .21, .18, firstCourse);
    }

    const slitY = shaftBottom + shaftHeight * (ruby ? .37 : .57);
    for (const angle of [Math.PI / 4, Math.PI * .75, Math.PI * 1.25, Math.PI * 1.75]) {
      const at = towerRadius * .988;
      around(tx, tz, angle, slitY, at, .17, .66, .075, crevice);
      around(tx, tz, angle, slitY - .34, at, .35, .11, .20, brightStone);
      around(tx, tz, angle, slitY + .38, at, .35, .14, .17, stone);
      for (const side of [-1, 1]) {
        const offset = .142 * side;
        block(tx + Math.sin(angle) * at + Math.cos(angle) * offset, slitY,
          tz + Math.cos(angle) * at - Math.sin(angle) * offset, .11, .67, .11, wornStone, angle);
      }
    }
  }

  const gateZ = ruby ? 2.62 : 2.79;
  const gateFloor = ruby ? 1.15 : .85;
  const inner = ruby ? .68 : .55;
  const facing = ruby ? .23 : .18;
  const spring = gateFloor + (ruby ? 1.79 : 1.28);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const height = (spring - gateFloor) / 5;
      block(side * (inner + facing / 2), gateFloor + height * (i + .5), gateZ,
        facing + (i % 2 === 0 ? .045 : 0), height - .028, .16, i % 2 === 0 ? stone : wornStone);
    }
  }

  for (let i = 0; i < 9; i++) {
    const start = i * Math.PI / 9 + .018;
    const end = (i + 1) * Math.PI / 9 - .018;
    const outer = inner + facing + (i === 4 ? .075 : 0);
    const voussoir = new THREE.Shape();
    voussoir.moveTo(Math.cos(start) * inner, Math.sin(start) * inner);
    voussoir.lineTo(Math.cos(start) * outer, Math.sin(start) * outer);
    voussoir.lineTo(Math.cos(end) * outer, Math.sin(end) * outer);
    voussoir.lineTo(Math.cos(end) * inner, Math.sin(end) * inner);
    voussoir.closePath();
    add(new THREE.ExtrudeGeometry(voussoir, { bevelEnabled: false, depth: .15 })
      .translate(0, spring, gateZ - .09), i === 4 ? brightStone : i % 2 === 0 ? stone : wornStone);
  }

  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94 });
  const geometry = mergeGeometries(surfaces)!;
  for (const part of surfaces) part.dispose();
  const detail = new THREE.Mesh(geometry, material);
  detail.name = "kingdom-keep-masonry";
  detail.userData.riverArt = true;
  detail.castShadow = detail.receiveShadow = true;
  detail.raycast = () => {};
  keep.add(detail);
}

// Combine fixed masonry before adding animated or selectable parts.
export function batchKeep(parent: THREE.Object3D) {
  const batches = new Map<string, THREE.Mesh[]>()
  for (const child of parent.children) {
    if (child instanceof THREE.Group) batchKeep(child)
    if (!(child instanceof THREE.Mesh) || Array.isArray(child.material) || child.material.transparent) continue
    const key = [child.material.id, child.castShadow, child.receiveShadow, !!child.geometry.index].join('/')
    if (!batches.has(key)) batches.set(key, [])
    batches.get(key)!.push(child)
  }
  for (const parts of batches.values()) {
    if (parts.length < 2) continue
    const geometries = parts.map(part => {
      part.updateMatrix()
      return part.geometry.clone().applyMatrix4(part.matrix)
    })
    const geometry = mergeGeometries(geometries)
    geometries.forEach(g => g.dispose())
    if (!geometry) continue
    const mesh = new THREE.Mesh(geometry, parts[0].material)
    mesh.castShadow = parts[0].castShadow
    mesh.receiveShadow = parts[0].receiveShadow
    parent.remove(...parts)
    parent.add(mesh)
  }
}
