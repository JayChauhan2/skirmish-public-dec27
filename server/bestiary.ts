// The twenty things a player can raise, written by hand.
//
// `CONJURING.md` argues that stage 1 of this feature is a bestiary and no
// generation at all: hand-written recipes cost nothing, are better art-directed
// than anything a model would invent, and they are the only honest way to tune
// the mechanic before something is inventing. This is that bestiary.
//
// It exists because of a gap you could see in the running game: the validator
// priced a conjuring correctly and the renderer drew a creature, but *the same
// creature every time*. A swarm of wasps and a wyrm both came
// out as the blue box golem with the name changed. Seeing the thing you named
// is the entire point of the feature, so a name that does not choose a creature
// is the feature not working.
//
// Two rules keep this file honest:
//
// It holds no THREE and imports nothing that does. The recipes travel to the
// client as plain data on the same response the conjuring already rides, which
// keeps three.js out of the serverless function and — more usefully — means a
// spec *generated* in stage 2 lands on exactly the same field and is drawn by
// exactly the same code, with no client change at all.
//
// It decides what a creature looks like and never what it is worth. Power,
// reach and cost are `conjuring.ts`'s business. Everything here is cosmetic,
// which is what makes it safe to be inventive with.

export type PartShape = "cone" | "box" | "cylinder" | "plane" | "sphere" | "octahedron";
/**
 * The parts a recipe may ask for.
 *
 * There is no `wing`, and that is the finding rather than an oversight — see
 * `CONJURING.md`. Wings were drawn as flat planes and then rebuilt twice as
 * solids with real thickness, and across three attempts they never read as
 * wings in a scene made of boxes and cones. A role with no layout behind it
 * would be drawn wherever the body goes, which is a silent visual bug, so the
 * type says plainly what can be drawn.
 */
// These are attachment points, not anatomy. Older recipes use animal words;
// generated objects use the neutral ones. The renderer understands both.
export type PartRole =
  | "head" | "body" | "tail" | "limb" | "crest"
  | "top" | "front" | "side" | "support" | "aura";

/**
 * The shapes of creature we can actually draw.
 *
 * Four, not the six `CONJURING.md` sketched, and the missing two are the point:
 * the prototype found that **massed silhouettes read and winged ones do not**,
 * across three attempts and two geometry approaches. Rather than pad the list
 * to a round number with layouts that look broken, the bestiary is written
 * entirely in the shapes that work. A bestiary missing dragons is a smaller
 * problem than one where the dragons look like cardboard.
 */
// A visual layout is a camera-readable arrangement of primitives. It is not a
// species list: a vending machine and a tombstone can both be a `totem`.
export type Silhouette =
  | "hulking" | "serpentine" | "swarm" | "siege"
  | "machine" | "totem" | "orb" | "weapon";

export type CreaturePart = {
  shape: PartShape;
  role: PartRole;
  /** Relative to the body, except on the body itself. */
  size: number;
  color: string;
  mirrored?: boolean;
};

export type CreatureSpec = {
  name: string;
  silhouette: Silhouette;
  parts: CreaturePart[];
  scale: number;
};

export type BestiaryEntry = {
  spec: Omit<CreatureSpec, "scale">;
  /** Words a player might reach for. Matched whole, never as substrings. */
  calls: string[];
};

const entry = (
  name: string,
  silhouette: Silhouette,
  calls: string[],
  parts: CreaturePart[],
): BestiaryEntry => ({ spec: { name, silhouette, parts }, calls });

