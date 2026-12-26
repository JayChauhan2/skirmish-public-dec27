import * as THREE from "three";

/**
 * Lightweight battlefield cosmetics — march dust, ribbons, ward halos, clash sparks, floating damage.
 * Pure picture; nothing here changes troop counts or diplomacy clocks.
 */

export type BattleFxTick = {
  update: (time: number, dt: number) => boolean;
};

// Bake the small unlit particles into one RGBA vertex stream per local battlefield.
export function createBattleParticles() {
  const dust = new THREE.SphereGeometry(1, 6, 5).toNonIndexed().getAttribute("position");
  const spark = new THREE.OctahedronGeometry().getAttribute("position");
  const ring = new THREE.RingGeometry(.15, .55, 16).rotateX(-Math.PI / 2).toNonIndexed().getAttribute("position");
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  const rock = new THREE.DodecahedronGeometry(.62);
  const facets = rock.getAttribute("position");
  const transformed = new THREE.BufferAttribute(new Float32Array(facets.count * 3), 3);
  const shock = new THREE.RingGeometry(.4, .7, 24).rotateX(-Math.PI / 2).toNonIndexed().getAttribute("position");
  const flash = new THREE.PlaneGeometry();
  flash.setIndex([0, 2, 1, 2, 3, 1, 1, 2, 0, 1, 3, 2]);
  const plane = flash.toNonIndexed().getAttribute("position");
  const blade = new THREE.BufferAttribute(new Float32Array(plane.count * 3), 3);
  const rotation = new THREE.Euler(), vertex = new THREE.Vector3(), color = new THREE.Color();
  const streams = new Map<THREE.Object3D, THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>>();
  function buffer(size: number) {
    const geometry = new THREE.BufferGeometry();
    for (const [name, width] of [["position", 3], ["color", 4]] as const) {
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(size * width), width).setUsage(THREE.DynamicDrawUsage));
    }
    // Transparent sorting needs a center even with culling off. Skip scanning unused capacity.
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), Infinity);
    geometry.setDrawRange(0, 0);
    return geometry;
  }
  function draw(parent: THREE.Object3D, shape: typeof dust, at: THREE.Vector3, scale: number, color: THREE.Color, alpha: number) {
    let mesh = streams.get(parent);
    if (!mesh) {
      // Reserve the first mass clash up front. Replacing GPU buffers mid-march can stall WebGL.
      mesh = new THREE.Mesh(buffer(65536), material);
      mesh.onBeforeRender = (_renderer, _scene, _camera, geometry) => {
        for (const attribute of Object.values(geometry.attributes)) {
          if (!(attribute instanceof THREE.BufferAttribute)) continue;
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, geometry.drawRange.count * attribute.itemSize);
          attribute.needsUpdate = true;
        }
      };
      mesh.frustumCulled = false;
      mesh.raycast = () => {};
      parent.add(mesh);
      streams.set(parent, mesh);
    }
    const start = mesh.geometry.drawRange.count;
    if (start + shape.count > mesh.geometry.attributes.position.count) {
      const old = mesh.geometry;
      mesh.geometry = buffer(old.attributes.position.count * 2);
      for (const key of ["position", "color"]) mesh.geometry.attributes[key].array.set(old.attributes[key].array);
      mesh.geometry.boundingSphere!.center.copy(old.boundingSphere!.center);
      old.dispose();
    }
    if (!start) mesh.geometry.boundingSphere!.center.copy(at);
    const { position, color: tint } = mesh.geometry.attributes;
    for (let i = 0; i < shape.count; i++) {
      position.setXYZ(start + i, at.x + shape.getX(i) * scale, at.y + shape.getY(i) * scale, at.z + shape.getZ(i) * scale);
      tint.setXYZW(start + i, color.r, color.g, color.b, alpha);
    }
    mesh.geometry.setDrawRange(0, start + shape.count);
    mesh.visible = true;
  }
  return {
    beginFrame() {
      for (const mesh of streams.values()) {
        mesh.visible = false;
        mesh.geometry.setDrawRange(0, 0);
      }
    },
    drawDust(parent: THREE.Object3D, at: THREE.Vector3, size: number, tint: THREE.Color, opacity: number) {
      draw(parent, dust, at, size, tint, opacity);
    },
    drawShock(parent: THREE.Object3D, at: THREE.Vector3, size: number, tint: THREE.Color, opacity: number) {
      draw(parent, shock, at, size, tint, opacity);
    },
    drawStone(parent: THREE.Object3D, piece: THREE.Object3D, tint: THREE.Color, opacity: number) {
      for (let i = 0; i < facets.count; i++) {
        vertex.fromBufferAttribute(facets, i).multiply(piece.scale).applyQuaternion(piece.quaternion);
        transformed.setXYZ(i, vertex.x, vertex.y, vertex.z);
      }
      draw(parent, transformed, piece.position, 1, tint, opacity);
    },
    drawSlash(parent: THREE.Object3D, at: THREE.Vector3, team: "player" | "ruby", side: number, yaw: number, tilt: number, scale: number, opacity: number) {
      // Two crossed planes follow the swing, sharing the stream with the sparks.
      for (let cross = 0; cross < 2; cross++) {
        rotation.set(0, yaw, tilt + cross * side * .55);
        for (let i = 0; i < plane.count; i++) {
          vertex.set(plane.getX(i) * (cross ? 1.55 : 2.15), plane.getY(i) * (cross ? .14 : .32), 0);
          vertex.applyEuler(rotation);
          blade.setXYZ(i, vertex.x, vertex.y, vertex.z);
        }
        color.setHex(cross ? 0xffffff : team === "player" ? 0xe8f2ff : 0xffe4e8);
        draw(parent, blade, at, scale, color, cross ? .85 : opacity);
      }
    },
    spawnMarchDust(parent: THREE.Object3D, at: THREE.Vector3, team: "player" | "ruby"): BattleFxTick {
      const origin = at.clone().setY(.22);
      const radius = .35 + Math.random() * .22;
      const color = new THREE.Color(team === "ruby" ? 0xd48898 : 0xc4b49a);
      const duration = .65 + Math.random() * .3;
      const drift = new THREE.Vector3((Math.random() - .5) * .5, .45 + Math.random() * .3, (Math.random() - .5) * .5);
      const started = performance.now() * .001;
      return { update(time, dt) {
        const t = Math.max(0, (time - started) / duration);
        if (t >= 1) return false;
        origin.addScaledVector(drift, dt);
        draw(parent, dust, origin, radius * (.85 + t * 1.25), color, .62 * (1 - t));
        return true;
      }};
    },
    spawnClashSparks(parent: THREE.Object3D, at: THREE.Vector3, team: "player" | "ruby"): BattleFxTick {
      const color = new THREE.Color(team === "ruby" ? 0xffe0a8 : 0xffffff);
      const sparks = Array.from({ length: 5 }, () => ({
        position: at.clone().setY(at.y + .2),
        radius: .12 + Math.random() * .08,
        velocity: new THREE.Vector3((Math.random() - .5) * 3.2, 1.6 + Math.random() * 2.2, (Math.random() - .5) * 3.2),
      }));
      const started = performance.now() * .001;
      return { update(time, dt) {
        const t = Math.max(0, (time - started) / .38);
        if (t >= 1) return false;
        for (const part of sparks) {
          part.position.addScaledVector(part.velocity, dt);
          part.velocity.y -= 6 * dt;
          draw(parent, spark, part.position, part.radius, color, 1 - t);
        }
        draw(parent, ring, at, .6 + t * 2.4, color, .85 * (1 - t));
        return true;
      }};
    },
    dispose() {
      for (const mesh of streams.values()) {
        mesh.removeFromParent();
        mesh.geometry.dispose();
      }
      streams.clear();
      material.dispose();
    },
  };
}

