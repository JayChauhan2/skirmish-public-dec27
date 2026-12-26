import * as THREE from "three";

/**
 * Real 3D icons for the HUD and shop: each one is a small Three.js model
 * rendered once to a transparent image and cached. The same gem geometry and
 * material are reused by the in-battle flying gems (see gemFx.ts).
 */

export type Icon3DKind = "gem" | "potion-heal" | "potion-rapid" | "potion-fire" | "potion-freeze";

/** Which 3D icon a shop or battle potion uses, by its item name. */
export const potionIconKind = (name: string): Icon3DKind => {
  const upper = name.toUpperCase();
  // "RAPID FIRE" must be tested before plain "FIRE".
  if (upper.includes("RAPID") || upper.includes("HASTE")) return "potion-rapid";
  if (upper.includes("FIRE") || upper.includes("RAGE") || upper.includes("EMBER")) return "potion-fire";
  if (upper.includes("FREEZE") || upper.includes("WARD")) return "potion-freeze";
  return "potion-heal";
};

/** True for shop items that should show a potion flask rather than an emoji. */
export const isPotionName = (name: string) => /POTION|ELIXIR|TONIC|EMBER OIL/i.test(name);

// ---------- Gem ----------

/** Brilliant-cut gem: a faceted crown over a pointed pavilion, ~1 unit tall. */
export const buildGemGeometry = () => {
  const sides = 8;
  const girdle = 0.6;
  const table = 0.34;
  const crownH = 0.24;
  const pavilionH = 0.74;
  const positions: number[] = [];
  const ring = (r: number, y: number, offset = 0) =>
    Array.from({ length: sides }, (_, i) => {
      const a = ((i + offset) / sides) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    });
  const top = ring(table, crownH);
  const mid = ring(girdle, 0, 0.5);
  const tip = new THREE.Vector3(0, -pavilionH, 0);
  const centre = new THREE.Vector3(0, crownH, 0);
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) =>
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let i = 0; i < sides; i++) {
    const n = (i + 1) % sides;
    tri(centre, top[n], top[i]); // table
    tri(top[i], top[n], mid[i]); // crown facets
    tri(top[n], mid[n], mid[i]);
    tri(mid[i], mid[n], tip); // pavilion
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals(); // unindexed, so every facet is flat
  return geometry;
};

export const GEM_COLOR = 0xc74452;

// Saturated and a little metallic so each facet catches the light differently
// instead of washing out to one pale tone.
export const createGemMaterial = () =>
  new THREE.MeshStandardMaterial({
    color: GEM_COLOR,
    emissive: 0x2b0d19,
    emissiveIntensity: 0.35,
    roughness: 0.12,
    metalness: 0.2,
    flatShading: true,
  });

/** Four-point sparkle texture for glints. */
export const makeSparkleTexture = () => {
  const size = 96;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size / 2;
  const glow = ctx.createRadialGradient(c, c, 0, c, c, c);
  glow.addColorStop(0, "rgba(255,255,255,0.95)");
  glow.addColorStop(0.25, "rgba(255,255,255,0.35)");
  glow.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? c * 0.98 : c * 0.1;
    ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
};

// ---------- Potions ----------

const POTION_STYLE: Record<Exclude<Icon3DKind, "gem">, { liquid: number; glow: number }> = {
  "potion-heal": { liquid: 0x3fe07a, glow: 0x0f9a44 },
  "potion-rapid": { liquid: 0xffc12e, glow: 0xd07a00 },
  "potion-fire": { liquid: 0xff5a2a, glow: 0xd01a00 },
  "potion-freeze": { liquid: 0x6fd4ff, glow: 0x1a7fe0 },
};

