import { describe, expect, it } from "vitest";
import {
  buildPendingWarFx,
  conquestFinishFromOwners,
  resolveCaptureAftermath,
  shouldApplyTerritoryTransfer,
} from "../server/battle-capture";

describe("resolveCaptureAftermath", () => {
  it("returns nothing when the clash did not capture", () => {
    expect(
      resolveCaptureAftermath({
        captured: false,
        team: "player",
        ownersAfterFlip: ["player", "ruby"],
      }),
    ).toBeUndefined();
  });

  it("ends on troop wipe even without a capture", () => {
    expect(
      resolveCaptureAftermath({
        captured: false,
        team: "player",
        ownersAfterFlip: ["player", "ruby"],
        monumentsAfter: [
          { owner: "player", troops: 2 },
          { owner: "ruby", troops: 0 },
        ],
      }),
    ).toMatchObject({ finish: "victory", monumentsCapturedDelta: 0 });
  });

  it("credits the player and queues capture FX", () => {
    const aftermath = resolveCaptureAftermath({
      captured: true,
      team: "player",
      ownersAfterFlip: ["player", "ruby"],
    });
    expect(aftermath).toMatchObject({
      owner: "player",
      monumentsCapturedDelta: 1,
      captureFx: { team: "player", intensity: 1.8 },
    });
    expect(aftermath?.finish).toBeUndefined();
  });

  it("ends the match when the attacker holds every monument", () => {
    expect(
      resolveCaptureAftermath({
        captured: true,
        team: "ruby",
        ownersAfterFlip: ["ruby", "ruby"],
      })?.finish,
    ).toBe("defeat");
    expect(
      resolveCaptureAftermath({
        captured: true,
        team: "player",
        ownersAfterFlip: ["player", "player"],
      })?.finish,
    ).toBe("victory");
  });
});

describe("buildPendingWarFx", () => {
  it("starts unreleased with the given pops and optional capture", () => {
    expect(
      buildPendingWarFx({
        pops: [{ amount: 2, kind: "loss" }],
        finalTroops: 3,
        capture: { team: "player", intensity: 1.8 },
        finish: "victory",
      }),
    ).toEqual({
      pops: [{ amount: 2, kind: "loss" }],
      finalTroops: 3,
      capture: { team: "player", intensity: 1.8 },
      finish: "victory",
      released: false,
    });
  });
});

describe("territory transfers", () => {
  it("skips ground the receiver already holds", () => {
    expect(shouldApplyTerritoryTransfer("player", "player")).toBe(false);
    expect(shouldApplyTerritoryTransfer("ruby", "player")).toBe(true);
    expect(shouldApplyTerritoryTransfer(undefined, "player")).toBe(false);
  });

  it("reads conquest from the full owner list", () => {
    expect(conquestFinishFromOwners(["player", "player"])).toBe("victory");
    expect(conquestFinishFromOwners(["ruby", "ruby"])).toBe("defeat");
    expect(conquestFinishFromOwners(["player", "ruby"])).toBeUndefined();
  });
});
