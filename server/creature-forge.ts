import {
  bestiary,
  creatureNamed,
  dressed,
  drawnAs,
  unknownCreature,
  type CreaturePart,
  type CreatureSpec,
  type PartRole,
  type PartShape,
  type Silhouette,
} from "./bestiary.js";

// Stage 2: inventing the creature the bestiary does not have.
//
// The twenty hand-written recipes cover what a player will usually reach for in
// a skirmish war. They will not cover all of it, and the whole promise of
// this feature is that you can name *anything*. So a miss — and only a miss —
// is worth one model call.
//
// The economics, which is the part Adeetya is right to push on:
//
// It is one text call returning about 200 tokens, the same order as the
// diplomacy call already made every turn, and it happens on a name the bestiary
// does not know. Every hit costs nothing. Every miss is remembered, so the
// first player to raise a kraken pays for every player after them on that
// instance. There is no image call and no 3D call anywhere in this.
//
// What is invented is *cosmetic and nothing else*. Power, reach, cost and
// effect are priced by `conjuring.ts` from the board before this is ever
// reached, so the worst a bad generation can do is look wrong. It cannot make
// a creature that wins the game. That separation is the founding rule again:
// her model decides, the code validates and executes.

const shapes: PartShape[] = ["cone", "box", "cylinder", "plane", "sphere", "octahedron"];
const roles: PartRole[] = [
  "head", "body", "tail", "limb", "crest",
  "top", "front", "side", "support", "aura",
];
const silhouettes: Silhouette[] = [
  "hulking", "serpentine", "swarm", "siege",
  "machine", "totem", "orb", "weapon",
];

/**
 * What the name is really asking for, for the purposes of remembering it.
 *
 * Cache on the concept rather than the string, or "a huge dragon" and "the
 * dragon" are two different creatures and the cache never hits. Size words are
 * dropped because the board sets the size — asking for a *huge* golem does not
 * change what a golem looks like, only how big it is drawn, and that is priced
 * from troops rather than adjectives.
 */
const sizeWords = new Set([
  "a", "an", "the", "my", "our", "some", "great", "huge", "giant", "massive", "enormous",
  "vast", "big", "large", "small", "tiny", "little", "mighty", "terrible", "of", "and",
]);

export const conceptOf = (called: string | undefined) =>
  ((called ?? "").toLowerCase().match(/[a-z]+/g) ?? [])
    .filter(word => !sizeWords.has(word))
    .join(" ")
    .trim();

const hex = (value: unknown, fallback: string) =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value.trim()) ? value.trim() : fallback;

const within = (value: unknown, low: number, high: number, fallback: number) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(high, Math.max(low, number)) : fallback;
};

/**
 * The most parts a forged creature may have.
 *
 * A model returning five hundred parts is not malice, it is a bad day — and the
 * renderer would happily try to draw all of them. `mirrored` and the repeat
 * layouts already multiply this, so a swarm with eight parts is sixty-four
 * meshes before anything has gone wrong.
 */
export const mostParts = 6;

/**
 * Read whatever came back into a recipe that is safe to draw.
 *
 * Same discipline as `readRubyCognition` and `readConjuredSpec`: every field
 * re-derived and nothing believed. The difference is that this output reaches
 * a renderer rather than the rules, so the failure it guards against is a
 * creature drawn as a pile of shapes at the origin rather than an illegal move.
 */
export const readForgedSpec = (raw: unknown, called: string): Omit<CreatureSpec, "scale"> => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const silhouette = silhouettes.includes(value.silhouette as Silhouette)
    ? (value.silhouette as Silhouette)
    : "hulking";
  const listed = Array.isArray(value.parts) ? value.parts : [];
  const parts: CreaturePart[] = [];
  for (const entry of listed) {
    if (parts.length >= mostParts) break;
    const part = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    // An unreadable role is dropped rather than defaulted. Defaulting it to a
    // body would give the creature two bodies, and the renderer sizes every
    // other part against the body it finds first.
    if (!roles.includes(part.role as PartRole)) continue;
    if (part.role === "body" && parts.some(already => already.role === "body")) continue;
    parts.push({
      role: part.role as PartRole,
      shape: shapes.includes(part.shape as PartShape) ? (part.shape as PartShape) : "box",
      size: within(part.size, 0.2, 2.6, 1),
      color: hex(part.color, "#8a7f96"),
      mirrored: part.mirrored === true,
    });
  }
  // Every recipe needs exactly one body, because it is the unit every other
  // part is measured in. A forged creature without one would be drawn entirely
  // out of proportion rather than not at all, which is harder to notice.
  if (!parts.some(part => part.role === "body"))
    parts.unshift({ role: "body", shape: "box", size: 2, color: "#8a7f96" });
  const name = typeof value.name === "string" && value.name.trim()
    ? value.name.trim().slice(0, 48)
    : called.slice(0, 48) || unknownCreature.name;
  return { name, silhouette, parts };
};

