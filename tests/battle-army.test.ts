import { describe, expect, it } from "vitest";
import {
  expandBattleRoster,
  formatArmySummary,
  planTypedClash,
  marchBonuses,
  rageVanguard,
  resolveMarch,
  resolveTypedClash,
  RUBY_TROOP_LINE,
  rubyAttackTroop,
  rubyProducedTroop,
  scoutsAlone,
  trainedArmyCount,
  troopDressColor,
  troopMarchScale,
} from "../server/battle-army";

describe("expandBattleRoster", () => {
  it("pads an empty bag to the default castle garrison", () => {
    expect(expandBattleRoster({})).toHaveLength(9);
    expect(expandBattleRoster({}).every((id) => id === "pikeman")).toBe(true);
  });

  it("keeps trained troops and pads the rest", () => {
    const roster = expandBattleRoster({ archer: 1, lancer: 2 });
    expect(roster.filter((id) => id === "archer")).toHaveLength(1);
    expect(roster.filter((id) => id === "lancer")).toHaveLength(2);
    expect(roster).toHaveLength(9);
  });

  it("fields every trained troop when the bag is bigger than the minimum", () => {
    expect(expandBattleRoster({ scout: 12 })).toHaveLength(12);
  });
});

describe("formatArmySummary", () => {
  it("returns empty string for an empty bag", () => {
    expect(formatArmySummary({})).toBe("");
    expect(trainedArmyCount({})).toBe(0);
  });

  it("lists trained counts in game-data order", () => {
    expect(formatArmySummary({ archer: 1, pikeman: 2, lancer: 1 })).toBe(
      "2 Pikemen · 1 Archer · 1 Lancer",
    );
    expect(trainedArmyCount({ archer: 1, pikeman: 2, lancer: 1 })).toBe(4);
  });
});

describe("resolveTypedClash", () => {
  it("lets a gumdrop archer beat a peppermint pikeman", () => {
    const clash = resolveTypedClash(["archer"], ["pikeman"], false);
    expect(clash.captured).toBe(true);
    expect(clash.survivingAttackers).toEqual(["archer"]);
    expect(clash.attackerFalls).toBe(0);
  });

  it("still trades anonymous spears one-for-one", () => {
    const clash = resolveTypedClash([undefined, undefined], [undefined], false);
    expect(clash.attackerFalls).toBe(1);
    expect(clash.finalTroops).toBe(1);
    expect(clash.captured).toBe(true);
  });

  it("reinforces without fighting", () => {
    const clash = resolveTypedClash(["archer"], ["pikeman"], true);
    expect(clash.kind).toBe("reinforcement");
    expect(clash.finalTroops).toBe(2);
  });
});

describe("planTypedClash", () => {
  it("pairs only as many first-wave duels as there are defenders", () => {
    // Three anonymous spears into two: two mutual kills, one attacker never fights.
    const plan = planTypedClash(
      [undefined, undefined, undefined],
      [undefined, undefined],
      false,
    );
    expect(plan.duels).toHaveLength(2);
    expect(plan.duels.every((duel) => duel.attackerDies && duel.defenderDies)).toBe(true);
    expect(plan.attackerFalls).toBe(2);
    expect(plan.captured).toBe(true);
    expect(plan.survivingAttackers).toEqual([undefined]);
  });

  it("stops a survivor after one defender", () => {
    const plan = planTypedClash(["archer"], ["pikeman", "pikeman"], false);
    expect(plan.duels).toHaveLength(1);
    expect(plan.duels[0]).toMatchObject({
      attackerIndex: 0,
      defenderIndex: 0,
      defenderDies: true,
    });
    expect(plan.finalTroops).toBe(1);
    expect(plan.captured).toBe(false);
  });

  it("writes no duels for a reinforcement", () => {
    expect(planTypedClash(["archer"], ["pikeman"], true).duels).toEqual([]);
  });

  it("trades two of the same troop like the plain one-for-one rule", () => {
    for (const id of ["pikeman", "archer", "lancer"]) {
      const plan = planTypedClash([id, id, id], [id, id], false);
      expect(plan.attackerFalls).toBe(2);
      expect(plan.captured).toBe(true);
      expect(plan.survivingAttackers).toEqual([id]);
    }
    // An even fight empties the ground and nobody is left to take it.
    const even = planTypedClash(["pikeman"], ["pikeman"], false);
    expect(even.captured).toBe(false);
    expect(even.finalTroops).toBe(0);
  });

  it("lets numbers wear down a defender that beats each attacker alone", () => {
    // A pikeman loses to a defending archer. The archer keeps the wound, so
    // the second pikeman finishes it and takes the ground.
    expect(planTypedClash(["pikeman"], ["archer"], false).captured).toBe(false);
    const plan = planTypedClash(["pikeman", "pikeman"], ["archer"], false);
    expect(plan.attackerFalls).toBe(1);
    expect(plan.captured).toBe(true);
    expect(plan.survivingAttackers).toEqual(["pikeman"]);
  });

  it("ends a bout between two troops that cannot hurt each other", () => {
    const plan = planTypedClash(["medic"], ["medic"], false);
    expect(plan.captured).toBe(false);
    expect(plan.attackerFalls).toBe(1);
    expect(plan.survivingDefenders).toEqual(["medic"]);
  });
});

