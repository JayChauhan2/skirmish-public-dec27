import { describe, expect, it } from "vitest";
import { nearestMonument, trigramJaccard } from "../server/ruby-grounding";
import type { BattleState } from "../server/sovereign-engine";

const board: BattleState = { monuments: [
  { name: "S2", id: "S2", displayName: "Sutrium", owner: "player", troops: 8, kind: "outpost" },
  { name: "S7", id: "S7", displayName: "Direfall", owner: "ruby", troops: 6, kind: "outpost" },
  { name: "H3", id: "H3", displayName: "Ashwater", owner: "player", troops: 4, kind: "home" },
  { name: "Your Castle", owner: "player", troops: 10, kind: "castle" },
] };

describe("nearestMonument", () => {
  it("reads your north outpost as the queen's place when both sides have a north outpost", () => {
    const facing: BattleState = { monuments: [
      { name: "S4", id: "S4", displayName: "Your North Outpost", origin: "player", owner: "player", troops: 2, kind: "outpost", aliases: ["my north outpost"] },
      { name: "S10", id: "S10", displayName: "Ruby's North Outpost", origin: "ruby", owner: "ruby", troops: 2, kind: "outpost", aliases: ["the queen's north outpost", "ruby's north outpost", "her north outpost"] },
    ] };
    expect(nearestMonument("the queen's north outpost", facing)?.name).toBe("S10");
    expect(nearestMonument("ruby's north outpost", facing)?.name).toBe("S10");
    expect(nearestMonument("my north outpost", facing)?.name).toBe("S4");
    expect(nearestMonument("Your North Outpost", facing)?.name).toBe("S4");
  });

  it("takes an exact name, id or display name", () => {
    expect(nearestMonument("S2", board)?.name).toBe("S2");
    expect(nearestMonument("sutrium", board)?.name).toBe("S2");
    expect(nearestMonument("Your Castle", board)?.name).toBe("Your Castle");
  });

  it("resolves a near miss to the place that was meant", () => {
    expect(nearestMonument("Sultrium", board)?.name).toBe("S2");
    expect(nearestMonument("Ashwatter", board)?.name).toBe("H3");
  });

  it("never fuzzes a compact id, because they sit one edit apart", () => {
    // S2 and S7 differ by a single character. Guessing between them would sign
    // away the wrong ground silently, which is worse than not understanding.
    expect(nearestMonument("S3", board)).toBeUndefined();
    expect(nearestMonument("H4", board)).toBeUndefined();
  });

  it("returns nothing for a name that is nothing like the board", () => {
    expect(nearestMonument("Cloud Fortress", board)).toBeUndefined();
    expect(nearestMonument("", board)).toBeUndefined();
  });

  it("refuses to choose between two names equally close", () => {
    // One edit from each and the same trigram overlap with both, so there is no
    // right answer. An ambiguous reference has to become a question.
    const twins: BattleState = { monuments: [
      { name: "Ashford", owner: "player", troops: 3, kind: "outpost" },
      { name: "Ashfort", owner: "player", troops: 3, kind: "outpost" },
    ] };
    expect(nearestMonument("Ashforz", twins)).toBeUndefined();
  });

  it("survives an empty or absent board", () => {
    expect(nearestMonument("Sutrium", { monuments: [] })).toBeUndefined();
    expect(nearestMonument("Sutrium", undefined)).toBeUndefined();
  });
});

describe("trigramJaccard", () => {
  it("scores an identical string as one", () => {
    expect(trigramJaccard("sutrium", "sutrium")).toBe(1);
  });

  it("scores a near miss high and an unrelated name low", () => {
    expect(trigramJaccard("sultrium", "sutrium")).toBeGreaterThan(0.5);
    expect(trigramJaccard("sutrium", "ashwater")).toBeLessThan(0.2);
  });

  it("scores nothing against an empty string", () => {
    expect(trigramJaccard("", "sutrium")).toBe(0);
  });
});
