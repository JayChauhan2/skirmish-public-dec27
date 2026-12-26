import { describe, expect, it, beforeEach } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";
import { forgetForged } from "../server/creature-forge";

const board = [
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
];
const diplomacy = {
  turn: 3,
  deals: [],
  history: [],
  memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
};

beforeEach(() => {
  forgetReadings();
  forgetForged();
});

describe("a raise spends the turn", () => {
  it("ends the turn when the board can pay for it", async () => {
    const result = await runQueenTurn(
      { mode: "chat", message: "raise a gumdrop golem from my castle against S7", monuments: board, diplomacy },
      undefined,
    );
    const body = result.body as { endsTurn?: boolean; conjuring?: unknown };
    expect(body.conjuring).toBeTruthy();
    expect(body.endsTurn).toBe(true);
  });

  it("leaves the turn alone when the board refuses the raise", async () => {
    const empty = [
      { name: "Your Castle", owner: "player", troops: 1, kind: "castle" },
      { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
    ];
    const result = await runQueenTurn(
      { mode: "chat", message: "raise a gumdrop golem from my castle against S7", monuments: empty, diplomacy },
      undefined,
    );
    const body = result.body as { endsTurn?: boolean; conjuring?: unknown };
    expect(body.conjuring).toBeUndefined();
    expect(body.endsTurn).toBeUndefined();
  });

  it("does not end the turn for ordinary chat", async () => {
    const result = await runQueenTurn(
      { mode: "chat", message: "How goes the war?", monuments: board, diplomacy },
      undefined,
    );
    expect((result.body as { endsTurn?: boolean }).endsTurn).toBeUndefined();
  });
});
