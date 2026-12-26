import { describe, expect, it } from "vitest";
import {
  stationBonusCopy,
  stationCombatBonus,
} from "../server/battle-station-bonuses";

describe("station combat bonuses", () => {
  it("gives the free March Outpost no numeric edge", () => {
    expect(stationCombatBonus("station1")).toEqual({
      garrisonBonus: 0,
      marchBonus: 0,
      defenseBonus: 0,
    });
  });

  it("makes Stone Mill hold harder with starting garrison", () => {
    expect(stationCombatBonus("station2").garrisonBonus).toBe(2);
    expect(stationCombatBonus("station2").marchBonus).toBe(0);
  });

  it("makes Barracks Gate hit harder when marching out", () => {
    expect(stationCombatBonus("station3").marchBonus).toBe(1);
  });

  it("makes Mortar House a siege-forward launch pad", () => {
    expect(stationCombatBonus("station4").marchBonus).toBe(2);
  });

  it("makes Watch Fort a defensive hold", () => {
    expect(stationCombatBonus("station5").defenseBonus).toBe(2);
  });

  it("ignores unknown skins", () => {
    expect(stationCombatBonus("not-a-station")).toEqual({
      garrisonBonus: 0,
      marchBonus: 0,
      defenseBonus: 0,
    });
  });

  it("writes a readable blurb", () => {
    expect(stationBonusCopy("station2")).toMatch(/garrison/i);
    expect(stationBonusCopy("station1")).toMatch(/Baseline/i);
  });
});
