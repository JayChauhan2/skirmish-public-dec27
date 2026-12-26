import { describe, expect, it } from "vitest";
import {
  burnTickDamage,
  defaultHostileAbilities,
  kindleBurn,
  readConjuredAbilities,
} from "../server/conjured-effects";

/** Deterministic rolls: first call returns a, then b, then repeats a. */
const seq = (...rolls: number[]) => {
  let i = 0;
  return () => rolls[i++ % rolls.length]!;
};

describe("conjured ability budget", () => {
  it("lets an imagined object mix legal hostile effects within its troop budget", () => {
    // kindleBurn jitters turns; pin the roll to keep asked length of 2.
    expect(readConjuredAbilities({ abilities: [
      { kind: "damage", amount: 2 },
      { kind: "burn", amount: 1, turns: 2 },
      { kind: "drain", amount: 4 },
    ] }, 4, "hostile", undefined, seq(0.4, 0.9))).toEqual([
      { kind: "damage", amount: 2 },
      { kind: "burn", amount: 1, turns: 2 },
    ]);
  });

  it("will not let an attack spell pretend a friendly effect is legal", () => {
    // Power 3 with no fire name → plain damage fallback.
    expect(readConjuredAbilities(
      { abilities: [{ kind: "heal", amount: 8 }] },
      3,
      "hostile",
      "Stone Spike",
      seq(0.5),
    )).toEqual([{ kind: "damage", amount: 3 }]);
  });

  it("falls back to a useful legal effect when a model returns nonsense", () => {
    expect(readConjuredAbilities({}, 3, "friendly"))
      .toEqual([{ kind: "shield", amount: 3, turns: 1 }]);
  });

  it("kindles fire-named raises with a burn that lasts a random short while", () => {
    // roll 0.7 → +1 turn on base 3 → clamp 3; flare roll high → no extra amount
    const lit = kindleBurn(1, 3, seq(0.7, 0.9));
    expect(lit.turns).toBe(3);
    expect(lit.amount).toBe(1);
    const abilities = defaultHostileAbilities(4, "Ember Wyrm", seq(0.4, 0.9, 0.4, 0.9));
    expect(abilities.some((ability) => ability.kind === "burn")).toBe(true);
    const burn = abilities.find((ability) => ability.kind === "burn")!;
    expect(burn.turns).toBeGreaterThanOrEqual(1);
    expect(burn.turns).toBeLessThanOrEqual(3);
  });

  it("rolls burn tick damage under the ceiling, never zero while fire lives", () => {
    expect(burnTickDamage(1, seq(0.99))).toBe(1);
    expect(burnTickDamage(3, seq(0))).toBe(1);
    expect(burnTickDamage(3, seq(0.99))).toBe(3);
  });
});
