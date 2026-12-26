import { describe, expect, it } from "vitest";
import {
  actionBriefLabel,
  composeCauseEffect,
} from "../server/sovereign-brief";

describe("composeCauseEffect", () => {
  it("links because → aim → move from a validated brief", () => {
    const brief = composeCauseEffect({
      doctrine: "Victory is making every choice feel inevitable.",
      goal: "Cut their northern supply",
      reason: "Their outpost is thin",
      target: "H3",
      observations: ["You took Station S2.", "Ruby took Home H1."],
      action: "move_troops",
    });
    expect(brief.status).toBe("committed");
    expect(brief.because).toBe("You took Station S2.");
    expect(brief.aim).toBe("Cut their northern supply");
    expect(brief.move).toBe("MARCH");
    expect(brief.target).toBe("H3");
  });

  it("falls back to posture when no goal is set", () => {
    const brief = composeCauseEffect({
      doctrine: "Mercy costs more than fire.",
      reason: "She opens colder — last match still weighs on her.",
      observations: [],
    });
    expect(brief.status).toBe("forming");
    expect(brief.aim).toMatch(/colder/i);
    expect(brief.because).toBeUndefined();
    expect(brief.move).toBeUndefined();
  });

  it("labels known actions", () => {
    expect(actionBriefLabel("conjure")).toBe("CONJURE");
    expect(actionBriefLabel("wait")).toBe("HOLD");
  });
});
