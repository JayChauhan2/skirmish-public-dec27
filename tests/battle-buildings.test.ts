import { describe, expect, it } from "vitest";
import {
  garrisonBonusFor,
  garrisonFill,
  homeYieldTotal,
  nextProducedTroop,
  playerHomeIntervalSeconds,
  trainedLine,
  trainsAt,
} from "../server/battle-buildings";

describe("battle buildings from the lobby bag", () => {
  it("sums outpost garrison from barracks and stable", () => {
    expect(garrisonBonusFor(["hearth", "barracks", "stable"], "outpost")).toBe(5);
  });

  it("sums castle garrison from siege workshop and sanctum", () => {
    expect(
      garrisonBonusFor(["hearth", "sanctum", "siege_workshop"], "castle"),
    ).toBe(10);
  });

  it("speeds home production when the hearth line yields more", () => {
    expect(playerHomeIntervalSeconds(["hearth"])).toBeLessThan(12);
    expect(playerHomeIntervalSeconds(["hearth", "refinery"])).toBeLessThan(
      playerHomeIntervalSeconds(["hearth"]),
    );
    expect(playerHomeIntervalSeconds(["hearth", "refinery"])).toBeGreaterThanOrEqual(6);
  });

  it("lists what an outpost line can train", () => {
    expect(trainsAt(["barracks"], "outpost")).toEqual(["pikeman", "archer"]);
  });

  it("fields a pikeman when nothing is standing", () => {
    expect(trainedLine([])).toEqual(["pikeman"]);
    expect(nextProducedTroop([], 3)).toBe("pikeman");
  });

  it("walks the hearth line, then the barracks line, instead of always a pikeman", () => {
    expect(trainedLine(["hearth"])).toEqual(["pikeman", "scout"]);
    expect(nextProducedTroop(["hearth"], 0)).toBe("pikeman");
    expect(nextProducedTroop(["hearth"], 1)).toBe("scout");
    expect(nextProducedTroop(["hearth", "barracks"], 1)).toBe("archer");
    expect(trainedLine(["hearth", "barracks", "stable"])).toEqual([
      "pikeman",
      "archer",
      "lancer",
      "knight",
      "scout",
    ]);
  });

  it("splits a barracks garrison so an archer actually stands there", () => {
    expect(garrisonFill(["barracks"], "outpost", 3)).toEqual([
      "pikeman",
      "archer",
      "pikeman",
    ]);
    expect(garrisonFill(["barracks", "stable"], "outpost", 4)).toEqual([
      "pikeman",
      "archer",
      "lancer",
      "knight",
    ]);
  });

  it("counts home yields for the hearth ladder", () => {
    expect(homeYieldTotal(["hearth"])).toBe(4);
    expect(homeYieldTotal(["hearth", "refinery"])).toBe(14);
  });
});
