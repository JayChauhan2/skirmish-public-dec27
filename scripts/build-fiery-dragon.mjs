/**
 * Builds a sharp / jagged Clash-of-Clans-style winged dragon as a GLB.
 *
 * Geometry approach (no soft sphere blobs):
 *   - Body / neck / tail: ONE hard-edged loft (16-gon cross-sections swept
 *     along a Catmull-Rom spine, flat belly, tapering to a point).
 *   - Skull, muzzle, lower jaw, brow ridges, thighs, shoulders: convex-hull
 *     polyhedra from hand-placed point clouds (angular CoC planes).
 *   - Cream belly scutes: bevelled plate lofts riding the belly arc from the
 *     chest to the tail tip.
 *   - Horns / spikes / teeth / claws: ribbed or curved tapered lofts to a point.
 *   - Wings: bone lofts (humerus, radius, 5 fingers, thumb claw) + scalloped
 *     bilinear membrane patches with vertex-colour gold→ember gradient.
 *   - Flat shading is baked by exporting WITHOUT normals (GLTFLoader turns on
 *     flatShading for normal-less primitives). Membranes keep smooth normals.
 *
 * Run: node scripts/build-fiery-dragon.mjs
 */
import * as THREE from "three";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { ConvexGeometry } from "three/addons/geometries/ConvexGeometry.js";
import { mergeGeometries, mergeVertices } from "three/addons/utils/BufferGeometryUtils.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

// GLTFExporter expects browser FileReader when packing binary buffers.
globalThis.FileReader = class FileReader {
  constructor() {
    this.result = null;
    this.onloadend = null;
    this.onerror = null;
  }
  readAsArrayBuffer(blob) {
    Promise.resolve(blob.arrayBuffer())
      .then((buf) => {
        this.result = buf;
        this.onloadend?.({ target: this });
      })
      .catch((error) => this.onerror?.(error));
  }
  readAsDataURL(blob) {
    Promise.resolve(blob.arrayBuffer())
      .then((buf) => {
        this.result =
          "data:application/octet-stream;base64," +
          Buffer.from(buf).toString("base64");
        this.onloadend?.({ target: this });
      })
      .catch((error) => this.onerror?.(error));
  }
};

const __dirname = dirname(fileURLToPath(import.meta.url));
const outPath = join(__dirname, "../public/models/fiery-dragon.glb");

// ───────────────────────────── materials ─────────────────────────────

const mat = (color, emissive = 0x000000, opts = {}) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive,
    roughness: opts.roughness ?? 0.64,
    metalness: opts.metalness ?? 0.05,
    flatShading: opts.flat !== false,
    side: opts.side ?? THREE.FrontSide,
    vertexColors: opts.vertexColors ?? false,
    transparent: opts.opacity !== undefined && opts.opacity < 1,
    opacity: opts.opacity ?? 1,
    depthWrite: !(opts.opacity !== undefined && opts.opacity < 1),
  });

// Hide uses per-face vertex tint (scale variation) → white base colour.
const hide = mat(0xffffff, 0x160404, { vertexColors: true, roughness: 0.6 });
const hideDark = mat(0x401720, 0x0b0202);
const cream = mat(0xb4794c, 0x190f08, { roughness: 0.72 });
const ivory = mat(0xd7ae76, 0x130904, { roughness: 0.46 });
const membrane = mat(0xffffff, 0x300804, {
  vertexColors: true,
  roughness: 0.42,
  side: THREE.DoubleSide,
  flat: false,
});
const eyeAmber = mat(0xffb020, 0xff7a00, { roughness: 0.3 });
const fireCore = mat(0xfff2a8, 0xffc24a, { roughness: 0.3 });
const fireOuter = mat(0xff7a14, 0xff3c00, { roughness: 0.3 });
const tongue = mat(0x8a1020, 0x300408);
const ink = mat(0x140808);

Object.entries({ hide, hideDark, cream, ivory, membrane, eyeAmber, fireCore, fireOuter, tongue, ink }).forEach(
  ([name, m]) => {
    m.name = name;
  },
);

const HIDE_BASE = 0x88251d; // ember crimson
const HIDE_SPOT = 0xaf4328; // lighter scale spots

// ───────────────────────────── utilities ─────────────────────────────

const V = (x, y, z) => new THREE.Vector3(x, y, z);

let seed = 1337;
const rnd = () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

/** Frames along a path: {p, t, r, u, s}. Right-handed, u = t × r. */
const pathFrames = (points, n, rightHint = V(1, 0, 0)) => {
  const curve =
    points.length === 2
      ? new THREE.LineCurve3(points[0], points[1])
      : new THREE.CatmullRomCurve3(points, false, "catmullrom", 0.5);
  const frames = [];
  for (let i = 0; i < n; i++) {
    const s = i / (n - 1);
    const p = curve.getPoint(s);
    const t = curve.getTangent(s).normalize();
    let r = rightHint.clone().addScaledVector(t, -rightHint.dot(t));
    if (r.lengthSq() < 1e-6) r = V(0, 1, 0).cross(t);
    r.normalize();
    const u = t.clone().cross(r).normalize();
    frames.push({ p, t, r, u, s });
  }
  return frames;
};

