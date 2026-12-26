import * as THREE from "three";
import { bridgePoint, RIVER_BRIDGES, riverCenterX, riverHalfWidth, type MapPoint } from "../../server/hex-board";

export type KingdomRoad = { points: readonly MapPoint[]; halfWidth: number };
export type KingdomSite = MapPoint & { radius: number; owner?: "ruby" | "player" };

export const KINGDOM_DISTRICTS = [[-72, -22], [-64, 22], [-49, -29], [-44, 29],
  [20, -23], [15, 24], [3, -29], [0, 32]] as const;

// Keep the tutorial lanes and the two outer trade junctions fixed. Every
// traveller, building lot and branch road samples the same local bends.
function districtCenters(realm: number): readonly (readonly [number,number])[] {
  if (realm <= 1) return KINGDOM_DISTRICTS;
  return KINGDOM_DISTRICTS.map(([x,z],i) => [
    x + Math.round(3 * Math.cos(realm * 2.4 + i * 1.7)),
    z + Math.round(4 * Math.sin(realm * 1.3 + i * 3.8)),
  ]);
}

export const kingdomRoadX = (z: number, side: -1 | 1, realm = 1) =>
  riverCenterX(z) + side * (17.5 + 1.4 * Math.sin(z * .11 + side) + .8 * Math.cos(z * .22)
    + (realm <= 1 ? 0 : Math.min(1, Math.max(0, (46 - Math.abs(z)) / 12)) *
      (2.9 * Math.sin(z * .103 + realm * 2.4 + side) + 1.1 * Math.cos(z * .24 - realm * .7))));

function districtLane(x: number, z: number) {
  const bend = Math.sin(x + z) * 1.85;
  const slope = Math.cos(x - z) * .28;
  return [-7.8, -4, 0, 4, 7.8].map(dx => ({
    x: x + dx, z: z + slope * dx + bend * Math.sin(dx * .46),
  }));
}

export function kingdomRoads(sites: readonly KingdomSite[], realm = 1): KingdomRoad[] {
  const roads: KingdomRoad[] = [];
  for (const side of [-1, 1] as const) {
    roads.push({
      points: Array.from({ length: 103 }, (_, i) => {
        const z = i - 51;
        return { x: kingdomRoadX(z, side, realm), z };
      }),
      halfWidth: 1.45,
    });
    for (const bridge of RIVER_BRIDGES) {
      const end = bridgePoint(bridge, side * bridge.span * .5);
      const x = kingdomRoadX(end.z, side, realm), z = end.z;
      roads.push({ points: [end, { x: (end.x + x) * .5, z: z + side * .65 }, { x, z }], halfWidth: 1.12 });
    }
  }
  for (const [x, z] of districtCenters(realm)) {
    const side = x < -25 ? -1 : 1;
    const lane = districtLane(x, z);
    roads.push({ points: lane, halfWidth: .74 });
    const end = kingdomRoadX(z, side, realm);
    const direction = Math.sign(end - x);
    if (Math.abs(end - x) > 9) {
      roads.push({
        points: [lane[direction > 0 ? 4 : 0], { x: x + direction * (Math.abs(end - x) + 7.8) * .5, z: z - side * 2.3 }, { x: end, z }],
        halfWidth: .63,
      });
    }
  }
  for (const { x, z, radius, owner } of sites) {
    const side = owner === "ruby" ? -1 : 1;
    const junction = { x: kingdomRoadX(z, side, realm), z };
    const offset = x - junction.x;
    if (Math.abs(offset) < radius + 1 || Math.abs(offset) > 21) continue;
    roads.push({
      points: [junction, { x: junction.x + offset * .53, z: z + .65 * side }, { x: x - Math.sign(offset) * radius * .65, z }],
      halfWidth: radius > 4 ? 1.45 : .62,
    });
  }
  return roads;
}

export function nearKingdomRoad(x: number, z: number, roads: readonly KingdomRoad[], margin = 0) {
  for (const { points, halfWidth } of roads) {
    const width = halfWidth + margin;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], dx = b.x - a.x, dz = b.z - a.z;
      const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      if ((x - a.x - t * dx) ** 2 + (z - a.z - t * dz) ** 2 < width ** 2) return true;
    }
  }
  return false;
}

type Cottage = KingdomSite & { scale: number; yaw: number };

