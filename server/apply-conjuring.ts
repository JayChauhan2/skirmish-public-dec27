import type { ConjuredAbility } from "./conjured-effects.js";
import type { ConjuredStatus, Ward } from "./diplomacy-types.js";

// Apply a priced conjuring to plain monument data.
//
// The map used to spend troops and land effects inside the THREE.js response
// handler, which meant a draw failure, a paused tab, or a missing recipe could
// look like the board never moved. The founding rule is the opposite: the board
// commits first, and the picture is decoration. This file is that commit —
// no renderer, no bestiary, nothing cosmetic.

export type ConjureMonument = {
  name: string;
  owner: "player" | "ruby";
  troops: number;
  roster?: string[];
  troopCap?: number;
};

export type ConjuringToApply = {
  from: string;
  at: string;
  cost: number;
  power: number;
  effect: "strike" | "guard";
  by: "player" | "ruby";
  endures?: number;
  abilities?: ConjuredAbility[];
  /** Current match turn, for ward / burn clocks. */
  turn: number;
};

export type ConjuringApplied = {
  ok: true;
  source: ConjureMonument;
  target: ConjureMonument;
  /** Temporary troops standing over a guarded monument. */
  ward?: Ward;
  /** Burns that tick on later turns. */
  burns: ConjuredStatus[];
  /** What changed, for chat / audit lines. */
  summary: string[];
};

export type ConjuringApplyRefused = { ok: false; reason: string };

const whole = (value: unknown, fallback = 0) =>
  Number.isFinite(Number(value)) ? Math.floor(Number(value)) : fallback;

const withTroops = (monument: ConjureMonument, troops: number): ConjureMonument => {
  const next = Math.max(0, Math.floor(troops));
  const roster = [...(monument.roster ?? [])];
  while (roster.length > next) roster.pop();
  while (roster.length < next) roster.push("pikeman");
  return { ...monument, troops: next, roster };
};

const named = (monuments: readonly ConjureMonument[], name: string) =>
  monuments.find((monument) => monument.name === name);

/**
 * Spend the cost and land every ability the board already granted.
 *
 * Visuals are not consulted. A missing recipe, a failed forge, or a client that
 * never draws still leaves this result true — which is the whole point.
 */
export const applyConjuring = (
  monuments: readonly ConjureMonument[],
  raw: ConjuringToApply,
): ConjuringApplied | ConjuringApplyRefused => {
  const from = typeof raw.from === "string" ? raw.from.trim() : "";
  const at = typeof raw.at === "string" ? raw.at.trim() : "";
  const by = raw.by === "ruby" ? "ruby" : "player";
  const cost = Math.max(0, whole(raw.cost));
  const power = Math.max(0, whole(raw.power));
  const effect = raw.effect === "guard" ? "guard" : "strike";
  const turn = Math.max(0, whole(raw.turn));
  const endures = Math.max(1, Math.min(3, whole(raw.endures, 1)));
  const abilities = Array.isArray(raw.abilities) ? raw.abilities : [];

  const source = named(monuments, from);
  const target = named(monuments, at);
  if (!from || !source) return { ok: false, reason: "Name the station it is raised from." };
  if (!at || !target) return { ok: false, reason: "Name what it is set against." };
  if (source.owner !== by)
    return { ok: false, reason: `${source.name} is not yours to raise anything from.` };
  if (source.troops <= cost)
    return { ok: false, reason: `${source.name} has nothing to spare for it.` };
  if (effect === "guard" && target.owner !== by)
    return { ok: false, reason: `${target.name} is not yours to guard.` };
  if (effect === "guard" && source.name === target.name)
    return { ok: false, reason: `${target.name} cannot both pay for it and be guarded by it.` };
  if (effect === "strike" && target.owner === by)
    return { ok: false, reason: `${target.name} is your own. Set it against theirs.` };

  let nextSource = withTroops(source, source.troops - cost);
  let nextTarget: ConjureMonument = { ...target, roster: [...(target.roster ?? [])] };
  const burns: ConjuredStatus[] = [];
  const summary: string[] = [`spent ${cost} at ${source.name}`];
  let ward: Ward | undefined;

  if (effect === "guard") {
    // A guard is a loan of strength. The power is added now and the ward clock
    // takes it back later — same rule the diplomacy path already enforces.
    const added = Math.max(0, power);
    const capacity = Math.max(nextTarget.troops, target.troopCap || 99);
    const capped = Math.min(capacity, nextTarget.troops + added);
    const gained = capped - nextTarget.troops;
    nextTarget = withTroops(nextTarget, capped);
    if (gained > 0) {
      ward = {
        at: target.name,
        troops: gained,
        endsAfterTurn: turn + endures,
        by,
      };
      summary.push(`guarded ${target.name} with ${gained}`);
    }
    for (const ability of abilities) {
      if (ability.kind === "heal") {
        const before = nextTarget.troops;
        nextTarget = withTroops(
          nextTarget,
          Math.min(capacity, nextTarget.troops + Math.max(0, whole(ability.amount))),
        );
        if (nextTarget.troops > before)
          summary.push(`healed ${target.name} for ${nextTarget.troops - before}`);
      } else if (ability.kind === "shield") {
        const amount = Math.max(0, whole(ability.amount));
        if (!amount) continue;
        const before = nextTarget.troops;
        nextTarget = withTroops(
          nextTarget,
          Math.min(capacity, nextTarget.troops + amount),
        );
        const gainedShield = nextTarget.troops - before;
        if (!gainedShield) continue;
        const turns = Math.max(1, Math.min(3, whole(ability.turns, 1)));
        // Extra shield stacks as another ward so lapse removes what was loaned.
        const prior = ward?.troops ?? 0;
        ward = {
          at: target.name,
          troops: prior + gainedShield,
          endsAfterTurn: Math.max(ward?.endsAfterTurn ?? 0, turn + turns),
          by,
        };
        summary.push(`shielded ${target.name} with ${gainedShield}`);
      }
    }
  } else {
    const verbs = abilities.length
      ? abilities
      : [{ kind: "damage" as const, amount: Math.max(1, power) }];
    for (const ability of verbs) {
      if (ability.kind === "burn") {
        // Duration was kindled when the ability was read. Re-rolling here would
        // disagree with the line already spoken to the player.
        const amount = Math.max(1, whole(ability.amount) || 1);
        const turns = Math.max(1, Math.min(3, whole(ability.turns, 2)));
        burns.push({
          kind: "burn",
          at: target.name,
          amount,
          endsAfterTurn: turn + turns,
          by,
        });
        summary.push(`set ${target.name} burning (${amount} for ${turns} turn${turns === 1 ? "" : "s"})`);
        continue;
      }
      if (ability.kind !== "damage" && ability.kind !== "drain") continue;
      const held = nextTarget.troops;
      // A strike softens; it never wipes the last defender — ground still falls
      // only to a march.
      const removed = Math.min(Math.max(0, held - 1), Math.max(0, whole(ability.amount)));
      if (!removed) continue;
      nextTarget = withTroops(nextTarget, held - removed);
      summary.push(
        ability.kind === "drain"
          ? `drained ${removed} from ${target.name}`
          : `struck ${removed} from ${target.name}`,
      );
      if (ability.kind === "drain") {
        nextSource = withTroops(nextSource, nextSource.troops + removed);
      }
    }
  }

  return {
    ok: true,
    source: nextSource,
    target: nextTarget,
    ward,
    burns,
    summary,
  };
};
