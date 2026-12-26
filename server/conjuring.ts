import { battleSiteName, type BattleState } from "./sovereign-engine.js";
import { groundedReference, monumentNamed } from "./diplomacy-engine.js";
import { drawnAs, type CreatureSpec } from "./bestiary.js";

// What a conjured thing is allowed to be, and what it costs.
//
// `CONJURING.md` argues that the renderer is the easy half: a creature is a
// recipe in a vocabulary we already draw. This is the other half, and it is
// where the game actually lives — because the interesting question was never
// "can a model describe a dragon", it is "what stops the player conjuring an
// invincible god that instantly wins".
//
// The answer, and the rule this whole file exists to enforce: **the model never
// sets the price. It says what it wants; the board says what that costs, and
// what the player can afford.** That is the founding rule again — her model
// decides, the code validates and executes — pointed at objects instead of
// terms.
//
// Nothing here knows how a creature is drawn. Nothing in the renderer knows what
// a creature costs. Keeping those apart is what lets the art be re-decided
// (see the wing problem in `CONJURING.md`) without touching a line of this.

/** Everything a conjured thing may do. Closed on purpose. */
export type ConjuredEffect = "strike" | "guard";

export type ConjuredSpec = {
  name: string;
  /** Cosmetic. The renderer's business; unvalidated beyond length. */
  silhouette: string;
  effect: ConjuredEffect;
  /** What it is worth in troops. Asked for by the model, clamped here. */
  power: number;
  /** Turns it stands before it is spent. */
  endures: number;
  /** The player's station it is raised from, which is what pays for it. */
  from?: string;
  /** What it acts on: a monument to strike, or one of yours to guard. */
  at?: string;
  line?: string;
};

/**
 * The ceiling on any single conjuring, whatever the board says.
 *
 * A cap that is not a function of the board matters as much as one that is: a
 * player sitting on forty troops in one station should not be able to end the
 * match with one sentence, however honestly they earned the forty.
 *
 * Six, not eight: a strike that softens a full mid-match garrison in one
 * sentence still leaves the march to take it, but eight was wiping the
 * softening step entirely.
 */
export const mostPowerEver = 6;
export const longestEndurance = 3;

/**
 * What a player gets when they name no number.
 *
 * "Raise a golem from S1" should produce something worth having. Defaulting to
 * one made an unnumbered conjuring a waste of a turn. Two is enough to matter
 * without handing out a free mid-size strike for naming nothing.
 */
export const unnamedPower = 2;

/**
 * Troops spent for a granted power.
 *
 * Not one-for-one. A conjuring is instant and nothing can meet it on the road,
 * so each point of effect costs more than a troop that has to march. Three
 * troops buy two power; the player can still look at a station and know what
 * it will raise.
 */
export const costOfPower = (power: number) => {
  const points = Math.max(0, Math.floor(power));
  return points ? Math.ceil((points * 3) / 2) : 0;
};

const whole = (value: unknown, fallback = 0) =>
  Number.isFinite(Number(value)) ? Math.floor(Number(value)) : fallback;
const text = (value: unknown, limit = 96) =>
  typeof value === "string" && value.trim() ? value.trim().slice(0, limit) : undefined;

/**
 * Read whatever the model returned into a spec, trusting none of it.
 *
 * Same discipline as `readRubyCognition` and `readLedger`: every field
 * re-derived, nothing believed. An unreadable effect becomes the harmless one
 * rather than being dropped, because a conjuring that silently becomes nothing
 * is the outcome this codebase forbids.
 */
export const readConjuredSpec = (raw: unknown): ConjuredSpec => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  return {
    name: text(value.name, 48) ?? "The Nameless Thing",
    silhouette: text(value.silhouette, 32) ?? "hulking",
    effect: value.effect === "guard" ? "guard" : "strike",
    power: Math.max(0, whole(value.power)),
    endures: Math.max(1, Math.min(longestEndurance, whole(value.endures, 1))),
    from: text(value.from),
    at: text(value.at),
    line: text(value.line, 240),
  };
};

