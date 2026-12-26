import { describe, expect, it } from "vitest";
import { emptyPlayerModel, observePlayer, readPlayerV2 } from "../server/player-model";

const turn = (n: number, over: Partial<{ took: number; spoke: boolean; underTruce: boolean; truceEnded: boolean }> = {}) =>
  ({ turn: n, took: 0, spoke: false, underTruce: false, truceEnded: false, ...over });

const played = (rows: ReturnType<typeof turn>[]) =>
  rows.reduce<unknown>((model, row) => observePlayer(model, row), emptyPlayerModel());

describe("player model v2", () => {
  it("treats varied targets as higher action diversity", () => {
    const model = played([1, 2, 3, 4, 5, 6].map((n) => turn(n, { took: 1 })));
    const varied = readPlayerV2(model, [
      { seq: 1, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
      { seq: 2, kind: "attack", target: "B", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
      { seq: 3, kind: "attack", target: "C", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
      { seq: 4, kind: "attack", target: "D", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
    ]);
    const repeated = readPlayerV2(model, [
      { seq: 1, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
      { seq: 2, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
      { seq: 3, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
      { seq: 4, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
    ]);
    expect(varied.actionDiversity).toBeGreaterThan(repeated.actionDiversity);
  });

  it("surfaces repetition when the same target repeats", () => {
    const model = played([1, 2, 3, 4, 5, 6].map((n) => turn(n, { took: 1 })));
    const reading = readPlayerV2(model, [
      { seq: 1, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
      { seq: 2, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
      { seq: 3, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.6, resistance: 0.3 },
    ]);
    expect(reading.repetitionIndex).toBeGreaterThan(0.5);
    expect(reading.experience.tag).toBe("repeating");
  });

  it("treats overmatched attacks as riskier", () => {
    const model = played([1, 2, 3, 4, 5, 6].map((n) => turn(n, { took: 1 })));
    const safe = readPlayerV2(model, [
      { seq: 1, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.8, resistance: 0.2 },
      { seq: 2, kind: "attack", target: "B", targetKind: "outpost", commitment: 0.8, resistance: 0.2 },
    ]);
    const risky = readPlayerV2(model, [
      { seq: 1, kind: "attack", target: "A", targetKind: "outpost", commitment: 0.3, resistance: 0.9 },
      { seq: 2, kind: "attack", target: "B", targetKind: "outpost", commitment: 0.3, resistance: 0.9 },
    ]);
    expect(risky.risk).toBeGreaterThan(safe.risk);
  });
});

