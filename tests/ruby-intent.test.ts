import { describe, expect, it } from "vitest";
import { actOnIntent, clarifyIntent, confidenceFloor, intentBriefing, readIntentReading } from "../server/ruby-intent";

const reading = (over: Record<string, unknown> = {}) =>
  readIntentReading({ kind: "truce", confidence: 0.9, ...over });

describe("reading what the player meant", () => {
  it("keeps a confident reading", () => {
    expect(readIntentReading({ kind: "truce", confidence: 0.9, duration: 3 }))
      .toMatchObject({ kind: "truce", confidence: 0.9, duration: 3 });
  });

  it("treats a missing confidence as none, not as certainty", () => {
    // A model that did not answer the question has not earned a binding reading.
    expect(readIntentReading({ kind: "truce" }).confidence).toBe(0);
    expect(actOnIntent(readIntentReading({ kind: "truce" }))).toBe(false);
  });

  it("treats an unreadable confidence the same way", () => {
    for (const bad of ["very", null, {}, NaN, undefined])
      expect(readIntentReading({ kind: "tribute", confidence: bad }).confidence).toBe(0);
  });

  it("holds confidence inside its range", () => {
    expect(readIntentReading({ kind: "truce", confidence: 40 }).confidence).toBe(1);
    expect(readIntentReading({ kind: "truce", confidence: -40 }).confidence).toBe(0);
  });

  it("refuses a category it does not recognise", () => {
    expect(readIntentReading({ kind: "alliance", confidence: 1 }).kind).toBe("unknown");
    expect(readIntentReading("not a reading").kind).toBe("unknown");
  });
});

describe("when she acts and when she asks", () => {
  it("acts on a clear message", () => {
    expect(actOnIntent(reading({ confidence: 0.95 }))).toBe(true);
  });

  it("asks rather than guessing when she is unsure", () => {
    // Guessing puts terms on the table the player never offered, which is harder
    // to undo than one more question.
    expect(actOnIntent(reading({ confidence: confidenceFloor - 0.01 }))).toBe(false);
  });

  it("never acts on an unknown reading, however sure the model claims to be", () => {
    expect(actOnIntent(reading({ kind: "unknown", confidence: 1 }))).toBe(false);
  });
});

describe("what she says when she half-followed them", () => {
  it("names the guess rather than only asking them to speak plainly", () => {
    expect(clarifyIntent(reading({ kind: "truce" }))).toMatch(/pause in the fighting/i);
    expect(clarifyIntent(reading({ kind: "tribute" }))).toMatch(/troops/i);
    expect(clarifyIntent(reading({ kind: "surrender" }))).toMatch(/yield/i);
  });

  it("refuses to take a hint for a surrender", () => {
    expect(clarifyIntent(reading({ kind: "surrender" }))).toMatch(/not take a hint/i);
  });

  it("still says something when it has no guess at all", () => {
    expect(clarifyIntent(reading({ kind: "unknown" }))).toMatch(/plain terms/i);
  });

  it("stays in character and never mentions confidence at her", () => {
    for (const kind of ["truce", "tribute", "surrender", "accept", "withdraw", "unknown"] as const)
      expect(clarifyIntent(reading({ kind }))).not.toMatch(/confidence|score|unsure|model/i);
  });
});

describe("what the model is asked", () => {
  const brief = () => intentBriefing("H1 (player, home), S2 (player, outpost)", "maybe we should stop for a bit?");

  it("asks for confidence and says why it matters", () => {
    expect(brief()).toMatch(/"confidence"/);
    expect(brief()).toMatch(/most important field/i);
  });

  it("gives it permission to be unsure", () => {
    // Without this a model asked for a category simply produces one.
    expect(brief()).toMatch(/no cost to admitting/i);
  });

  it("still carries the board and the message", () => {
    expect(brief()).toContain("H1 (player, home)");
    expect(brief()).toContain("maybe we should stop for a bit?");
  });
});
