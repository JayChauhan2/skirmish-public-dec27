import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import type { CreaturePart, CreatureSpec, PartRole, Silhouette } from "../../server/bestiary";

// Render the validated bestiary recipe. The server still owns stats and effects.
export type { CreaturePart, CreatureSpec, PartShape, PartRole, Silhouette } from "../../server/bestiary";

const geometry = (part: CreaturePart): THREE.BufferGeometry => {
  const size = Math.max(0.05, part.size);
  switch (part.shape) {
    case "cone": return new THREE.ConeGeometry(size * 0.5, size, 11);
    case "box": return new RoundedBoxGeometry(size, size * .7, size * 1.4, 1, size * .09);
    case "cylinder": return new THREE.CylinderGeometry(size * 0.35, size * 0.22, size * 1.6, 11);
    case "plane": return new THREE.PlaneGeometry(size, size * 0.62);
    case "sphere": return new THREE.SphereGeometry(size * 0.5, 16, 10);
    case "octahedron": return new THREE.OctahedronGeometry(size * 0.55, 0);
    default: return new RoundedBoxGeometry(size, size * .7, size * 1.4, 1, size * .09);
  }
};

// Where each role sits, per silhouette, and how big it is *relative to the
// body*. The relative sizing is the lesson from the first attempt: parts sized
// independently produced a head swallowed by its own torso and wings twice the
// width of the creature, which read as cardboard rather than as an animal. The
// model names a shape and dresses it; proportion is the code's job.
//
// There is no `winged` layout here any more, and that absence is a finding
// rather than an omission — see `CONJURING.md`. Wings were built as flat planes
// and then rebuilt twice as solids with real thickness, and they never read as
// wings in a scene made of boxes and cones. The bestiary is written entirely in
// the silhouettes that work, and this file only knows how to draw those.
type Placement = {
  at: [number, number, number];
  turn?: [number, number, number];
  /** Multiplied into the part's own size, so a head is always head-sized. */
  of?: number;
  /**
   * Squashed or stretched after sizing, per axis.
   *
   * Earns its place on the wheels: the shared cylinder is tuned for limbs, so a
   * wheel came out as a long tapered rod lying on its side — a barrel, not a
   * wheel. Flattening one axis is the difference, and it is cheaper than a
   * seventh primitive nothing else would use.
   */
  stretch?: [number, number, number];
  /**
   * Offsets to repeat this part at — four legs on a body, or the members of a
   * swarm. Roles that share a repeat list are drawn together at each offset,
   * which is how a swarm member keeps its own head.
   */
  repeat?: [number, number, number][];
};

const legs = (spread: number): [number, number, number][] => [[0, 0, spread], [0, 0, -spread]];

// A cluster rather than a grid: hand-placed so no two members line up, because
// evenly spaced copies read as a formation and a swarm should not.
// The rise and fall of a serpent's body. Segments overlap on purpose — merged,
// they read as one animal; spaced, they read as a row of barrels.
// It rises toward the front rather than arcing evenly. A serpent laid flat
// reads as a log; a serpent rearing reads as a serpent, and the head being the
// highest thing on the model is most of what does it.
const coil: [number, number, number][] = [
  [0, 1.9, 1.85], [0, 1.5, 1.15], [0, 1.05, 0.5], [0, 0.6, -0.2],
  [0, 0.25, -0.95], [0, 0.05, -1.75], [0, -0.05, -2.55], [0, -0.1, -3.3],
];

const cloud: [number, number, number][] = [
  [0, 0, 0], [2.3, 0.55, -0.4], [-2.0, 0.35, 0.5], [1.0, 1.2, 0.85],
  [-1.5, 1.05, -0.8], [3.0, 1.45, 0.3], [-2.9, 1.6, -0.15], [0.3, 2.05, -0.55],
];