export function districtLayout(sites: readonly KingdomSite[], roads: readonly KingdomRoad[], realm = 1) {
  const occupied = sites.map(({ x, z, radius }) => ({ x, z, radius: radius + .92 }));
  const paths: KingdomRoad[] = [];
  const plots = districtCenters(realm).flatMap(([x, z]) => [-1, 1].flatMap(side => {
    const px = x + side * 6.05, pz = z + Math.sign(z) * 7.9;
    if (nearKingdomRoad(px, pz, roads, 2.5) || sites.some(site => Math.hypot(px-site.x, pz-site.z) < site.radius + 2.3)) return [];
    return [{ x: px, z: pz, radius: 2.55 }];
  }));
  occupied.push(...plots);
  const districts = districtCenters(realm).map(([cx, cz]) => {
    let seed = cx * 31 + cz;
    const rng = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const lane = districtLane(cx, cz);
    const lots: Cottage[] = [];
    // Scatter around bends and lane ends, leaving small shared yards between doors.
    for (let i = 0; i < 96 && lots.length < 10; i++) {
      const anchor = lane[i % lane.length];
      const angle = rng() * Math.PI * 2, distance = 2.7 + rng() * 2.55;
      const x = anchor.x + Math.sin(angle) * distance, z = anchor.z + Math.cos(angle) * distance;
      const scale = .59 + rng() * .33, radius = scale * 2.05;
      if (Math.abs(x - riverCenterX(z)) < riverHalfWidth(z) + 8 ||
          nearKingdomRoad(x, z, roads, radius) || nearKingdomRoad(x, z, paths, radius) ||
          occupied.some(site => Math.hypot(x-site.x, z-site.z) < site.radius + radius + .28)) continue;
      const yaw = angle + Math.PI + (rng() - .5) * .58;
      const door = {
        x: x + scale * (.54 * Math.cos(yaw) + Math.sin(yaw)),
        z: z + scale * (Math.cos(yaw) - .54 * Math.sin(yaw)),
      };
      const path = { points: [door, anchor], halfWidth: .38 };
      if (occupied.some(site => nearKingdomRoad(site.x, site.z, [path], site.radius))) continue;
      const lot: Cottage = { x, z, radius, scale, yaw, owner: cx < -25 ? "ruby" : "player" };
      occupied.push(lot);
      lots.push(lot);
      paths.push(path);
    }
    return { lots };
  });
  return { districts, paths, plots };
}

export function roadCurve(points: KingdomRoad["points"]) {
  return new THREE.CatmullRomCurve3(points.map(({ x, z }) => new THREE.Vector3(x, 0, z)));
}

export function layKingdomRoads(
  parent: THREE.Object3D, roads: readonly KingdomRoad[], heightAt: (x: number, z: number) => number,
  track: THREE.Texture, normal?: THREE.Texture,
) {
  const positions: number[] = [], uv: number[] = [], masks: number[] = [], indices: number[] = [];
  for (const { points, halfWidth } of roads) {
    const path = roadCurve(points);
    const count = Math.ceil(path.getLength() * 2.6);
    const start = positions.length / 3;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const p = path.getPointAt(t), dir = path.getTangentAt(t);
      for (let j = 0; j < 5; j++) {
        const u = j * .25;
        const off = (u * 2 - 1) * halfWidth * (1 + .075 * Math.sin(i * .89));
        const x = p.x - dir.z * off, z = p.z + dir.x * off;
        positions.push(x, heightAt(x, z) + .02, z);
        uv.push(x / 4, z / 4);
        masks.push(u, t);
        if (i > 0 && j > 0) {
          const b = start + i * 5 + j;
          indices.push(b - 6, b - 1, b - 5, b - 5, b - 1, b);
        }
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute("uv1", new THREE.Float32BufferAttribute(masks, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
    const edge = Math.min(x, 63 - x) + Math.sin(x * .2 + y * 1.7) * 2.4;
    const shade = Math.round(245 * THREE.MathUtils.smoothstep(edge, 0, 12)
      * THREE.MathUtils.smoothstep(Math.min(y, 63 - y), 0, 4));
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, y, 1, 1);
  }
  const mask = new THREE.CanvasTexture(canvas);
  mask.channel = 1;
  const material = normal ? new THREE.MeshStandardMaterial({
    map: track, normalMap: normal, normalScale: new THREE.Vector2(.69, .69), color: 0xf2d7b1,
    alphaMap: mask, transparent: true, depthWrite: false, roughness: .97, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }) : new THREE.MeshBasicMaterial({
    map: track, color: 0xeec999, alphaMap: mask, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geometry, material);
  material.forceSinglePass = true;
  mesh.name = "Kingdom roads";
  mesh.userData.fieldGround = true;
  mesh.receiveShadow = Boolean(normal);
  mesh.raycast = () => {};
  parent.add(mesh);
  return () => {
    parent.remove(mesh);
    geometry.dispose();
    material.dispose();
    mask.dispose();
  };
}

// Order each pair of triangles along the road so construction needs only a draw range.
export function villageRoad(curve: THREE.CatmullRomCurve3, width: number, seed: number) {
  const steps = 28;
  const geometry = new THREE.PlaneGeometry(1, 1, 1, steps);
  const { position, uv } = geometry.attributes;
  for (let i = 0; i <= steps; i++) {
    const point = curve.getPoint(i / steps);
    const tangent = curve.getTangent(i / steps);
    const uneven = width * .5 * (.84 + Math.sin(i * 2.41 + seed * 9) * .12 + Math.sin(i * .77 - seed) * .05);
    for (let side = 0; side < 2; side++) {
      const offset = side ? -uneven : uneven;
      const x = point.x - tangent.z * offset, y = -(point.z + tangent.x * offset);
      position.setXYZ(i * 2 + side, x, y, 0);
      uv.setXY(i * 2 + side, x, y);
    }
  }
  return geometry;
}
