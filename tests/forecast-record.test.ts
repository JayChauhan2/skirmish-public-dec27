import { describe, expect, it } from "vitest";
import {
  calibrationFloor, forecastAccuracy, forecastCalibration, openForecast,
  readForecastRecord, recordWindow, resolveForecast, type ForecastAttempt,
} from "../server/forecast-record";
import { forecastPlayer, type MarchEvent } from "../server/player-trajectory";
import { predictiveCandidates } from "../server/predictive-policy";
import type { BattleState } from "../server/sovereign-engine";

const board: BattleState = { monuments: [
  { name: "Your Castle", owner: "player", kind: "castle", troops: 12 },
  { name: "S1", owner: "player", kind: "outpost", troops: 12 },
  { name: "Ruby Palace", owner: "ruby", kind: "castle", troops: 24 },
  { name: "H7", owner: "ruby", kind: "home", troops: 3 },
  { name: "S7", owner: "ruby", kind: "outpost", troops: 3 },
] };
const attacks = (target: string, kind: MarchEvent["targetKind"], count = 8, start = 1): MarchEvent[] =>
  Array.from({ length: count }, (_, i) => ({
    seq: start + i, kind: "attack" as const, target, targetKind: kind, commitment: .8, resistance: .3,
  }));
const march = (seq: number, kind: MarchEvent["kind"], target: string): MarchEvent =>
  ({ seq, kind, target, targetKind: "home", commitment: .8, resistance: .3 });

describe("forecast record", () => {
  it("opens a claim only once the model is actually tracking", () => {
    expect(openForecast(forecastPlayer(board, []))).toBeUndefined();
    expect(openForecast(forecastPlayer(board, attacks("H7", "home"), true))).toBeUndefined();
    expect(openForecast(forecastPlayer(board, attacks("H7", "home")))).toMatchObject({ expected: "H7" });
  });

  it("scores an attack and leaves the claim standing through a reinforcement", () => {
    const open = { expected: "H7", confidence: .6 };
    expect(resolveForecast([], open, march(1, "reinforce", "S1"))).toHaveLength(0);
    const hit = resolveForecast([], open, march(2, "attack", "H7"));
    expect(hit[0]).toMatchObject({ expected: "H7", actual: "H7", hit: true });
    const miss = resolveForecast([], open, march(3, "attack", "S7"));
    expect(miss[0]).toMatchObject({ hit: false });
  });

  it("recomputes the verdict instead of trusting what a record claims", () => {
    const forged = [{ seq: 1, expected: "H7", actual: "S7", hit: true, confidence: .9 }];
    expect(readForecastRecord(forged)[0].hit).toBe(false);
  });

  it("drops malformed and out-of-order rows and bounds long matches", () => {
    expect(readForecastRecord("nonsense")).toEqual([]);
    expect(readForecastRecord([{ seq: 2, expected: "H7", actual: "H7" }, { seq: 1, expected: "H7", actual: "H7" }]))
      .toHaveLength(1);
    expect(readForecastRecord([{ seq: 1, expected: "", actual: "H7" }])).toEqual([]);
    const long: ForecastAttempt[] = Array.from({ length: 200 }, (_, i) =>
      ({ seq: i + 1, expected: "H7", actual: "H7", hit: true, confidence: .5 }));
    expect(readForecastRecord(long)).toHaveLength(recordWindow);
  });

  it("leaves the policy untouched until something has actually been scored", () => {
    expect(forecastCalibration([])).toBe(1);
    expect(forecastAccuracy([])).toEqual({ scored: 0, hits: 0, rate: 0 });
  });

  it("spends less on the read after a run of misses, without going silent", () => {
    const misses = Array.from({ length: 10 }, (_, i) =>
      ({ seq: i + 1, expected: "H7", actual: "S7", hit: false, confidence: .6 }));
    const hits = misses.map(attempt => ({ ...attempt, actual: "H7", hit: true }));
    expect(forecastCalibration(hits)).toBe(1);
    expect(forecastCalibration(misses)).toBeLessThan(.5);
    expect(forecastCalibration(misses)).toBeGreaterThanOrEqual(calibrationFloor);
    // One early miss must not swing the controller off its read.
    expect(forecastCalibration([misses[0]])).toBeGreaterThan(.6);
  });

  it("reports a hit rate that matches the scored attempts", () => {
    const mixed = [
      { seq: 1, expected: "H7", actual: "H7", hit: true, confidence: .6 },
      { seq: 2, expected: "H7", actual: "S7", hit: false, confidence: .6 },
      { seq: 3, expected: "S7", actual: "S7", hit: true, confidence: .6 },
    ];
    expect(forecastAccuracy(mixed)).toMatchObject({ scored: 3, hits: 2 });
  });

  it("changes what the policy is willing to spend, not just what it displays", () => {
    const history = attacks("H7", "home");
    const trusted = predictiveCandidates(board, {}, {}, false, history, [], []);
    const doubted = predictiveCandidates(board, {}, {}, false, history, [],
      Array.from({ length: 10 }, (_, i) => ({ seq: i + 1, expected: "H7", actual: "S7", confidence: .6 })));
    const lead = (read: typeof trusted) => Math.max(...read.candidates.map(c => c.anticipation));
    expect(lead(trusted)).toBeGreaterThan(0);
    // A read that keeps being wrong must move the tactical score less.
    expect(lead(doubted)).toBeLessThan(lead(trusted));
    // ...but the controller keeps reading the player rather than going blind.
    expect(lead(doubted)).toBeGreaterThan(0);
  });
});
