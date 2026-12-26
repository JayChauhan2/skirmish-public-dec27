import { type Node, BackSide, Color, DoubleSide, MeshBasicNodeMaterial, Vector3 } from "three/webgpu";
import {
  attribute, cameraWorldMatrix, float, Fn, fract, mix, normalize, positionLocal, positionViewDirection,
  positionWorld, sin, smoothstep, uniform, uv, varying, vec2, vec3,
} from "three/tsl";

const hash = Fn(([point]: [Node<"vec2">]) => fract(sin(point.dot(vec2(127.1, 311.7))).mul(43758.5453)));

const noise = Fn(([point]: [Node<"vec2">]) => {
  const cell = point.floor();
  const local = point.fract();
  const blend = local.mul(local).mul(vec2(3).sub(local.mul(2)));
  return mix(
    mix(hash(cell), hash(cell.add(vec2(1, 0))), blend.x),
    mix(hash(cell.add(vec2(0, 1))), hash(cell.add(vec2(1))), blend.x),
    blend.y,
  );
});

const ripples = Fn(([point]: [Node<"vec2">]) =>
  noise(point).mul(.5)
    .add(noise(point.mul(2.03)).mul(.25))
    .add(noise(point.mul(4.1209)).mul(.125))
    .add(noise(point.mul(8.365427)).mul(.0625)),
);

function sky(top: Color, horizon: Color) {
  const material = new MeshBasicNodeMaterial({ side: BackSide, depthWrite: false, fog: false });
  const direction = normalize(positionLocal);
  const height = direction.y.max(0);
  const up = smoothstep(.005, .38, height);
  // Thin, wind-stretched cloud cover over a warm western horizon.
  const cirrus = noise(direction.xz.mul(vec2(11, 24)).add(vec2(0,height.mul(34))));
  const sun = direction.dot(vec3(-.82,.18,-.54)).max(0).pow(24);
  const mist = uniform(horizon);
  const sky = mix(mist, uniform(top), up.mul(cirrus.mul(.5).add(.5)));
  material.colorNode = sky.add(vec3(.62,.44,.29).mul(mist).mul(sun).mul(smoothstep(0,.12,height)));
  return material;
}

// Linear lighting uses the same front as the ground. Ice is visual only,
// so a clear band of current always marks the impassable channel.
const riverBeds = [0x2c625d,0x27594e,0x418578,0x2e5164,0x364548,0x346079,0x357777,0x234c41,
  0x304555,0x36624e,0x243a38,0x587465,0x403e39,0x227f86,0x284556];
