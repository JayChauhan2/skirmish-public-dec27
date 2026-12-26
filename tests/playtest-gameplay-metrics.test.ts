import { afterEach, describe, expect, it } from "vitest";
import {
  beginPlaytestMatch,
  endPlaytestMatch,
  initPlaytestLedger,
  logBoardClick,
  logFeatureUsed,
  logOnboardingStep,
  logPlaytestCommand,
  notePlaytestTurnEnd,
  notePlaytestTurnStart,
  readPlaytestBag,
} from "../src/playtestLedger";

const memoryStore = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
    removeItem: (key: string) => {
      data.delete(key);
    },
    clear: () => data.clear(),
  };
};

const openAs = (search: string) => {
  Object.assign(globalThis, {
    window: { location: { search } },
    localStorage: memoryStore(),
    sessionStorage: memoryStore(),
  });
  initPlaytestLedger();
};

afterEach(() => {
  endPlaytestMatch("retreat");
});

describe("playtester playtest metrics", () => {
  it("records onboarding complete and skip in the session bag", () => {
    openAs("?t=adee01");
    logOnboardingStep(0, "start", "A HOUSE");
    logOnboardingStep(0, "next", "A HOUSE");
    logOnboardingStep(1, "skip", "AN OUTPOST");
    const bag = readPlaytestBag();
    expect(bag.sessionEvents.map((e) => e.name)).toEqual([
      "onboarding",
      "onboarding",
      "onboarding",
    ]);
    expect(bag.sessionEvents[2]?.detail).toMatchObject({
      step: 1,
      action: "skip",
    });
  });

  it("tracks board clicks, chat, turn timing, and leave-at-turn", () => {
    openAs("?t=adee02");
    logFeatureUsed("shop");
    expect(beginPlaytestMatch({ opponent: "Empress Ruby" })).toBeTruthy();
    notePlaytestTurnStart();
    logBoardClick({ hit: true, monumentId: "north-castle" });
    logBoardClick({ hit: false });
    logPlaytestCommand("field_chat", { chars: 12 });
    logFeatureUsed("field_chat_open");
    notePlaytestTurnEnd(24);
    notePlaytestTurnStart();
    const ended = endPlaytestMatch("retreat", { turnsLeft: 23 });
    expect(ended?.boardClicks).toBe(2);
    expect(ended?.chatSends).toBe(1);
    expect(ended?.turnsPlayed).toBe(1);
    expect(ended?.leaveAtTurn).toBe(2);
    expect(ended?.turnsLeftWhenEnded).toBe(23);
    expect(ended?.turnDurationsMs?.length).toBe(2);
    expect(ended?.featuresUsed).toEqual(
      expect.arrayContaining([
        "board_click",
        "field_chat",
        "feature_used",
        "field_chat_open",
        "turn_start",
        "turn_end",
      ]),
    );
    const summary = ended?.commands.find((c) => c.name === "match_summary");
    expect(summary?.detail).toMatchObject({
      boardClicks: 2,
      chatSends: 1,
      leaveAtTurn: 2,
    });
    expect(
      (summary?.detail?.sessionEvents as unknown[] | undefined)?.length,
    ).toBeGreaterThan(0);
  });
});
