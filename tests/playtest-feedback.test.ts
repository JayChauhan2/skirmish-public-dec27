import { afterEach, describe, expect, it } from "vitest";
import {
  beginPlaytestMatch,
  endPlaytestMatch,
  initPlaytestLedger,
} from "../src/playtestLedger";
import {
  attachPlaytestFeedbackLeaveGuard,
  feedbackComplete,
  markPlaytestFeedbackDone,
  markPlaytestFeedbackPending,
  playtestFeedbackDone,
  shouldAskPlaytestFeedback,
  submitPlaytestFeedback,
} from "../src/playtestFeedback";
import { vi } from "vitest";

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

describe("playtest feedback gate", () => {
  it("asks after a public match and keeps later matches available", () => {
    openAs("");
    expect(shouldAskPlaytestFeedback()).toBe(false);
    markPlaytestFeedbackPending(beginPlaytestMatch({ opponent: "Empress Ruby" })!);
    endPlaytestMatch("victory");
    expect(shouldAskPlaytestFeedback()).toBe(true);
    markPlaytestFeedbackDone();
    expect(beginPlaytestMatch({ opponent: "Empress Ruby" })).toBeTruthy();
    expect(shouldAskPlaytestFeedback()).toBe(false);
  });

  it("does not ask on a fresh shared link before a match", () => {
    openAs("?t=playtest");
    expect(shouldAskPlaytestFeedback()).toBe(false);
  });

  it("asks after this browser finishes, then stops when submitted", () => {
    openAs("?t=playtest");
    expect(shouldAskPlaytestFeedback()).toBe(false);
    markPlaytestFeedbackPending(beginPlaytestMatch({ opponent: "Empress Ruby" })!);
    endPlaytestMatch("defeat");
    expect(shouldAskPlaytestFeedback()).toBe(true);
    markPlaytestFeedbackDone();
    expect(playtestFeedbackDone()).toBe(true);
    expect(shouldAskPlaytestFeedback()).toBe(false);
  });

  it("keeps two browsers on the same link independent", () => {
    const browserA = memoryStore();
    const browserB = memoryStore();
    Object.assign(globalThis, {
      window: { location: { search: "?t=playtest" } },
      localStorage: browserA,
      sessionStorage: memoryStore(),
    });
    initPlaytestLedger();
    markPlaytestFeedbackPending(beginPlaytestMatch({ opponent: "Empress Ruby" })!);
    endPlaytestMatch("victory");
    expect(shouldAskPlaytestFeedback()).toBe(true);

    Object.assign(globalThis, {
      window: { location: { search: "?t=playtest" } },
      localStorage: browserB,
      sessionStorage: memoryStore(),
    });
    initPlaytestLedger();
    expect(shouldAskPlaytestFeedback()).toBe(false);
    expect(beginPlaytestMatch({ opponent: "Empress Ruby" })).toBeTruthy();
  });

  it("requires the scored fields before submit", () => {
    expect(
      feedbackComplete({
        howMuchPlayed: "Completed a full battle",
        enjoyment: 8,
        clarity: 7,
        stuckWhere: "Nowhere, it was clear",
        playAgain: 9,
        interesting: "Interacting through AI/chat",
        responsesEngaging: "Yes, somewhat",
        recommend: 8,
        followUp: "Maybe, depending on timing",
      }),
    ).toBe(true);
    expect(feedbackComplete({ enjoyment: 5 })).toBe(false);
  });

  it("opens the in-site form when a leave attempt is blocked", () => {
    openAs("");
    markPlaytestFeedbackPending(beginPlaytestMatch({ opponent: "Empress Ruby" })!);
    const openForm = vi.fn();
    const windowListeners = new Map<string, EventListener>();
    const docListeners = new Map<string, EventListener>();
    const prevWindow = globalThis.window as Window & typeof globalThis;
    Object.assign(globalThis, {
      window: {
        ...prevWindow,
        location: { search: "" },
        addEventListener: (type: string, fn: EventListener) => {
          windowListeners.set(type, fn);
        },
        removeEventListener: (type: string) => {
          windowListeners.delete(type);
        },
      },
      document: {
        visibilityState: "visible",
        addEventListener: (type: string, fn: EventListener) => {
          docListeners.set(type, fn);
        },
        removeEventListener: (type: string) => {
          docListeners.delete(type);
        },
      },
    });
    const detach = attachPlaytestFeedbackLeaveGuard(openForm);
    const event = {
      preventDefault: vi.fn(),
      returnValue: undefined as unknown,
    };
    windowListeners.get("beforeunload")?.(event as unknown as Event);
    expect(event.preventDefault).toHaveBeenCalled();
    expect(openForm).toHaveBeenCalled();
    expect(docListeners.has("visibilitychange")).toBe(false);
    openForm.mockClear();
    windowListeners.get("pageshow")?.({ persisted: true } as PageTransitionEvent);
    expect(openForm).toHaveBeenCalled();
    detach();
  });
});

it("retries feedback after reopening in a new tab and keeps the original match", async () => {
  vi.stubGlobal("document", undefined);
  openAs("");
  const testerId = sessionStorage.getItem("skirmish-playtest-tester");
  const matchId = beginPlaytestMatch({ opponent: "Empress Ruby" })!;
  markPlaytestFeedbackPending(matchId);
  Object.assign(globalThis, { sessionStorage: memoryStore() });
  expect(initPlaytestLedger()).not.toBe(testerId);
  expect(shouldAskPlaytestFeedback()).toBe(true);
  vi.stubEnv("VITE_FEEDBACK_SUPABASE_URL", "https://test.invalid/");
  vi.stubEnv("VITE_FEEDBACK_SUPABASE_ANON_KEY", "test");
  const post = vi.fn().mockResolvedValueOnce({ ok: false, status: 503 })
    .mockResolvedValueOnce({ ok: true, status: 201 });
  vi.stubGlobal("fetch", post);
  const answers = { howMuchPlayed: "Briefly", enjoyment: 5, clarity: 6, stuckWhere: "None",
    playAgain: 7, interesting: "Battle", responsesEngaging: "Yes", recommend: 0, followUp: "No" };
  try {
    expect(await submitPlaytestFeedback(answers)).toEqual({ ok: false });
    expect(shouldAskPlaytestFeedback()).toBe(true);
    expect(post.mock.calls[0][0]).toBe("https://test.invalid/rest/v1/playtest_feedback");
    expect(JSON.parse(post.mock.calls[0][1].body)).toMatchObject({
      tester_id: testerId, match_id: matchId, most_broken: "", one_change: "",
    });
    expect(await submitPlaytestFeedback(answers)).toEqual({ ok: true });
    expect(playtestFeedbackDone()).toBe(true);
  } finally {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  }
});