const flaskProfile = (inset: number, fillTo: number) => {
  const raw: [number, number][] = [
    [0.02, 0],
    [0.5, 0.03],
    [0.74, 0.26],
    [0.8, 0.56],
    [0.68, 0.86],
    [0.38, 1.06],
    [0.25, 1.2],
    [0.25, 1.48],
    [0.33, 1.54],
    [0.33, 1.6],
  ];
  const curve = new THREE.SplineCurve(raw.map(([r, y]) => new THREE.Vector2(r, y)));
  return curve
    .getPoints(48)
    .filter((p) => p.y <= fillTo)
    .map((p) => new THREE.Vector2(Math.max(0.001, p.x - inset), p.y));
};

const buildEmblem = (kind: Exclude<Icon3DKind, "gem">) => {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    roughness: 0.35,
  });
  const box = (w: number, h: number, d: number) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  if (kind === "potion-heal") {
    group.add(box(0.14, 0.42, 0.08), box(0.42, 0.14, 0.08));
  } else if (kind === "potion-rapid") {
    // An arrow in flight.
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.44, 8), mat);
    shaft.rotation.z = -Math.PI / 2;
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 4), mat);
    head.rotation.z = -Math.PI / 2;
    head.position.x = 0.3;
    group.add(shaft, head);
    for (const s of [-1, 1]) {
      const fletch = box(0.14, 0.03, 0.05);
      fletch.position.set(-0.22, s * 0.06, 0);
      fletch.rotation.z = s * -0.5;
      group.add(fletch);
    }
    group.rotation.z = 0.5;
  } else if (kind === "potion-fire") {
    const flame = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.001, -0.22),
          new THREE.Vector2(0.17, -0.12),
          new THREE.Vector2(0.19, 0.02),
          new THREE.Vector2(0.1, 0.16),
          new THREE.Vector2(0.001, 0.3),
        ],
        12,
      ),
      mat,
    );
    flame.scale.z = 0.45;
    group.add(flame);
  } else {
    // Snow crystal: three crossed bars with tips.
    for (let i = 0; i < 3; i++) {
      const bar = box(0.46, 0.055, 0.07);
      bar.rotation.z = (i / 3) * Math.PI;
      group.add(bar);
    }
  }
  return group;
};

const buildPotion = (kind: Exclude<Icon3DKind, "gem">) => {
  const style = POTION_STYLE[kind];
  const group = new THREE.Group();
  const liquid = new THREE.Mesh(
    new THREE.LatheGeometry(flaskProfile(0.07, 0.9), 40),
    new THREE.MeshStandardMaterial({
      color: style.liquid,
      emissive: style.glow,
      emissiveIntensity: 0.9,
      roughness: 0.3,
    }),
  );
  liquid.position.y = 0.05;
  group.add(liquid);
  // Liquid surface.
  const surface = new THREE.Mesh(
    new THREE.CircleGeometry(0.6, 32),
    new THREE.MeshStandardMaterial({ color: style.liquid, emissive: style.liquid, emissiveIntensity: 0.5, roughness: 0.2 }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.94;
  group.add(surface);
  const bubbleMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 });
  for (const [x, y, r] of [
    [0.25, 0.45, 0.07],
    [-0.3, 0.3, 0.05],
    [0.05, 0.7, 0.045],
  ]) {
    const bubble = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), bubbleMat);
    bubble.position.set(x, y, 0.5);
    group.add(bubble);
  }
  const glass = new THREE.Mesh(
    new THREE.LatheGeometry(flaskProfile(0, 2), 40),
    new THREE.MeshPhysicalMaterial({
      color: 0xdff2ff,
      transparent: true,
      opacity: 0.16,
      roughness: 0.04,
      metalness: 0,
      clearcoat: 1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glass.renderOrder = 2;
  group.add(glass);
  // Glass highlight streak.
  const streak = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.035, 0.42, 4, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 }),
  );
  streak.position.set(-0.52, 0.55, 0.52);
  streak.rotation.z = -0.18;
  streak.renderOrder = 3;
  group.add(streak);
  const gold = new THREE.MeshStandardMaterial({ color: 0xe8b84a, metalness: 0.85, roughness: 0.3, emissive: 0x4a2a00, emissiveIntensity: 0.4 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.05, 10, 28), gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 1.2;
  group.add(ring);
  const cork = new THREE.Mesh(
    new THREE.CylinderGeometry(0.27, 0.22, 0.3, 18),
    new THREE.MeshStandardMaterial({ color: 0xa9743f, roughness: 0.9 }),
  );
  cork.position.y = 1.7;
  group.add(cork);
  const emblem = buildEmblem(kind);
  emblem.position.set(0, 0.5, 0.86);
  emblem.traverse((node) => (node.renderOrder = 4));
  group.add(emblem);
  group.position.y = -0.9;
  const tilt = new THREE.Group();
  tilt.add(group);
  tilt.rotation.z = -0.14;
  return tilt;
};