function river(natural: boolean, extent: number, realm = 0) {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const clock = uniform(0);
  const across = attribute<"float">("aAcross", "float");
  const vertexDepth = float(1).sub(across.abs());
  const longitudinalWave = sin(positionLocal.z.mul(1.7).sub(clock.mul(2.2)).add(positionLocal.x.mul(.9))).mul(.035);
  const lateralWave = sin(positionLocal.x.mul(2.6).add(clock.mul(1.6))).mul(.022);
  material.positionNode = positionLocal.add(vec3(0, longitudinalWave.add(lateralWave).mul(vertexDepth), 0));

  const edge = varying(across).abs();
  const fade = float(1).sub(smoothstep(extent - 29, extent - 1, positionWorld.z.abs()));
  const view = positionViewDirection.transformDirection(cameraWorldMatrix);
  const sun = uniform(new Vector3(.45, .8, .35).normalize());
  if (natural) {
    const flow = positionWorld.xz.sub(vec2(0, clock.mul(.57)));
    const current = noise(flow.mul(vec2(3.3, 1.9)));
    const detail = noise(flow.mul(vec2(12, 4.3)));
    const normal = normalize(vec3(current.sub(.5).mul(.21), 1, detail.sub(.5).mul(.23)));
    const fresnel = float(1).sub(view.dot(normal).max(0)).pow(3.5).mul(.62).add(.025);
    const glint = normal.dot(normalize(view.add(sun))).max(0).pow(65)
      .mul(smoothstep(.51, .84, current)).mul(.095);
    const front = uniform(new Vector3());
    const shoal = smoothstep(.43, 1.02, edge.add(current.sub(.5).mul(.18)));
    const depth = uniform(new Color(riverBeds[realm] ?? riverBeds[0]));
    const bed = mix(depth, vec3(.19, .23, .123), shoal.mul(.77));
    const shelf = smoothstep(.97, 1.16, edge.add(noise(positionWorld.xz.mul(1.6)).sub(.5).mul(.32)).add(front.y.mul(.39))).mul(front.y);
    const breaks = noise(vec2(positionWorld.z.mul(.15), edge)).mul(.55).add(.21);
    const reflection = uniform(new Color(0x87aaca)).mul(smoothstep(.15, .8, breaks).mul(.63).add(.37));
    const foamNoise = noise(flow.mul(vec2(5, 2.4))).sub(.5).mul(.84).add(current.mul(.22)).add(.43);
    const foam = smoothstep(.83, .97, edge).mul(float(1).sub(smoothstep(.985, 1.04, edge)))
      .mul(smoothstep(.61, .83, foamNoise));
    const color = mix(bed, reflection, fresnel).add(vec3(1, .79, .46).mul(glint))
      .add(smoothstep(.66, .86, current.mul(.65).add(detail.mul(.35))).mul(.034));
    const ripples = smoothstep(.58,.89,detail).mul(front.x).mul(.092);
    const surface = mix(color.add(ripples), vec3(.55, .66, .58), foam.mul(.66));
    const ice = vec3(.54,.73,.83).mul(shoal.mul(.42).add(.58));
    material.colorNode = mix(surface, ice, shelf).mul(mix(vec3(1),vec3(.18,.31,.48),front.z));
    material.opacityNode = mix(.98, .18, smoothstep(.92, 1, edge)).mul(fade);
    return { material, update: (time: number, rain=0, frost=0, night=0) => {
      clock.value = time;
      front.value.set(rain, frost, night);
    } };
  }

  const coords = uv();
  const speed = mix(.55, .18, edge);
  const flow = vec2(coords.x.mul(2.2), coords.y.mul(26).sub(clock.mul(speed)));
  const a = ripples(flow.mul(1.3));
  const b = ripples(flow.mul(2.7).add(vec2(4.1, clock.mul(-.35))));
  const ripple = a.mul(.65).add(b.mul(.35));
  const waterNormal = normalize(vec3(a.sub(.5).mul(.9), 1, b.sub(.5).mul(.9)));
  const specular = waterNormal.dot(normalize(sun.add(view))).max(0).pow(90).mul(1.6);
  const deep = uniform(new Color(0x1f6f86));
  const shallow = uniform(new Color(0x5fb7b8));
  const foamColor = uniform(new Color(0xf3f6ee));
  const coat = mix(deep, shallow, smoothstep(.15, .95, edge).mul(.85).add(ripple.mul(.18)));
  const streak = smoothstep(.62, .78, ripple).mul(float(1).sub(edge)).mul(.35);
  const foamBand = smoothstep(.62, .98, edge);
  const foamNoise = ripples(vec2(coords.x.mul(9), coords.y.mul(60).sub(clock.mul(.6))));
  const foam = foamBand.mul(smoothstep(.38, .62, foamNoise.add(foamBand.mul(.25))));
  material.colorNode = mix(coat.add(vec3(streak)).add(vec3(1, .96, .85).mul(specular)), foamColor, foam.mul(.85));
  material.opacityNode = mix(.88, .97, foam).mul(float(1).sub(smoothstep(.985, 1, edge).mul(.6))).mul(fade);
  return { material, update: (time: number) => { clock.value = time; } };
}

function fog(bounds: { minX: number; maxX: number; minZ: number; maxZ: number }, color: number, density: number, seed: number) {
  const material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: DoubleSide, fog: false });
  const clock = uniform(0);
  const p = positionWorld.xz;
  const outX = float(bounds.minX).sub(p.x).max(p.x.sub(bounds.maxX)).max(0);
  const outZ = float(bounds.minZ).sub(p.y).max(p.y.sub(bounds.maxZ)).max(0);
  const drift = vec2(clock.mul(.6), clock.mul(.25));
  const mottling = noise(p.add(drift).mul(.045).add(seed)).mul(.65)
    .add(noise(p.sub(drift.mul(.7)).mul(.11).add(seed * 2)).mul(.35));
  const edge = smoothstep(1, mottling.mul(10).add(16), vec2(outX, outZ).length());
  material.colorNode = uniform(new Color(color));
  material.opacityNode = edge.mul(density).mul(mottling.mul(.45).add(.7)).clamp();
  return { material, update: (time: number) => { clock.value = time; } };
}

export const battleMaterials = { sky, river, fog };
export type BattleMaterials = typeof battleMaterials;
