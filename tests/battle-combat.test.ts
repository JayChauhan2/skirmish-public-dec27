import { marchBonuses, resolveMarch } from "../server/battle-army";
import { describe, expect, it } from "vitest";
import {
  controlsEveryMonument,
  marchCapacity,
  resolveClash,
} from "../server/battle-combat";
import { HOME_TROOP_CAP, OUTPOST_TROOP_CAP } from "../server/battle-production";

describe("troop clashes", () => {
  it("adds arriving troops when reinforcing a friendly monument", () => {
    expect(resolveClash(3, 4, true)).toEqual({
      kind: "reinforcement",
      attackerFalls: 0,
      finalTroops: 7,
      captured: false,
    });
  });

  it("trades one attacker for each defender, and captures when more arrive", () => {
    expect(resolveClash(5, 3, false)).toEqual({
      kind: "attack",
      attackerFalls: 3,
      finalTroops: 2,
      captured: true,
    });
  });

  it("leaves the defender holding when the attack is too small", () => {
    expect(resolveClash(2, 5, false)).toEqual({
      kind: "attack",
      attackerFalls: 2,
      finalTroops: 3,
      captured: false,
    });
  });

  it("does not flip the banner on an exact trade", () => {
    // Survivors are what take the ground; zero survivors leave it empty but
    // still under the defender's banner until someone walks on.
    expect(resolveClash(4, 4, false).captured).toBe(false);
    expect(resolveClash(4, 4, false).finalTroops).toBe(0);
  });
});

describe("march capacity", () => {
  it("leaves surplus at the source when a bonus saves outpost attackers", () => {
    for (const rage of [true, false]) for (const armory of [true, false]) {
      for (const bridge of [0, 1]) for (let held = 0; held <= OUTPOST_TROOP_CAP; held++) {
        const forecast = (n: number) => {
          const troops = Array(n).fill("pikeman");
          return resolveMarch(troops, Array(held).fill("pikeman"),
            marchBonuses(troops, armory, rage).vanguard, { defenderBonus: bridge });
        };
        const sent = marchCapacity(14, "outpost", held, false, undefined, undefined, forecast);
        const result = forecast(sent);
        expect(result.captured).toBe(true);
        expect(result.finalTroops).toBeLessThanOrEqual(OUTPOST_TROOP_CAP);
        expect(result.finalTroops + result.attackerFalls).toBe(sent);
        if (sent < held + OUTPOST_TROOP_CAP) expect(forecast(sent + 1).finalTroops).toBeGreaterThan(OUTPOST_TROOP_CAP);
      }
    }
  });

  it("limits a friendly home reinforce to the remaining cap", () => {
    expect(marchCapacity(10, "home", HOME_TROOP_CAP - 2, true)).toBe(2);
  });

  it("does not cap marches onto castles", () => {
    expect(marchCapacity(9, "castle", 1, true)).toBe(9);
  });

  it("stops an outpost at its cap", () => {
    expect(marchCapacity(10, "outpost", 3, true)).toBe(OUTPOST_TROOP_CAP - 3);
    expect(marchCapacity(4, "outpost", OUTPOST_TROOP_CAP, true)).toBe(0);
    expect(marchCapacity(20, "outpost", 3, false)).toBe(3 + OUTPOST_TROOP_CAP);
  });

  it("sends the whole attack onto a home instead of filling the home to its cap", () => {
    expect(marchCapacity(20, "home", 2, false)).toBe(20);
    const taken = resolveClash(20, 2, false);
    expect(taken.captured).toBe(true);
    expect(taken.finalTroops).toBe(18);
    const short = resolveClash(3, 8, false);
    expect(short.captured).toBe(false);
    expect(short.finalTroops).toBe(5);
    expect(short.attackerFalls).toBe(3);
  });
});

describe("total conquest", () => {
  it("requires every monument, and an empty board is not a win", () => {
    expect(controlsEveryMonument(["player", "player"], "player")).toBe(true);
    expect(controlsEveryMonument(["player", "ruby"], "player")).toBe(false);
    expect(controlsEveryMonument([], "player")).toBe(false);
  });
});
