import { describe, expect, it } from "vitest";
import { emptyPlayerModel, enoughObserved, observePlayer, playerBriefing, readPlayer, readPlayerModel } from "../server/player-model";
import { groundPlayerReading, initialRubyCognition } from "../server/ruby-cognition";

const turn = (n: number, over: Partial<{ took: number; spoke: boolean; underTruce: boolean; truceEnded: boolean }> = {}) =>
  ({ turn: n, took: 0, spoke: false, underTruce: false, truceEnded: false, ...over });

const played = (rows: ReturnType<typeof turn>[]) =>
  rows.reduce<unknown>((model, row) => observePlayer(model, row), emptyPlayerModel());

describe("watching how the player fights", () => {
  it("reads a relentless attacker as one", () => {
    expect(readPlayer(played([1, 2, 3, 4, 5, 6].map(n => turn(n, { took: 1 })))).pressure).toBeGreaterThan(.5);
  });

  it("reads a passive one as one", () => {
    expect(readPlayer(played([1, 2, 3, 4, 5, 6].map(n => turn(n)))).pressure).toBeLessThan(-.5);
  });

  it("does not count a truce they agreed to as timidity", () => {
    // Attacking is illegal under a truce, so counting those turns against their
    // appetite for a fight reads a peace they kept as cowardice.
    const fighting = played([turn(1, { took: 1 }), turn(2, { took: 1 }), turn(3, { underTruce: true }), turn(4, { underTruce: true }), turn(5, { took: 1 }), turn(6, { took: 1 })]);
    expect(readPlayer(fighting).pressure).toBeGreaterThan(.5);
  });

  it("notices ground taken the moment a truce lapses", () => {
    // The pattern worth naming: a pause they use rather than honour.
    const ambusher = played([turn(1), turn(2, { underTruce: true }), turn(3, { truceEnded: true, took: 1 }), turn(4), turn(5, { underTruce: true }), turn(6, { truceEnded: true, took: 1 })]);
    expect(readPlayer(ambusher).opportunism).toBeGreaterThan(.5);
  });

  it("says nothing about truce-timing when no truce has ended", () => {
    expect(readPlayer(played([1, 2, 3, 4].map(n => turn(n, { took: 1 })))).opportunism).toBe(0);
  });

  it("tells a regular rhythm from an irregular one", () => {
    const steady = readPlayer(played([1, 2, 3, 4, 5, 6].map(n => turn(n, { took: 1 }))));
    const erratic = readPlayer(played([turn(1, { took: 1 }), turn(2), turn(3, { took: 1 }), turn(4), turn(5, { took: 1 }), turn(6)]));
    expect(steady.predictability).toBeGreaterThan(erratic.predictability);
  });

  it("knows whether they use the table at all", () => {
    expect(readPlayer(played([1, 2, 3, 4].map(n => turn(n, { spoke: true })))).engagement).toBeGreaterThan(.5);
    expect(readPlayer(played([1, 2, 3, 4].map(n => turn(n)))).engagement).toBeLessThan(-.5);
  });
});

describe("the record itself", () => {
  it("replaces a turn rather than logging it twice", () => {
    // The chat path and the turn path share a turn number.
    const twice = observePlayer(played([turn(1, { took: 1 })]), turn(1, { took: 2 }));
    expect(readPlayerModel(twice).turns).toHaveLength(1);
    expect(readPlayerModel(twice).turns[0].took).toBe(2);
  });

  it("stays bounded over a long match, keeping the recent turns", () => {
    const long = played(Array.from({ length: 60 }, (_, i) => turn(i + 1, { took: 1 })));
    const turns = readPlayerModel(long).turns;
    expect(turns.length).toBeLessThanOrEqual(16);
    expect(turns.at(-1)?.turn).toBe(60);
  });

  it("repairs a record it cannot trust", () => {
    expect(readPlayerModel({ turns: [{ turn: -4, took: "lots" }, "nonsense", null] }).turns).toEqual([
      { turn: 1, took: 0, spoke: false, underTruce: false, truceEnded: false },
    ]);
    expect(readPlayerModel("not a record")).toEqual(emptyPlayerModel());
  });

  it("derives readings rather than storing them, so a forged one cannot lie", () => {
    const forged = readPlayerModel({ turns: [turn(1)], pressure: 1, opportunism: 1 } as never);
    expect(Object.keys(forged)).toEqual(["turns"]);
  });
});

describe("what she is told about them", () => {
  it("says nothing at all until there is enough record to mean something", () => {
    for (let count = 0; count < enoughObserved; count++)
      expect(playerBriefing(played(Array.from({ length: count }, (_, i) => turn(i + 1, { took: 1 }))))).toBe("");
  });

  it("warns her about the turn a truce lapses, once they have done it", () => {
    const ambusher = played([turn(1), turn(2, { underTruce: true }), turn(3, { truceEnded: true, took: 1 }), turn(4), turn(5, { underTruce: true }), turn(6, { truceEnded: true, took: 1 })]);
    expect(playerBriefing(ambusher)).toMatch(/truce lapses/i);
  });

  it("never leaks a raw number at her", () => {
    const brief = playerBriefing(played([1, 2, 3, 4, 5, 6].map(n => turn(n, { took: 1, spoke: true }))));
    expect(brief).not.toMatch(/-?\d*\.\d+/);
  });
});

describe("grounding her reading of the player", () => {
  const relentless = played([1, 2, 3, 4, 5, 6].map(n => turn(n, { took: 1 })));

  it("pulls her toward what they have actually done", () => {
    const before = initialRubyCognition();
    const after = groundPlayerReading(before, readPlayer(relentless), enoughObserved);
    expect(after.perceivedPlayerBoldness).toBeGreaterThan(before.perceivedPlayerBoldness);
  });

  it("says nothing off a record too short to support it", () => {
    const before = initialRubyCognition();
    const thin = played([turn(1, { took: 1 })]);
    expect(groundPlayerReading(before, readPlayer(thin), enoughObserved)).toEqual(before);
  });

  it("leans rather than overrides, so her own judgement still leads", () => {
    // Same discipline as the board grounding: one observation cannot reverse her.
    const judged = { ...initialRubyCognition(), perceivedPlayerBoldness: -.8 };
    const after = groundPlayerReading(judged, readPlayer(relentless), enoughObserved);
    expect(after.perceivedPlayerBoldness).toBeLessThan(0);
  });

  it("leaves everything it does not own alone", () => {
    const before = { ...initialRubyCognition(), trust: .4, grievance: .3, confidence: .5 };
    const after = groundPlayerReading(before, readPlayer(relentless), enoughObserved);
    for (const key of ["trust", "grievance", "confidence", "aggression", "trustCeiling"] as const)
      expect(after[key]).toBe(before[key]);
  });
});