/**
 * What the model is shown.
 *
 * Three of ours as examples, so a forged creature looks like it came out of the
 * same box as the hand-written ones. This is the cheapest style control we
 * have: the model is not being asked to invent an art direction, only to dress
 * a layout we already draw.
 */
export const forgeBriefing = (called: string) => {
  const examples = ["Stone Golem", "Wyrm", "Wasps"]
    .map(name => bestiary.find(entry => entry.spec.name === name)?.spec)
    .filter(Boolean)
    .map(spec => JSON.stringify(spec));
  return `You design a conjured object for a war game. It may be an animal, machine, building, weapon, haunted household object, or anything else. Everything in it is built from flat-shaded primitives in bright colours.

A player asked to raise: "${called}". Write the recipe for it.

Use only these layouts: ${silhouettes.join(", ")}. Pick what reads at a glance: "hulking" is a heavy animal, "serpentine" a long animal, "swarm" many small things, "siege" a wheeled engine, "machine" a boxy device, "totem" a tall upright thing, "orb" a floating round thing, and "weapon" a long held or pointed thing.

Use only these attachment roles: ${roles.join(", ")}. Exactly one "body". For objects, prefer "top", "front", "side", "support", and "aura" rather than pretending they have a head. Use only these shapes: ${shapes.join(", ")}. Sizes are relative to the body and between 0.2 and 2.6. Colours are hex. Set "mirrored" true for a part that should appear on both sides. At most ${mostParts} parts.

Examples of the house style:
${examples.join("\n")}

Return only JSON: {"name":"what it is called","silhouette":"...","parts":[{"role":"...","shape":"...","size":number,"color":"#rrggbb","mirrored":boolean}]}`;
};

// Remembered forgings. Same shape as the L0 reading cache: bounded, and the
// least recently used one is dropped. It lives only as long as a warm instance,
// which is the right trade for something that costs one call to rebuild and
// would otherwise need a store we do not have yet.
const forgeLimit = 128;
const forged = new Map<string, Omit<CreatureSpec, "scale">>();

export const forgedCreature = (concept: string) => {
  const hit = forged.get(concept);
  if (!hit) return undefined;
  forged.delete(concept);
  forged.set(concept, hit);
  return hit;
};

export const rememberForged = (concept: string, spec: Omit<CreatureSpec, "scale">) => {
  forged.delete(concept);
  forged.set(concept, spec);
  if (forged.size > forgeLimit) forged.delete(forged.keys().next().value as string);
};

/** Replay safety, exactly as `forgetReadings` gives it to the gate. */
export const forgetForged = () => forged.clear();

/**
 * The creature for a name, invented only if it has to be.
 *
 * The order is the whole cost model: a hand-written recipe first, then one that
 * was already invented, then and only then a model call. With no key, or on a
 * call that fails, the answer is the nameless thing rather than an error —
 * every path ends in something the player can see.
 */
export const creatureFor = async (
  called: string | undefined,
  power: number,
  raiser: "player" | "ruby",
  invent?: (system: string) => Promise<unknown>,
): Promise<{ spec: CreatureSpec; forged: boolean }> => {
  const known = creatureNamed(called);
  if (known) return { spec: drawnAs(called, power, raiser), forged: false };

  const concept = conceptOf(called);
  const remembered = concept ? forgedCreature(concept) : undefined;
  if (remembered) return { spec: dressed(remembered, power, raiser), forged: false };

  if (!invent || !concept) return { spec: drawnAs(called, power, raiser), forged: false };
  const raw = await invent(forgeBriefing(called ?? ""));
  if (!raw) return { spec: drawnAs(called, power, raiser), forged: false };
  const spec = readForgedSpec(raw, called ?? "");
  rememberForged(concept, spec);
  return { spec: dressed(spec, power, raiser), forged: true };
};