describe("resolveMarch", () => {
  it("keeps the troop ids of the attackers that take the ground", () => {
    const march = resolveMarch(
      ["archer", "lancer", "pikeman"],
      ["pikeman", "pikeman"],
    );
    // The archer and the lancer each beat a pikeman. The pikeman never fights.
    expect(march.captured).toBe(true);
    expect(march.attackerFalls).toBe(0);
    expect(march.roster).toEqual(["archer", "lancer", "pikeman"]);
    expect(march.fallen).toEqual([false, false, false]);
    expect(march.slainDefenders).toEqual([0, 1]);
  });

  it("keeps the troop ids of the defenders that hold", () => {
    const march = resolveMarch(["pikeman"], ["pikeman", "archer", "lancer"]);
    expect(march.captured).toBe(false);
    expect(march.roster).toEqual(["archer", "lancer"]);
    expect(march.finalTroops).toBe(2);
  });

  it("spends the whole march when the ground is not taken", () => {
    // Each archer beats its pikeman, and two pikemen still hold.
    const march = resolveMarch(
      ["archer", "archer"],
      ["pikeman", "pikeman", "pikeman", "pikeman"],
    );
    expect(march.captured).toBe(false);
    expect(march.attackerFalls).toBe(2);
    expect(march.fallen).toEqual([true, true]);
    expect(march.duels.every((duel) => duel.attackerDies)).toBe(true);
    expect(march.finalTroops).toBe(2);
  });

  it("lets scouts clear a garrison and refuses them the ground", () => {
    const march = resolveMarch(["scout", "scout"], ["medic"]);
    expect(march.slainDefenders).toEqual([0]);
    expect(march.captured).toBe(false);
    expect(march.finalTroops).toBe(0);
    expect(march.attackerFalls).toBe(2);
    // One pikeman with them and the ground is theirs.
    expect(resolveMarch(["scout", "pikeman"], ["medic"]).captured).toBe(true);
  });

  it("sends a vanguard in first and gives it no ground", () => {
    // Two pikemen alone trade with two pikemen and take nothing.
    expect(resolveMarch(["pikeman", "pikeman"], ["pikeman", "pikeman"]).captured).toBe(
      false,
    );
    const march = resolveMarch(
      ["pikeman", "pikeman"],
      ["pikeman", "pikeman"],
      ["pikeman"],
    );
    expect(march.captured).toBe(true);
    // The vanguard removed one defender, one pikeman traded with the other.
    expect(march.roster).toEqual(["pikeman"]);
    expect(march.attackerFalls).toBe(1);
    expect(march.duels).toHaveLength(1);
    expect(march.duels[0].attackerIndex).toBe(0);
  });

  it("does not let a vanguard take ground the march died for", () => {
    // The archer vanguard survives its bout. The one real pikeman trades with
    // the last defender, so nobody who marched is left to hold.
    const march = resolveMarch(["pikeman"], ["pikeman", "pikeman"], ["archer"]);
    expect(march.captured).toBe(false);
    expect(march.finalTroops).toBe(0);
    expect(march.attackerFalls).toBe(1);
  });
});