export type ConjuringRefused = { ok: false; reason: string };
export type ConjuringAllowed = {
  ok: true;
  spec: ConjuredSpec;
  /** Troops actually spent. A premium over power — see costOfPower. */
  cost: number;
  /** True when the board could not afford what was asked and it was cut down. */
  reduced: boolean;
  /**
   * The recipe for the thing itself, chosen from the bestiary by what it was
   * called and dressed for whoever raised it.
   *
   * It rides here rather than being looked up on the client because the client
   * should stay a renderer that draws what it is handed: when stage 2 starts
   * inventing creatures the bestiary does not have, an invented recipe arrives
   * on this same field and is drawn by the same code, with no client change.
   */
  drawn: CreatureSpec;
};
export type ConjuringVerdict = ConjuringAllowed | ConjuringRefused;

/**
 * What the board will actually allow.
 *
 * Power is bought, not asked for: it costs troops from a station the player
 * holds, at a premium over the effect (see costOfPower), and a station must
 * keep a garrison like it does for every other kind of departure. So the price
 * is in the same currency as everything else in the game, and a player can look
 * at a station and know what they can raise from it.
 *
 * Asking for more than the board can pay is not refused — it is granted
 * smaller, and the caller is told it was cut down. Refusing outright would
 * punish ambition; quietly granting the full thing would make the resource
 * meaningless. Being told "you got four, not six, because that is what H1 could
 * spare" is the answer that teaches the player the rule.
 */
export const priceConjuring = (
  battle: BattleState,
  raw: unknown,
  side: "player" | "ruby" = "player",
): ConjuringVerdict => {
  const spec = readConjuredSpec(raw);
  // Reuses the diplomacy reader's grounding so "my castle" resolves the same
  // way here as it does in a tribute offer, rather than this file growing its
  // own second opinion about what the player's castle is called.
  const ground = (reference: string | undefined) =>
    monumentNamed(battle, reference && (groundedReference(reference, battle) ?? reference));
  const source = ground(spec.from);
  if (!spec.from || !source)
    return { ok: false, reason: "Name the station it is raised from." };
  if (source.owner !== side)
    return { ok: false, reason: `${source.name} is not yours to raise anything from.` };
  // Any ground the player holds may pay for it, not only a station.
  //
  // Restricting it to stations was the first rule and it was wrong, which
  // playing it showed in about a minute: stations produce nothing, so in a
  // fresh match every station holds one troop and the answer to every conjuring
  // is "nothing to spare". A mechanic meant to impress was unreachable for the
  // first several minutes of every game.
  //
  // The station rule exists because troops have to march from a staging point.
  // A conjured thing does not march — it is raised where it is set — so the
  // rule it was borrowing never applied to it.

  // A garrison must remain, exactly as it must when troops march out.
  const affordable = Math.max(0, source.troops - 1);
  if (affordable < costOfPower(1))
    return { ok: false, reason: `${source.name} has nothing to spare for it.` };

  const asked = Math.max(1, Math.min(mostPowerEver, spec.power || unnamedPower));
  let granted = asked;
  while (granted > 0 && costOfPower(granted) > affordable) granted -= 1;
  if (granted < 1)
    return { ok: false, reason: `${source.name} has nothing to spare for it.` };
  const target = ground(spec.at);
  if (!spec.at || !target)
    return { ok: false, reason: "Name what it is set against." };
  if (spec.effect === "guard" && target.owner !== side)
    return { ok: false, reason: `${target.name} is not yours to guard.` };
  // A guard raised from the ground it stands on is a trap, and playing it is
  // how that showed: the troops leave the monument and are added straight back,
  // so it reads as free — and then the ward lapses and takes them away, so the
  // player paid twice for nothing. Refused by name instead, which also tells
  // them what the mechanic is actually for: bringing strength to ground that
  // does not have it.
  if (spec.effect === "guard" && source.name === target.name)
    return { ok: false, reason: `${target.name} cannot both pay for it and be guarded by it. Raise it from somewhere else.` };
  if (spec.effect === "strike" && target.owner === side)
    return { ok: false, reason: `${target.name} is your own. Set it against theirs.` };
  if (spec.effect === "guard" && target.troopCap) {
    granted = Math.min(granted, target.troopCap - target.troops);
    if (granted < 1)
      return { ok: false, reason: `${battleSiteName(target)} has no room for more defenders. No troops were spent.` };
  }
  // A strike kills but never takes. Without this, conjuring would be a strictly
  // better attack — no staging, no travel, nothing to intercept — and would
  // quietly replace the game's core loop instead of adding to it. Ground still
  // changes hands only when troops walk onto it.

  return {
    ok: true,
    spec: { ...spec, power: granted, from: source.name, at: target.name },
    cost: costOfPower(granted),
    reduced: granted < asked,
    drawn: drawnAs(spec.name, granted, side),
  };
};

