import { beforeEach, describe, expect, it } from "vitest";
import { cachedReading, deflection, forgetReadings, gateMessage, linesLeft, linesPerMatch, looksLikeSpeech, normalizeMessage, readChatBudget, readVoiceBudget, rememberReading, spendChatBudget, spendVoice } from "../server/ruby-gate";

describe("normalizeMessage", () => {
  it("folds case, punctuation and spacing to one form", () => {
    expect(normalizeMessage("  TRUCE,  for   3 turns!! ")).toBe("truce for 3 turns");
  });

  it("keeps apostrophes, digits and monument ids", () => {
    expect(normalizeMessage("I'll spare H3 and S2")).toBe("i'll spare h3 and s2");
  });

  it("gives the same form for messages that differ only in noise", () => {
    expect(normalizeMessage("Truce?!")).toBe(normalizeMessage("  truce  "));
  });

  it("survives being handed something that is not a string", () => {
    for (const raw of [null, undefined, 42, {}]) expect(typeof normalizeMessage(raw)).toBe("string");
  });
});

describe("looksLikeSpeech", () => {
  it("accepts the things players actually type", () => {
    for (const message of [
      "truce for 3 turns",
      "i offer 4 troops from s2 if you spare h3",
      "no deal",
      "why would i give you anything",
      "i surrender",
    ]) expect(looksLikeSpeech(normalizeMessage(message))).toBe(true);
  });

  it("rejects keyboard noise", () => {
    for (const message of ["asdkjh qwlekj zxcmnb", "aaaa bbbb cccc dddd", "xkcd qqq zzz vvv"])
      expect(looksLikeSpeech(normalizeMessage(message))).toBe(false);
  });

  it("lets one or two words through rather than judging on too little", () => {
    // "burn it" is high-entropy and perfectly meaningful; short input is the case
    // where cleverness misfires, so it goes to the reader instead.
    expect(looksLikeSpeech(normalizeMessage("burn it"))).toBe(true);
    expect(looksLikeSpeech(normalizeMessage("zzz"))).toBe(true);
  });
});

describe("gateMessage", () => {
  it("passes ordinary diplomacy", () => {
    expect(gateMessage("Truce for 2 turns.").status).toBe("pass");
  });

  it("rejects nothing at all", () => {
    expect(gateMessage("   ")).toMatchObject({ status: "reject", reason: "empty" });
  });

  it("rejects a message far past the limit", () => {
    expect(gateMessage("truce ".repeat(80))).toMatchObject({ status: "reject", reason: "too long" });
  });

  it("rejects gibberish before it can cost an upstream call", () => {
    expect(gateMessage("kjhsdf lkjwer mnbvcx")).toMatchObject({ status: "reject", reason: "gibberish" });
  });

  it("never rejects a message the deterministic reader already understood", () => {
    // That reader knows monument names this word list does not, and it is exact
    // when it matches, so its judgement outranks the heuristic.
    expect(gateMessage("qx7 zzt vvk", true).status).toBe("pass");
  });

  it("hands back the normalized form either way", () => {
    expect(gateMessage("  TRUCE!  ").normalized).toBe("truce");
    expect(gateMessage("kjhsdf lkjwer mnbvcx").normalized).toBe("kjhsdf lkjwer mnbvcx");
  });
});

describe("deflection", () => {
  it("answers in character rather than showing an error", () => {
    for (const reason of ["empty", "gibberish", "too long"] as const) {
      expect(deflection(reason)).toMatch(/[a-z]/i);
      expect(deflection(reason)).not.toMatch(/error|invalid|rejected/i);
    }
  });
});

