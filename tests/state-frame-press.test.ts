import { describe, expect, it } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { initialRubyCognition } from "../server/ruby-cognition";

describe("I1 state frame, press behavior", () => {
  it("biases Ruby toward player-held strongholds after a capture drought", async () => {
    const monuments = [
      {
        name: "Empress Ruby Palace",
        owner: "ruby" as const,
        troops: 20,
        kind: "castle",
        origin: "ruby" as const,
      },
      {
        name: "Ruby Outpost 1",
        owner: "ruby" as const,
        troops: 10,
        kind: "outpost",
        origin: "ruby" as const,
      },
      {
        name: "Your Castle",
        owner: "player" as const,
        troops: 20,
        kind: "castle",
        origin: "player" as const,
      },
      {
        name: "Outpost 1",
        owner: "player" as const,
        troops: 1,
        kind: "outpost",
        origin: "player" as const,
      },
      {
        name: "Outpost 2",
        owner: "player" as const,
        troops: 5,
        kind: "outpost",
        origin: "player" as const,
      },
    ];

    const diplomacy = {
      turn: 6,
      deals: [],
      history: [],
      memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
    };

    const recentEvents = [
      {
        revision: 1,
        turn: 1,
        kind: "owner",
        site: "Outpost 1",
        before: "ruby",
        after: "player",
      },
    ];

    const result = await runQueenTurn({
      mode: "turn",
      monuments,
      diplomacy,
      cognition: initialRubyCognition(),
      playerEvents: [],
      recentEvents,
      strongholdRoles: { "Outpost 2": "armoury" },
    });

    expect(result.status).toBe(200);
    const body = result.body as { action?: string; to?: string };
    expect(body.action).toBe("move_troops");
    expect(body.to).toBe("Outpost 2");
  });
});

