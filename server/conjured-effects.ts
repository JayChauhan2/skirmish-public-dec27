import { mostPowerEver } from "./conjuring.js";

// The model may combine these verbs, but it never chooses their final power.
// Each point costs from the same small budget paid in troops for the summon.
export const effectKinds = ["damage", "burn", "drain", "heal", "shield"] as const;
export type EffectKind = typeof effectKinds[number];

export type ConjuredAbility = {
  kind: EffectKind;
  amount: number;
  turns?: number;
};

const whole = (value: unknown) => Number.isFinite(Number(value)) ? Math.floor(Number(value)) : 0;
const hostile = new Set<EffectKind>(["damage", "burn", "drain"]);
const friendly = new Set<EffectKind>(["heal", "shield"]);
const price = (ability: ConjuredAbility) =>
  ability.kind === "burn" || ability.kind === "shield"
    ? ability.amount * (ability.turns ?? 1)
    : ability.amount;

const fieryName = (name?: string) =>
  /\b(fire|flame|flames|burn|burning|blaze|ember|embers|inferno|phoenix|cinder|magma|lava|pyre|torch)\b/i.test(
    name ?? "",
  );

/**
 * How long a fire actually lasts.
 *
 * The asker (model or default) names a length; the field decides within one
 * turn either side. A fixed clock is too tidy for something that is supposed
 * to feel like a blaze, and an unbounded one lets a single raise burn a match
 * flat. Clamped to 1–3 so it stays a short crisis, not a permanent hazard.
 */
export const kindleBurn = (
  amount: number,
  askedTurns?: number,
  rng: () => number = Math.random,
): { amount: number; turns: number } => {
  const strength = Math.max(1, Math.min(mostPowerEver, whole(amount) || 1));
  const base = Math.max(1, Math.min(3, whole(askedTurns) || 2));
  const roll = rng();
  const jitter = roll < 0.28 ? -1 : roll < 0.62 ? 0 : 1;
  const turns = Math.max(1, Math.min(3, base + jitter));
  // One in four fires bite a little harder on the first ask.
  const flare = rng() < 0.25 ? 1 : 0;
  return {
    amount: Math.min(mostPowerEver, strength + flare),
    turns,
  };
};

/**
 * Troops lost on one burning tick.
 *
 * The standing amount is the ceiling; the tick rolls under it so consecutive
 * turns do not read as a metronome. Always at least one while the fire lives,
 * so a blaze that "does nothing this turn" cannot silently waste a turn.
 */
export const burnTickDamage = (
  amount: number,
  rng: () => number = Math.random,
) => {
  const ceiling = Math.max(1, whole(amount) || 1);
  if (ceiling === 1) return 1;
  return Math.max(1, Math.min(ceiling, 1 + Math.floor(rng() * ceiling)));
};

/**
 * Hostile verbs when nobody named any — including a keyless raise.
 *
 * Fire-named things, and anything strong enough to spare a point, leave a
 * blaze behind rather than only a one-shot hit. Duration is kindled, not fixed.
 */
export const defaultHostileAbilities = (
  power: number,
  name?: string,
  rng: () => number = Math.random,
): ConjuredAbility[] => {
  const points = Math.max(1, Math.min(mostPowerEver, whole(power) || 1));
  const wantsFire = fieryName(name) || points >= 4;
  if (!wantsFire) return [{ kind: "damage", amount: points }];

  // Residual blaze stays small so a strong raise still hits now. Duration is
  // what kindles randomly — that is the part that should feel unpredictable.
  const burn = kindleBurn(1, fieryName(name) ? 2 : 2, rng);
  const burnCost = burn.amount * burn.turns;
  if (burnCost >= points) {
    // Not enough budget for a real hit plus fire — the fire is the whole raise.
    return [{ kind: "burn", amount: burn.amount, turns: Math.min(burn.turns, points) }];
  }
  const damage = Math.max(1, points - burnCost);
  return [
    { kind: "damage", amount: damage },
    { kind: "burn", amount: burn.amount, turns: burn.turns },
  ];
};

/**
 * Turn an imaginative model proposal into a finite, affordable spell card.
 * A five-troop summon cannot smuggle in five damage plus three turns of burn:
 * the first legal effects consume the five points and the rest disappear.
 */
export const readConjuredAbilities = (
  raw: unknown,
  power: number,
  target: "hostile" | "friendly",
  name?: string,
  rng: () => number = Math.random,
): ConjuredAbility[] => {
  const proposed = Array.isArray((raw as { abilities?: unknown } | undefined)?.abilities)
    ? (raw as { abilities: unknown[] }).abilities
    : [];
  let remaining = Math.max(1, Math.min(mostPowerEver, whole(power)));
  const allowed = target === "hostile" ? hostile : friendly;
  const result: ConjuredAbility[] = [];
  for (const rawAbility of proposed) {
    if (!rawAbility || typeof rawAbility !== "object" || result.length >= 3) continue;
    const value = rawAbility as Record<string, unknown>;
    const kind = effectKinds.includes(value.kind as EffectKind) ? value.kind as EffectKind : undefined;
    if (!kind || !allowed.has(kind)) continue;
    if (kind === "burn") {
      const lit = kindleBurn(whole(value.amount) || 1, whole(value.turns) || 2, rng);
      const cost = lit.amount * lit.turns;
      if (cost > remaining) continue;
      result.push({ kind: "burn", amount: lit.amount, turns: lit.turns });
      remaining -= cost;
      if (!remaining) break;
      continue;
    }
    const turns = kind === "shield"
      ? Math.max(1, Math.min(3, whole(value.turns) || 1))
      : undefined;
    const requested = Math.max(1, Math.min(mostPowerEver, whole(value.amount) || 1));
    const amount = Math.min(requested, Math.max(0, Math.floor(remaining / (turns ?? 1))));
    if (!amount) continue;
    const ability = { kind, amount, ...(turns ? { turns } : {}) };
    result.push(ability);
    remaining -= price(ability);
    if (!remaining) break;
  }
  if (result.length) return result;
  return target === "hostile"
    ? defaultHostileAbilities(power, name, rng)
    : [{ kind: "shield", amount: Math.max(1, Math.min(mostPowerEver, whole(power))), turns: 1 }];
};

export const effectBriefing = (name: string, power: number, target: "hostile" | "friendly") =>
  `You assign gameplay abilities to a summoned object named "${name}" in a turn-based kingdom game. It has exactly ${power} power points. The target is ${target}. Return JSON only: {"abilities":[{"kind":"...","amount":number,"turns":number?}]}. Allowed abilities: damage, burn, drain for hostile targets; heal, shield for friendly targets. damage/drain/heal cost amount points. burn/shield cost amount × turns points. Spend no more than ${power} total. At most 3 abilities. Make the abilities fit the fantasy of the object. Fire, flame, ember, and blaze should prefer burn so the monument keeps taking damage over later turns. No other fields.`;

export const describeConjuredAbilities = (abilities: ConjuredAbility[]) =>
  abilities.map((ability) => {
    const troops = `${ability.amount} troop${ability.amount === 1 ? "" : "s"}`;
    if (ability.kind === "damage") return `hits for ${troops}`;
    if (ability.kind === "drain") return `drains ${troops}`;
    if (ability.kind === "burn") return `burns for ${troops} over ${ability.turns} turn${ability.turns === 1 ? "" : "s"}`;
    if (ability.kind === "heal") return `repairs ${troops}`;
    return `shields ${troops} for ${ability.turns} turn${ability.turns === 1 ? "" : "s"}`;
  }).join(" and ");