/**
 * Ground ribbon under a marching wave — one glance shows who is going where.
 * Slight arc so it does not read as a spreadsheet line.
 */
export const spawnMarchRibbon = (
  parent: THREE.Object3D,
  from: THREE.Vector3,
  to: THREE.Vector3,
  team: "player" | "ruby",
  attack: boolean,
  route?: THREE.Vector3[],
): { group: THREE.Group; setProgress: (progress: number) => void; dispose: () => void } => {
  const mid = from.clone().lerp(to, 0.5);
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const len = Math.hypot(dx, dz) || 1;
  // Bend perpendicular to the march so the path has weight.
  mid.x += (-dz / len) * Math.min(2.4, len * 0.12);
  mid.z += (dx / len) * Math.min(2.4, len * 0.12);
  mid.y = 0.12;
  const curve: THREE.Curve<THREE.Vector3> = route ? (()=>{
    const path=new THREE.CurvePath<THREE.Vector3>();
    route.slice(1).forEach((point,index)=>path.add(new THREE.LineCurve3(route[index],point)));
    return path;
  })() : new THREE.CatmullRomCurve3([
    new THREE.Vector3(from.x, 0.12, from.z),
    mid,
    new THREE.Vector3(to.x, 0.12, to.z),
  ]);
  const tint = attack
    ? team === "ruby"
      ? 0xff6a7a
      : 0x6ab0ff
    : team === "ruby"
      ? 0xc47888
      : 0x8eb4d8;
  const tube = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 28, attack ? 0.22 : 0.16, 6, false),
    new THREE.MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity: attack ? 0.72 : 0.48,
      depthWrite: false,
    }),
  );
  tube.renderOrder = 2;
  const group = new THREE.Group();
  group.add(tube);
  parent.add(group);
  const mat = tube.material as THREE.MeshBasicMaterial;
  const baseOpacity = mat.opacity;
  return {
    group,
    setProgress: (progress: number) => {
      const p = Math.max(0, Math.min(1, progress));
      mat.opacity = baseOpacity * (1 - p * 0.85);
      group.scale.set(1, 1, 1);
    },
    dispose: () => {
      group.parent?.remove(group);
      tube.geometry.dispose();
      mat.dispose();
    },
  };
};

