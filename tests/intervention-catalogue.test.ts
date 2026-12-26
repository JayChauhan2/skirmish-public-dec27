import { describe, expect, it } from "vitest";
import {
  INTERVENTION_CATALOGUE,
  checkInterventionFairness,
  executableInterventions,
} from "../server/intervention-catalogue";

describe("intervention catalogue", () => {
  it("keeps every entry bounded and player-visible", () => {
    expect(INTERVENTION_CATALOGUE.length).toBeGreaterThan(0);
    for (const entry of INTERVENTION_CATALOGUE) {
      expect(entry.bounds.minAttackHits).toBeGreaterThan(0);
      expect(entry.bounds.maxPerMonument).toBeGreaterThan(0);
      expect(entry.bounds.playerVisibleReason).toBe(true);
    }
    expect(executableInterventions().map((entry) => entry.id)).toEqual([
      "reinforce_station",
      "territorial_bargain",
    ]);
  });

  it("accepts a catalogue intervention that meets its bounds", () => {
    const result = checkInterventionFairness({
      id: "reinforce_station",
      monument: "R-A",
      attackHits: 2,
      priorUses: 0,
      playerVisibleReason: true,
    });
    expect(result.ok).toBe(true);
  });

  it("rejects hidden, invented, or out-of-bounds adaptations", () => {
    expect(
      checkInterventionFairness({
        id: "reinforce_station",
        monument: "R-A",
        attackHits: 1,
      }).ok,
    ).toBe(false);
    expect(
      checkInterventionFairness({
        id: "reinforce_station",
        monument: "R-A",
        attackHits: 4,
        priorUses: 3,
      }).ok,
    ).toBe(false);
    expect(
      checkInterventionFairness({
        id: "reinforce_station",
        monument: "R-A",
        attackHits: 4,
        inventsRule: true,
      }).ok,
    ).toBe(false);
    expect(
      checkInterventionFairness({
        id: "reinforce_station",
        monument: "R-A",
        attackHits: 4,
        playerVisibleReason: false,
      }).ok,
    ).toBe(false);
  });
});
