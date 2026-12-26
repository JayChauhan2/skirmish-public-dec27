import { describe, expect, it } from "vitest";
import {
  EMPTY_LOADOUT,
  cloneLoadout,
  effectiveArriving,
  effectiveDefenders,
  loadoutFromOwned,
  loadoutToastLabels,
} from "../server/battle-loadout";

describe("loadoutFromOwned", () => {
  it("starts empty with no purchases", () => {
    expect(loadoutFromOwned([])).toEqual(EMPTY_LOADOUT);
  });

  it("maps the four combat shop items", () => {
    expect(
      loadoutFromOwned([
        "HEALING POTION",
        "LONG BOW",
        "HASTE ELIXIR",
        "WARDING TONIC",
        "BANNER SET",
      ]),
    ).toEqual({
      bonusTroops: 2,
      attackBonus: 1,
      marchSpeedMul: 0.85,
      defenseBonusCharges: 1,
    });
  });

  it("ignores cosmetic-only names", () => {
    expect(loadoutFromOwned(["CASTLE KIT", "ROYAL FOUNTAIN"])).toEqual(
      EMPTY_LOADOUT,
    );
  });
});

describe("clash helpers", () => {
  it("adds attack bonus to arriving", () => {
    expect(effectiveArriving(3, { ...EMPTY_LOADOUT, attackBonus: 1 })).toBe(4);
  });

  it("spends one ward charge into a virtual defender", () => {
    const loaded = { ...EMPTY_LOADOUT, defenseBonusCharges: 1 };
    const first = effectiveDefenders(4, loaded);
    expect(first.defenders).toBe(5);
    expect(first.loadout.defenseBonusCharges).toBe(0);
    const second = effectiveDefenders(4, first.loadout);
    expect(second.defenders).toBe(4);
    expect(second.loadout.defenseBonusCharges).toBe(0);
  });

  it("cloneLoadout does not share identity", () => {
    const a = loadoutFromOwned(["WARDING TONIC"]);
    const b = cloneLoadout(a);
    b.defenseBonusCharges = 0;
    expect(a.defenseBonusCharges).toBe(1);
  });
});

describe("loadoutToastLabels", () => {
  it("lists equipped combat gear", () => {
    expect(
      loadoutToastLabels(
        loadoutFromOwned(["LONG BOW", "HEALING POTION", "HASTE ELIXIR"]),
      ),
    ).toEqual(["+2 castle troops", "+1 attack", "Faster marches"]);
  });

  it("is empty when nothing combat-relevant is owned", () => {
    expect(loadoutToastLabels(EMPTY_LOADOUT)).toEqual([]);
  });
});
