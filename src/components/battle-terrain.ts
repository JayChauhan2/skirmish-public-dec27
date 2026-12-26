/**
 * Civ-inspired battlefield atmosphere — soft sky, rolling grass, smooth scrub.
 * Meant to read like a painted strategy map, not a faceted tabletop.
 */

import * as THREE from "three";

const skyVertex = /* glsl */ `
varying vec3 vWorldPos;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorldPos = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const skyFragment = /* glsl */ `
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 groundColor;
varying vec3 vWorldPos;
void main() {
  float h = normalize(vWorldPos).y;
  float t = clamp(h * 0.55 + 0.45, 0.0, 1.0);
  vec3 sky = mix(horizonColor, topColor, pow(t, 0.75));
  float under = smoothstep(0.08, -0.4, h);
  sky = mix(sky, groundColor, under);
  gl_FragColor = vec4(sky, 1.0);
}
`;

/** Soft daylight dome — closer to Civ's clear map sky than a magenta void. */
export const createBattleSky = (scene: THREE.Scene) => {
  const material = new THREE.ShaderMaterial({
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x5a8ec8) },
      horizonColor: { value: new THREE.Color(0xd8c8a8) },
      groundColor: { value: new THREE.Color(0x6a7a55) },
    },
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(95, 32, 20), material);
  dome.renderOrder = -2;
  dome.frustumCulled = false;
  scene.add(dome);
  scene.background = new THREE.Color(0x7aa0c0);
  scene.fog = new THREE.Fog(0xb8c4b0, 48, 95);
  return dome;
};

const paintGround = (
  geometry: THREE.PlaneGeometry,
  base: THREE.Color,
  accent: THREE.Color,
  seed: number,
) => {
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const pos = geometry.attributes.position;
  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const n =
      Math.sin(x * 0.08 + seed) * Math.cos(y * 0.07 + seed * 1.7) * 0.55 +
      Math.sin((x + y) * 0.035 + seed) * 0.45 +
      Math.sin(x * 0.22) * Math.cos(y * 0.19) * 0.2;
    const mix = THREE.MathUtils.clamp(0.4 + n * 0.4, 0.1, 0.9);
    const c = base.clone().lerp(accent, mix);
    const dirt =
      Math.sin(x * 0.28 + seed * 2) * Math.sin(y * 0.24) > 0.68 ? 0.22 : 0;
    c.offsetHSL(-0.02 * dirt, -dirt * 0.25, -dirt * 0.1);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
    // Soft hills — enough roll to catch light like Civ terrain
    pos.setZ(i, n * 0.85);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
};

/** Faction ground strip with smooth rolls and grass mottling. */
export const layRealisticGround = (
  world: THREE.Object3D,
  x: number,
  width: number,
  depth: number,
  baseHex: number,
  accentHex: number,
  seed: number,
) => {
  const geometry = new THREE.PlaneGeometry(width, depth, 72, 54);
  paintGround(
    geometry,
    new THREE.Color(baseHex),
    new THREE.Color(accentHex),
    seed,
  );
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0,
      flatShading: false,
    }),
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, -0.05, 0);
  mesh.receiveShadow = true;
  mesh.userData.fieldGround = true;
  world.add(mesh);
  return mesh;
};

/** Soft dirt tracks between the halves. */
export const layDirtPaths = (world: THREE.Object3D) => {
  const dirt = new THREE.MeshStandardMaterial({
    color: 0x9a7a55,
    roughness: 0.95,
    flatShading: false,
  });
  const paths: [number, number, number, number, number][] = [
    [0, 0, 18, 2.6, 0.12],
    [-8, 6, 10, 1.7, -0.35],
    [10, -5, 12, 1.6, 0.4],
    [-2, -8, 8, 1.4, 0.2],
  ];
  for (const [px, pz, len, width, rot] of paths) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(len, width, 8, 2),
      dirt.clone(),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.rotation.z = rot;
    mesh.position.set(px, 0.02, pz);
    mesh.receiveShadow = true;
    world.add(mesh);
  }
};

/** Soft daylight — warm sun, cool fill, gentle ambient. */
export const addBattleLights = (scene: THREE.Scene) => {
  scene.add(new THREE.HemisphereLight(0xfff0d8, 0x4a5a48, 1.15));
  const sun = new THREE.DirectionalLight(0xffe8c8, 1.55);
  sun.position.set(22, 32, 14);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 95;
  sun.shadow.camera.left = -42;
  sun.shadow.camera.right = 42;
  sun.shadow.camera.top = 42;
  sun.shadow.camera.bottom = -42;
  sun.shadow.bias = -0.0006;
  sun.shadow.radius = 2.5;
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xa8c4e0, 0.4);
  fill.position.set(-24, 16, -18);
  scene.add(fill);
  return sun;
};

/** Soft scrub spheres — not icosahedron toys. */
export const scatterScrub = (
  world: THREE.Object3D,
  materialFn: (color: number, emissive?: number) => THREE.Material,
) => {
  const spots: [number, number, number][] = [
    [28, 14, 0.7],
    [32, -12, 0.55],
    [-48, 16, 0.65],
    [-52, -14, 0.5],
    [22, 18, 0.45],
    [-38, 20, 0.5],
    [36, 4, 0.4],
    [-60, 2, 0.55],
  ];
  for (const [x, z, s] of spots) {
    const bush = new THREE.Mesh(
      new THREE.SphereGeometry(0.75 * s, 10, 8),
      materialFn(0x3f6b38),
    );
    bush.position.set(x, 0.32 * s, z);
    bush.scale.set(1.25, 0.65, 1.1);
    bush.castShadow = true;
    world.add(bush);
    const rock = new THREE.Mesh(
      new THREE.SphereGeometry(0.38 * s, 8, 6),
      materialFn(0x6a6258),
    );
    rock.position.set(x + 0.9, 0.18 * s, z - 0.6);
    rock.scale.set(1.1, 0.7, 0.95);
    rock.castShadow = true;
    world.add(rock);
  }
};
