import { describe, expect, it } from "vitest";
import {
  STARTING_BALANCES,
  YIELD_INTERVAL_MS,
  freshKingdom,
  readKingdom,
  tickEconomy,
} from "../server/kingdom-economy";

// Storage is a boundary like the network, so a saved kingdom is believed only
// as far as it can be checked. A refresh used to hand the player a fresh hearth
// and an empty purse, which is survivable in a walked-through session and fatal
// in front of a stranger, who will reload.

const now = 1_000_000;

describe("restoring a kingdom", () => {
  it("keeps what the player earned and built", () => {
    const saved = {
      ...freshKingdom(now),
      balances: { coins: 812, gems: 40, stars: 3 },
      buildings: ["hearth", "barracks"],
      stationsUnlocked: ["station1", "station2"],
      troops: { pikeman: 4 },
      shopOwned: ["banner"],
    };
    const back = readKingdom(saved, now);
    expect(back.balances).toEqual({ gems: 40 });
    expect(back.buildings).toContain("barracks");
    expect(back.stationsUnlocked).toContain("station2");
    expect(back.troops).toEqual({ pikeman: 4 });
    expect(back.shopOwned).toEqual(["banner"]);
  });

  it("opens a working lobby from anything at all", () => {
    for (const junk of [undefined, null, 7, "kingdom", [], { balances: "lots" }]) {
      const back = readKingdom(junk, now);
      expect(back.balances).toEqual(STARTING_BALANCES);
      expect(back.buildings.length).toBeGreaterThan(0);
    }
  });

  // An old save must not hand out things the game no longer has.
  it("drops ids the game does not know", () => {
    const back = readKingdom({
      ...freshKingdom(now),
      buildings: ["hearth", "sugar-refinery-that-was-renamed"],
      stationsUnlocked: ["station1", "station99"],
      troops: { pikeman: 2, gumdrop_archer: 5 },
    }, now);
    expect(back.buildings).toEqual(["hearth"]);
    expect(back.stationsUnlocked).toEqual(["station1"]);
    expect(back.troops).toEqual({ pikeman: 2 });
  });

  // The hearth is how a kingdom earns at all.
  it("always restores a starter hearth", () => {
    expect(readKingdom({ ...freshKingdom(now), buildings: [] }, now).buildings.length).toBeGreaterThan(0);
  });

  it("keeps a job it can still resolve and discards one it cannot", () => {
    const back = readKingdom({
      ...freshKingdom(now),
      jobs: [
        { kind: "build", buildingId: "barracks", startedAt: now - 500, durationMs: 1000 },
        { kind: "build", buildingId: "not-a-building", startedAt: now, durationMs: 1000 },
        { kind: "train", troopId: "pikeman", startedAt: now, durationMs: "soon" },
        { kind: "nonsense" },
      ],
    }, now);
    expect(back.jobs).toHaveLength(1);
    expect(back.jobs[0]).toMatchObject({ kind: "build", buildingId: "barracks" });
  });
});

describe("what an absence is worth", () => {
  it.each([60_000, 9 * 3600_000, -60_000])("awards no idle gems after %d ms", away => {
    const back = readKingdom(freshKingdom(now - away), now);
    expect(tickEconomy(back, now).balances).toEqual(STARTING_BALANCES);
  });

  it("finishes paid work exactly once across reloads", () => {
    const job = {kind: "train", troopId: "pikeman", buildingId: "hearth", startedAt: now, durationMs: 8000};
    const first = readKingdom({...freshKingdom(now), jobs: [job]}, now + YIELD_INTERVAL_MS);
    expect(first.troops.pikeman).toBe(1);
    expect(readKingdom(first, now + 2 * YIELD_INTERVAL_MS).troops.pikeman).toBe(1);
  });
});
