import { describe, expect, it } from "vitest";
import { resolveSessionOpen, troopMixFromArmy } from "../server/session-open";

describe("troopMixFromArmy", () => {
  it("lists owned troops from the bag", () => {
    const mix = troopMixFromArmy({ pikeman: 3, archer: 2, scout: 0 });
    expect(mix.usingDefaultGarrison).toBe(false);
    expect(mix.total).toBe(5);
    expect(mix.lines.map((line) => line.id)).toEqual(["pikeman", "archer"]);
  });

  it("fills a default pikeman garrison when the bag is empty", () => {
    const mix = troopMixFromArmy({});
    expect(mix.usingDefaultGarrison).toBe(true);
    expect(mix.total).toBeGreaterThanOrEqual(9);
    expect(mix.lines.some((line) => line.id === "pikeman")).toBe(true);
  });
});

describe("resolveSessionOpen", () => {
  it("names the rival, doctrine, and a fresh carry with no history", () => {
    const stakes = resolveSessionOpen({
      opponent: "Empress Ruby",
      army: { pikeman: 4, archer: 1 },
      rivalry: undefined,
      doctrine: "Victory is making every choice feel inevitable.",
    });
    expect(stakes.rivalName).toBe("Empress Ruby");
    expect(stakes.doctrine).toMatch(/inevitable/i);
    expect(stakes.carry.kind).toBe("fresh");
    expect(stakes.troopTotal).toBe(5);
  });

  it("carries a scar when rivalry remembers broken faith", () => {
    const stakes = resolveSessionOpen({
      opponent: "Empress Ruby",
      army: { pikeman: 2 },
      rivalry: {
        playerBrokeDeals: 1,
        playerHonoredDeals: 0,
        grievance: 0.4,
        trust: -0.2,
        episodes: [],
      },
    });
    expect(stakes.carry.kind).toBe("scar");
    expect(stakes.carry.label).toMatch(/BROKEN FAITH/i);
  });

  it("carries a boon when terms were kept", () => {
    const stakes = resolveSessionOpen({
      opponent: "Queen Marigold",
      army: { lancer: 2 },
      rivalry: {
        playerBrokeDeals: 0,
        playerHonoredDeals: 2,
        trust: 0.2,
        grievance: 0,
        episodes: [{ summary: "Kept a truce" }],
      },
    });
    expect(stakes.carry.kind).toBe("boon");
    expect(stakes.carry.label).toMatch(/TERMS KEPT/i);
  });
});