const anatomy: Record<Silhouette, Partial<Record<PartRole, Placement>>> = {
  hulking: {
    body: { at: [0, 1.85, 0], of: 1 },
    head: { at: [0, 2.95, 0.35], of: 0.5 },
    tail: { at: [0, 1.1, -1.35], of: 0.6, turn: [Math.PI / 2.6, 0, 0] },
    // Four legs on the ground. The first attempt floated one leg in mid-air and
    // hid the other behind the torso.
    limb: { at: [0.8, 0.58, 0], of: 0.4, repeat: legs(0.62) },
    crest: { at: [0, 3.6, 0], of: 0.42 },
  },
  // A body made of segments that arc, rather than one cylinder lying down. The
  // single cylinder was the reason the wyrm did not read: it was a stick with a
  // head, and a serpent is legible because of its length and its curve, not its
  // shape in cross-section.
  serpentine: {
    // Short beads, not long tubes. Six full-length cylinders overlapping came
    // out as a ridged mound; squashing each segment along its own axis is what
    // turns the same six into a body you can follow from head to tail.
    body: { at: [0, 1.0, 0], of: 1, turn: [Math.PI / 2.1, 0, 0], stretch: [1.1, 0.42, 1.1], repeat: coil },
    head: { at: [0, 2.6, 2.55], of: 0.65, turn: [Math.PI / 3.4, 0, 0] },
    tail: { at: [0, 0.55, -3.9], of: 0.6, turn: [Math.PI / 1.9, 0, 0], stretch: [1, 0.7, 1] },
    limb: { at: [0.32, 0.42, 0], of: 0.34, repeat: legs(0.5) },
    crest: { at: [0, 3.35, 2.4], of: 0.4 },
  },
  // Many small things, not one small thing. The first layout placed a single
  // body and the result was a lone animal with a plural name — a swarm of iron
  // wasps that was one wasp.
  swarm: {
    body: { at: [0, 0.85, 0], of: 1, repeat: cloud },
    head: { at: [0, 1.2, 0.42], of: 0.5, repeat: cloud },
    tail: { at: [0, 0.7, -0.5], of: 0.4, repeat: cloud },
    limb: { at: [0.3, 0.55, 0], of: 0.3, repeat: cloud },
    crest: { at: [0, 3.4, 0], of: 0.42 },
  },
  // An engine: wide and low, wheels on the ground, and something that reaches.
  // It reads for the same reason the hulking one does — mass sitting flat.
  siege: {
    body: { at: [0, 1.15, 0], of: 1 },
    /** The arm, the ram, the barrel. Carried forward and up off the frame. */
    head: { at: [0, 1.85, 1.35], of: 0.7, turn: [Math.PI / 2.4, 0, 0] },
    /** Counterweight, at the back where it balances the reach. */
    tail: { at: [0, 1.75, -1.15], of: 0.5 },
    /** Wheels: flattened to discs and turned onto their edge. */
    limb: { at: [1.45, 0.45, 0], of: 0.6, turn: [0, 0, Math.PI / 2], stretch: [1, 0.3, 1], repeat: legs(1.15) },
    crest: { at: [0, 2.55, 0], of: 0.5 },
  },
  // Generic object layouts. The model chooses one and attaches primitive
  // features; it never writes Three.js or introduces a new mesh type.
  machine: {
    body: { at: [0, 1.25, 0], of: 1, stretch: [1.1, 1.15, 0.8] },
    top: { at: [0, 2.7, 0], of: 0.42 },
    front: { at: [0, 1.45, 0.95], of: 0.55 },
    side: { at: [1.15, 1.25, 0], of: 0.4 },
    support: { at: [0.85, 0.35, 0], of: 0.32, repeat: legs(0.58) },
    aura: { at: [0, 2.35, 0], of: 0.4 },
  },
  totem: {
    body: { at: [0, 1.7, 0], of: 1, stretch: [0.72, 1.85, 0.72] },
    top: { at: [0, 3.45, 0], of: 0.58 },
    front: { at: [0, 2.1, 0.62], of: 0.48 },
    side: { at: [0.75, 1.65, 0], of: 0.35 },
    support: { at: [0, 0.28, 0], of: 0.75 },
    aura: { at: [0, 4.2, 0], of: 0.36 },
  },
  orb: {
    body: { at: [0, 2.05, 0], of: 1 },
    top: { at: [0, 3.2, 0], of: 0.35 },
    front: { at: [0, 2.1, 0.8], of: 0.38 },
    side: { at: [0.95, 2.05, 0], of: 0.3 },
    support: { at: [0, 0.45, 0], of: 0.5 },
    aura: { at: [0, 2.05, 0], of: 1.45 },
  },
  weapon: {
    body: { at: [0, 1.35, 0], of: 1, turn: [Math.PI / 2, 0, 0], stretch: [0.75, 0.75, 1.8] },
    top: { at: [0, 1.35, 1.8], of: 0.65, turn: [Math.PI / 2, 0, 0] },
    front: { at: [0, 1.35, 0.65], of: 0.38 },
    side: { at: [0.75, 1.35, 0], of: 0.32 },
    support: { at: [0, 0.5, -0.75], of: 0.35 },
    aura: { at: [0, 2.25, 0.7], of: 0.42 },
  },
};