describe("pikeman and scout", () => {
  it("moves a scout faster than a pikeman", () => {
    expect(troopMarchScale("scout")).toBeLessThan(troopMarchScale("pikeman"));
    expect(troopMarchScale("pikeman")).toBe(1);
  });

  it("lets scouts cut a garrison and refuses to let them take the ground alone", () => {
    expect(scoutsAlone(["scout", "scout"])).toBe(true);
    expect(scoutsAlone(["scout", "pikeman"])).toBe(false);
    expect(scoutsAlone([])).toBe(false);
  });
});

describe("rubyProducedTroop", () => {
  it("walks pikeman, archer, lancer and starts over", () => {
    expect([0, 1, 2, 3, 4].map(rubyProducedTroop)).toEqual([
      "pikeman",
      "archer",
      "lancer",
      "pikeman",
      "archer",
    ]);
  });

  it("never fields a scout, which cannot take ground alone", () => {
    expect(RUBY_TROOP_LINE).not.toContain("scout");
  });

  it("falls back to the first troop on a bad count", () => {
    expect(rubyProducedTroop(Number.NaN)).toBe("pikeman");
    expect(rubyProducedTroop(-2)).toBe("pikeman");
  });
});

describe("rubyAttackTroop", () => {
  it("sends archers when the station can fill the march with them", () => {
    expect(
      rubyAttackTroop(["pikeman", "archer", "archer", "lancer"], 2, [
        "pikeman",
        "pikeman",
      ]),
    ).toBe("archer");
  });

  it("names no troop when there are too few archers for the march", () => {
    expect(
      rubyAttackTroop(["pikeman", "archer", "lancer"], 2, ["pikeman"]),
    ).toBeUndefined();
    expect(rubyAttackTroop(["pikeman", "lancer"], 1, ["pikeman"])).toBeUndefined();
  });

  it("keeps archers home from a defender that counters them", () => {
    expect(
      rubyAttackTroop(["archer", "archer"], 2, ["pikeman", "lancer"]),
    ).toBeUndefined();
  });

  it("sends lancers when the garrison is archers and she can fill the charge", () => {
    expect(
      rubyAttackTroop(["pikeman", "lancer", "lancer"], 2, [
        "archer",
        "archer",
      ]),
    ).toBe("lancer");
  });

  it("keeps lancers home from a pikeman that counters the charge", () => {
    expect(
      rubyAttackTroop(["lancer", "lancer"], 2, ["archer", "pikeman"]),
    ).toBeUndefined();
  });

  it("treats a bad amount as a march of one", () => {
    expect(rubyAttackTroop(["archer"], Number.NaN, [])).toBe("archer");
  });
});

describe("rageVanguard", () => {
  it("lends half again as many phantom attackers, copying the march", () => {
    expect(rageVanguard(["archer", "pikeman", "lancer", "archer"])).toEqual([
      "archer",
      "pikeman",
    ]);
  });

  it("is empty when nothing marched", () => {
    expect(rageVanguard([])).toEqual([]);
  });
});

describe("troopDressColor", () => {
  it("tints archers differently from pikemen", () => {
    expect(troopDressColor("archer", "player")).not.toBe(
      troopDressColor("pikeman", "player"),
    );
  });
});

it("keeps armory strikes separate from potion effects", () => {
  const march = ["pikeman", "pikeman"];
  expect(marchBonuses(march, true, false)).toEqual({vanguard:["pikeman"], rageStrikes:0});
  expect(marchBonuses(march, true, true)).toEqual({vanguard:march, rageStrikes:1});
  expect(marchBonuses([], true, true)).toEqual({vanguard:[], rageStrikes:0});
});
