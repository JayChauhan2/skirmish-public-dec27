import { describe, expect, it } from "vitest";
import {
  applyMoveBreaches,
  breachConfirmCopy,
  evaluateMoveBreach,
} from "../server/battle-breach";
import {
  interpretDiplomacy,
  negotiateDiplomacy,
} from "../server/diplomacy-engine";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";

const board: BattleState = {
  monuments: [
    { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
    { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
    { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
    { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
  ],
} as never;

const fresh = () => ({
  turn: 3,
  deals: [],
  history: [],
  memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
});

const say = (
  message: string,
  state: unknown = fresh(),
  cognition: unknown = initialRubyCognition(),
) => negotiateDiplomacy(board, message, state, cognition);

const sealTruce = () => {
  const offered = say("truce for 3 turns");
  const terms = offered.truceTerms;
  if (!terms) throw new Error(`no truce: ${offered.reply}`);
  return say(`__deal:${terms.dealId}:accept`, offered.state, offered.cognition);
};

const sealPledge = () => {
  const offered = say("I won't attack S7 for 3 turns");
  const terms = offered.territoryTerms;
  if (!terms) throw new Error(`no pledge: ${offered.reply}`);
  return say(`__deal:${terms.dealId}:accept`, offered.state, offered.cognition);
};

describe("evaluateMoveBreach", () => {
  it("does not ask when the move is friendly", () => {
    expect(
      evaluateMoveBreach({
        attacking: false,
        destinationName: "S7",
        diplomacy: sealTruce().state,
      }),
    ).toEqual({ needed: false, truceBroken: false });
  });

  it("flags a truce break on a hostile march", () => {
    const sealed = sealTruce();
    expect(
      evaluateMoveBreach({
        attacking: true,
        destinationName: "S7",
        diplomacy: sealed.state,
      }),
    ).toMatchObject({ needed: true, truceBroken: true });
  });

  it("flags a pledge break on the sworn monument", () => {
    const sealed = sealPledge();
    expect(
      evaluateMoveBreach({
        attacking: true,
        destinationName: "S7",
        diplomacy: sealed.state,
      }),
    ).toMatchObject({ needed: true, truceBroken: false, swornOff: "S7" });
  });

  it("does not flag a pledge on a different monument", () => {
    const sealed = sealPledge();
    expect(
      evaluateMoveBreach({
        attacking: true,
        destinationName: "H7",
        diplomacy: sealed.state,
      }).needed,
    ).toBe(false);
  });
});

describe("breachConfirmCopy", () => {
  it("prefers truce wording when both would apply", () => {
    expect(breachConfirmCopy(true, "S7", undefined, "Ruby")).toMatchObject({
      heading: "BREAK THE TRUCE?",
      keep: "KEEP TRUCE",
      breakLabel: "ATTACK ANYWAY",
    });
  });

  it("names the pledged monument when only a promise stands", () => {
    expect(breachConfirmCopy(false, "S7", undefined, "Ruby").warning).toContain("S7");
  });
});

describe("applyMoveBreaches", () => {
  it("breaks truce then pledge against the chained state", () => {
    // Hand-built active deals — same shape the map would see after both sealed.
    const state = {
      turn: 3,
      deals: [
        {
          id: "truce-1",
          proposedBy: "player" as const,
          clauses: [{ kind: "ceasefire" as const }],
          expiry: { endsAfterTurn: 5 },
          status: "active" as const,
          proposedOnTurn: 2,
        },
        {
          id: "pledge-1",
          proposedBy: "player" as const,
          clauses: [
            { kind: "spare" as const, from: "player" as const, monument: "S7" },
          ],
          expiry: { endsAfterTurn: 5 },
          status: "active" as const,
          proposedOnTurn: 2,
        },
      ],
      history: [],
      memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
    };
    expect(
      evaluateMoveBreach({
        attacking: true,
        destinationName: "S7",
        diplomacy: state,
      }),
    ).toMatchObject({ needed: true, truceBroken: true, swornOff: "S7" });

    const applied = applyMoveBreaches(state, initialRubyCognition(), {
      truceBroken: true,
      swornOff: "S7",
    });
    expect(applied.events.length).toBeGreaterThanOrEqual(2);
    expect(applied.state.memory.playerBrokeDeals).toBeGreaterThanOrEqual(2);
    expect(
      evaluateMoveBreach({
        attacking: true,
        destinationName: "S7",
        diplomacy: applied.state,
      }).needed,
    ).toBe(false);
  });

  it("is a no-op when nothing stands", () => {
    const before = initialRubyCognition();
    const applied = applyMoveBreaches(fresh(), before, {
      truceBroken: false,
    });
    expect(applied.events).toEqual([]);
    expect(applied.cognition).toEqual(before);
  });
});

describe("interpret sanity for fixtures", () => {
  it("still hears a short truce ask", () => {
    expect(interpretDiplomacy("truce for 3 turns", board)).toMatchObject({
      type: "truce",
    });
  });
});