/** Floating −N / +N above a monument or clash. */
export const spawnDamagePop = (
  parent: THREE.Object3D,
  at: THREE.Vector3,
  amount: number,
  kind: "loss" | "gain" = "loss",
): BattleFxTick => {
  const lost = Math.max(1, Math.floor(Math.abs(amount)));
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 72;
  const context = canvas.getContext("2d");
  if (context) {
    context.clearRect(0, 0, 128, 72);
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = '900 44px "Baloo 2", "Trebuchet MS", sans-serif';
    context.lineJoin = "round";
    context.lineWidth = 8;
    context.strokeStyle = "#1a2230";
    const text = `${kind === "gain" ? "+" : "−"}${lost}`;
    context.strokeText(text, 64, 36);
    context.fillStyle = kind === "gain" ? "#7ddea0" : "#f07178";
    context.fillText(text, 64, 36);
  }
  const map = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  sprite.position.copy(at);
  sprite.position.y += 2.4;
  sprite.scale.set(1.6, 0.9, 1);
  parent.add(sprite);
  const started = performance.now() * 0.001;
  const duration = 1.05;
  const rise = 2.2;
  return {
    update: (time) => {
      const t = Math.min(1, Math.max(0, (time - started) / duration));
      const ease = 1 - Math.pow(1 - t, 2);
      sprite.position.y = at.y + 2.4 + rise * ease;
      sprite.material.opacity = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      sprite.scale.set(1.6 * (1 + ease * 0.15), 0.9 * (1 + ease * 0.15), 1);
      if (t < 1) return true;
      sprite.parent?.remove(sprite);
      map.dispose();
      sprite.material.dispose();
      return false;
    },
  };
};

const wardSize = (building: THREE.Object3D) => {
  if (building.userData.monumentKind === "castle") return { radius: 7.5, height: 13.5 };
  if (building.userData.monumentKind === "outpost") return { radius: 2.55, height: 6.15 };
  return { radius: 2.3, height: 4.1 };
};