/**
 * What she says when the board cut the conjuring down.
 *
 * A silent reduction would be the worst version of this feature: the player
 * asks for six, gets four, and never learns why the rule exists.
 */
export const explainReduction = (verdict: ConjuringAllowed) =>
  verdict.reduced
    ? `${verdict.spec.from} spends ${verdict.cost} troops for ${verdict.spec.power} power, the most this order allows.`
    : undefined;

/**
 * Reading a conjuring out of what the player typed, without a model.
 *
 * The same discipline as the rest of this game: the deterministic reader is
 * exact when it matches, and a model is only ever asked about what it could not
 * place. That also means conjuring works with no API key, which is the standing
 * rule here — a mechanic that needs one is half built.
 *
 * It is looking for three things: that something is being raised, what it is
 * set against, and where it comes from. Only the first is required; the rest
 * are refused by name upstream, which is how the player learns the shape of the
 * sentence.
 */
export const readsAsConjuring = (message: string) => {
  const text = message.toLowerCase();
  const raises =
    /\b(?:raise|summon|conjure|call (?:up|forth)|unleash|wake|awaken)\b/.test(text) &&
    !/\b(?:raise (?:the )?(?:price|stakes|tribute|offer))\b/.test(text);
  if (!raises) return undefined;
  // "from S1" is where it is paid for; "against/at/on S7" is what it is set on.
  // Homes and stations are named by their label; a castle has no number, so it
  // is named the way a player actually refers to it. Without this the castle —
  // the one place holding troops at the opening — could not be named at all.
  const named = (source: string) =>
    source.match(/\b((?:my|our|the|your)\s+(?:castle|keep|palace)|[sh]\s*\d+)\b/)?.[1] ??
    source.match(/\b(?:outpost|home|site)\s+([a-z]\d*)\b/)?.[1];
  const from = named(text.match(/\bfrom\s+(?:the\s+)?([^,.!?]*)/)?.[1] ?? "")?.replace(/\s+/g, " ");
  // A strike is aimed with a preposition; a guard is aimed with its own verb —
  // "defend H1" names a target as plainly as "against S7" does.
  // A strike is aimed three ways, and only the first was read. "Against S7" is
  // a preposition; "defend H1" is the guard's own verb; and "to burn S7" is the
  // strike's — which is how a player says it now that things can catch fire.
  // Before this, summoning a fire drake to burn a station was answered with
  // "name what it is set against", with the station named in the sentence.
  const at = named(
    text.match(/\b(?:against|at|on|upon|over|toward|towards)\s+([^,.!?]*)/)?.[1] ??
    text.match(/\b(?:guard|defend|protect|shield|hold)\s+([^,.!?]*)/)?.[1] ??
    text.match(/\b(?:burn|scorch|torch|raze|incinerate|melt|strike|smash|crush|shatter|destroy|break|attack|hit|storm|bury)\s+([^,.!?]*)/)?.[1] ??
    "",
  );
  const power = Number(text.match(/\b(\d{1,2})\b/)?.[1] || 0) || undefined;
  // Guarding is said differently from striking, and the difference decides
  // whose ground it may be set on.
  const effect: ConjuredEffect = /\b(?:guard|defend|protect|shield|hold)\b/.test(text) ? "guard" : "strike";
  // Whatever they called it. The name is theirs; only the numbers are ours.
  // Stops at the words that start the rest of the sentence, or the name eats
  // them: "raise a golem from S1" was reading as a creature called
  // "golem from S".
  const name = message
    .match(/\b(?:raise|summon|conjure|unleash|wake|awaken)\s+(?:an|the|a)?\s*(?:\d{1,2}\s+)?([A-Za-z][A-Za-z' -]{1,28})/i)?.[1]
    ?.split(/\s+(?:from|against|at|on|upon|over|to|toward|towards|and|for)\b/i)[0]
    ?.trim();
  return {
    name: name && !/^(?:it|one|something)$/i.test(name) ? name : undefined,
    effect,
    power,
    from: from ? (/^[sh]\s*\d+$/.test(from) ? from.replace(/\s+/g, "").toUpperCase() : from) : undefined,
    at: at ? (/^[sh]\s*\d+$/.test(at) ? at.replace(/\s+/g, "").toUpperCase() : at) : undefined,
  };
};
