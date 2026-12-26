import { describe, expect, it } from "vitest";
import {
  clampProductionTickSeconds,
  defaultProductionClock,
  homeAcceptsProduction,
  HOME_TROOP_CAP,
  tickProduction,
  recruitmentStep,
} from "../server/battle-production";

describe("home production clock", () => {
  it("does not spawn before a full interval has elapsed", () => {
    const clock = defaultProductionClock(12);
    const tick = tickProduction(clock, 11.9);
    expect(tick.spawnPlayer).toBe(false);
    expect(tick.spawnRuby).toBe(false);
    expect(tick.clock.playerElapsed).toBeCloseTo(11.9);
  });

  it("spawns once the interval is reached and resets that side's elapsed", () => {
    const tick = tickProduction(defaultProductionClock(12), 12);
    expect(tick.spawnPlayer).toBe(true);
    expect(tick.spawnRuby).toBe(true);
    expect(tick.clock.playerElapsed).toBe(0);
    expect(tick.clock.rubyElapsed).toBe(0);
  });

  it("accumulates across ticks until the interval fills", () => {
    const first = tickProduction(defaultProductionClock(12), 5);
    const second = tickProduction(first.clock, 7);
    expect(first.spawnPlayer).toBe(false);
    expect(second.spawnPlayer).toBe(true);
  });

  it("caps a single wall-clock sample so a backgrounded tab cannot dump an army", () => {
    // The map clamps the measured delta before ticking; the clock itself
    // trusts whatever seconds it is handed.
    expect(clampProductionTickSeconds(60)).toBe(2);
    const tick = tickProduction(
      defaultProductionClock(12),
      clampProductionTickSeconds(60),
    );
    expect(tick.spawnPlayer).toBe(false);
    expect(tick.clock.playerElapsed).toBe(2);
  });

  it("runs both clocks every tick, not only the side whose turn it is not", () => {
    // The old map advanced production only for the side that was waiting,
    // which favoured Ruby because her turns are short. Both sides accrue here.
    const tick = tickProduction(defaultProductionClock(12), 3);
    expect(tick.clock.playerElapsed).toBe(tick.clock.rubyElapsed);
  });

  it("keeps the production ring lit only under the home troop cap", () => {
    expect(homeAcceptsProduction(HOME_TROOP_CAP - 1)).toBe(true);
    expect(homeAcceptsProduction(HOME_TROOP_CAP)).toBe(false);
  });
});

it("trains on completed rounds, pauses when hit, and never banks recruits while full", () => {
  const one = recruitmentStep(0,12,false,false);
  expect(one.rounds).toBe(2);
  const hit = recruitmentStep(one.progress,12,true,false);
  expect(hit).toEqual(one);
  const two = recruitmentStep(hit.progress,12,false,false);
  expect(two.rounds).toBe(1);
  expect(recruitmentStep(two.progress,12,false,false)).toMatchObject({recruited:true,rounds:3});
  expect(recruitmentStep(two.progress,12,false,true)).toMatchObject({recruited:false,progress:0});
  expect(recruitmentStep(one.progress,6,false,false).recruited).toBe(true);
});
