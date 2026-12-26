import { describe, expect, it } from "vitest";
import { HOME_TROOP_CAP, OUTPOST_TROOP_CAP } from "../server/battle-production";
import { troopDressColor } from "../server/battle-army";
import { validateRubyBrainPlan } from "../server/ruby-brain";
import { decideRubyMove } from "../server/sovereign-engine";

describe("arrow attack and garrison rules", () => {
  it("enforces home max of 4 and outpost max of 6", () => {
    expect(HOME_TROOP_CAP).toBe(4);
    expect(OUTPOST_TROOP_CAP).toBe(6);
  });

  it("colors Queen archers vibrant orange", () => {
    const rubyArcherColor = troopDressColor("archer", "ruby");
    const playerArcherColor = troopDressColor("archer", "player");
    expect(rubyArcherColor).toBe(0xff7a18);
    expect(rubyArcherColor).not.toBe(playerArcherColor);
  });

  it("validates arrow_attack agent action in Ruby's brain plan", () => {
    const battleState = {
      monuments: [
        {
          name: "R-A",
          id: "R-A",
          owner: "ruby" as const,
          troops: 4,
          kind: "home",
          hasArchers: true,
          troopKind: "archer",
        },
        {
          name: "P-A",
          id: "P-A",
          owner: "player" as const,
          troops: 3,
          kind: "outpost",
        },
      ],
    };

    const validPlan = validateRubyBrainPlan(
      battleState,
      {
        action: "arrow_attack",
        from: "R-A",
        to: "P-A",
        amount: 4,
      },
      false,
    );

    expect(validPlan).toBeDefined();
    expect(validPlan?.action).toBe("arrow_attack");
    expect(validPlan?.from).toBe("R-A");
    expect(validPlan?.to).toBe("P-A");
    expect(validPlan?.amount).toBe(4);
  });

  it("decides arrow attack in sovereign engine when archers can eliminate enemy garrison", () => {
    const battleState = {
      monuments: [
        {
          name: "R-H1",
          id: "R-H1",
          owner: "ruby" as const,
          troops: 4,
          kind: "home",
          hasArchers: true,
          troopKind: "archer",
        },
        {
          name: "P-O1",
          displayName: "M",
          id: "P-O1",
          owner: "player" as const,
          troops: 3,
          kind: "outpost",
        },
      ],
    };

    const decision = decideRubyMove(battleState, false);
    expect(decision).toBeDefined();
    expect(decision.action).toBe("arrow_attack");
    expect(decision.from).toBe("R-H1");
    expect(decision.to).toBe("P-O1");
    expect(decision.amount).toBe(4);
    expect(decision.reason).toContain("Outpost M");
  });
});