describe("the reading cache", () => {
  beforeEach(forgetReadings);

  it("returns a phrasing already resolved instead of resolving it again", () => {
    rememberReading("can we stop fighting", "truce for 2 turns");
    expect(cachedReading("can we stop fighting")).toBe("truce for 2 turns");
  });

  it("knows nothing about a phrasing it has not seen", () => {
    expect(cachedReading("can we stop fighting")).toBeUndefined();
  });

  it("forgets the least recently used once it is full", () => {
    for (let index = 0; index < 64; index++) rememberReading(`message ${index}`, `reading ${index}`);
    rememberReading("one more", "newest");
    expect(cachedReading("message 0")).toBeUndefined();
    expect(cachedReading("one more")).toBe("newest");
    expect(cachedReading("message 63")).toBe("reading 63");
  });

  it("keeps an entry alive by using it", () => {
    for (let index = 0; index < 64; index++) rememberReading(`message ${index}`, `reading ${index}`);
    cachedReading("message 0");
    rememberReading("one more", "newest");
    expect(cachedReading("message 0")).toBe("reading 0");
    expect(cachedReading("message 1")).toBeUndefined();
  });
});

describe("the per-turn chat budget", () => {
  it("allows a handful of messages in one turn", () => {
    let budget: unknown = undefined;
    for (let message = 1; message <= 5; message++) {
      const spent = spendChatBudget(budget, 4);
      expect(spent.allowed).toBe(true);
      budget = spent.budget;
    }
    expect(spendChatBudget(budget, 4).allowed).toBe(false);
  });

  it("gives a fresh allowance on the next turn", () => {
    let budget: unknown = { turn: 4, used: 5 };
    expect(spendChatBudget(budget, 4).allowed).toBe(false);
    expect(spendChatBudget(budget, 5).allowed).toBe(true);
  });

  it("counts from nothing when it has never been spent", () => {
    expect(spendChatBudget(undefined, 1)).toEqual({ allowed: true, budget: { turn: 1, used: 1 } });
  });

  it("repairs a budget it cannot trust", () => {
    expect(readChatBudget({ turn: -3, used: "lots" })).toEqual({ turn: 1, used: 0 });
  });

  it("does not spend the allowance when it refuses", () => {
    expect(spendChatBudget({ turn: 2, used: 5 }, 2).budget.used).toBe(5);
  });

  it("uses no clock, so a replay spends the same budget", () => {
    // A wall-clock bucket would make the same input log diverge depending on how
    // fast it was fed, which is the one thing the ledger exists to rule out.
    expect(spendChatBudget({ turn: 3, used: 2 }, 3)).toEqual(spendChatBudget({ turn: 3, used: 2 }, 3));
  });

  it("has a line for a player who will not stop talking", () => {
    expect(deflection("too many")).toMatch(/enough this turn/i);
  });
});

describe("the spoken-line allowance", () => {
  const spendAll = (rounds: number) => {
    let budget: unknown = undefined;
    const allowed: boolean[] = [];
    for (let round = 0; round < rounds; round++) {
      const spent = spendVoice(budget);
      allowed.push(spent.allowed);
      budget = spent.budget;
    }
    return { allowed, budget };
  };

  it("lets her speak a bounded number of times in a match", () => {
    const { allowed } = spendAll(linesPerMatch + 4);
    expect(allowed.filter(Boolean)).toHaveLength(linesPerMatch);
    expect(allowed.slice(linesPerMatch).every(turn => turn === false)).toBe(true);
  });

  it("counts down as she spends it", () => {
    expect(linesLeft(undefined)).toBe(linesPerMatch);
    expect(linesLeft(spendVoice(undefined).budget)).toBe(linesPerMatch - 1);
    expect(linesLeft(spendAll(linesPerMatch + 3).budget)).toBe(0);
  });

  it("does not spend a line on a turn she says nothing", () => {
    // Silence is the absence of a call to spendVoice at all, so what she carries
    // out of a quiet turn must be exactly what she carried into it.
    const budget = spendVoice(undefined).budget;
    expect(readVoiceBudget(budget)).toEqual(budget);
  });

  it("cannot be refilled by a tampered payload", () => {
    for (const forged of [{ spent: -20 }, { spent: "0" }, { spent: NaN }, {}, null])
      expect(readVoiceBudget(forged).spent).toBe(0);
    expect(spendVoice({ spent: linesPerMatch }).allowed).toBe(false);
  });

  it("is a count rather than a clock, so a replay spends it identically", () => {
    expect(spendVoice({ spent: 3 })).toEqual(spendVoice({ spent: 3 }));
  });
});