/** Regular N-gon profile, CCW, with a vertex at the top (90°). */
const ngon = (n, flattenBelly = 1, widenBelly = 1) => {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = Math.PI / 2 + (k / n) * Math.PI * 2;
    let x = Math.cos(a);
    let y = Math.sin(a);
    if (y < 0) {
      y *= flattenBelly;
      x *= widenBelly;
    }
    pts.push([x, y]);
  }
  return pts;
};

/** Open arc profile (lower belly), CCW from angle a0 to a1 (degrees). */
const arcProfile = (a0, a1, n, flattenBelly = 1, widenBelly = 1) => {
  const pts = [];
  for (let k = 0; k < n; k++) {
    const a = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(a0, a1, k / (n - 1)));
    let x = Math.cos(a);
    let y = Math.sin(a);
    if (y < 0) {
      y *= flattenBelly;
      x *= widenBelly;
    }
    pts.push([x, y]);
  }
  return pts;
};

const geoFromTris = (pos) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return g;
};

/**
 * Loft a profile along frames. radiusFn(s, i) → {rx, ry, dx, dy}.
 * Closed profile wraps; open profile does not. Caps optional.
 */
const loft = (frames, profile, radiusFn, opts = {}) => {
  const closed = opts.closed !== false;
  const rings = frames.map((f, i) => {
    const { rx, ry, dx = 0, dy = 0 } = radiusFn(f.s, i);
    return profile.map(([px, py]) =>
      f.p
        .clone()
        .addScaledVector(f.r, px * rx + dx)
        .addScaledVector(f.u, py * ry + dy),
    );
  });
  const pos = [];
  const push = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const n = profile.length;
  const segs = closed ? n : n - 1;
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < segs; j++) {
      const j1 = (j + 1) % n;
      const a = rings[i][j];
      const b = rings[i][j1];
      const c = rings[i + 1][j1];
      const d = rings[i + 1][j];
      push(a, b, d);
      push(b, c, d);
    }
  }
  const centroid = (ring) =>
    ring.reduce((acc, p) => acc.add(p), new THREE.Vector3()).multiplyScalar(1 / ring.length);
  if (opts.capStart) {
    const c = centroid(rings[0]);
    for (let j = 0; j < segs; j++) push(rings[0][(j + 1) % n], rings[0][j], c);
  }
  if (opts.capEnd) {
    const last = rings[rings.length - 1];
    const c = centroid(last);
    for (let j = 0; j < segs; j++) push(last[j], last[(j + 1) % n], c);
  }
  return geoFromTris(pos);
};

/** Tapered straight/curved tube from a → b (optionally via bend points). */
const bone = (points, r0, r1, sides = 6, opts = {}) => {
  const frames = pathFrames(points, opts.rings ?? (points.length > 2 ? 7 : 3));
  const bulge = opts.bulge ?? 0;
  return loft(
    frames,
    ngon(sides),
    (s) => {
      const r = THREE.MathUtils.lerp(r0, r1, s) * (1 + bulge * Math.sin(Math.PI * s));
      return { rx: r, ry: r };
    },
    { capStart: true, capEnd: true },
  );
};

/** Sharp spike / tooth: tapered to a point along dir. Optional ribs + curl. */
const spike = (base, dir, len, r0, opts = {}) => {
  const d = dir.clone().normalize();
  const curl = opts.curl ?? V(0, 0, 0);
  const rings = opts.rings ?? 4;
  const pts = [];
  for (let i = 0; i < rings; i++) {
    const s = i / (rings - 1);
    pts.push(base.clone().addScaledVector(d, len * s).addScaledVector(curl, len * s * s));
  }
  const frames = pathFrames(pts, rings, opts.rightHint ?? V(1, 0, 0));
  const ribs = opts.ribs ?? 0;
  return loft(
    frames,
    ngon(opts.sides ?? 5),
    (s, i) => {
      const taper = Math.pow(1 - s, opts.power ?? 1.1);
      const rib = ribs && i < rings - 1 ? 1 + ribs * (i % 2) : 1;
      const r = Math.max(0.004, r0 * taper * rib);
      return { rx: r, ry: r };
    },
    { capStart: true, capEnd: true },
  );
};

/** Faceted convex polyhedron from quasi-random points on an ellipsoid. */
const gemHull = (center, radii, count = 16, jitter = 0.3) => {
  const pts = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < count; i++) {
    const y = 1 - (i / (count - 1)) * 2;
    const rad = Math.sqrt(1 - y * y);
    const theta = golden * i;
    const k = 1 - jitter * 0.5 + jitter * rnd();
    pts.push(
      V(
        center.x + Math.cos(theta) * rad * radii.x * k,
        center.y + y * radii.y * k,
        center.z + Math.sin(theta) * rad * radii.z * k,
      ),
    );
  }
  return new ConvexGeometry(pts);
};

/** Convex hull of explicit points; entries [x,y,z] with x mirrored if `mirror`. */
const hull = (list, mirror = true) => {
  const pts = [];
  for (const [x, y, z] of list) {
    pts.push(V(x, y, z));
    if (mirror && Math.abs(x) > 1e-6) pts.push(V(-x, y, z));
  }
  return new ConvexGeometry(pts);
};

