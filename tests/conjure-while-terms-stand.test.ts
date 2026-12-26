import { describe, expect, it } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";
import { forgetForged } from "../server/creature-forge";

// Her terms pause the field. Found by playing: she opened with a tribute
// demand, the game sat on "Ruby awaits your decision" with end turn disabled —
// and a raise still went through. Worse than inconsistent, because a raise is
// meant to spend the turn and the turn cannot be handed over while she waits,
// so the spend was dropped. A free creature every time she opened terms.

const board = [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "S1", id: "S1", owner: "player", troops: 3, kind: "outpost" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
];
const quiet = { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };
// A demand of hers, standing and unanswered.
const herTermsStanding = {
  ...quiet,
  deals: [{
    id: "deal-3-1",
    proposedBy: "ruby",
    clauses: [
      { kind: "tribute", from: "player", troops: 2, source: "Your Castle", perTurn: true, to: "Empress Ruby Palace" },
      { kind: "spare", from: "ruby", monument: "S1" },
    ],
    expiry: { endsAfterTurn: 5 },
    status: "proposed",
    proposedOnTurn: 3,
  }],
};

const raise = async (diplomacy: unknown) => {
  forgetReadings();
  forgetForged();
  const result = await runQueenTurn({
    mode: "chat",
    message: "raise a dragon from my castle against S7",
    monuments: board,
    diplomacy,
  });
  return result.body as { reply: string; conjuring?: unknown; endsTurn?: boolean };
};

describe("raising while her terms are on the table", () => {
  it("is refused, and says why", async () => {
    const answer = await raise(herTermsStanding);
    expect(answer.conjuring, "a creature rose while she was waiting").toBeUndefined();
    expect(answer.reply).toMatch(/Accept or reject my offer/i);
  });

  // The part that made it an exploit rather than a quirk.
  it("never spends the turn it could not hand over", async () => {
    expect((await raise(herTermsStanding)).endsTurn).toBeFalsy();
  });

  it("still raises when nothing of hers is waiting", async () => {
    const answer = await raise(quiet);
    expect(answer.conjuring, "a raise on a quiet board was refused").toBeTruthy();
    expect(answer.endsTurn).toBe(true);
  });

  // A deal the player is owed an answer on is hers to resolve, not a pause she
  // imposed — only her standing offer holds the field.
  it("is unaffected by a deal already settled", async () => {
    const settled = {
      ...quiet,
      deals: [{ ...herTermsStanding.deals[0], status: "active" }],
    };
    expect((await raise(settled)).conjuring).toBeTruthy();
  });
});
