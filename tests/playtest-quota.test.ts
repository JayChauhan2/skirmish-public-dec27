import { loadStoredRivalry, saveStoredRivalry } from "../src/rivalryStorage";
import { afterEach, describe, expect, it } from "vitest";
import {
  beginPlaytestMatch,
  endPlaytestMatch,
  initPlaytestLedger,
  playtestCampaign,
  playtestQuotaApplies,
  playtestQuotaExhausted,
  playtestTesterId,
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

const openAs = (search: string, stores?: { local?: ReturnType<typeof memoryStore>; session?: ReturnType<typeof memoryStore> }) => {
  Object.assign(globalThis, {
    window: { location: { search } },
    localStorage: stores?.local ?? memoryStore(),
    sessionStorage: stores?.session ?? memoryStore(),
  });
  initPlaytestLedger();
};

afterEach(() => {
  endPlaytestMatch("retreat");
});

describe("playtest match quota", () => {
  it("lets the bare site start another match after one ends", () => {
    openAs("");
    expect(playtestQuotaApplies()).toBe(false);
    expect(playtestCampaign()).toBeNull();
    expect(beginPlaytestMatch({ opponent: "Empress Ruby" })).toBeTruthy();
    endPlaytestMatch("defeat");
    expect(playtestQuotaExhausted()).toBe(false);
    expect(beginPlaytestMatch({ opponent: "Empress Ruby" })).toBeTruthy();
  });

  it("mints a stable player under a shared campaign link", () => {
    const local = memoryStore();
    const session = memoryStore();
    openAs("?t=playtest", { local, session });
    expect(playtestQuotaApplies()).toBe(true);
    expect(playtestCampaign()).toBe("playtest");
    const first = playtestTesterId();
    expect(first.startsWith("playtest-")).toBe(true);
    openAs("?t=playtest", { local, session });
    expect(playtestTesterId()).toBe(first);
  });

  it("gives each browser its own quota on the same shared link", () => {
    openAs("?t=playtest");
    expect(beginPlaytestMatch({ opponent: "Empress Ruby" })).toBeTruthy();
    endPlaytestMatch("victory");
    expect(playtestQuotaExhausted()).toBe(true);
    expect(beginPlaytestMatch({ opponent: "Empress Ruby" })).toBeNull();

    // Fresh storage = new player on the same campaign URL.
    openAs("?t=playtest");
    expect(playtestQuotaExhausted()).toBe(false);
    expect(beginPlaytestMatch({ opponent: "Empress Ruby" })).toBeTruthy();
  });

  it("allows a forced player slug with &p=", () => {
    openAs("?t=playtest&p=Adeetya!");
    expect(playtestCampaign()).toBe("playtest");
    expect(playtestTesterId()).toBe("playtest-adeetya");
  });
});

it.each([true, false])("isolates past deals by player and opponent with storage writable=%s", writable => {
  const local = memoryStore();
  if (!writable) local.setItem = () => { throw new Error("Quota exceeded"); };
  const player = "?t=history&p=" + (writable ? "first" : "blocked");
  openAs(player, {local});
  const ruby = "Empress Ruby";
  saveStoredRivalry(ruby, { ...loadStoredRivalry(ruby), playerBrokeDeals:2 });
  expect(loadStoredRivalry("Queen Marigold").playerBrokeDeals).toBe(0);
  openAs("?t=history&p=second", {local});
  expect(loadStoredRivalry(ruby).playerBrokeDeals).toBe(0);
  openAs(player, {local});
  expect(loadStoredRivalry(ruby).playerBrokeDeals).toBe(2);
});