/** Apply a matrix (position/rotation/scale) to geometry in place. */
const place = (geo, pos = V(0, 0, 0), rot = V(0, 0, 0), scale = 1) => {
  const m = new THREE.Matrix4().compose(
    pos,
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot.x, rot.y, rot.z)),
    typeof scale === "number" ? V(scale, scale, scale) : scale,
  );
  geo.applyMatrix4(m);
  return geo;
};

/** Per-face scale tint for the hide (non-indexed geometry). */
const tintScales = (geo, baseHex = HIDE_BASE, spotHex = HIDE_SPOT, variation = 0.16, spots = 0.11) => {
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const base = new THREE.Color(baseHex);
  const spot = new THREE.Color(spotHex);
  const c = new THREE.Color();
  for (let f = 0; f < count; f += 3) {
    const isSpot = rnd() < spots;
    c.copy(isSpot ? spot : base);
    const k = 1 + (rnd() - 0.5) * variation;
    c.multiplyScalar(k);
    for (let v = 0; v < 3; v++) {
      colors[(f + v) * 3] = c.r;
      colors[(f + v) * 3 + 1] = c.g;
      colors[(f + v) * 3 + 2] = c.b;
    }
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  return geo;
};

/**
 * Scalloped bilinear membrane patch between segment A (a0→a1) and B (b0→b1).
 * Trailing edge (u = 1) sags inward by `sag` at mid-v. Indexed → smooth.
 */
const membranePatch = (a0, a1, b0, b1, opts = {}) => {
  const su = opts.segsU ?? 15;
  const sv = opts.segsV ?? 18;
  const sag = opts.sag ?? 0.22;
  const bulge = opts.bulge ?? 0.1;
  const pos = [];
  const col = [];
  const idx = [];
  const dirA = a1.clone().sub(a0);
  const dirB = b1.clone().sub(b0);
  let n = dirA.clone().cross(dirB);
  if (n.lengthSq() < 1e-8) n = V(0, -1, 0);
  n.normalize();
  if (n.y > 0) n.negate();
  const cHot = new THREE.Color(0x812424);
  const cMid = new THREE.Color(0xf28b3c);
  const cEdge = new THREE.Color(0x671721);
  const c = new THREE.Color();
  for (let i = 0; i <= su; i++) {
    for (let j = 0; j <= sv; j++) {
      const u = i / su;
      const v = j / sv;
      const rib = Math.sin(Math.PI * v);
      const uMax = 1 - rib * (sag + .022 * Math.sin(v * 31) + .012 * Math.cos(v * 47));
      const uu = u * uMax;
      const pa = a0.clone().addScaledVector(dirA, uu);
      const pb = b0.clone().addScaledVector(dirB, uu);
      const p = pa.lerp(pb, v);
      p.addScaledVector(n, bulge * Math.sin(Math.PI * v) * Math.sin(Math.PI * Math.min(1, uu * 1.05)));
      // Corrugation fans out along the web. The edge stays fixed on each spar.
      const vein = Math.pow(Math.max(0, Math.cos(v * Math.PI * 8 + u * 1.6)), 8);
      p.addScaledVector(n, rib * uu * (.048 * vein + .032 * Math.sin(19*v + 4*u)));
      pos.push(p.x, p.y, p.z);
      const t = u;
      if (t < 0.45) c.copy(cHot).lerp(cMid, t / 0.45);
      else c.copy(cMid).lerp(cEdge, (t - 0.45) / 0.55);
      // Slight darkening right at the bones (v≈0/1) for a veined look.
      const edgeShade = (.32 + .68 * Math.sqrt(rib)) * (1 - .46*vein) * (.91 + .17*rnd());
      col.push(c.r * edgeShade, c.g * edgeShade, c.b * edgeShade);
    }
  }
  for (let i = 0; i < su; i++) {
    for (let j = 0; j < sv; j++) {
      const a = i * (sv + 1) + j;
      const b = a + 1;
      const cI = a + (sv + 1);
      const d = cI + 1;
      if (i === 0 && a0.equals(b0)) idx.push(0, cI, d);
      else idx.push(a, cI, b, b, cI, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};

// ───────────────────────────── part collector ─────────────────────────────

/** parts[groupName] = [{geo, mat}]; merged per material at the end. */
const parts = {};
const addPart = (group, geo, material) => {
  if (material === hide && !geo.attributes.color) tintScales(geo);
  (parts[group] ??= []).push({ geo, mat: material });
};

const flushGroup = (groupName, target) => {
  const byMat = new Map();
  for (const { geo, mat: m } of parts[groupName] ?? []) {
    if (!byMat.has(m)) byMat.set(m, []);
    byMat.get(m).push(geo);
  }
  let tris = 0;
  for (const [m, geos] of byMat) {
    const prepared = geos.map((g) => {
      g.deleteAttribute("normal");
      g.deleteAttribute("uv");
      // Weld each piece separately to preserve seams between overlapping scales.
      return mergeVertices(g, .00001);
    });
    const merged = mergeGeometries(prepared, false);
    if (!merged) throw new Error(`merge failed for ${groupName}`);
    if (m !== hide) merged.computeVertexNormals();
    const meshNode = new THREE.Mesh(merged, m);
    meshNode.name = `${groupName}-${m === membrane ? "membrane" : m.name}`;
    meshNode.castShadow = true;
    meshNode.receiveShadow = true;
    target.add(meshNode);
    tris += merged.index.count / 3;
  }
  return tris;
};

// ───────────────────────────── body / neck / tail ─────────────────────────────

const buildTorso = () => {
  // Spine (model space, facing +Z). Head attaches around (0, 0.9, 2.15).
  const spinePts = [
    V(.52, .12, -5.65), // tail tip
    V(.38, -.35, -4.5),
    V(.15, -.6, -3.4),
    V(0.02, -0.45, -2.35),
    V(0, -0.2, -1.6), // hips
    V(0, -0.02, -0.7), // belly
    V(0, 0.1, 0.35), // chest
    V(0, 0.28, 1.05), // chest front
    V(0, 0.55, 1.55), // neck
    V(0, 0.8, 1.95), // neck top
  ];
  const radiiPts = [
    V(0.03, 0.03, 0),
    V(0.13, 0.13, 0),
    V(0.25, 0.24, 0),
    V(0.4, 0.37, 0),
    V(0.62, 0.58, 0),
    V(0.82, 0.76, 0),
    V(0.88, 0.82, 0),
    V(0.72, 0.7, 0),
    V(0.5, 0.5, 0),
    V(0.4, 0.42, 0),
  ];
  const RINGS = 34;
  const frames = pathFrames(spinePts, RINGS);
  const radiusCurve = new THREE.CatmullRomCurve3(radiiPts, false, "catmullrom", 0.5);
  const radiusAt = (s) => {
    const r = radiusCurve.getPoint(s);
    return { rx: Math.max(0.01, r.x), ry: Math.max(0.01, r.y) };
  };
  const FLAT = 0.82;
  const WIDE = 1.06;
  const profile = ngon(16, FLAT, WIDE);
  addPart("body", loft(frames, profile, (s) => radiusAt(s), { capStart: true, capEnd: true }), hide);

  // Shingle each flank along the spine. Raised keels catch the sun in a bank.
  for (let i = 5; i < RINGS - 1; i++) {
    const { p, r, u, t, s } = frames[i];
    const { rx, ry } = radiusAt(s);
    for (const side of [-1, 1]) for (let row = 0; row < 5; row++) {
      const a = .22 + row * .34;
      const outward = r.clone().multiplyScalar(side * Math.sin(a)).addScaledVector(u, Math.cos(a));
      const across = t.clone().cross(outward);
      const center = p.clone().addScaledVector(outward, (rx+ry)*.49).addScaledVector(t, row%2 ? .06 : 0);
      const w = rx*.19, h = .07 + .12*rx;
      const at = (x,y,z) => center.clone().addScaledVector(across, w*x)
        .addScaledVector(t, h*y).addScaledVector(outward, w*z);
      const rim = [at(-1,.25,0),at(0,1,-.15),at(1,.25,0),at(0,-1.32,.23)];
      const apex = at(0,-.18,.65);
      const faces = [];
      for (let j=0;j<4;j++) faces.push(...rim[(j+1)%4].toArray(), ...rim[j].toArray(), ...apex.toArray());
      const shade = row === 0 ? 0x421c20 : rnd() < .35 ? 0x782224 : 0xa53a23;
      addPart("body", tintScales(geoFromTris(faces),shade,0xd67035,.35,.09),hide);
    }
  }

  // Cream belly scutes: bevelled plates riding the lower arc, chest → tail tip.
  const belly = arcProfile(205, 335, 6, FLAT, WIDE);
  const scuteCount = 17;
  const sStart = 0.03;
  const sEnd = 0.86;
  for (let k = 0; k < scuteCount; k++) {
    const sa = THREE.MathUtils.lerp(sStart, sEnd, k / scuteCount);
    const sb = THREE.MathUtils.lerp(sStart, sEnd, (k + 0.86) / scuteCount);
    const sub = [sa, sa + (sb - sa) * 0.18, sb - (sb - sa) * 0.18, sb];
    const subFrames = sub.map((s) => {
      const i = s * (RINGS - 1);
      const i0 = Math.floor(i);
      const i1 = Math.min(RINGS - 1, i0 + 1);
      const f = i - i0;
      const A = frames[i0];
      const B = frames[i1];
      return {
        p: A.p.clone().lerp(B.p, f),
        t: A.t.clone().lerp(B.t, f).normalize(),
        r: A.r.clone().lerp(B.r, f).normalize(),
        u: A.u.clone().lerp(B.u, f).normalize(),
        s,
      };
    });
    const plateScale = [0.97, 1.1, 1.1, 0.97];
    addPart(
      "body",
      loft(
        subFrames,
        belly,
        (s, i) => {
          const r = radiusAt(s);
          return { rx: r.rx * plateScale[i], ry: r.ry * plateScale[i] };
        },
        { closed: false },
      ),
      cream,
    );
  }

  // Dorsal ridge spikes: neck → mid tail, shrinking.
  for (let k = 0; k < 11; k++) {
    const s = THREE.MathUtils.lerp(0.9, 0.2, k / 10);
    const i = Math.round(s * (RINGS - 1));
    const f = frames[i];
    const r = radiusAt(s);
    const len = THREE.MathUtils.lerp(0.63, 0.18, k / 10);
    const base = f.p.clone().addScaledVector(f.u, r.ry * 0.92);
    const dir = f.u.clone().multiplyScalar(1).addScaledVector(f.t, -0.55).normalize();
    addPart("body", spike(base, dir, len, len * 0.24, { sides: 6, power: 0.9, curl: V(0, -.18, -.46) }), ivory);
  }
  // Tail tip side spikes.
  for (const side of [1, -1]) {
    const f = frames[3];
    addPart(
      "body",
      spike(f.p.clone().addScaledVector(f.r, side * 0.08), V(side, 0.4, -0.5), 0.26, 0.06, { sides: 4 }),
      ivory,
    );
  }

  // Shoulder / wing-root muscle masses and hip bulges (faceted hulls).
  for (const side of [1, -1]) {
    addPart("body", gemHull(V(side * 0.68, 0.42, 0.38), V(0.42, 0.36, 0.5), 18, 0.25), hide);
    addPart("body", gemHull(V(side * 0.6, -0.1, -1.2), V(0.36, 0.42, 0.48), 16, 0.25), hide);
  }
  // Chest keel (cream) — big plate under the chest front.
  addPart("body", place(hull([
    [0.42, -0.1, 0.0], [0.38, -0.05, 0.75], [0.0, -0.3, 0.95], [0.0, -0.95, 0.25],
    [0.3, -0.75, -0.2], [0.0, -0.78, 0.9], [0.35, -0.55, 0.65],
  ]), V(0, 0.2, 0.55)), cream);
};

// ───────────────────────────── legs ─────────────────────────────

/** Geometry is authored in hip-local space so the leg group can rotate at the hip. */
const buildLeg = (side, cfg, groupName) => {
  const { hip, knee, ankle, toeBase, hind } = cfg;
  const sx = (v) => V(v.x * side, v.y, v.z);
  const HIP = sx(hip);
  const toLocal = (v) => v.clone().sub(HIP);
  const KNEE = toLocal(sx(knee));
  const ANKLE = toLocal(sx(ankle));
  const TOE = toLocal(sx(toeBase));
  const ORIGIN = V(0, 0, 0);

  // Thigh: faceted muscle hull between hip and knee.
  const thighMid = ORIGIN.clone().lerp(KNEE, 0.45);
  addPart(
    groupName,
    gemHull(thighMid, hind ? V(0.3, 0.42, 0.4) : V(0.24, 0.34, 0.3), 16, 0.22),
    hide,
  );
  addPart(groupName, bone([ORIGIN, KNEE], hind ? 0.26 : 0.22, hind ? 0.18 : 0.17, 6, { bulge: 0.12 }), hideDark);
  addPart(groupName, bone([KNEE, ANKLE], hind ? 0.17 : 0.16, hind ? 0.12 : 0.13, 6, { bulge: 0.08 }), hideDark);
  // Knee cap + ankle knuckle.
  addPart(groupName, gemHull(KNEE, V(0.17, 0.17, 0.17), 10, 0.2), hideDark);
  // Foot wedge.
  const footDir = TOE.clone().sub(ANKLE).normalize();
  const footLen = TOE.distanceTo(ANKLE);
  addPart(
    groupName,
    bone([ANKLE, ANKLE.clone().addScaledVector(footDir, footLen * 0.75)], 0.13, 0.17, 6),
    hideDark,
  );
  // Toes + ivory claws.
  const up = V(0, 1, 0);
  const sideways = footDir.clone().cross(up).normalize();
  for (let k = -1; k <= 1; k++) {
    const spread = sideways.clone().multiplyScalar(k * 0.11);
    const toeStart = ANKLE.clone().addScaledVector(footDir, footLen * 0.6).add(spread);
    const toeDir = footDir.clone().addScaledVector(sideways, k * 0.35).normalize();
    const toeEnd = toeStart.clone().addScaledVector(toeDir, 0.24);
    addPart(groupName, bone([toeStart, toeEnd], 0.075, 0.06, 5), hideDark);
    addPart(
      groupName,
      spike(toeEnd, toeDir.clone().addScaledVector(up, -0.35).normalize(), 0.26, 0.065, {
        sides: 4,
        curl: V(0, -0.9, 0),
        power: 1.3,
      }),
      ivory,
    );
  }
  // Dew claw.
  const dew = ANKLE.clone().addScaledVector(footDir, footLen * 0.15).addScaledVector(up, -0.05);
  addPart(
    groupName,
    spike(dew, footDir.clone().multiplyScalar(-0.6).addScaledVector(up, -0.5).normalize(), 0.2, 0.05, { sides: 4 }),
    ivory,
  );
};

/** Returns [{ name, side, hind, hip }] for flush into hip-pivoted groups. */
const legSpecs = () => {
  const specs = [];
  for (const side of [1, -1]) {
    const sideTag = side > 0 ? "R" : "L";
    specs.push({
      name: `legFore${sideTag}`,
      side,
      hind: false,
      hip: V(side * 0.58, -0.1, 0.72),
      cfg: {
        hip: V(0.58, -0.1, 0.72),
        knee: V(0.7, -0.62, 0.48),
        ankle: V(0.66, -1.02, 0.82),
        toeBase: V(0.64, -1.14, 1.28),
        hind: false,
      },
    });
    specs.push({
      name: `legHind${sideTag}`,
      side,
      hind: true,
      hip: V(side * 0.62, -0.12, -1.05),
      cfg: {
        hip: V(0.62, -0.12, -1.05),
        knee: V(0.82, -0.62, -0.62),
        ankle: V(0.78, -1.18, -1.12),
        toeBase: V(0.78, -1.34, -0.6),
        hind: true,
      },
    });
  }
  return specs;
};

const buildLegs = () => {
  for (const spec of legSpecs()) {
    buildLeg(spec.side, spec.cfg, spec.name);
  }
};

// ───────────────────────────── head ─────────────────────────────

const buildHead = () => {
  // Head-local: origin at skull centre, +Z forward. Group placed later.
  // Skull — boxy, wide cheeks, flat forehead plateau.
  addPart("head", hull([
    [0.42, 0.42, -0.62], [0.5, -0.06, -0.58], [0.3, 0.62, -0.5],
    [0.56, 0.52, -0.12], [0.64, 0.12, 0.0], [0.62, -0.18, 0.18],
    [0.46, 0.62, 0.25], [0.5, 0.44, 0.52], [0.54, -0.14, 0.62],
    [0.4, 0.46, 0.82], [0.42, -0.1, 0.92],
  ]), hide);
  // Muzzle — narrower, with nose bump, square tip.
  addPart("head", hull([
    [0.42, 0.42, 0.5], [0.46, -0.1, 0.5], [0.37, 0.44, 1.0], [0.0, 0.54, 0.88],
    [0.3, 0.32, 1.3], [0.33, -0.08, 1.3], [0.42, -0.12, 1.02], [0.0, 0.42, 1.34],
  ]), hide);
  // Brow ridges (dark) — heavy, angled over the eyes.
  for (const side of [1, -1]) {
    addPart("head", hull([
      [side * 0.22, 0.58, -0.05], [side * 0.64, 0.5, 0.0], [side * 0.66, 0.4, 0.38],
      [side * 0.26, 0.74, 0.3], [side * 0.6, 0.7, 0.18], [side * 0.3, 0.52, 0.5],
    ], false), hideDark);
    // Overlapping temple scales taper toward the jaw hinge.
    for (let i = 0; i < 4; i++) {
      const z = .08 - i * .14;
      addPart("head", hull([
        [side*.54, .41, z-.05], [side*.62, .22, z+.12],
        [side*.74, .22, z-.08], [side*.65, .05, z+.02],
        [side*(.84-i*.025), .34, z-.35],
      ], false),hide);
    }
    // Cheek bone ridge.
    addPart("head", hull([
      [side * 0.6, 0.12, -0.5], [side * 0.7, 0.0, -0.1], [side * 0.66, -0.22, 0.2],
      [side * 0.58, -0.26, -0.45], [side * 0.72, 0.1, 0.05],
    ], false), hideDark);
  }
  // Upper lip (dark) — the jagged line where teeth hang.
  addPart("head", hull([
    [0.5, -0.1, 0.1], [0.5, -0.2, 0.15], [0.45, -0.12, 0.7], [0.45, -0.22, 0.7],
    [0.34, -0.1, 1.3], [0.34, -0.2, 1.28],
  ]), hideDark);
  // Upper teeth hang from the lip edge.
  const upperTeeth = [
    [0.5, 0.18, 0.15], [0.48, 0.2, 0.42], [0.46, 0.17, 0.68], [0.42, 0.2, 0.92],
    [0.36, 0.16, 1.12], [0.3, 0.34, 1.26],
  ];
  for (const [x, len, z] of upperTeeth) {
    for (const side of [1, -1]) {
      addPart("head", spike(V(side * x, -0.16, z), V(side * 0.15, -1, 0.1), len, len * 0.3, { sides: 4, power: 1.2 }), ivory);
    }
  }
  // Nostrils (dark) + eyes.
  for (const side of [1, -1]) {
    addPart("head", gemHull(V(side * 0.2, 0.39, 1.20), V(0.085, 0.065, 0.10), 8, 0.15), hideDark);
    // Amber eye — faceted wedge under the brow.
    addPart("head", hull([
      [side * 0.5, 0.18, 0.02], [side * 0.5, 0.18, 0.5], [side * 0.54, 0.5, 0.26],
      [side * 0.72, 0.32, 0.24], [side * 0.5, 0.12, 0.26], [side * 0.62, 0.48, 0.18],
    ], false), eyeAmber);
    // Slit pupil.
    addPart("head", hull([
      [side * 0.72, 0.18, 0.25], [side * 0.72, 0.46, 0.25], [side * 0.74, 0.32, 0.21],
      [side * 0.74, 0.32, 0.31], [side * 0.62, 0.32, 0.26],
    ], false), ink);
  }
  // Four ivory horns: two big swept back from the crown, two lower behind the jaw.
  for (const side of [1, -1]) {
    addPart("head", spike(
      V(side * 0.3, 0.58, -0.3),
      V(side * 0.37, 0.68, -0.86),
      1.55,
      0.235,
      { sides: 9, curl: V(side * 0.08, -0.23, -0.37), ribs: 0.19, rings: 14, power: 1.0 },
    ), ivory);
    addPart("head", spike(
      V(side * 0.5, 0.18, -0.48),
      V(side * 0.6, 0.35, -0.9),
      1.05,
      0.14,
      { sides: 5, curl: V(0, 0.15, -0.2), ribs: 0.12, rings: 6 },
    ), ivory);
    // Cheek / jaw spikes.
    addPart("head", spike(V(side * 0.62, -0.08, -0.15), V(side * 0.7, 0.05, -1), 0.32, 0.06, { sides: 4 }), ivory);
    addPart("head", spike(V(side * 0.66, -0.2, 0.25), V(side * 0.8, -0.2, -0.5), 0.24, 0.05, { sides: 4 }), ivory);
    // Crown ridge spikes behind the big horns.
    addPart("head", spike(V(side * 0.15, 0.6, -0.55), V(side * 0.1, 0.6, -1), 0.3, 0.06, { sides: 4 }), ivory);
  }

  // Lower jaw — wedge hull, hinged behind the skull, rotated open.

  const jawParts = [];
  jawParts.push([hull([
    [0.42, 0.02, 0.0], [0.48, -0.3, 0.08], [0.42, -0.3, 0.75], [0.3, -0.26, 1.42],
    [0.26, -0.02, 1.48], [0.4, 0.0, 0.8], [0.0, -0.38, 0.6], [0.0, -0.34, 1.3],
  ]), hideDark]);
  // Chin plate (cream).
  jawParts.push([hull([
    [0.3, -0.32, 0.2], [0.34, -0.36, 0.85], [0.22, -0.3, 1.42], [0.0, -0.42, 0.65], [0.0, -0.4, 1.3],
  ]), cream]);
  // Tongue.
  jawParts.push([hull([
    [0.2, -0.02, 0.25], [0.22, 0.02, 0.9], [0.1, 0.06, 1.25], [0.0, 0.1, 0.6], [0.0, 0.0, 1.3],
  ]), tongue]);
  // Lower teeth.
  const lowerTeeth = [
    [0.4, 0.16, 0.3], [0.4, 0.18, 0.6], [0.36, 0.16, 0.9], [0.32, 0.18, 1.15], [0.24, 0.3, 1.38],
  ];
  for (const [x, len, z] of lowerTeeth) {
    for (const side of [1, -1]) {
      jawParts.push([spike(V(side * x, 0.0, z), V(side * 0.1, 1, -0.1), len, len * 0.3, { sides: 4, power: 1.2 }), ivory]);
    }
  }
  // Throat fire inside the jaw: big jagged ember ball + yellow core.
  jawParts.push([gemHull(V(0, 0.1, 0.62), V(0.36, 0.26, 0.44), 16, 0.5), fireOuter]);
  jawParts.push([gemHull(V(0, 0.14, 0.58), V(0.22, 0.17, 0.28), 12, 0.5), fireCore]);
  for (const [g, m] of jawParts) {
    addPart("jaw", g, m);
  }
  // Short flame tufts spilling from the mouth (not a tongue).
  const flames = [
    [V(0.0, -0.22, 1.0), V(0.1, -0.5, 1), 0.5, 0.14, fireOuter],
    [V(0.14, -0.2, 1.05), V(0.5, -0.3, 1), 0.36, 0.09, fireCore],
    [V(-0.14, -0.26, 1.0), V(-0.45, -0.6, 1), 0.38, 0.08, fireCore],
    [V(0.0, -0.14, 1.1), V(0.0, 0.1, 1), 0.3, 0.08, fireOuter],
    [V(0.22, -0.3, 0.85), V(0.6, -0.8, 0.6), 0.3, 0.07, fireOuter],
    [V(-0.22, -0.3, 0.85), V(-0.6, -0.8, 0.6), 0.3, 0.07, fireOuter],
  ];
  for (const [base, dir, len, r, m] of flames) {
    addPart("head", spike(base, dir, len, r, { sides: 5, curl: V(0, -0.35, 0), rings: 5, power: 0.8 }), m);
  }
  // Glow in the back of the throat (upper palate).
  addPart("head", gemHull(V(0, -0.05, 0.4), V(0.34, 0.12, 0.36), 10, 0.3), fireOuter);
};

// ───────────────────────────── wings ─────────────────────────────

const buildWing = (side) => {
  const g = `wing${side > 0 ? "R" : "L"}`;
  const sx = (x, y, z) => V(x * side, y, z);
  // Wing-local: origin at the shoulder joint. Baked ~30° elevation,
  // dragonStrike adds the flap rotation on top.
  const SHOULDER = V(0, 0, 0);
  const ELBOW = sx(1.15, .65, -.32);
  const WRIST = sx(2.33, 1.64, .83);
  const F1 = sx(5.84, 2.36, -.38); // leading finger → wing tip (tall, raised)
  const F2 = sx(5.16, 1.94, -1.83);
  const F3 = sx(4.18, 1.26, -2.73);
  const F4 = sx(2.88, .72, -3.01);
  const F5 = sx(1.57, .15, -2.82);
  const HIP = sx(.04, -.42, -1.67); // trailing edge attaches at the hip

  // Membranes (ember gradient, double sided, smooth).
  addPart(g, membranePatch(WRIST, F1, WRIST, F2, { sag: 0.095, bulge: 0.16 }), membrane);
  addPart(g, membranePatch(WRIST, F2, WRIST, F3, { sag: 0.14, bulge: 0.12 }), membrane);
  addPart(g, membranePatch(WRIST, F3, WRIST, F4, { sag: 0.14, bulge: 0.12 }), membrane);
  addPart(g, membranePatch(WRIST, F4, WRIST, F5, { sag: .13, bulge: .16 }), membrane);
  addPart(g, membranePatch(WRIST, F5, SHOULDER, HIP, { sag: 0.2, bulge: 0.14 }), membrane);
  // Propatagium — small leading-edge web between shoulder and wrist.
  addPart(g, membranePatch(SHOULDER, WRIST, SHOULDER, ELBOW, { sag: 0.0, bulge: 0.02, segsU: 4, segsV: 3 }), membrane);

  // Arm bones (dark hide) with joint knuckles.
  addPart(g, bone([SHOULDER, ELBOW], 0.19, 0.15, 6, { bulge: 0.1 }), hideDark);
  addPart(g, bone([ELBOW, WRIST], 0.15, 0.12, 6, { bulge: 0.06 }), hideDark);
  addPart(g, gemHull(ELBOW, V(0.19, 0.19, 0.19), 10, 0.2), hideDark);
  addPart(g, gemHull(WRIST, V(0.17, 0.17, 0.17), 10, 0.2), hideDark);
  addPart(g, gemHull(SHOULDER, V(0.28, 0.26, 0.3), 12, 0.2), hide);
  // Fingers: tapered, knuckle bump at ~40%.
  for (const tip of [F1, F2, F3, F4, F5]) {
    const frames = pathFrames([WRIST, tip], 6);
    addPart(
      g,
      loft(
        frames,
        ngon(5),
        (s) => {
          const r = THREE.MathUtils.lerp(0.085, 0.03, s) * (1 + 0.35 * Math.exp(-Math.pow((s - 0.4) / 0.08, 2)));
          return { rx: r, ry: r };
        },
        { capStart: true, capEnd: true },
      ),
      hideDark,
    );
    // Small ivory tip barb.
    const dir = tip.clone().sub(WRIST).normalize();
    addPart(g, spike(tip.clone().addScaledVector(dir, -0.05), dir, 0.18, 0.035, { sides: 4 }), ivory);
  }
  // Thumb claw at the wrist, hooked forward/up.
  addPart(
    g,
    spike(WRIST.clone().add(V(0, 0.05, 0.1)), V(side * 0.2, 0.5, 1), 0.62, 0.11, {
      sides: 4,
      curl: V(0, -0.6, 0.2),
      power: 1.3,
    }),
    ivory,
  );
  // Elbow spike.
  addPart(g, spike(ELBOW.clone().add(V(0, 0.08, 0)), V(side * 0.37, 0.68, -0.86), 0.32, 0.07, { sides: 4 }), ivory);
};

// ───────────────────────────── assemble ─────────────────────────────

const buildDragon = () => {
  const root = new THREE.Group();
  root.name = "fiery-dragon";

  buildTorso();
  buildLegs();
  buildHead();
  buildWing(1);
  buildWing(-1);

  const body = new THREE.Group();
  body.name = "body";
  root.add(body);
  let tris = flushGroup("body", body);

  // Legs as hip-pivoted groups so dragonStrike can pose attack vs leave.
  const legs = new THREE.Group();
  legs.name = "legs";
  root.add(legs);
  for (const spec of legSpecs()) {
    const leg = new THREE.Group();
    leg.name = spec.name;
    leg.position.copy(spec.hip);
    leg.userData.legKind = spec.hind ? "hind" : "fore";
    leg.userData.legSide = spec.side;
    legs.add(leg);
    tris += flushGroup(spec.name, leg);
  }

  const head = new THREE.Group();
  head.name = "head";
  head.position.set(0, 0.95, 2.2);
  head.scale.set(0.92, 0.91, 1.07);
  head.rotation.x = 0.14; // nose dipped slightly toward the target
  root.add(head);
  tris += flushGroup("head", head);
  const jaw = new THREE.Group();
  jaw.name = "jaw";
  jaw.position.set(0, -.1, -.32);
  jaw.rotation.x = .33;
  head.add(jaw);
  tris += flushGroup("jaw", jaw);

  const wings = new THREE.Group();
  wings.name = "wings";
  root.add(wings);
  for (const side of [1, -1]) {
    const wing = new THREE.Group();
    wing.name = side > 0 ? "wingR" : "wingL";
    wing.position.set(side * 0.62, 0.55, 0.3);
    wing.userData.flapSide = side;
    wings.add(wing);
    tris += flushGroup(wing.name, wing);
  }

  // NOTE: do not stash Object3Ds in root.userData — GLTFExporter would
  // serialise the whole subtree as JSON extras. dragonStrike re-finds
  // body/head/wings by name after load.
  console.log(`triangles: ${Math.round(tris)}`);
  return root;
};

const dragon = buildDragon();
mkdirSync(dirname(outPath), { recursive: true });

const exporter = new GLTFExporter();
exporter.parse(
  dragon,
  (result) => {
    const buffer = Buffer.from(result);
    writeFileSync(outPath, buffer);
    console.log(`Wrote ${outPath} (${buffer.length} bytes)`);
  },
  (err) => {
    console.error(err);
    process.exit(1);
  },
  { binary: true },
);
