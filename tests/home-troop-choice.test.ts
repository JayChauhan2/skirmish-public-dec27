import { describe, expect, it } from "vitest";
import { readMatchMonumentRow } from "../server/match-trajectory";
import { chooseRubyHomeTroops, defaultProductionClock, produceHomeTroop, setHomeTroopChoice, tickProduction, type HomeProductionSite } from "../server/battle-production";

const home = (overrides: Partial<HomeProductionSite> = {}): HomeProductionSite => ({
  owner: "player", monumentKind: "home", troops: 2, roster: ["pikeman", "pikeman"], spawnTroopKind: "pikeman", ...overrides,
});

describe("home troop choice", () => {
  it("keeps valid home choices in exported match snapshots", () => {
    const row = { name: "H1", owner: "player", kind: "home", troops: 2, spawnTroopKind: "archer" };
    expect(readMatchMonumentRow(row)?.spawnTroopKind).toBe("archer");
    expect(readMatchMonumentRow({ ...row, spawnTroopKind: "lancer" })?.spawnTroopKind).toBeUndefined();
    expect(readMatchMonumentRow({ ...row, kind: "outpost" })?.spawnTroopKind).toBeUndefined();
  });
  it("switches the next troop without changing existing troops or elapsed time", () => {
    const site = home();
    const clock = tickProduction(defaultProductionClock(), 11).clock;
    expect(setHomeTroopChoice(site, "player", "archer")).toBe(true);
    expect(site.roster).toEqual(["pikeman", "pikeman"]);
    expect(site.troops).toBe(2);
    expect(tickProduction(clock, 1).spawnPlayer).toBe(true);
    expect(produceHomeTroop(site, "player")).toEqual({ troopId: "archer", troops: 3, roster: ["pikeman", "pikeman", "archer"] });
  });

  it("keeps choices independent and uses the last switch before a spawn", () => {
    const first = home();
    const second = home();
    setHomeTroopChoice(first, "player", "archer");
    expect(produceHomeTroop(second, "player")?.troopId).toBe("pikeman");
    setHomeTroopChoice(first, "player", "pikeman");
    expect(produceHomeTroop(first, "player")?.troopId).toBe("pikeman");
  });

  it("allows a full home to change its future choice without producing above cap", () => {
    const site = home({ troops: 4, roster: ["pikeman", "pikeman", "pikeman", "pikeman"] });
    expect(setHomeTroopChoice(site, "player", "archer")).toBe(true);
    expect(produceHomeTroop(site, "player")).toBeUndefined();
    site.troops = 3;
    expect(produceHomeTroop(site, "player")?.roster).toEqual(["pikeman", "pikeman", "pikeman", "archer"]);
  });

  it("rejects enemy homes, non-homes and invalid choices", () => {
    for (const site of [home({ owner: "ruby" }), home({ monumentKind: "outpost" }), home({ monumentKind: "castle" })]) {
      expect(setHomeTroopChoice(site, "player", "archer")).toBe(false);
      expect(produceHomeTroop(site, "player")).toBeUndefined();
    }
    const site = home();
    for (const kind of [undefined, "lancer", {}, "ARCHER"]) expect(setHomeTroopChoice(site, "player", kind)).toBe(false);
    expect(site.spawnTroopKind).toBe("pikeman");
  });

  it("transfers control to the current owner and preserves captured troops", () => {
    const site = home({ owner: "ruby", spawnTroopKind: "archer" });
    expect(setHomeTroopChoice(site, "ruby", "archer")).toBe(true);
    site.owner = "player";
    expect(setHomeTroopChoice(site, "ruby", "pikeman")).toBe(false);
    expect(produceHomeTroop(site, "ruby")).toBeUndefined();
    expect(setHomeTroopChoice(site, "player", "pikeman")).toBe(true);
    expect(produceHomeTroop(site, "player")?.roster).toEqual(["pikeman", "pikeman", "pikeman"]);
  });

  it("gives Ruby a deterministic mix with archers nearest enemy pikemen", () => {
    const homes = Array.from({ length: 6 }, (_, index) => ({ ...home({ owner: "ruby" }), id: `home-${index}`, position: { x: index * 10, z: 0 } }));
    const enemy = { ...home({ troops: 4, roster: ["pikeman", "pikeman", "pikeman", "pikeman"] }), id: "enemy", position: { x: 0, z: 1 } };
    const choices = chooseRubyHomeTroops([...homes, enemy]);
    expect(choices.filter(choice => choice.troopKind === "archer")).toHaveLength(4);
    expect(choices[0]).toEqual({ id: "home-0", troopKind: "archer" });
    expect(chooseRubyHomeTroops([enemy, ...homes].reverse())).toEqual(choices);
    expect(chooseRubyHomeTroops([...homes, { ...enemy, roster: ["archer", "archer", "archer", "archer"] }]).filter(choice => choice.troopKind === "archer")).toHaveLength(2);
    expect(chooseRubyHomeTroops([homes[0], enemy])).toEqual([{ id: "home-0", troopKind: "pikeman" }]);
    expect(chooseRubyHomeTroops([enemy])).toEqual([]);
  });
});