// Mass. Four legs on the ground, a head that clears the body, and enough bulk
// that the outline reads as an animal at a glance — the one silhouette the
// prototype confirmed before any of this was written.
const hulking: BestiaryEntry[] = [
  entry("Stone Golem", "hulking", ["golem"], [
    { shape: "box", role: "body", size: 2.0, color: "#3f7a52" },
    { shape: "sphere", role: "head", size: 1.1, color: "#59a06a" },
    { shape: "cylinder", role: "limb", size: 1.0, color: "#2f5c3e", mirrored: true },
  ]),
  entry("Giant", "hulking", ["giant", "titan", "colossus"], [
    { shape: "box", role: "body", size: 2.3, color: "#d8b877" },
    { shape: "box", role: "head", size: 1.0, color: "#e8cf9a" },
    { shape: "cylinder", role: "limb", size: 1.2, color: "#b8975a", mirrored: true },
  ]),
  entry("Troll", "hulking", ["troll", "ogre", "brute"], [
    { shape: "sphere", role: "body", size: 2.0, color: "#9c7a56" },
    { shape: "octahedron", role: "head", size: 1.0, color: "#b8946c" },
    { shape: "cylinder", role: "limb", size: 1.1, color: "#7a5c3e", mirrored: true },
    { shape: "cone", role: "crest", size: 0.7, color: "#5e4630" },
  ]),
  entry("Bear", "hulking", ["bear", "beast"], [
    { shape: "sphere", role: "body", size: 1.9, color: "#8a5322" },
    { shape: "sphere", role: "head", size: 0.9, color: "#a3652d" },
    { shape: "cylinder", role: "limb", size: 0.95, color: "#6b3f19", mirrored: true },
  ]),
  entry("Behemoth", "hulking", ["behemoth", "mammoth", "elephant"], [
    { shape: "box", role: "body", size: 2.5, color: "#6b3f7a" },
    { shape: "sphere", role: "head", size: 0.95, color: "#8a55a0" },
    { shape: "cylinder", role: "limb", size: 1.3, color: "#4e2c5a", mirrored: true },
    { shape: "cone", role: "tail", size: 0.9, color: "#8a55a0" },
  ]),
  entry("Guardian", "hulking", ["guardian", "sentinel", "protector", "warden"], [
    { shape: "box", role: "body", size: 2.1, color: "#cfd8e0" },
    { shape: "box", role: "head", size: 0.85, color: "#e6edf3" },
    { shape: "box", role: "limb", size: 1.1, color: "#a8b4c0", mirrored: true },
    { shape: "octahedron", role: "crest", size: 0.8, color: "#8fa3b5" },
  ]),
];

// Length. The body lies along the ground and the head carries forward off it,
// so the outline reads as one long animal rather than a stack. No legs by
// default — a serpent with legs looked like a bench.
const serpentine: BestiaryEntry[] = [
  // "Dragon" lands here on purpose. It is the word a player is most likely to
  // type and the one thing the prototype could not draw — wings read as panels
  // bolted to a box, three attempts running. A great scaled serpent is the
  // nearest thing that actually looks good, so a player who asks for a dragon
  // gets something impressive rather than something broken. Revisit if and when
  // the wing question is settled.
  entry("Wyrm", "serpentine", ["wyrm", "worm", "serpent", "snake", "dragon", "wyvern"], [
    { shape: "cylinder", role: "body", size: 1.7, color: "#4a3a68" },
    { shape: "octahedron", role: "head", size: 1.3, color: "#6b5490" },
    { shape: "cylinder", role: "tail", size: 1.5, color: "#4a3a68" },
    { shape: "cone", role: "crest", size: 0.5, color: "#b07ad6" },
  ]),
  entry("Leviathan", "serpentine", ["leviathan", "kraken", "eel"], [
    { shape: "cylinder", role: "body", size: 2.0, color: "#1f4a52" },
    { shape: "sphere", role: "head", size: 1.2, color: "#2e6b74" },
    { shape: "cone", role: "tail", size: 1.4, color: "#1f4a52" },
    { shape: "octahedron", role: "crest", size: 0.6, color: "#5fd0c8" },
  ]),
  entry("Basilisk", "serpentine", ["basilisk", "lizard", "drake"], [
    { shape: "cylinder", role: "body", size: 1.6, color: "#c8302f" },
    { shape: "cone", role: "head", size: 1.2, color: "#f0f0ee" },
    { shape: "cylinder", role: "tail", size: 1.3, color: "#f0f0ee" },
    { shape: "cone", role: "crest", size: 0.55, color: "#c8302f" },
  ]),
  entry("Ribbon Naga", "serpentine", ["naga", "coil", "ribbon"], [
    { shape: "cylinder", role: "body", size: 1.5, color: "#b03a72" },
    { shape: "octahedron", role: "head", size: 1.1, color: "#d4629a" },
    { shape: "cylinder", role: "tail", size: 1.4, color: "#8c2a58" },
    { shape: "cone", role: "crest", size: 0.6, color: "#ffd36b" },
  ]),
];