/** A translucent shield around the whole structure, with the wall kept visible. */
export const createWardGlow = (building: THREE.Object3D): THREE.Group => {
  const glow = new THREE.Group();
  glow.userData.kind = "ward-glow";
  const { radius, height } = wardSize(building);
  glow.userData.radius = radius;
  glow.position.copy(building.position);
  glow.position.y += .18;

  const owner = building.userData.owner === "ruby" ? "ruby" : "player";
  const tint = owner === "ruby" ? 0xf0ad6d : 0x93e5c5;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(radius, radius * .035, 8, 32),
    new THREE.MeshBasicMaterial({
      color: tint,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = .17;
  ring.raycast = () => {};
  glow.add(ring);

  const shell = new THREE.SphereGeometry(1, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const vertices = shell.attributes.position;
  const colors = new Float32Array(vertices.count * 4);
  for (let i = 0; i < vertices.count; i++) {
    const y = vertices.getY(i);
    const rim = 1 - Math.abs(.75 * y + .66 * vertices.getZ(i));
    const band = Math.pow(Math.max(0, Math.cos(y * 34)), 9);
    const alpha = .045 + .25 * Math.pow(rim, 4) + .075 * band + .32 * Math.pow(1 - y, 7);
    colors.set([1, 1, 1, alpha], i * 4);
  }
  shell.setAttribute("color", new THREE.BufferAttribute(colors, 4));
  const dome = new THREE.Mesh(shell, new THREE.MeshBasicMaterial({
    color: tint, vertexColors: true, transparent: true, depthWrite: false,
    toneMapped: false, blending: THREE.AdditiveBlending,
  }));
  dome.scale.set(radius, height, radius);
  dome.raycast = () => {};
  glow.add(dome);

  const spark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.32),
    new THREE.MeshBasicMaterial({
      color: 0xfff1c2,
      transparent: true,
      opacity: 1,
      depthWrite: false,
    }),
  );
  spark.raycast = () => {};
  glow.add(spark);

  (building.parent ?? building).add(glow);
  return glow;
};

/**
 * Billboard over a guarded monument — distinct from the spare-deal 🛡️ sprite.
 * Driven by wards, not diplomatic promises.
 */
const drawWardBanner = (canvas: HTMLCanvasElement, turns: number) => {
  const context = canvas.getContext("2d")!;
  context.clearRect(0, 0, 256, 96);
  context.fillStyle = "rgba(34, 18, 40, 0.82)";
  context.fillRect(8, 12, 240, 72);
  context.strokeStyle = "#ffe99b";
  context.lineWidth = 4;
  context.strokeRect(8, 12, 240, 72);
  context.fillStyle = "#ffe99b";
  context.font = "bold 32px Arial";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(`GUARD · ${turns} TURN${turns === 1 ? "" : "S"}`, 128, 48);
};

export const createWardBanner = (building: THREE.Object3D, turnsLeft: number): THREE.Sprite => {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const turns = Math.max(1, Math.floor(turnsLeft));
  drawWardBanner(canvas, turns);
  const banner = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: new THREE.CanvasTexture(canvas),
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  banner.position.set(0, wardSize(building).height + .85, 0);
  banner.scale.set(6.6, 2.45, 1);
  banner.raycast = () => {};
  banner.userData.wardBanner = true;
  banner.userData.turnsLeft = turns;
  building.add(banner);
  return banner;
};

export const refreshWardBanner = (banner: THREE.Sprite, turnsLeft: number) => {
  const turns = Math.max(1, Math.floor(turnsLeft));
  if (banner.userData.turnsLeft === turns) return;
  banner.userData.turnsLeft = turns;
  const texture = banner.material.map;
  if (!texture) return;
  drawWardBanner(texture.image as HTMLCanvasElement, turns);
  texture.needsUpdate = true;
};

export const tickWardGlow = (glow: THREE.Group, time: number) => {
  const ring = glow.children[0];
  const dome = glow.children[1] as THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>;
  const spark = glow.children[2];
  const pulse = Math.sin(time*2.6);
  ring.scale.set(1 + .016 * pulse, 1 + .016 * pulse, 1);
  dome.material.opacity = .88 + .1 * pulse;
  if (spark) {
    const radius = (glow.userData.radius as number) * .965;
    const a = time * 1.6;
    spark.position.set(Math.cos(a) * radius, dome.scale.y * .24 + Math.sin(time * 4) * .14, Math.sin(a) * radius);
    spark.rotation.y = time*2.4;
  }
};

/** Plain silhouette when creature forge fails — a blank guard is worse than rough. */
export const createGuardSilhouette = (owner: "player" | "ruby" = "player"): THREE.Group => {
  const group = new THREE.Group();
  const tint = owner === "ruby" ? 0xc45a6e : 0x6a9fd4;
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.75, 2.4, 8),
    new THREE.MeshStandardMaterial({ color: tint, roughness: 0.55 }),
  );
  body.position.y = 1.2;
  group.add(body);
  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.55, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xfff0d4, roughness: 0.5 }),
  );
  head.position.y = 2.7;
  group.add(head);
  const shield = new THREE.Mesh(
    new THREE.BoxGeometry(0.15, 1.4, 1.1),
    new THREE.MeshStandardMaterial({ color: 0xffe99b, roughness: 0.4 }),
  );
  shield.position.set(0.85, 1.3, 0);
  group.add(shield);
  return group;
};
