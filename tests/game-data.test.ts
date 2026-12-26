import { describe, expect, it } from "vitest";
import { GAME_DATA, gameDataBriefing, readGameData, type BuildingArchetype, type TroopArchetype } from "../server/game-data";

// These assert invariants, not balance numbers — the stats will change as
// later weeks tune the game, and a test pinned to "pikeman costs 20" would
// just be friction on every one of those edits.

describe("the seed roster", () => {
  it("has at least one troop and one building", () => {
    expect(GAME_DATA.troops.length).toBeGreaterThan(0);
    expect(GAME_DATA.buildings.length).toBeGreaterThan(0);
    expect(GAME_DATA.stations.length).toBeGreaterThan(0);
  });

  it("gives every troop a unique id", () => {
    const ids = GAME_DATA.troops.map((troop) => troop.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("gives every building a unique id", () => {
    const ids = GAME_DATA.buildings.map((building) => building.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("names a counter that exists, for every troop", () => {
    const ids = new Set(GAME_DATA.troops.map((troop) => troop.id));
    for (const troop of GAME_DATA.troops)
      for (const counter of troop.counters) expect(ids.has(counter)).toBe(true);
  });

  it("never has a troop counter itself", () => {
    for (const troop of GAME_DATA.troops) expect(troop.counters).not.toContain(troop.id);
  });

  it("trains only troops that exist, from every building", () => {
    const ids = new Set(GAME_DATA.troops.map((troop) => troop.id));
    for (const building of GAME_DATA.buildings)
      for (const trained of building.trains) expect(ids.has(trained)).toBe(true);
  });

  it("requires only buildings that exist, for every prerequisite", () => {
    const ids = new Set(GAME_DATA.buildings.map((building) => building.id));
    for (const building of GAME_DATA.buildings)
      for (const required of building.requires) expect(ids.has(required)).toBe(true);
  });

  it("has no circular prerequisite chain", () => {
    const byId = new Map(GAME_DATA.buildings.map((building) => [building.id, building]));
    for (const building of GAME_DATA.buildings) {
      const seen = new Set<string>();
      const stack = [...building.requires];
      while (stack.length) {
        const id = stack.pop()!;
        // Reaching the building we started from means the chain loops.
        expect(id).not.toBe(building.id);
        if (seen.has(id)) continue;
        seen.add(id);
        stack.push(...(byId.get(id)?.requires ?? []));
      }
    }
  });

  it("gives every station a unique id", () => {
    const ids = GAME_DATA.stations.map((station) => station.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("requires only stations that exist, for every station prerequisite", () => {
    const ids = new Set(GAME_DATA.stations.map((station) => station.id));
    for (const station of GAME_DATA.stations)
      for (const required of station.requires) expect(ids.has(required)).toBe(true);
  });

  it("keeps the free outpost unlocked without a coin cost", () => {
    const starter = GAME_DATA.stations.find((station) => station.id === "station1");
    expect(starter?.cost).toBe(0);
    expect(starter?.requires).toEqual([]);
  });

  it("keeps every cost and every time positive", () => {
    for (const troop of GAME_DATA.troops) {
      expect(troop.cost).toBeGreaterThan(0);
      expect(troop.trainTime).toBeGreaterThan(0);
    }
    for (const building of GAME_DATA.buildings) {
      expect(building.cost).toBeGreaterThan(0);
      expect(building.buildTime).toBeGreaterThan(0);
    }
  });

  it("gives every troop a role from the defined set", () => {
    const roles = ["infantry", "ranged", "cavalry", "siege", "support"];
    for (const troop of GAME_DATA.troops) expect(roles).toContain(troop.role);
  });

  it("stands every building on a monument kind battle-rules already knows", () => {
    const kinds = ["home", "outpost", "castle"];
    for (const building of GAME_DATA.buildings) expect(kinds).toContain(building.siteKind);
  });

  it("is frozen, so nothing downstream can mutate the shared roster", () => {
    expect(Object.isFrozen(GAME_DATA.troops)).toBe(true);
    expect(Object.isFrozen(GAME_DATA.buildings)).toBe(true);
    expect(Object.isFrozen(GAME_DATA.stations)).toBe(true);
    expect(Object.isFrozen(GAME_DATA.troops[0])).toBe(true);
    expect(() => { (GAME_DATA.troops as TroopArchetype[]).push({} as TroopArchetype); }).toThrow();
    expect(() => { (GAME_DATA.troops[0] as { cost: number }).cost = -1; }).toThrow();
  });

  it("round-trips through the reader unchanged", () => {
    expect(readGameData(JSON.parse(JSON.stringify(GAME_DATA)))).toEqual(GAME_DATA);
  });
});

describe("readGameData", () => {
  it("builds an empty roster from nothing", () => {
    expect(readGameData(null)).toEqual({ troops: [], buildings: [], stations: [] });
    expect(readGameData(undefined)).toEqual({ troops: [], buildings: [], stations: [] });
    expect(readGameData("garbage")).toEqual({ troops: [], buildings: [], stations: [] });
  });

  it("repairs a negative or junk troop cost rather than trusting it", () => {
    const roster = readGameData({ troops: [{ id: "t1", name: "Test", role: "infantry", cost: -50, trainTime: "nonsense", attack: 1, health: 1, speed: 1, counters: [] }] });
    expect(roster.troops[0].cost).toBeGreaterThan(0);
    expect(roster.troops[0].trainTime).toBeGreaterThan(0);
  });

  it("repairs a missing troop field with a positive fallback", () => {
    const roster = readGameData({ troops: [{ id: "t1" }] });
    expect(roster.troops[0].cost).toBeGreaterThan(0);
    expect(roster.troops[0].trainTime).toBeGreaterThan(0);
    expect(roster.troops[0].health).toBeGreaterThan(0);
    expect(roster.troops[0].speed).toBeGreaterThan(0);
    expect(roster.troops[0].role).toBe("infantry");
  });

  it("drops a troop row with no usable id", () => {
    expect(readGameData({ troops: [{ name: "Nameless" }, { id: "" }] }).troops).toHaveLength(0);
  });

  it("drops a duplicate troop id, keeping the first", () => {
    const roster = readGameData({ troops: [
      { id: "t1", name: "First", role: "infantry", cost: 1, trainTime: 1, attack: 1, health: 1, speed: 1, counters: [] },
      { id: "t1", name: "Second", role: "infantry", cost: 1, trainTime: 1, attack: 1, health: 1, speed: 1, counters: [] },
    ] });
    expect(roster.troops).toHaveLength(1);
    expect(roster.troops[0].name).toBe("First");
  });

  it("drops a counter that names a troop outside the roster", () => {
    const roster = readGameData({ troops: [{ id: "t1", counters: ["ghost"] }] });
    expect(roster.troops[0].counters).toEqual([]);
  });

  it("rejects a role, or a building siteKind, outside the known set", () => {
    const troops = readGameData({ troops: [{ id: "t1", role: "wizard" }] }).troops;
    expect(troops[0].role).toBe("infantry");
    const buildings = readGameData({ buildings: [{ id: "b1", siteKind: "moon_base" }] }).buildings;
    expect(buildings[0].siteKind).toBe("home");
  });

  it("repairs a negative building cost and a negative garrison", () => {
    const roster = readGameData({ buildings: [{ id: "b1", cost: -10, buildTime: -1, garrison: -3, yields: -4 }] });
    expect(roster.buildings[0].cost).toBeGreaterThan(0);
    expect(roster.buildings[0].buildTime).toBeGreaterThan(0);
    expect(roster.buildings[0].garrison).toBeGreaterThanOrEqual(0);
    expect(roster.buildings[0].yields).toBeGreaterThanOrEqual(0);
  });

  it("drops a building's trains entry that names a troop outside the roster", () => {
    const roster = readGameData({ buildings: [{ id: "b1", trains: ["ghost"] }] });
    expect(roster.buildings[0].trains).toEqual([]);
  });

  it("keeps a trains entry that names a real troop in the same payload", () => {
    const roster = readGameData({
      troops: [{ id: "t1", counters: [] }],
      buildings: [{ id: "b1", trains: ["t1", "ghost"] }],
    });
    expect(roster.buildings[0].trains).toEqual(["t1"]);
  });

  it("drops a prerequisite that names a building outside the roster", () => {
    const roster = readGameData({ buildings: [{ id: "b1", requires: ["ghost"] }] });
    expect(roster.buildings[0].requires).toEqual([]);
  });

  it("breaks a two-building prerequisite cycle instead of trusting it", () => {
    const roster = readGameData({ buildings: [
      { id: "a", requires: ["b"] },
      { id: "b", requires: ["a"] },
    ] });
    const byId = new Map(roster.buildings.map((building: BuildingArchetype) => [building.id, building]));
    // At least one edge of the loop must be gone, or both buildings would be
    // permanently unbuildable.
    expect(byId.get("a")!.requires.includes("b") && byId.get("b")!.requires.includes("a")).toBe(false);
  });

  it("breaks a longer prerequisite cycle the same way", () => {
    const roster = readGameData({ buildings: [
      { id: "a", requires: ["b"] },
      { id: "b", requires: ["c"] },
      { id: "c", requires: ["a"] },
    ] });
    const byId = new Map(roster.buildings.map((building: BuildingArchetype) => [building.id, building]));
    for (const building of roster.buildings) {
      const seen = new Set<string>();
      const stack = [...building.requires];
      while (stack.length) {
        const id = stack.pop()!;
        expect(id).not.toBe(building.id);
        if (seen.has(id)) continue;
        seen.add(id);
        stack.push(...(byId.get(id)?.requires ?? []));
      }
    }
  });

  it("drops a building's own id from its own requires list", () => {
    const roster = readGameData({ buildings: [{ id: "a", requires: ["a"] }] });
    expect(roster.buildings[0].requires).toEqual([]);
  });
});

describe("gameDataBriefing", () => {
  it("mentions every troop and every building by name", () => {
    const briefing = gameDataBriefing();
    for (const troop of GAME_DATA.troops) expect(briefing).toContain(troop.name);
    for (const building of GAME_DATA.buildings) expect(briefing).toContain(building.name);
  });

  it("says nothing for an empty roster", () => {
    expect(gameDataBriefing({ troops: [], buildings: [], stations: [] })).toBe("");
  });
});