// Many. The body part is repeated into a scattered cluster, so a swarm is
// actually a swarm — the first layout placed one body and the result was a
// small animal with a plural name.
const swarm: BestiaryEntry[] = [
  entry("Wasps", "swarm", ["wasp", "wasps", "bee", "bees", "hornet", "hornets", "swarm"], [
    { shape: "octahedron", role: "body", size: 1.1, color: "#e8c33a" },
    { shape: "cone", role: "head", size: 0.55, color: "#2b2118" },
  ]),
  entry("Rats", "swarm", ["rat", "rats", "vermin", "rodent", "rodents", "plague"], [
    { shape: "sphere", role: "body", size: 1.0, color: "#6b5236" },
    { shape: "cone", role: "head", size: 0.5, color: "#3d2e1e" },
  ]),
  entry("Legion", "swarm", ["legion", "horde", "army", "host", "men"], [
    { shape: "box", role: "body", size: 1.0, color: "#a9743a" },
    { shape: "sphere", role: "head", size: 0.55, color: "#e8c98a" },
  ]),
  entry("Sprites", "swarm", ["sprite", "sprites", "imp", "imps", "fae", "fairy", "fairies"], [
    { shape: "octahedron", role: "body", size: 0.9, color: "#7ad6e0" },
    { shape: "cone", role: "head", size: 0.45, color: "#ffffff" },
  ]),
  entry("Locust Bloom", "swarm", ["locust", "locusts", "grasshopper", "bloom"], [
    { shape: "cone", role: "body", size: 1.0, color: "#7c8a3a" },
    { shape: "octahedron", role: "head", size: 0.5, color: "#a8b850" },
  ]),
];

// Engines. Wide and low with wheels on the ground and something that reaches —
// an arm, a ram, a roof. Reads for the same reason the hulking one does: mass
// and a flat base.
const siege: BestiaryEntry[] = [
  entry("Battering Ram", "siege", ["ram", "batteringram", "battering"], [
    { shape: "box", role: "body", size: 2.2, color: "#b83f50" },
    { shape: "cylinder", role: "head", size: 1.4, color: "#f0f0ee" },
    { shape: "cylinder", role: "limb", size: 0.7, color: "#7a2836", mirrored: true },
  ]),
  entry("Trebuchet", "siege", ["trebuchet", "catapult", "mangonel", "sling"], [
    { shape: "box", role: "body", size: 2.0, color: "#8a6a3a" },
    { shape: "cylinder", role: "head", size: 1.5, color: "#b08a4a" },
    { shape: "sphere", role: "tail", size: 0.9, color: "#5c4526" },
    { shape: "cylinder", role: "limb", size: 0.65, color: "#5c4526", mirrored: true },
  ]),
  entry("Bulwark", "siege", ["bulwark", "wall", "rampart", "barricade", "shield"], [
    { shape: "box", role: "body", size: 2.4, color: "#b5762a" },
    { shape: "box", role: "crest", size: 0.8, color: "#d9973f" },
    { shape: "cylinder", role: "limb", size: 0.6, color: "#7d4f16", mirrored: true },
  ]),
  entry("Siege Tower", "siege", ["tower", "belfry"], [
    { shape: "box", role: "body", size: 2.1, color: "#c9a05e" },
    { shape: "box", role: "crest", size: 1.0, color: "#e0bd80" },
    { shape: "cone", role: "head", size: 0.9, color: "#8a6a3a" },
    { shape: "cylinder", role: "limb", size: 0.7, color: "#8a6a3a", mirrored: true },
  ]),
  entry("Mortar", "siege", ["mortar", "cannon", "bombard"], [
    { shape: "box", role: "body", size: 2.0, color: "#5a4030" },
    { shape: "cylinder", role: "head", size: 1.3, color: "#5c4026" },
    { shape: "sphere", role: "tail", size: 0.8, color: "#3a2a1c" },
    { shape: "cylinder", role: "limb", size: 0.65, color: "#3a2a1c", mirrored: true },
  ]),
];

export const bestiary: BestiaryEntry[] = [...hulking, ...serpentine, ...swarm, ...siege];

/**
 * What is drawn when nothing in the bestiary matches.
 *
 * A miss must still produce a creature. The rule that governs everything else
 * here applies: a refusal that names its reason, never silence — and a
 * conjuring that was paid for and then drew nothing would be the worst version
 * of that. This is also the exact seam stage 2 plugs into: a miss is what a
 * model would be asked to invent.
 */
