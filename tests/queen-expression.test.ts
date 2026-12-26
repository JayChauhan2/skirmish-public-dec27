import { describe, expect, it } from "vitest";
import { initialRubyCognition } from "../server/ruby-cognition";
import { queenExpression } from "../server/queen-expression";

describe("queenExpression", () => {
  const idle = {
    cognition: initialRubyCognition(),
    isTakingTurn: false,
    isConsideringPlayer: false,
    isAwaitingPlayerAnswer: false,
  };

  it("observes when no game state calls for a stronger expression", () => {
    expect(queenExpression(idle)).toBe("OBSERVING");
  });

  it("uses deterministic priority for pressure, anger, and active decisions", () => {
    expect(queenExpression({ ...idle, isTakingTurn: true })).toBe("CALCULATING");
    expect(queenExpression({ ...idle, isConsideringPlayer: true })).toBe("JUDGING");
    expect(queenExpression({ ...idle, isTakingTurn: true, cognition: { ...idle.cognition, grievance: 0.35 } })).toBe("FURIOUS");
    expect(queenExpression({ ...idle, isConsideringPlayer: true, cognition: { ...idle.cognition, desperation: 0.45 } })).toBe("DESPERATE");
  });

  it("shows hunting only when Ruby has both confidence and momentum", () => {
    expect(queenExpression({ ...idle, cognition: { ...idle.cognition, confidence: 0.3, momentum: 0.15 } })).toBe("HUNTING");
  });
});
