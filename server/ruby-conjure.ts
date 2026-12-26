import { readRubyCognition } from "./ruby-cognition.js";
import { bestiaryNames } from "./bestiary.js";
import { costOfPower, mostPowerEver } from "./conjuring.js";
import {
  monumentValue,
  stagingValue,
  type BattleState,
  type Monument,
} from "./sovereign-engine.js";

// Deterministic conjure options for Ruby — the same board rules as the player,
// chosen without a model. Keyless matches were march-or-wait forever; conjure
// existed only when a brain returned action "conjure". This ranks legal raises
// the engine can commit when nobody answered, or when she only waited.

export type ConjureCandidate = {
  name: string;
  effect: "strike" | "guard";
  power: number;
  from: string;
  at: string;
  utility: number;
  cost: number;
};

const hash = (value: string) => {
  let result = 2166136261;
  for (let index = 0; index < value.length; index++)
    result = Math.imul(result ^ value.charCodeAt(index), 16777619);
  return result >>> 0;
};

const stateKeyOf = (monuments: Monument[]) =>
  monuments
    .map((monument) => `${monument.name}:${monument.owner}:${monument.troops}`)
    .sort()
    .join("|");

const pickName = (seed: string) => {
  if (!bestiaryNames.length) return "The Nameless Thing";
  return bestiaryNames[hash(seed) % bestiaryNames.length]!;
};

const maxAffordablePower = (troops: number) => {
  const affordable = Math.max(0, troops - 1);
  let power = mostPowerEver;
  while (power > 0 && costOfPower(power) > affordable) power -= 1;
  return power;
};

/**
 * Legal conjures on this board, highest utility first.
 * Empty while a truce blocks attacks — same gate as the turn path.
 */
export const rankConjureCandidates = (
  state: BattleState,
  cognition?: unknown,
  attacksBlocked = false,
): ConjureCandidate[] => {
  if (attacksBlocked) return [];
  const monuments = state.monuments ?? [];
  const sources = monuments.filter(
    (monument) => monument.owner === "ruby" && maxAffordablePower(monument.troops) >= 1,
  );
  const enemies = monuments.filter((monument) => monument.owner === "player");
  const friends = monuments.filter((monument) => monument.owner === "ruby");
  const temper = readRubyCognition(cognition);
  const stateKey = stateKeyOf(monuments);
  const outposts = sources.filter((monument) => monument.kind === "outpost");
  const candidates: ConjureCandidate[] = [];

  for (const source of sources) {
    const ceiling = maxAffordablePower(source.troops);
    // Spend hard when desperate; otherwise leave room for another turn.
    const power = Math.max(
      1,
      Math.min(
        ceiling,
        temper.desperation > 0.35 || temper.aggression > 0.7
          ? ceiling
          : Math.min(ceiling, 4),
      ),
    );
    const cost = costOfPower(power);
    const nameSeed = `${stateKey}:${source.name}`;

    for (const target of enemies) {
      const canCaptureNow = outposts.some(
        (outpost) =>
          outpost.troops > target.troops &&
          (outpost.kind === "outpost" || outpost.name === source.name),
      );
      const softens = power >= Math.max(1, Math.ceil(target.troops / 2));
      let utility =
        monumentValue(target) * 1.45 +
        power * 2.3 -
        cost * 0.95 +
        ((hash(`${nameSeed}:strike:${target.name}`) % 1000) / 10000);
      if (!canCaptureNow && softens) utility += 11;
      if (target.kind === "castle") utility += 5;
      if (target.kind === "home") utility += 2.5;
      if (temper.grievance > 0.3) utility += 2;
      candidates.push({
        name: pickName(`${nameSeed}:strike:${target.name}`),
        effect: "strike",
        power,
        from: source.name,
        at: target.name,
        utility,
        cost,
      });
    }

    const guardPower = Math.min(power, 3);
    const guardCost = costOfPower(guardPower);
    for (const target of friends) {
      if (target.name === source.name) continue;
      if (target.troops > 8) continue;
      let utility =
        stagingValue(target) * 0.85 +
        guardPower * 1.4 -
        guardCost * 0.9 +
        ((hash(`${nameSeed}:guard:${target.name}`) % 1000) / 10000);
      if (target.kind === "home" && target.troops <= 3) utility += 4;
      if (utility < 5) continue;
      candidates.push({
        name: pickName(`${nameSeed}:guard:${target.name}`),
        effect: "guard",
        power: guardPower,
        from: source.name,
        at: target.name,
        utility,
        cost: guardCost,
      });
    }
  }

  return candidates.sort((left, right) => right.utility - left.utility).slice(0, 12);
};

/** Best conjure worth committing, or undefined if none clears the bar. */
export const decideRubyConjure = (
  state: BattleState,
  cognition?: unknown,
  attacksBlocked = false,
): ConjureCandidate | undefined => {
  const best = rankConjureCandidates(state, cognition, attacksBlocked)[0];
  if (!best || best.utility < 7) return undefined;
  return best;
};

/** True when a priced conjure should take the turn instead of a march/wait. */
export const preferConjureOverMarch = (
  candidate: ConjureCandidate,
  marchAction: "move_troops" | "wait" | undefined,
) => {
  if (marchAction !== "move_troops") return candidate.utility >= 7;
  // Steal a march when the raise is a solid play — not only a last-ditch move.
  return candidate.utility >= 11;
};
