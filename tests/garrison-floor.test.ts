import { describe, expect, it } from "vitest";
import { garrisonAfterLoss } from "../server/battle-combat";

// Found by playing the new fire: a drake burned a station that stood at zero,
// and the chat said "S7 loses -1 troops". The garrison floor was written as
// `Math.max(1, held - lost)`, which raises a monument already below the floor —
// so burning an empty station handed its owner a troop.

describe("what a garrison holds after losing troops", () => {
  it("never adds a troop to a monument already below the floor", () => {
    expect(garrisonAfterLoss(0, 1)).toBe(0);
    expect(garrisonAfterLoss(0, 5)).toBe(0);
  });

  it("still refuses to empty a monument that something only kills", () => {
    expect(garrisonAfterLoss(3, 99)).toBe(1);
    expect(garrisonAfterLoss(1, 1)).toBe(1);
  });

  it("takes what was asked when there is room above the floor", () => {
    expect(garrisonAfterLoss(5, 2)).toBe(3);
    expect(garrisonAfterLoss(9, 8)).toBe(1);
  });

  // The callers skip their chat line and damage pop when nothing changed, so a
  // loss of zero has to read as "no change" rather than as a tiny gain.
  it("reports no change rather than a negative loss", () => {
    for (const held of [0, 1, 2, 7]) {
      const after = garrisonAfterLoss(held, 1);
      expect(held - after, `held ${held}`).toBeGreaterThanOrEqual(0);
    }
  });

  it("ignores a negative or nonsense loss", () => {
    expect(garrisonAfterLoss(4, -3)).toBe(4);
    expect(garrisonAfterLoss(4, 0)).toBe(4);
  });
});