type CreatureMotion = { mesh: THREE.Mesh; y: number; roll: number; phase: number; drift: number };

export function updateCreature(group: THREE.Group, time: number) {
  const motion = group.userData.creatureMotion as CreatureMotion[] | undefined;
  if (!motion) return;
  for (const { mesh, y, roll, phase, drift } of motion) {
    mesh.position.y = y + Math.sin(time * 2.3 + phase) * drift;
    mesh.rotation.z = roll + Math.sin(time * 2.3 + phase) * .065;
  }
}

export const buildCreature = (spec: CreatureSpec, detail?: THREE.Texture): THREE.Group => {
  const group = new THREE.Group();
  const motion: CreatureMotion[] = [];
  const layout = anatomy[spec.silhouette] ?? anatomy.hulking;
  const body = spec.parts.find(part => part.role === "body")?.size ?? 1.4;
  const parts = spec.parts.length
    ? spec.parts
    : [{ shape: "box" as const, role: "body" as const, size: 2, color: "#5a5060" }];
  for (const part of parts) {
    const place = layout[part.role] ?? layout.body!;
    // Sized against the body rather than in absolute units, so no part can
    // swallow the creature it belongs to.
    const sized = { ...part, size: part.role === "body" ? part.size : body * (place.of ?? 0.5) * part.size };
    const sides = part.mirrored ? [1, -1] : [1];
    const offsets = place.repeat ?? [[0, 0, 0] as [number, number, number]];
    const color = new THREE.Color(part.color).lerp(new THREE.Color(0x6e665a), .09);
    const crafted = ["siege", "machine", "totem", "weapon"].includes(spec.silhouette);
    const luminous = part.role === "aura" || (part.role === "crest" && spec.silhouette === "orb");
    const material = new THREE.MeshStandardMaterial({
      color, roughness: luminous ? .26 : crafted ? .56 : .87, metalness: crafted ? .33 : .05,
      emissive: luminous ? color : 0, emissiveIntensity: luminous ? .54 : 0,
      side: part.shape === "plane" ? THREE.DoubleSide : THREE.FrontSide,
      normalMap: detail ?? null, normalScale: new THREE.Vector2(.36, .36),
    });
    const surface = geometry(sized);
    for (const side of sides) for (const [index, offset] of offsets.entries()) {
      const mesh = new THREE.Mesh(surface, material);
      // Sideways placement widens with the body, heights do not. A fat creature
      // was swallowing its own legs: `of` scaled a part's size against the body
      // but `at` was absolute, so a behemoth twice the width of a golem stood
      // its legs in exactly the same place — inside itself. Only the lateral
      // axis needs this; scaling heights the same way would drop a swarm's
      // members into the ground.
      const out = body / 2;
      mesh.position.set((place.at[0] + offset[0]) * side * out, place.at[1] + offset[1], place.at[2] + offset[2]);
      if (place.stretch) mesh.scale.set(...place.stretch);
      if (place.turn) mesh.rotation.set(place.turn[0], place.turn[1], place.turn[2] * side);
      mesh.castShadow = !luminous;
      mesh.receiveShadow = true;
      if (part.role === "head" || part.role === "limb" || part.role === "aura" || spec.silhouette === "swarm") {
        motion.push({ mesh, y: mesh.position.y, roll: mesh.rotation.z, phase: index * 1.13 + side,
          drift: spec.silhouette === "swarm" || luminous ? .09 : .025 });
      }
      group.add(mesh);
    }
  }
  group.userData.creatureMotion = motion;
  group.scale.setScalar(Number.isFinite(spec.scale) && spec.scale > 0 ? spec.scale : 1);
  return group;
};