const buildGemIcon = () => {
  const group = new THREE.Group();
  const gem = new THREE.Mesh(buildGemGeometry(), createGemMaterial());
  gem.scale.setScalar(1.75);
  gem.rotation.set(0.42, 0.4, 0);
  gem.position.y = 0.28;
  group.add(gem);
  const sparkle = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: makeSparkleTexture(), transparent: true, depthTest: false, blending: THREE.AdditiveBlending }),
  );
  sparkle.position.set(-0.6, 0.8, 1);
  sparkle.scale.setScalar(0.7);
  group.add(sparkle);
  const small = sparkle.clone();
  small.position.set(0.85, -0.05, 1);
  small.scale.setScalar(0.38);
  group.add(small);
  return group;
};

// ---------- Rendering to cached images ----------

const ICON_PX = 192;

/** Used by scripts/bake-hud-icons.mjs when the source models change. */
export const bakeHudIcons = () => {
  const cache = new Map<Icon3DKind, string>();
  let renderer: THREE.WebGLRenderer | undefined;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setSize(ICON_PX, ICON_PX, false);
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
    camera.position.set(0, 0.6, 5.6);
    camera.lookAt(0, 0, 0);
    const kinds: Icon3DKind[] = ["gem", "potion-heal", "potion-rapid", "potion-fire", "potion-freeze"];
    for (const kind of kinds) {
      const scene = new THREE.Scene();
      const isGem = kind === "gem";
      scene.add(new THREE.HemisphereLight(0xffffff, isGem ? 0x101c66 : 0x4a4466, isGem ? 0.55 : 0.9));
      const key = new THREE.DirectionalLight(0xffffff, isGem ? 3.4 : 2.2);
      key.position.set(-2.5, 4, 5);
      scene.add(key);
      const rim = new THREE.DirectionalLight(isGem ? 0x7fe8ff : 0xbfe4ff, isGem ? 2.6 : 1.5);
      rim.position.set(3, 1.5, -3);
      scene.add(rim);
      if (isGem) {
        // A second, lower light so the pavilion facets separate from the crown.
        const under = new THREE.DirectionalLight(0x4a7dff, 1.6);
        under.position.set(2.5, -3, 3);
        scene.add(under);
      } else {
        const fill = new THREE.PointLight(0xffffff, 6, 20);
        fill.position.set(2.5, -1, 4);
        scene.add(fill);
      }
      const model = kind === "gem" ? buildGemIcon() : buildPotion(kind);
      scene.add(model);
      renderer.render(scene, camera);
      cache.set(kind, renderer.domElement.toDataURL("image/png"));
      scene.traverse((node) => {
        const mesh = node as THREE.Mesh;
        mesh.geometry?.dispose?.();
        const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
        (Array.isArray(material) ? material : material ? [material] : []).forEach((m) => {
          (m as THREE.SpriteMaterial).map?.dispose?.();
          m.dispose();
        });
      });
    }
    return Object.fromEntries(cache);
  } finally {
    // Free the temporary WebGL context so it never competes with the game's.
    renderer?.dispose();
    renderer?.forceContextLoss();
  }
};

/** Load the original transparent renders without creating a WebGL context in React. */
export const icon3dUrl = (kind: Icon3DKind) => `${import.meta.env.BASE_URL}icons/hud/${kind}.png`;
