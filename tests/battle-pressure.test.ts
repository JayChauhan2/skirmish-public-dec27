import { describe, expect, it } from "vitest";
import {
  readBuildingPressure,
  recordBuildingAttack,
} from "../server/battle-pressure";
import { readMatchMonumentRow } from "../server/match-trajectory";

describe("building pressure", () => {
  it("starts at zero and counts attacks and holds", () => {
    expect(readBuildingPressure({})).toEqual({ attackCount: 0, heldCount: 0 });
    const hit = recordBuildingAttack({ name: "R-A", troops: 3 }, false);
    expect(hit).toMatchObject({ attackCount: 1, heldCount: 1, troops: 3 });
    const taken = recordBuildingAttack(hit, true);
    expect(taken).toMatchObject({ attackCount: 2, heldCount: 1 });
  });

  it("round-trips pressure through a match monument row", () => {
    const row = readMatchMonumentRow({
      name: "R-A",
      owner: "ruby",
      troops: 4,
      attackCount: 3,
      heldCount: 2,
    });
    expect(row).toMatchObject({
      name: "R-A",
      attackCount: 3,
      heldCount: 2,
    });
  });
});
