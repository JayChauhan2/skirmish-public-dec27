import { updateAnimatedNormals } from "./animated-normals";
import * as THREE from "three";

/**
 * Empress Ruby as a 3D evil genie rising from the spire of her palace.
 *
 * Fully procedural: no legs, her waist pours down into a coiling vortex of
 * dark arcane smoke that anchors her to the palace roof. Built in palace-local
 * space facing +Z (which the rotated Ruby realm turns toward the player).
 *
 * The controller exposes:
 *   update(dt, time)  — call every frame
 *   cast(targetWorld) — rear up, spread arms, strike, fire a shockwave at a target
 *   command()         — shorter imperious gesture when she begins a turn
 *   flinch()          — recoil when her realm is struck
 *   setMood(mood)     — mirrors the HUD expression (eye glow, tail agitation)
 */

export type QueenMood =
  | "OBSERVING"
  | "CALCULATING"
  | "JUDGING"
  | "HUNTING"
  | "FURIOUS"
  | "DESPERATE";

type Action =
  | { kind: "cast"; t: number; duration: number; target: THREE.Vector3; fired: boolean }
  | { kind: "command"; t: number; duration: number }
  | { kind: "flinch"; t: number; duration: number };

type Shockwave = {
  bolt: THREE.Mesh;
  trail: THREE.Points;
  from: THREE.Vector3;
  to: THREE.Vector3;
  t: number;
  duration: number;
  landed: boolean;
  ring: THREE.Mesh | null;
  ringT: number;
};

export type RubyQueenFigure = {
  root: THREE.Group;
  update: (dt: number, time: number) => void;
  cast: (targetWorld: THREE.Vector3) => void;
  command: () => void;
  flinch: () => void;
  setMood: (mood: QueenMood) => void;
  /** Keep her facing the viewer while docked, without interrupting her gestures. */
  setViewerFacing: (value: boolean) => void;
  /** 1 = present, 0 = banished (e.g. her palace has fallen). */
  setPresence: (presence: number) => void;
  /** World position just above her tiara (for the floating mood tag). */
  getHeadTop: (out: THREE.Vector3) => THREE.Vector3;
  /** True while she is shown (not banished). */
  isPresent: () => boolean;
  dispose: () => void;
};

const MOOD_FIRE: Record<QueenMood, number> = {
  OBSERVING: 0.55,
  CALCULATING: 0.7,
  JUDGING: 0.75,
  HUNTING: 1.0,
  FURIOUS: 1.35,
  DESPERATE: 1.15,
};

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const pulse = (t: number, a: number, b: number) =>
  THREE.MathUtils.smoothstep(t, a, (a + b) / 2) * (1 - THREE.MathUtils.smoothstep(t, (a + b) / 2, b));

const makeSoftSpriteTexture = () => {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.55)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

/**
 * The genie tail: a tube along a coiling spine whose radius tapers from the
 * waist down to a thin wisp at the spire. Vertices are rewritten every frame.
 */
const TAIL_RINGS = 34;
const TAIL_SIDES = 18;
const TAIL_HEIGHT = 2.6;

const tailSpine = (target: THREE.Vector3, u: number, time: number, agitation: number, rear: number) => {
  // u: 0 at the spire (bottom), 1 at the waist (top).
  const swirl = (1 - u) * (1 - u);
  const ang = time * (1.4 + agitation * 0.9) + u * 7.5;
  const radius = swirl * (0.55 + 0.25 * agitation) + 0.05;
  return target.set(
    Math.cos(ang) * radius,
    u * TAIL_HEIGHT * (1 + rear * 0.12),
    Math.sin(ang) * radius * 0.85 - rear * u * u * 0.35,
  );
};

const tailRadius = (u: number, time: number, agitation: number) => {
  const base = 0.08 + Math.pow(u, 1.35) * 0.56;
  const flare = THREE.MathUtils.smoothstep(u, 0.0, 0.18) * (1 - THREE.MathUtils.smoothstep(u, 0.18, 0.4)) * 0.22;
  const billow = 1 + 0.12 * Math.sin(time * 3.1 - u * 11) * (0.6 + agitation * 0.5);
  return (base + flare) * billow;
};

const buildTailGeometry = () => {
  const geometry = new THREE.BufferGeometry();
  const count = (TAIL_RINGS + 1) * (TAIL_SIDES + 1);
  geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  const uv = new Float32Array(count * 2);
  for (let i = 0; i <= TAIL_RINGS; i++) {
    for (let j = 0; j <= TAIL_SIDES; j++) {
      const k = i * (TAIL_SIDES + 1) + j;
      uv[k * 2] = j / TAIL_SIDES;
      uv[k * 2 + 1] = i / TAIL_RINGS;
    }
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  const index: number[] = [];
  for (let i = 0; i < TAIL_RINGS; i++) {
    for (let j = 0; j < TAIL_SIDES; j++) {
      const a = i * (TAIL_SIDES + 1) + j;
      const b = a + 1;
      const c = a + TAIL_SIDES + 1;
      const d = c + 1;
      index.push(a, b, c, b, d, c);
    }
  }
  geometry.setIndex(index);
  return geometry;
};

const writeTail = (
  geometry: THREE.BufferGeometry,
  time: number,
  agitation: number,
  rear: number,
  inflate: number,
) => {
  const pos = geometry.attributes.position as THREE.BufferAttribute;
  const p = new THREE.Vector3();
  const next = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const side = new THREE.Vector3();
  const up = new THREE.Vector3();
  const ref = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i <= TAIL_RINGS; i++) {
    const u = i / TAIL_RINGS;
    tailSpine(p, u, time, agitation, rear);
    tailSpine(next, Math.min(1, u + 0.02), time, agitation, rear);
    tangent.subVectors(next, p);
    if (tangent.lengthSq() < 1e-6) tangent.set(0, 1, 0);
    tangent.normalize();
    side.crossVectors(tangent, ref).normalize();
    up.crossVectors(side, tangent).normalize();
    const r = tailRadius(u, time, agitation) * inflate;
    for (let j = 0; j <= TAIL_SIDES; j++) {
      const a = (j / TAIL_SIDES) * Math.PI * 2;
      // Lumpy smoke cross-section that rolls upward.
      const lump = 1 + 0.16 * Math.sin(a * 3 + time * 2.4 + u * 9) + 0.08 * Math.sin(a * 5 - time * 3.3);
      const k = i * (TAIL_SIDES + 1) + j;
      pos.setXYZ(
        k,
        p.x + (Math.cos(a) * side.x + Math.sin(a) * up.x) * r * lump,
        p.y + (Math.cos(a) * side.y + Math.sin(a) * up.y) * r * lump,
        p.z + (Math.cos(a) * side.z + Math.sin(a) * up.z) * r * lump,
      );
    }
  }
  pos.needsUpdate = true;
  updateAnimatedNormals(geometry);
  geometry.computeBoundingSphere();
};

