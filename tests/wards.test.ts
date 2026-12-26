import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { advanceDiplomacyTurn, activeWards, readDiplomacyState } from "../server/diplomacy-engine";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";
import { forgetForged } from "../server/creature-forge";

// `endures` was validated, clamped, tested and read by nobody, which made a
// guard permanent — and a permanent guard is not a guard. Three troops left a
// castle and arrived at a home with no march, no travel time and nothing to
// intercept, which is strictly better than the movement the whole game is made
// of. These are about the clock that closes that.

const board = [
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
];
const diplomacy = { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };

beforeEach(() => { forgetReadings(); forgetForged(); });
afterEach(() => vi.unstubAllGlobals());

describe("a guard is on a clock", () => {
  const guard = async () => {
    const result = await runQueenTurn(
      { mode: "chat", message: "raise a fondant guardian from my castle to defend H1", monuments: board, diplomacy },
      undefined,
    );
    return result.body as {
      conjuring?: { effect: string; cost: number; power: number; at: string };
      diplomacy?: { wards?: { at: string; troops: number; endsAfterTurn: number }[] };
    };
  };

  it("starts one the moment the guard is raised", async () => {
    const answer = await guard();
    expect(answer.conjuring?.effect).toBe("guard");
    const wards = answer.diplomacy?.wards ?? [];
    expect(wards, "a guard was raised and nothing was put on a clock").toHaveLength(1);
    expect(wards[0].at).toBe("H1");
    expect(wards[0].troops).toBe(answer.conjuring?.power);
    expect(wards[0].endsAfterTurn).toBeGreaterThan(3);
  });

  it("does not start one for a strike, which is over the moment it lands", async () => {
    const result = await runQueenTurn(
      { mode: "chat", message: "raise a gumdrop golem from my castle against S7", monuments: board, diplomacy },
      undefined,
    );
    const answer = result.body as { diplomacy?: { wards?: unknown[] } };
    expect(answer.diplomacy?.wards ?? []).toHaveLength(0);
  });
});

describe("when the clock runs out", () => {
  const withWard = (endsAfterTurn: number) => ({
    ...diplomacy,
    wards: [{ at: "H1", troops: 3, endsAfterTurn, by: "player" }],
  });

  it("hands the troops back to nobody when its turns are spent", () => {
    const advance = advanceDiplomacyTurn(withWard(3));
    expect(advance.wardsLapsed).toHaveLength(1);
    expect(advance.wardsLapsed?.[0].troops).toBe(3);
    expect(advance.state.wards ?? []).toHaveLength(0);
  });

  it("leaves it standing while it still has turns", () => {
    const advance = advanceDiplomacyTurn(withWard(6));
    expect(advance.wardsLapsed ?? []).toHaveLength(0);
    expect(advance.state.wards).toHaveLength(1);
  });

  // The state crosses the wire every turn, so it is re-derived like everything
  // else here rather than believed.
  it("drops a ward that does not read rather than repairing it", () => {
    const state = readDiplomacyState({
      ...diplomacy,
      wards: [
        { at: "H1", troops: 3, endsAfterTurn: 5, by: "player" },
        { at: "", troops: 3, endsAfterTurn: 5 },
        { at: "H2", troops: 0, endsAfterTurn: 5 },
        { at: "H3", troops: 2 },
        "not a ward",
      ],
    });
    expect(state.wards).toHaveLength(1);
    expect(state.wards?.[0].at).toBe("H1");
  });

  it("survives a state that never heard of wards", () => {
    expect(readDiplomacyState(diplomacy).wards).toBeUndefined();
    expect(advanceDiplomacyTurn(diplomacy).wardsLapsed).toBeUndefined();
  });
});

// Found by playing it, not by testing it. Guarding the monument that pays for
// the guard nets zero troops immediately — and then the ward lapses and takes
// three away, so the player paid twice for nothing.
describe("a guard that pays for itself", () => {
  it("is refused by name rather than quietly costing twice", async () => {
    const result = await runQueenTurn(
      { mode: "chat", message: "raise a fondant guardian from my castle to defend my castle", monuments: board, diplomacy },
      undefined,
    );
    const answer = result.body as { reply: string; conjuring?: unknown; diplomacy?: { wards?: unknown[] } };
    expect(answer.conjuring).toBeUndefined();
    expect(answer.diplomacy?.wards ?? []).toHaveLength(0);
    expect(answer.reply).toContain("Raise it from somewhere else");
  });

  it("still allows one raised from elsewhere, which is the point of it", async () => {
    const result = await runQueenTurn(
      { mode: "chat", message: "raise a fondant guardian from my castle to defend H1", monuments: board, diplomacy },
      undefined,
    );
    expect((result.body as { conjuring?: unknown }).conjuring).toBeTruthy();
  });
});

describe("activeWards — readable without chat", () => {
  it("lists standing guards with turns left", () => {
    const standing = activeWards({
      turn: 4,
      deals: [],
      history: [],
      memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
      wards: [
        { at: "H1", troops: 3, endsAfterTurn: 5, by: "player" },
        { at: "S2", troops: 2, endsAfterTurn: 3, by: "ruby" },
      ],
    });
    expect(standing).toEqual([
      { at: "H1", troops: 3, by: "player", turnsLeft: 2 },
    ]);
  });

  it("is empty once every ward has lapsed", () => {
    expect(
      activeWards({
        turn: 6,
        deals: [],
        history: [],
        memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
        wards: [{ at: "H1", troops: 3, endsAfterTurn: 5, by: "player" }],
      }),
    ).toEqual([]);
  });
});