export const unknownCreature: Omit<CreatureSpec, "scale"> = {
  name: "The Nameless Thing",
  silhouette: "hulking",
  parts: [
    { shape: "box", role: "body", size: 2.0, color: "#5a5060" },
    { shape: "octahedron", role: "head", size: 1.0, color: "#77697f" },
    { shape: "cylinder", role: "limb", size: 1.0, color: "#443c4c", mirrored: true },
  ],
};

/**
 * Which creature the player meant.
 *
 * Matched on whole words rather than substrings, because substrings are how
 * "rampart" quietly becomes a "ram" and a player asking for a wall gets a
 * battering ram. Later words win: "raise a golem wyrm" is a strange thing to
 * type, but the last noun is the one a person means.
 */
export const creatureNamed = (called: string | undefined): BestiaryEntry | undefined => {
  const words = (called ?? "").toLowerCase().match(/[a-z]+/g) ?? [];
  let found: BestiaryEntry | undefined;
  for (const word of words) {
    const hit = bestiary.find(candidate => candidate.calls.includes(word));
    if (hit) found = hit;
  }
  return found;
};

/**
 * The recipe for what was named, dressed for whoever raised it and sized by
 * what it cost.
 *
 * Scale is read off power because a six-troop thing standing the same height as
 * a one-troop thing would make the price invisible, and the price is the whole
 * mechanic. The crest is recoloured to the raiser's banner so a player can tell
 * at a glance whose it is without losing the creature's own palette — a
 * wyrm should be dark whoever raised it.
 */
export const dressed = (
  spec: Omit<CreatureSpec, "scale">,
  power: number,
  raiser: "player" | "ruby",
): CreatureSpec => {
  const banner = raiser === "ruby" ? "#b83f50" : "#4d80b8";
  const wearing = spec.parts.map(part => (part.role === "crest" ? { ...part, color: banner } : part));
  // Every creature carries the mark, whether or not its recipe happened to have
  // a crest to recolour. Without this the ones written without a topper — most
  // of the swarms — would be raised by nobody in particular.
  if (!wearing.some(part => part.role === "crest"))
    wearing.push({ shape: "octahedron", role: "crest", size: 0.5, color: banner });
  return { ...spec, parts: wearing, scale: 0.85 + Math.min(Math.max(power, 1), 8) * 0.16 };
};

export const drawnAs = (
  called: string | undefined,
  power: number,
  raiser: "player" | "ruby",
): CreatureSpec => dressed(creatureNamed(called)?.spec ?? unknownCreature, power, raiser);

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
 * Re-derive a recipe that crossed the wire.
 *
 * The forge already sanitises model output, but the client receives `drawn` as
 * ordinary JSON and must not trust it. Unknown silhouettes fall back to hulking,
 * illegal parts are dropped, and a missing body is invented — so a bad recipe
 * still draws something instead of throwing inside the battle loop.
 */
export const sanitizeCreatureSpec = (
  raw: unknown,
  power = 3,
  raiser: "player" | "ruby" = "player",
): CreatureSpec => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const silhouette = silhouettes.includes(value.silhouette as Silhouette)
    ? (value.silhouette as Silhouette)
    : "hulking";
  const listed = Array.isArray(value.parts) ? value.parts : [];
  const parts: CreaturePart[] = [];
  for (const entry of listed) {
    if (parts.length >= 6) break;
    const part = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    if (!roles.includes(part.role as PartRole)) continue;
    if (part.role === "body" && parts.some((already) => already.role === "body")) continue;
    const size = Number(part.size);
    const color =
      typeof part.color === "string" && /^#[0-9a-f]{6}$/i.test(part.color.trim())
        ? part.color.trim()
        : "#8a7f96";
    parts.push({
      role: part.role as PartRole,
      shape: shapes.includes(part.shape as PartShape) ? (part.shape as PartShape) : "box",
      size: Number.isFinite(size) ? Math.min(2.6, Math.max(0.2, size)) : 1,
      color,
      mirrored: part.mirrored === true,
    });
  }
  if (!parts.some((part) => part.role === "body")) {
    parts.unshift({ role: "body", shape: "box", size: 2, color: "#8a7f96" });
  }
  const name =
    typeof value.name === "string" && value.name.trim()
      ? value.name.trim().slice(0, 48)
      : unknownCreature.name;
  return dressed({ name, silhouette, parts }, power, raiser);
};

/** The names, for briefing her with what exists. */
export const bestiaryNames = bestiary.map(candidate => candidate.spec.name);