export const createRubyQueenFigure = (options: {
  /** Parent for world-space effects (shockwaves). Usually the scene. */
  fxParent: THREE.Object3D;
  scale?: number;
}): RubyQueenFigure => {
  const { fxParent } = options;
  const scale = options.scale ?? 2.1;
  const disposables: { dispose: () => void }[] = [];
  const track = <T extends { dispose: () => void }>(item: T) => {
    disposables.push(item);
    return item;
  };

  const root = new THREE.Group();
  let viewerFacing = false;
  root.name = "ruby-genie-queen";
  // Facing pivot (yaw toward targets) and body (rear / sway).
  const facing = new THREE.Group();
  root.add(facing);
  const figure = new THREE.Group();
  figure.scale.setScalar(scale);
  facing.add(figure);

  // ---------- Materials ----------
  // Palette taken from her portrait (src/assets/ruby*.png).
  const mat = (params: THREE.MeshStandardMaterialParameters) =>
    track(new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.1, ...params }));
  const skinMat = mat({ color: 0xf1c2a4, roughness: 0.62, emissive: 0x3a1410, emissiveIntensity: 0.12 });
  const gownMat = mat({ color: 0x9b1730, roughness: 0.48, metalness: 0.12, side: THREE.DoubleSide });
  const collarMat = mat({ color: 0xa8182f, roughness: 0.45, metalness: 0.12, side: THREE.DoubleSide, emissive: 0x2a0008, emissiveIntensity: 0.25 });
  const goldMat = mat({ color: 0xe0ac45, roughness: 0.28, metalness: 0.9, emissive: 0x3a1a00, emissiveIntensity: 0.35 });
  const hairDarkMat = mat({ color: 0x5a1427, roughness: 0.52, metalness: 0.05 });
  const nailMat = mat({ color: 0xb0102c, roughness: 0.25, metalness: 0.3 });
  const gemMat = mat({ color: 0xff2350, emissive: 0xff1040, emissiveIntensity: 1.2, roughness: 0.15, metalness: 0.2 });

  const smokeMat = mat({
    color: 0x3a0a24,
    emissive: 0x8a1030,
    emissiveIntensity: 0.55,
    roughness: 0.9,
    metalness: 0,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
  });
  const smokeGlowMat = track(
    new THREE.MeshBasicMaterial({
      color: 0xff2a55,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.BackSide,
    }),
  );
  const softTex = track(makeSoftSpriteTexture());

  const add = (
    parent: THREE.Object3D,
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    track(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  // ---------- Vortex tail (anchored at the spire, y = 0) ----------
  const tailPoint = new THREE.Vector3();
  const tailGeom = track(buildTailGeometry());
  const tail = new THREE.Mesh(tailGeom, smokeMat);
  tail.castShadow = false;
  figure.add(tail);
  const tailGlow = new THREE.Mesh(tailGeom, smokeGlowMat);
  tailGlow.scale.setScalar(1.12);
  figure.add(tailGlow);

  // Spiralling smoke puffs and embers around the tail.
  const PUFFS = 46;
  const puffMat = track(
    new THREE.MeshBasicMaterial({
      map: softTex,
      color: 0x4a1030,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  const smoke = track(new THREE.InstancedMesh(track(new THREE.PlaneGeometry()), puffMat, PUFFS));
  smoke.name = "ruby-smoke";
  smoke.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  smoke.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, TAIL_HEIGHT / 2, 0), 5);
  smoke.raycast = () => {};
  figure.add(smoke);
  const puffs = Array.from({ length: PUFFS }, (_, i) => ({
    position: new THREE.Vector3(),
    size: 0,
    phase: i / PUFFS,
    speed: 0.18 + ((i * 37) % 11) / 60,
    radius: 0.35 + ((i * 53) % 7) / 10,
  }));
  // Cancel the palace and figure rotations so all quads face the camera like sprites.
  const facingCamera = new THREE.Quaternion(), view = new THREE.Quaternion();
  const puffMatrix = new THREE.Matrix4(), puffScale = new THREE.Vector3();
  smoke.onBeforeRender = (_renderer, _scene, camera) => {
    smoke.getWorldQuaternion(facingCamera).invert().multiply(camera.getWorldQuaternion(view));
    puffs.forEach((p, i) => {
      smoke.setMatrixAt(i, puffMatrix.compose(p.position, facingCamera, puffScale.setScalar(p.size)));
    });
    smoke.instanceMatrix.needsUpdate = true;
  };
  const EMBERS = 70;
  const emberGeom = track(new THREE.BufferGeometry());
  emberGeom.setAttribute("position", new THREE.BufferAttribute(new Float32Array(EMBERS * 3), 3));
  emberGeom.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(EMBERS * 2).fill(.5), 2));
  const emberMat = track(
    new THREE.PointsMaterial({
      map: softTex,
      color: 0xff4a3a,
      size: 0.22,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    }),
  );
  const embers = new THREE.Points(emberGeom, emberMat);
  embers.frustumCulled = false;
  figure.add(embers);

  // ---------- Upper body (starts at the waist, top of the tail) ----------
  // Styled after Empress Ruby's portrait. Rather than assembling primitives,
  // the head, hair and torso are continuous sculpted surfaces and her face,
  // gown filigree and hair strands are painted textures.
  const body = new THREE.Group();
  body.position.y = TAIL_HEIGHT;
  figure.add(body);

  const SKIN = "#f1c2a4";
  const canvasOf = (w: number, h: number) => {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return { canvas, ctx: canvas.getContext("2d")! };
  };
  const textureOf = (canvas: HTMLCanvasElement) => {
    const tex = track(new THREE.CanvasTexture(canvas));
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  };

  // ----- Torso: one smooth surface from gown hem to under the chin -----
  // Rings: [y, half-width, half-depth, forward offset]
  const TORSO_Y0 = -0.5;
  const TORSO_Y1 = 1.95;
  const torsoRings: [number, number, number, number][] = [
    [-0.5, 0.78, 0.66, 0],
    [-0.2, 0.62, 0.52, 0],
    [0.05, 0.46, 0.36, 0],
    [0.3, 0.42, 0.32, 0],
    [0.6, 0.46, 0.35, 0.01],
    [0.85, 0.54, 0.41, 0.04],
    [1.0, 0.57, 0.45, 0.07],
    [1.15, 0.6, 0.41, 0.04],
    [1.3, 0.64, 0.34, 0],
    [1.42, 0.5, 0.29, 0],
    [1.5, 0.3, 0.22, 0],
    [1.58, 0.17, 0.16, 0],
    [1.75, 0.14, 0.14, 0],
    [1.95, 0.135, 0.14, 0.01],
  ];
  const buildTorsoGeometry = () => {
    const shape = new THREE.CatmullRomCurve3(torsoRings.map(([y, rx, rz]) => new THREE.Vector3(rx, y, rz)));
    const lean = new THREE.CatmullRomCurve3(torsoRings.map(([y, , , off]) => new THREE.Vector3(off, y, 0)));
    const rows = 72;
    const sides = 56;
    const positions: number[] = [];
    const uvs: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows;
      const ring = shape.getPoint(t);
      const off = lean.getPoint(t).x;
      for (let j = 0; j <= sides; j++) {
        const u = j / sides;
        // u = 0.5 is her front (+Z); the seam runs down her back.
        const ang = (u - 0.5) * Math.PI * 2;
        positions.push(Math.sin(ang) * ring.x, ring.y, Math.cos(ang) * ring.z + off);
        uvs.push(u, (ring.y - TORSO_Y0) / (TORSO_Y1 - TORSO_Y0));
      }
    }
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < sides; j++) {
        const a = i * (sides + 1) + j;
        const b = a + 1;
        const c = a + sides + 1;
        const d = c + 1;
        index.push(a, b, c, b, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  // Painted gown: crimson cloth, skin above a V neckline, gold filigree, rubies.
  const paintTorso = () => {
    const S = 1024;
    const { canvas, ctx } = canvasOf(S, S);
    const X = (u: number) => u * S;
    const Y = (y: number) => (1 - (y - TORSO_Y0) / (TORSO_Y1 - TORSO_Y0)) * S;
    const cloth = ctx.createLinearGradient(0, Y(1.4), 0, Y(-0.5));
    cloth.addColorStop(0, "#ad1a32");
    cloth.addColorStop(0.55, "#96142b");
    cloth.addColorStop(1, "#6f0d22");
    ctx.fillStyle = cloth;
    ctx.fillRect(0, 0, S, S);
    // Soft vertical folds in the cloth.
    for (let k = 0; k < 60; k++) {
      const x = ((k * 97) % 1024) + 0.5;
      ctx.strokeStyle = k % 2 ? "rgba(255,120,130,0.05)" : "rgba(40,0,10,0.08)";
      ctx.lineWidth = 6 + (k % 5) * 3;
      ctx.beginPath();
      ctx.moveTo(x, Y(0.9));
      ctx.bezierCurveTo(x + 8, Y(0.4), x - 10, Y(-0.1), x + 6, Y(-0.5));
      ctx.stroke();
    }
    const neckline = (u: number) => 1.36 - 0.24 * Math.exp(-Math.pow((u - 0.5) / 0.075, 2));
    const tracePath = (lift: number) => {
      ctx.beginPath();
      for (let k = 0; k <= 200; k++) {
        const u = k / 200;
        const px = X(u);
        const py = Y(neckline(u) + lift);
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    };
    // Skin above the neckline.
    tracePath(0);
    ctx.lineTo(S, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fillStyle = SKIN;
    ctx.fill();
    // Collarbone and throat shading.
    const shade = ctx.createRadialGradient(X(0.5), Y(1.32), 4, X(0.5), Y(1.32), 150);
    shade.addColorStop(0, "rgba(190,110,95,0.28)");
    shade.addColorStop(1, "rgba(190,110,95,0)");
    ctx.fillStyle = shade;
    ctx.fillRect(X(0.3), Y(1.6), X(0.4), Y(1.1) - Y(1.6));
    const gold = (width: number) => {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#8a5a14";
      ctx.lineWidth = width + 3;
      ctx.stroke();
      ctx.strokeStyle = "#e8b84a";
      ctx.lineWidth = width;
      ctx.stroke();
      ctx.strokeStyle = "rgba(255,240,180,0.7)";
      ctx.lineWidth = Math.max(1, width * 0.3);
      ctx.stroke();
    };
    tracePath(-0.012);
    gold(11);
    // Filigree: a mirrored scroll motif made of two spirals and a leaf.
    const scroll = (cx: number, cy: number, size: number, flip: number, width: number) => {
      ctx.beginPath();
      for (let k = 0; k <= 60; k++) {
        const t = k / 60;
        const a = t * Math.PI * 3.2;
        const r = size * (1 - t * 0.82);
        const px = cx + flip * Math.cos(a) * r;
        const py = cy - Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      gold(width);
      ctx.beginPath();
      ctx.moveTo(cx + flip * size, cy);
      ctx.bezierCurveTo(cx + flip * size * 1.7, cy + size * 0.5, cx + flip * size * 1.4, cy + size * 1.6, cx + flip * size * 0.3, cy + size * 1.9);
      gold(width);
    };
    const gem = (cx: number, cy: number, w: number, h: number) => {
      ctx.beginPath();
      ctx.moveTo(cx, cy - h);
      ctx.lineTo(cx + w, cy);
      ctx.lineTo(cx, cy + h);
      ctx.lineTo(cx - w, cy);
      ctx.closePath();
      const g = ctx.createLinearGradient(cx - w, cy - h, cx + w, cy + h);
      g.addColorStop(0, "#ff8a9a");
      g.addColorStop(0.45, "#ff2350");
      g.addColorStop(1, "#8a0020");
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = "#e8b84a";
      ctx.lineWidth = 3;
      ctx.stroke();
    };
    for (const flip of [-1, 1]) {
      const fx = (du: number) => X(0.5 + flip * du);
      scroll(fx(0.075), Y(0.98), 30, flip, 5);
      scroll(fx(0.15), Y(1.14), 22, -flip, 4);
      scroll(fx(0.06), Y(0.62), 26, flip, 5);
      scroll(fx(0.1), Y(0.34), 22, -flip, 4);
      scroll(fx(0.22), Y(0.86), 20, flip, 4);
      gem(fx(0.12), Y(0.78), 11, 20);
      gem(fx(0.07), Y(0.2), 9, 16);
      gem(fx(0.2), Y(1.22), 9, 16);
    }
    // Gold seam down the centre front.
    ctx.beginPath();
    ctx.moveTo(X(0.5), Y(0.94));
    ctx.lineTo(X(0.5), Y(0.1));
    gold(6);
    // Peplum: scroll border all the way round, and a gold hem.
    for (let k = 0; k < 14; k++) {
      const u = (k + 0.5) / 14;
      scroll(X(u), Y(-0.2), 22, k % 2 ? 1 : -1, 4);
      gem(X(u + 0.5 / 14), Y(-0.3), 8, 14);
    }
    ctx.beginPath();
    ctx.moveTo(0, Y(-0.46));
    ctx.lineTo(S, Y(-0.46));
    gold(12);
    return textureOf(canvas);
  };
  const gownTexMat = mat({ map: paintTorso(), color: 0xffffff, roughness: 0.55, metalness: 0.08, side: THREE.DoubleSide });
  add(body, buildTorsoGeometry(), gownTexMat);
  const belt = add(body, new THREE.TorusGeometry(0.455, 0.05, 10, 40), goldMat, 0, 0.07, 0);
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(1, 0.78, 1);

  // Heart-shaped ruby brooch in a gold frame at the breast.
  const heartShape = (size: number) => {
    const shape = new THREE.Shape();
    const s = size;
    shape.moveTo(0, -s);
    shape.bezierCurveTo(-s * 0.15, -s * 0.75, -s, -s * 0.25, -s, s * 0.2);
    shape.bezierCurveTo(-s, s * 0.75, -s * 0.25, s * 0.85, 0, s * 0.4);
    shape.bezierCurveTo(s * 0.25, s * 0.85, s, s * 0.75, s, s * 0.2);
    shape.bezierCurveTo(s, -s * 0.25, s * 0.15, -s * 0.75, 0, -s);
    return shape;
  };
  const heartGeom = (size: number, depth: number) => {
    const g = new THREE.ExtrudeGeometry(heartShape(size), {
      depth,
      bevelEnabled: true,
      bevelThickness: depth * 0.6,
      bevelSize: size * 0.12,
      bevelSegments: 3,
      curveSegments: 16,
    });
    g.center();
    return g;
  };
  add(body, heartGeom(0.15, 0.03), goldMat, 0, 1.07, 0.5).rotation.x = -0.15;
  const brooch = add(body, heartGeom(0.11, 0.05), gemMat, 0, 1.07, 0.54);
  brooch.rotation.x = -0.15;
  brooch.castShadow = false;
  const broochGlow = new THREE.Sprite(
    track(
      new THREE.SpriteMaterial({
        map: softTex,
        color: 0xff2a55,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  broochGlow.position.set(0, 1.07, 0.6);
  broochGlow.scale.setScalar(0.45);
  broochGlow.raycast = () => {};
  body.add(broochGlow);

  // High stand-up collar: crimson, gold-edged, open at the front.
  // CylinderGeometry theta 0 points at +Z (her front), so the gap is centred there.
  const collarTheta = Math.PI * 0.3;
  const collarSpan = Math.PI * 1.4;
  const collar = add(
    body,
    new THREE.CylinderGeometry(0.58, 0.34, 0.68, 40, 6, true, collarTheta, collarSpan),
    collarMat,
    0,
    1.78,
    -0.04,
  );
  collar.rotation.x = -0.12;
  // Gold rim on the collar's top edge. A torus arc starts on +X in the XY
  // plane; after the X rotation, arc angle a maps to cylinder theta = PI/2 - a.
  const collarRim = add(
    body,
    new THREE.TorusGeometry(0.58, 0.03, 8, 48, collarSpan),
    goldMat,
    0,
    2.12,
    -0.08,
  );
  collarRim.rotation.set(Math.PI / 2 - 0.12, 0, Math.PI / 2 - collarTheta - collarSpan);
  for (const a of [collarTheta, collarTheta + collarSpan]) {
    const edge = add(body, new THREE.CapsuleGeometry(0.025, 0.68, 4, 8), goldMat);
    edge.position.set(Math.sin(a) * 0.46, 1.78, Math.cos(a) * 0.46 - 0.04);
    edge.rotation.z = -Math.sin(a) * 0.33;
    edge.rotation.x = Math.cos(a) * 0.33;
  }

  // Cape: a draped plane behind her that billows (vertices animated).
  const capeGeom = track(new THREE.PlaneGeometry(1.8, 2.6, 12, 16));
  const capeBase = Float32Array.from(capeGeom.attributes.position.array as Float32Array);
  const capeMat = mat({ color: 0x6a0c22, roughness: 0.6, side: THREE.DoubleSide, emissive: 0x1a0008, emissiveIntensity: 0.3 });
  const cape = new THREE.Mesh(capeGeom, capeMat);
  cape.position.set(0, 0.35, -0.5);
  cape.castShadow = true;
  body.add(cape);

  // ----- Head: a sculpted surface with a painted face -----
  const head = new THREE.Group();
  head.position.set(0, 2.15, 0.02);
  body.add(head);
  const HEAD_R = 0.34;
  // Face texture window in head-local units (planar front projection).
  const FACE_X = 0.32;
  const FACE_Y0 = -0.42;
  const FACE_Y1 = 0.38;
  const bump = (px: number, py: number, cx: number, cy: number, sx: number, sy: number) =>
    Math.exp(-(Math.pow((px - cx) / sx, 2) + Math.pow((py - cy) / sy, 2)));
  const buildHeadGeometry = () => {
    const g = new THREE.SphereGeometry(1, 112, 84);
    // Put the sphere's UV seam at the back of the head.
    g.rotateY(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i);
      const ny = pos.getY(i);
      const nz = pos.getZ(i);
      let x = nx * HEAD_R * 0.88;
      let y = ny * HEAD_R * 1.04;
      let z = nz * HEAD_R * 0.94;
      const front = THREE.MathUtils.smoothstep(nz, -0.1, 0.5);
      if (ny < 0) {
        // Taper the jaw to a soft pointed chin.
        const t = -ny;
        x *= 1 - 0.36 * Math.pow(t, 1.5);
        z *= 1 - 0.14 * t * (1 - front);
        y -= 0.045 * t * t * front;
        z += 0.018 * t * front;
      }
      if (front > 0) {
        let dz = 0;
        // Nose: bridge, body and tip.
        dz += 0.014 * bump(x, y, 0, 0.03, 0.024, 0.09);
        dz += 0.04 * bump(x, y, 0, -0.055, 0.028, 0.05);
        dz += 0.03 * bump(x, y, 0, -0.085, 0.034, 0.028);
        for (const s of [-1, 1]) {
          dz -= 0.016 * bump(x, y, s * 0.118, 0.025, 0.065, 0.04); // eye socket
          dz += 0.007 * bump(x, y, s * 0.12, 0.125, 0.085, 0.022); // brow ridge
          dz += 0.012 * bump(x, y, s * 0.16, -0.085, 0.07, 0.06); // cheek
        }
        dz += 0.013 * bump(x, y, 0, -0.178, 0.06, 0.016); // upper lip
        dz += 0.014 * bump(x, y, 0, -0.208, 0.05, 0.018); // lower lip
        dz -= 0.006 * bump(x, y, 0, -0.245, 0.05, 0.014); // crease under the lip
        dz += 0.012 * bump(x, y, 0, -0.31, 0.06, 0.05); // chin
        z += dz * front;
      }
      pos.setXYZ(i, x, y, z);
      uv.setXY(i, x / (FACE_X * 2) + 0.5, (y - FACE_Y0) / (FACE_Y1 - FACE_Y0));
    }
    g.computeVertexNormals();
    return g;
  };
  // Paint her face. `eyeOpen` 0..1, `anger` 0..1.
  const paintFace = (eyeOpen: number, anger: number) => {
    const W = 512;
    const H = 640;
    const PX = W / (FACE_X * 2);
    const { canvas, ctx } = canvasOf(W, H);
    const X = (x: number) => (x + FACE_X) * PX;
    const Y = (y: number) => (FACE_Y1 - y) * PX;
    ctx.fillStyle = SKIN;
    ctx.fillRect(0, 0, W, H);
    const soft = (x: number, y: number, r: number, color: string, alpha: number) => {
      const g = ctx.createRadialGradient(X(x), Y(y), 0, X(x), Y(y), r * PX);
      g.addColorStop(0, color.replace("A", String(alpha)));
      g.addColorStop(1, color.replace("A", "0"));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    };
    // Warm light on forehead and cheeks, shade toward the jaw and temples.
    soft(0, 0.2, 0.2, "rgba(255,226,205,A)", 0.5);
    soft(0, -0.36, 0.2, "rgba(190,115,100,A)", 0.4);
    for (const s of [-1, 1]) {
      soft(s * 0.3, -0.05, 0.16, "rgba(190,115,100,A)", 0.35);
      soft(s * 0.165, -0.095, 0.085, "rgba(236,120,125,A)", 0.5); // blush
      soft(s * 0.118, 0.045, 0.085, "rgba(150,55,80,A)", 0.4); // eye shadow
      soft(s * 0.03, -0.02, 0.035, "rgba(190,115,100,A)", 0.3); // side of nose
    }
    soft(0, -0.05, 0.03, "rgba(255,235,220,A)", 0.5); // nose highlight
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const s of [-1, 1]) {
      const cx = s * 0.118;
      const cy = 0.02;
      const hw = 0.066;
      const hh = 0.043 * Math.max(eyeOpen, 0.001) * (1 - anger * 0.18);
      const inner: [number, number] = [cx - s * hw, cy - 0.008];
      const outer: [number, number] = [cx + s * hw, cy + 0.014];
      const lidPath = () => {
        ctx.beginPath();
        ctx.moveTo(X(inner[0]), Y(inner[1]));
        ctx.quadraticCurveTo(X(cx - s * 0.005), Y(cy + hh * 1.75 - anger * 0.012), X(outer[0]), Y(outer[1]));
      };
      if (eyeOpen > 0.15) {
        ctx.save();
        lidPath();
        ctx.quadraticCurveTo(X(cx + s * 0.01), Y(cy - hh * 1.35), X(inner[0]), Y(inner[1]));
        ctx.closePath();
        ctx.fillStyle = "#fff6f0";
        ctx.fill();
        ctx.clip();
        // Lid shadow across the top of the eye.
        const sh = ctx.createLinearGradient(0, Y(cy + hh * 1.4), 0, Y(cy));
        sh.addColorStop(0, "rgba(90,30,45,0.55)");
        sh.addColorStop(1, "rgba(90,30,45,0)");
        ctx.fillStyle = sh;
        ctx.fillRect(X(cx) - 80, Y(cy + hh * 2), 160, 80);
        // Iris, looking slightly toward the field.
        const ix = cx - 0.004;
        const iy = cy + 0.004;
        const ir = 0.036;
        const ig = ctx.createRadialGradient(X(ix), Y(iy - 0.012), 2, X(ix), Y(iy), ir * PX);
        ig.addColorStop(0, "#ff7a5c");
        ig.addColorStop(0.55, "#e02236");
        ig.addColorStop(1, "#7c0a18");
        ctx.fillStyle = ig;
        ctx.beginPath();
        ctx.arc(X(ix), Y(iy), ir * PX, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#4a0610";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = "#22030a";
        ctx.beginPath();
        ctx.arc(X(ix), Y(iy), 0.015 * PX, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.95)";
        ctx.beginPath();
        ctx.arc(X(ix - 0.013), Y(iy + 0.014), 0.008 * PX, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.beginPath();
        ctx.arc(X(ix + 0.012), Y(iy - 0.012), 0.004 * PX, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Lower lash line.
        ctx.beginPath();
        ctx.moveTo(X(outer[0]), Y(outer[1]));
        ctx.quadraticCurveTo(X(cx + s * 0.01), Y(cy - hh * 1.35), X(inner[0]), Y(inner[1]));
        ctx.strokeStyle = "rgba(90,35,40,0.7)";
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }
      // Upper lash line with a winged tip (drawn as the closed lid when blinking).
      if (eyeOpen > 0.15) lidPath();
      else {
        ctx.beginPath();
        ctx.moveTo(X(inner[0]), Y(inner[1]));
        ctx.quadraticCurveTo(X(cx), Y(cy - 0.02), X(outer[0]), Y(outer[1]));
      }
      ctx.strokeStyle = "#2a0d12";
      ctx.lineWidth = 7;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(X(outer[0] - s * 0.012), Y(outer[1] + 0.004));
      ctx.quadraticCurveTo(X(outer[0] + s * 0.012), Y(outer[1] + 0.012), X(outer[0] + s * 0.03), Y(outer[1] + 0.032));
      ctx.lineWidth = 5;
      ctx.stroke();
      // Brow: tapered, arched; drops toward the nose with anger.
      const b0: [number, number] = [s * 0.042, 0.112 - anger * 0.034];
      const b1: [number, number] = [s * 0.125, 0.158 - anger * 0.006];
      const b2: [number, number] = [s * 0.205, 0.128 + anger * 0.012];
      ctx.beginPath();
      ctx.moveTo(X(b0[0]), Y(b0[1] - 0.012));
      ctx.quadraticCurveTo(X(b1[0]), Y(b1[1] - 0.004), X(b2[0]), Y(b2[1]));
      ctx.quadraticCurveTo(X(b1[0]), Y(b1[1] + 0.022), X(b0[0]), Y(b0[1] + 0.014));
      ctx.closePath();
      ctx.fillStyle = "#4a1620";
      ctx.fill();
      // Nostril.
      ctx.beginPath();
      ctx.ellipse(X(s * 0.02), Y(-0.1), 0.009 * PX, 0.005 * PX, s * 0.4, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(120,55,50,0.7)";
      ctx.fill();
      if (anger > 0.4) {
        // Furrow between the brows.
        ctx.beginPath();
        ctx.moveTo(X(s * 0.018), Y(0.135));
        ctx.lineTo(X(s * 0.024), Y(0.095));
        ctx.strokeStyle = "rgba(120,55,50,0.6)";
        ctx.lineWidth = 3;
        ctx.stroke();
      }
    }
    // Lips: cupid's bow upper, fuller lower. Calm = faint smirk, angry = set hard.
    const my = -0.193;
    const mw = 0.066;
    const cornerL = my + (anger > 0.4 ? -0.01 : 0.004);
    const cornerR = my + (anger > 0.4 ? -0.01 : 0.012);
    const lipGrad = ctx.createLinearGradient(0, Y(my + 0.03), 0, Y(my - 0.035));
    lipGrad.addColorStop(0, "#b82a40");
    lipGrad.addColorStop(0.5, "#cf3c50");
    lipGrad.addColorStop(1, "#a5243a");
    ctx.fillStyle = lipGrad;
    ctx.beginPath();
    ctx.moveTo(X(-mw), Y(cornerL));
    ctx.quadraticCurveTo(X(-0.03), Y(my + 0.026), X(-0.012), Y(my + 0.024));
    ctx.quadraticCurveTo(X(0), Y(my + 0.014), X(0.012), Y(my + 0.024));
    ctx.quadraticCurveTo(X(0.03), Y(my + 0.026), X(mw), Y(cornerR));
    ctx.quadraticCurveTo(X(0), Y(my - 0.062), X(-mw), Y(cornerL));
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(X(-mw), Y(cornerL));
    ctx.quadraticCurveTo(X(0), Y(my - 0.006), X(mw), Y(cornerR));
    ctx.strokeStyle = "#5a0f1c";
    ctx.lineWidth = 3.5;
    ctx.stroke();
    soft(0.004, my - 0.02, 0.022, "rgba(255,190,190,A)", 0.55); // lower-lip sheen
    return textureOf(canvas);
  };
  const faceTextures = {
    calm: paintFace(1, 0),
    calmBlink: paintFace(0, 0),
    angry: paintFace(1, 1),
    angryBlink: paintFace(0, 1),
  };
  const faceMat = mat({ map: faceTextures.calm, color: 0xffffff, roughness: 0.6, emissive: 0x3a1410, emissiveIntensity: 0.12 });
  const headMesh = add(head, buildHeadGeometry(), faceMat);
  headMesh.castShadow = true;
  /** Swap face textures for blinking and for her furious look. */
  const updateFace = (time: number, angry: boolean) => {
    const cycle = (time + 0.8 * Math.sin(time * 0.37)) % 4.3;
    const blink = cycle < 0.13;
    const next = angry
      ? blink ? faceTextures.angryBlink : faceTextures.angry
      : blink ? faceTextures.calmBlink : faceTextures.calm;
    if (faceMat.map !== next) faceMat.map = next;
  };

  // Soft glow over the eyes; it flares with her mood and when she casts.
  const eyeGlows: THREE.Sprite[] = [];
  const eyeGlowMat = track(
    new THREE.SpriteMaterial({
      map: softTex,
      color: 0xff3a2a,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  for (const s of [-1, 1]) {
    const glow = new THREE.Sprite(eyeGlowMat);
    glow.position.set(s * 0.118, 0.022, 0.33);
    glow.scale.setScalar(0.12);
    glow.raycast = () => {};
    head.add(glow);
    eyeGlows.push(glow);
    // Ear with a heart ruby earring.
    const ear = add(head, new THREE.SphereGeometry(0.05, 16, 12), skinMat, s * 0.285, -0.04, -0.01);
    ear.scale.set(0.45, 1, 0.75);
    add(head, new THREE.SphereGeometry(0.016, 10, 8), goldMat, s * 0.3, -0.11, 0).castShadow = false;
    const earring = add(head, heartGeom(0.042, 0.015), gemMat, s * 0.3, -0.185, 0);
    earring.rotation.y = (s * Math.PI) / 2;
    earring.castShadow = false;
  }

  // ----- Hair: sculpted volumes with painted strands -----
  const paintHair = () => {
    const { canvas, ctx } = canvasOf(256, 256);
    ctx.fillStyle = "#74203a";
    ctx.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 420; k++) {
      const x = (k * 61.7) % 256;
      const shade = k % 3;
      ctx.strokeStyle = shade === 0 ? "rgba(170,60,90,0.35)" : shade === 1 ? "rgba(60,10,28,0.4)" : "rgba(120,30,58,0.4)";
      ctx.lineWidth = 0.8 + (k % 4) * 0.6;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 3, 80, x - 3, 170, x + 1, 256);
      ctx.stroke();
    }
    const tex = textureOf(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  };
  const hairTex = paintHair();
  const hairTexMat = mat({ map: hairTex, color: 0xffffff, roughness: 0.42, metalness: 0.08 });
  // Scalp hair: a shell over the head, opened around the face and nape.
  const buildHairGeometry = () => {
    const g = new THREE.SphereGeometry(1, 96, 72);
    g.rotateY(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const nx = pos.getX(i);
      const ny = pos.getY(i);
      const nz = pos.getZ(i);
      // Hairline: centre parting high on the forehead, sweeping down over the temples.
      const hairline = 0.6 - 0.95 * nx * nx;
      const face = THREE.MathUtils.smoothstep(nz, 0.02, 0.2) * (1 - THREE.MathUtils.smoothstep(ny, hairline - 0.06, hairline + 0.02));
      const nape = 1 - THREE.MathUtils.smoothstep(ny, -0.62, -0.45);
      const hidden = Math.max(face, nape);
      const volume = 1.07 + 0.05 * THREE.MathUtils.smoothstep(ny, -0.2, 0.9) + 0.07 * Math.max(0, -nz);
      const k = THREE.MathUtils.lerp(volume, 0.86, hidden);
      pos.setXYZ(i, nx * HEAD_R * 0.88 * k, ny * HEAD_R * 1.04 * k, nz * HEAD_R * 0.94 * k);
      uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 1.5);
    }
    g.computeVertexNormals();
    return g;
  };
  add(head, buildHairGeometry(), hairTexMat);
  // High rounded updo.
  const updo = add(head, new THREE.SphereGeometry(0.35, 40, 28), hairTexMat, 0, 0.3, -0.2);
  updo.scale.set(1.12, 0.9, 1.0);
  // Crown braid: two strands twisted around a ring that wraps the updo.
  const braidAxis = new THREE.Group();
  braidAxis.position.set(0, 0.27, -0.17);
  braidAxis.rotation.x = -0.45;
  head.add(braidAxis);
  const braidStrand = (ringR: number, strandR: number, twists: number, phase: number, tubeR: number) => {
    const pts: THREE.Vector3[] = [];
    const n = 260;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const w = a * twists + phase;
      const r = ringR + Math.cos(w) * strandR;
      pts.push(new THREE.Vector3(Math.sin(a) * r, Math.sin(w) * strandR, Math.cos(a) * r));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 520, tubeR, 8, true);
  };
  add(braidAxis, braidStrand(0.4, 0.04, 15, 0, 0.05), hairTexMat);
  add(braidAxis, braidStrand(0.4, 0.04, 15, Math.PI, 0.05), hairDarkMat);
  // Bun at the back with its own small braid.
  const bun = new THREE.Group();
  bun.position.set(0, 0.3, -0.5);
  bun.rotation.x = Math.PI / 2 - 0.2;
  head.add(bun);
  add(bun, new THREE.SphereGeometry(0.18, 24, 18), hairTexMat).scale.set(1, 0.75, 1);
  add(bun, braidStrand(0.18, 0.025, 9, 0, 0.032), hairTexMat);
  add(bun, braidStrand(0.18, 0.025, 9, Math.PI, 0.032), hairDarkMat);
  // Loose strands framing the face.
  const locks: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.16, 0),
      new THREE.Vector3(s * 0.02, 0.05, 0.02),
      new THREE.Vector3(s * 0.01, -0.08, 0.03),
      new THREE.Vector3(s * -0.02, -0.19, 0.02),
    ]);
    const lock = add(head, new THREE.TubeGeometry(curve, 16, 0.022, 8, false), hairTexMat, s * 0.275, -0.1, 0.1);
    locks.push(lock);
  }
  // Gold sun hairpins (on her left, as in the portrait) and ruby chips in the braid.
  const sunPin = (x: number, y: number, z: number, r: number) => {
    const pin = new THREE.Group();
    pin.position.set(x, y, z);
    // Face outward from the centre of the head.
    pin.lookAt(x * 3, y * 1.4, z * 3);
    head.add(pin);
    add(pin, new THREE.SphereGeometry(r, 14, 10), goldMat).scale.set(1, 1, 0.45);
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const ray = add(pin, new THREE.ConeGeometry(r * 0.35, r * 0.9, 6), goldMat, Math.cos(a) * r * 1.3, Math.sin(a) * r * 1.3, 0);
      ray.rotation.z = a - Math.PI / 2;
      ray.castShadow = false;
    }
  };
  sunPin(-0.4, 0.12, 0.08, 0.05);
  sunPin(-0.36, 0.4, -0.12, 0.04);
  sunPin(-0.2, 0.6, -0.25, 0.035);
  for (const [x, y, z] of [
    [-0.42, 0.28, -0.05],
    [-0.3, 0.5, 0.0],
    [0.38, 0.35, -0.1],
    [0.3, 0.55, -0.2],
    [-0.44, -0.02, -0.15],
    [0.42, 0.05, -0.12],
  ]) {
    const chip = add(head, new THREE.OctahedronGeometry(0.03, 0), gemMat, x, y, z);
    chip.scale.set(0.8, 1.6, 0.6);
    chip.castShadow = false;
  }

  // Gold tiara across the front of the head, set with rubies; the tallest
  // centre point holds a large hexagonal ruby.
  const tiara = new THREE.Group();
  tiara.position.set(0, 0.3, 0);
  tiara.rotation.x = -0.28;
  head.add(tiara);
  const tiaraSpan = Math.PI * 1.1;
  const tiaraBand = add(
    tiara,
    new THREE.TorusGeometry(0.335, 0.03, 8, 40, tiaraSpan),
    goldMat,
  );
  // Torus arc starts on +X; lay it flat and centre it on her front (+Z).
  tiaraBand.rotation.set(Math.PI / 2, 0, -(Math.PI / 2 + tiaraSpan / 2));
  const tiaraPoints: [number, number][] = [
    [-0.85, 0.12],
    [-0.55, 0.16],
    [-0.28, 0.2],
    [0.28, 0.2],
    [0.55, 0.16],
    [0.85, 0.12],
  ];
  for (const [a, h] of tiaraPoints) {
    const spike = add(tiara, new THREE.ConeGeometry(0.04, h, 12), goldMat, Math.sin(a) * 0.335, 0.02 + h / 2, Math.cos(a) * 0.335);
    spike.rotation.set(Math.cos(a) * 0.15, 0, -Math.sin(a) * 0.15);
    const chip = add(tiara, new THREE.OctahedronGeometry(0.032, 0), gemMat, Math.sin(a) * 0.36, 0.06, Math.cos(a) * 0.36);
    chip.scale.set(0.8, 1.6, 0.6);
    chip.castShadow = false;
  }
  const setting = add(tiara, new THREE.CylinderGeometry(0.11, 0.11, 0.03, 6), goldMat, 0, 0.22, 0.34);
  setting.rotation.x = Math.PI / 2;
  setting.scale.set(1, 1, 1.55);
  const bigRuby = add(tiara, new THREE.CylinderGeometry(0.085, 0.06, 0.06, 6), gemMat, 0, 0.22, 0.365);
  bigRuby.rotation.x = Math.PI / 2;
  bigRuby.scale.set(1, 1, 1.55);
  add(tiara, new THREE.ConeGeometry(0.04, 0.12, 8), goldMat, 0, 0.42, 0.34).castShadow = false;

  // ---------- Arms (shoulder pivot -> elbow pivot -> hand) ----------
  // Rounded joints overlap the limbs so no seams show as she moves.
  type Arm = { shoulder: THREE.Group; elbow: THREE.Group; hand: THREE.Group; side: number; orb: THREE.Mesh };
  const orbMat = track(
    new THREE.MeshBasicMaterial({ color: 0xff2a55, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  const sleeveGeom = track(
    new THREE.LatheGeometry(
      new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.1, 0.02, 0),
        new THREE.Vector3(0.11, -0.14, 0),
        new THREE.Vector3(0.16, -0.34, 0),
        new THREE.Vector3(0.27, -0.52, 0),
      ])
        .getPoints(16)
        .map((p) => new THREE.Vector2(p.x, p.y)),
      28,
    ),
  );
  const buildArm = (side: number): Arm => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.62, 1.27, 0);
    body.add(shoulder);
    // Soft puffed shoulder of the gown.
    add(shoulder, new THREE.SphereGeometry(0.2, 24, 18), gownMat, 0, -0.03, 0).scale.set(1, 1.1, 1);
    add(shoulder, new THREE.CapsuleGeometry(0.1, 0.52, 6, 16), gownMat, 0, -0.38, 0);
    const elbow = new THREE.Group();
    elbow.position.set(0, -0.74, 0);
    shoulder.add(elbow);
    add(elbow, new THREE.SphereGeometry(0.105, 18, 14), gownMat);
    // Bare forearm inside a flared sleeve with a gold cuff.
    add(elbow, new THREE.CapsuleGeometry(0.066, 0.46, 6, 14), skinMat, 0, -0.33, 0).scale.set(1.1, 1, 0.95);
    const sleeve = new THREE.Mesh(sleeveGeom, gownMat);
    sleeve.castShadow = true;
    elbow.add(sleeve);
    add(elbow, new THREE.TorusGeometry(0.27, 0.018, 8, 32), goldMat, 0, -0.52, 0).rotation.x = Math.PI / 2;
    const hand = new THREE.Group();
    hand.position.set(0, -0.62, 0);
    // Life-size hands: wrist to fingertip is about the height of her face.
    hand.scale.setScalar(1.9);
    elbow.add(hand);
    const palm = add(hand, new THREE.SphereGeometry(0.075, 16, 12), skinMat, 0, -0.07, 0);
    palm.scale.set(0.95, 1.15, 0.45);
    palm.castShadow = false;
    // Slender, slightly curled fingers with red nails.
    for (let f = 0; f < 4; f++) {
      const finger = new THREE.Group();
      finger.position.set(-0.05 + f * 0.033, -0.14, 0);
      finger.rotation.set(-0.25 - (f % 2) * 0.1, 0, (f - 1.5) * 0.09);
      hand.add(finger);
      const len = 0.1 - Math.abs(f - 1.5) * 0.012;
      add(finger, new THREE.CapsuleGeometry(0.014, len, 4, 8), skinMat, 0, -len / 2, 0).castShadow = false;
      const nail = add(finger, new THREE.SphereGeometry(0.013, 8, 6), nailMat, 0, -len - 0.022, 0.004);
      nail.scale.set(0.9, 1.9, 0.6);
      nail.castShadow = false;
    }
    const thumb = new THREE.Group();
    // Her palms face forward, so each thumb sits on the outer edge of its hand.
    thumb.position.set(side * 0.065, -0.05, 0.015);
    thumb.rotation.set(-0.3, 0, side * 0.75);
    hand.add(thumb);
    add(thumb, new THREE.CapsuleGeometry(0.016, 0.07, 4, 8), skinMat, 0, -0.04, 0).castShadow = false;
    // Arcane orb that blooms in the palm while casting.
    // (Sized and placed in the hand's scaled space.)
    const orb = new THREE.Mesh(track(new THREE.SphereGeometry(0.085, 14, 10)), orbMat);
    orb.position.set(0, -0.16, 0.065);
    orb.raycast = () => {};
    hand.add(orb);
    return { shoulder, elbow, hand, side, orb };
  };
  const arms = [buildArm(-1), buildArm(1)];

  // Crimson light that flares when she casts.
  const auraLight = new THREE.PointLight(0xff2a55, 0, 16, 1.6);
  auraLight.position.set(0, TAIL_HEIGHT + 1.2, 0.8);
  figure.add(auraLight);

  // Nothing on the genie should steal clicks from the palace beneath, except
  // her solid body (which selects the palace like the rest of the building).
  [tail, tailGlow, embers, cape].forEach((o) => (o.raycast = () => {}));

  // ---------- Animation state ----------
  let mood: QueenMood = "OBSERVING";
  let moodFire = MOOD_FIRE[mood];
  let presence = 1;
  let presenceTarget = 1;
  let action: Action | null = null;
  const yawTarget = { value: 0 };
  let yaw = 0;
  let flare = 0;
  const shockwaves: Shockwave[] = [];
  const tmp = new THREE.Vector3();

  const handWorld = (arm: Arm, out: THREE.Vector3) => arm.orb.getWorldPosition(out);

  const spawnShockwave = (to: THREE.Vector3) => {
    const from = new THREE.Vector3();
    handWorld(arms[1], from);
    const left = new THREE.Vector3();
    handWorld(arms[0], left);
    from.lerp(left, 0.5);
    const boltMat = new THREE.MeshBasicMaterial({
      color: 0xff3366,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const bolt = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), boltMat);
    bolt.position.copy(from);
    bolt.raycast = () => {};
    fxParent.add(bolt);
    const trailCount = 40;
    const trailGeom = new THREE.BufferGeometry();
    const trailPos = new Float32Array(trailCount * 3);
    for (let i = 0; i < trailCount; i++) from.toArray(trailPos, i * 3);
    trailGeom.setAttribute("position", new THREE.BufferAttribute(trailPos, 3));
    trailGeom.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(trailCount * 2).fill(.5), 2));
    const trail = new THREE.Points(
      trailGeom,
      new THREE.PointsMaterial({
        map: softTex,
        color: 0xb01048,
        size: 0.9,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    trail.frustumCulled = false;
    trail.raycast = () => {};
    fxParent.add(trail);
    const target = to.clone();
    target.y = Math.max(target.y, 0) + 0.6;
    const duration = THREE.MathUtils.clamp(from.distanceTo(target) / 38, 0.45, 1.25);
    shockwaves.push({ bolt, trail, from, to: target, t: 0, duration, landed: false, ring: null, ringT: 0 });
  };

  const releaseShockwave = (w: Shockwave) => {
    for (const obj of [w.bolt, w.trail, w.ring]) {
      if (!obj) continue;
      fxParent.remove(obj);
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  };

  const updateShockwaves = (dt: number) => {
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const w = shockwaves[i];
      if (!w.landed) {
        w.t += dt / w.duration;
        const t = Math.min(1, w.t);
        const e = easeInOut(t);
        tmp.lerpVectors(w.from, w.to, e);
        // Arc over the battlefield.
        tmp.y += Math.sin(t * Math.PI) * Math.min(9, w.from.distanceTo(w.to) * 0.18);
        w.bolt.position.copy(tmp);
        w.bolt.rotation.x += dt * 9;
        w.bolt.rotation.y += dt * 7;
        w.bolt.scale.setScalar(0.8 + 0.3 * Math.sin(t * 40));
        const arr = (w.trail.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
        arr.copyWithin(3, 0, arr.length - 3);
        tmp.toArray(arr, 0);
        w.trail.geometry.attributes.position.needsUpdate = true;
        if (t >= 1) {
          w.landed = true;
          w.bolt.visible = false;
          const ringMat = new THREE.MeshBasicMaterial({
            color: 0xff2a55,
            transparent: true,
            opacity: 0.9,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide,
          });
          const ring = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.0, 48), ringMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(w.to.x, 0.25, w.to.z);
          ring.raycast = () => {};
          fxParent.add(ring);
          w.ring = ring;
        }
      } else {
        w.ringT += dt / 0.85;
        const t = Math.min(1, w.ringT);
        if (w.ring) {
          w.ring.scale.setScalar(1 + easeOut(t) * 7);
          (w.ring.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - t);
        }
        (w.trail.material as THREE.PointsMaterial).opacity = 0.85 * (1 - t);
        if (t >= 1) {
          releaseShockwave(w);
          shockwaves.splice(i, 1);
        }
      }
    }
  };

  const faceToward = (targetWorld: THREE.Vector3) => {
    root.updateWorldMatrix(true, false);
    const local = root.worldToLocal(targetWorld.clone());
    yawTarget.value = Math.atan2(local.x, local.z);
  };

  // Rest pose of arms: hanging slightly out, elbows bent imperiously.
  const restShoulderZ = 0.42;
  const restElbowX = -0.55;

  const update = (dt: number, time: number) => {
    presence = THREE.MathUtils.damp(presence, presenceTarget, 2.2, dt);
    root.visible = presence > 0.02;
    moodFire = THREE.MathUtils.damp(moodFire, MOOD_FIRE[mood], 3, dt);

    // Action envelopes.
    let rear = 0;
    let spread = 0;
    let thrust = 0;
    let recoil = 0;
    let commandLift = 0;
    let castFlare = 0;
    if (action) {
      action.t += dt / action.duration;
      const t = Math.min(1, action.t);
      if (action.kind === "cast") {
        rear = pulse(t, 0.0, 0.62);
        spread = pulse(t, 0.0, 0.55);
        thrust = pulse(t, 0.38, 0.85);
        castFlare = pulse(t, 0.08, 0.9);
        if (!action.fired && t >= 0.45) {
          action.fired = true;
          spawnShockwave(action.target);
        }
      } else if (action.kind === "command") {
        commandLift = pulse(t, 0, 1);
        castFlare = commandLift * 0.4;
      } else if (action.kind === "flinch") {
        recoil = pulse(t, 0, 0.7);
      }
      if (action.t >= 1) {
        action = null;
        yawTarget.value = 0;
      }
    }
    flare = THREE.MathUtils.damp(flare, castFlare, 10, dt);

    // Idle scanning when nothing is happening.
    const idleYaw = action || viewerFacing ? 0 : Math.sin(time * 0.23) * 0.35;
    yaw = THREE.MathUtils.damp(yaw, viewerFacing ? 0 : yawTarget.value + idleYaw, 4, dt);
    facing.rotation.y = yaw;

    const agitation = moodFire + flare * 1.2;
    writeTail(tailGeom, time, agitation, rear, presence * (1 + flare * 0.25));
    smokeMat.emissiveIntensity = 0.45 + agitation * 0.35 + flare * 0.9;
    smokeMat.opacity = 0.9 * presence;
    smokeGlowMat.opacity = (0.12 + flare * 0.35 + 0.05 * Math.sin(time * 4)) * presence;

    // Floating sway of the upper body.
    const tip = tailSpine(tailPoint, 1, time, agitation, rear);
    body.position.set(tip.x, tip.y + Math.sin(time * 1.3) * 0.08 + rear * 0.55, tip.z);
    body.rotation.x = -rear * 0.32 + thrust * 0.38 - recoil * 0.4 + Math.sin(time * 0.9) * 0.04;
    body.rotation.z = Math.sin(time * 0.7) * 0.06;
    body.rotation.y = Math.sin(time * 0.5) * 0.12 * (1 - spread);
    head.rotation.x = -0.12 + rear * -0.15 + thrust * 0.25 + Math.sin(time * 1.1) * 0.05;
    head.rotation.y = Math.sin(time * 0.6 + 1) * 0.2 * (1 - spread);
    head.rotation.z = Math.sin(time * 0.8) * 0.05;
    figure.scale.setScalar(scale * Math.max(0.001, presence) * (1 + flare * 0.08));
    figure.position.y = (1 - presence) * -2;

    // Arms: idle imperious gestures, spread wide on cast, thrust forward on strike.
    arms.forEach((arm, i) => {
      const s = arm.side;
      const gesture = Math.sin(time * 0.8 + i * 1.7);
      const raise = i === 1 ? commandLift : 0;
      // Shoulder Z rotation lifts the arm sideways; X swings it forward.
      arm.shoulder.rotation.z = s * (restShoulderZ + 0.1 * gesture + spread * 1.75 + raise * 1.2 - thrust * 0.6 + recoil * 0.5);
      arm.shoulder.rotation.x = -0.35 - 0.15 * Math.max(0, gesture) - thrust * 1.35 - raise * 0.7 + spread * 0.25;
      arm.shoulder.rotation.y = s * thrust * 0.35;
      arm.elbow.rotation.x = restElbowX - 0.25 * (1 + gesture) * 0.5 + spread * 0.45 + thrust * 0.5 - raise * 0.4;
      arm.hand.rotation.x = -0.3 + Math.sin(time * 2.1 + i) * 0.12 - thrust * 0.4;
      const orbMatL = arm.orb.material as THREE.MeshBasicMaterial;
      orbMatL.opacity = Math.min(0.9, flare * 1.1);
      arm.orb.scale.setScalar(0.5 + flare * 1.3 + 0.1 * Math.sin(time * 18 + i));
    });

    // Cape billow.
    const cpos = capeGeom.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < cpos.count; k++) {
      const bx = capeBase[k * 3];
      const by = capeBase[k * 3 + 1];
      const down = (1.3 - by) / 2.6; // 0 at top, 1 at hem
      const wave = Math.sin(time * 2.2 + bx * 2.4 + by * 1.6) * 0.12 + Math.sin(time * 3.1 + by * 3) * 0.05;
      cpos.setXYZ(k, bx * (1 + down * 0.35 + spread * down * 0.4), by, -down * (0.25 + rear * 0.5) + wave * down);
    }
    cpos.needsUpdate = true;
    updateAnimatedNormals(capeGeom);
    locks.forEach((lock, i) => {
      lock.rotation.x = Math.sin(time * 1.6 + i) * 0.1 - rear * 0.3;
    });

    // Smoke puffs spiral up around the tail and dissolve near the waist.
    puffs.forEach((p) => {
      const u = (p.phase + time * p.speed * (0.7 + agitation * 0.4)) % 1;
      const spine = tailSpine(tailPoint, u, time, agitation, rear);
      const a = u * 14 + p.phase * 20 + time * 1.5;
      const r = (p.radius + (1 - u) * 0.3) * (0.8 + flare * 0.5);
      p.position.set(spine.x + Math.cos(a) * r, spine.y + 0.05, spine.z + Math.sin(a) * r);
      p.size = (0.55 + u * 0.7) * (1 + flare * 0.6);
    });
    puffMat.opacity = 0.5 * presence;
    puffMat.color.setHex(flare > 0.3 ? 0x6a1238 : 0x4a1030);

    // Embers rise from the spire through the coils.
    const ep = emberGeom.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < EMBERS; k++) {
      const seed = k * 0.6180339;
      const u = (seed + time * (0.12 + (k % 5) * 0.03) * (0.8 + agitation * 0.5)) % 1;
      const spine = tailSpine(tailPoint, u * 1.1, time, agitation, rear);
      const a = seed * 40 + time * 2.4;
      const r = 0.25 + (1 - u) * 0.6 + flare * 0.6;
      ep.setXYZ(k, spine.x + Math.cos(a) * r, spine.y, spine.z + Math.sin(a) * r);
    }
    ep.needsUpdate = true;
    emberMat.opacity = (0.55 + flare * 0.45) * presence;
    emberMat.size = 0.18 + flare * 0.2;

    // Eyes burn brighter with mood and casting.
    const eyeBurn = moodFire + flare * 1.4 + 0.08 * Math.sin(time * 6);
    eyeGlows.forEach((g) => {
      g.scale.setScalar(0.06 + eyeBurn * 0.09);
    });
    eyeGlowMat.opacity = Math.min(1, 0.15 + eyeBurn * 0.35) * presence;
    gemMat.emissiveIntensity = 0.9 + flare * 2 + 0.2 * Math.sin(time * 3);
    auraLight.intensity = (flare * 26 + moodFire * 3) * presence;

    updateFace(time, mood === "FURIOUS" || mood === "HUNTING" || flare > 0.25);

    updateShockwaves(dt);
  };

  return {
    root,
    update,
    cast: (targetWorld: THREE.Vector3) => {
      if (presenceTarget < 0.5) return;
      faceToward(targetWorld);
      action = { kind: "cast", t: 0, duration: 1.7, target: targetWorld.clone(), fired: false };
    },
    command: () => {
      if (action && action.kind === "cast") return;
      action = { kind: "command", t: 0, duration: 1.4 };
    },
    flinch: () => {
      if (action && action.kind === "cast") return;
      action = { kind: "flinch", t: 0, duration: 0.7 };
    },
    setMood: (next: QueenMood) => {
      mood = next;
    },
    setViewerFacing: (value: boolean) => { viewerFacing = value; },
    getHeadTop: (out: THREE.Vector3) => head.localToWorld(out.set(0, 0.85, 0)),
    isPresent: () => root.visible && presence > 0.3,
    setPresence: (value: number) => {
      presenceTarget = THREE.MathUtils.clamp(value, 0, 1);
    },
    dispose: () => {
      shockwaves.forEach(releaseShockwave);
      shockwaves.length = 0;
      root.parent?.remove(root);
      disposables.forEach((d) => d.dispose());
    },
  };
};
