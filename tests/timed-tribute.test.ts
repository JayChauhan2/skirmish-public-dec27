import { describe, expect, it } from "vitest";
import {
  advanceDiplomacyTurn,
  activeStandingTributes,
  activeProtectedMonuments,
  clauseTiming,
  interpretDiplomacy,
  missedTribute,
  negotiateDiplomacy,
  proposeRubyDealFromBrain,
} from "../server/diplomacy-engine";
import { validateRubyBrainPlan } from "../server/ruby-brain";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";

const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 12, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 6, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
] } as never;
const fresh = () => ({ turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } });
const say = (message: string, state: unknown = fresh(), cognition: unknown = initialRubyCognition()) =>
  negotiateDiplomacy(board, message, state, cognition);

const standing = (message = "I'll pay 2 troops a turn from H1 for 3 turns if you spare H2") => {
  const offered = say(message);
  const terms = offered.tributeTerms;
  if (!terms) throw new Error(`no terms: ${offered.reply}`);
  return { terms, ...say(`__deal:${terms.dealId}:accept`, offered.state, offered.cognition) };
};

describe("hearing a rate rather than a sum", () => {
  const rates = [
    "I'll pay 2 troops a turn from H1 for 3 turns if you spare H2",
    "I'll pay 2 troops per turn from H1 for 3 turns if you spare H2",
    "I'll pay 2 troops each turn from H1 for 3 turns if you spare H2",
    "I'll pay 2 troops every turn from H1 for 3 turns if you spare H2",
  ];

  it("reads every one as a standing debt", () => {
    for (const message of rates)
      expect(interpretDiplomacy(message, board)).toMatchObject({ type: "tribute", perTurn: true });
  });

  it("still reads a one-off payment as one payment", () => {
    // The difference between these two sentences is one article.
    expect(interpretDiplomacy("I'll pay 6 troops from H1 for 3 turns if you spare H2", board))
      .not.toHaveProperty("perTurn");
  });

  it("does not mistake a one-turn term for a rate", () => {
    // "for a turn" is how long the deal runs. "a turn" on its own is how often
    // it is paid, and the only thing separating them is the word before.
    expect(interpretDiplomacy("I'll pay 6 troops from H1 for a turn if you spare H2", board))
      .not.toHaveProperty("perTurn");
  });
});

describe("what a standing tribute is", () => {
  it("binds every turn, where a single payment resolves once", () => {
    expect(clauseTiming({ kind: "tribute", from: "player", troops: 2, perTurn: true })).toBe("ongoing");
    expect(clauseTiming({ kind: "tribute", from: "player", troops: 2 })).toBe("immediate");
    expect(clauseTiming("tribute")).toBe("immediate");
  });

  it("charges the same total as paying it all at once, only spread out", () => {
    const once = say("I'll pay 6 troops from H1 for 3 turns if you spare H2").tributeTerms!;
    const spread = standing().terms;
    expect(spread.perTurn).toBe(true);
    expect(spread.troops * spread.duration).toBeGreaterThanOrEqual(once.troops);
    expect(spread.troops).toBeLessThan(once.troops * spread.duration);
  });

  it("pays its first installment the moment it is sealed", () => {
    const sealed = standing();
    expect(sealed.tributeTransfer).toMatchObject({
      from: "H1", to: "Empress Ruby Palace", troops: sealed.terms.troops,
    });
  });

  it("names a seat to be paid into, so a turn can advance without the board", () => {
    const deal = standing().state.deals[0];
    expect(deal.clauses[0]).toMatchObject({ kind: "tribute", perTurn: true, to: "Empress Ruby Palace" });
  });

  it("refuses a rate the source cannot sustain", () => {
    // H2 holds 6, and a garrison must remain.
    expect(say("I'll pay 9 troops a turn from H2 for 3 turns if you spare H1").tributeTerms).toBeUndefined();
  });
});

describe("the installments that follow", () => {
  it("falls due again on every turn the terms stand", () => {
    const sealed = standing();
    const two = advanceDiplomacyTurn(sealed.state, sealed.cognition);
    expect(two.tributeDue).toEqual([
      { from: "H1", to: "Empress Ruby Palace", troops: sealed.terms.troops, dealId: sealed.state.deals[0].id },
    ]);
    const three = advanceDiplomacyTurn(two.state, two.cognition);
    expect(three.tributeDue).toHaveLength(1);
  });

  it("stops the turn the terms lapse, rather than one turn past them", () => {
    // Sealed on turn 3 for 3 turns: paid on 3, 4 and 5, and nothing on 6.
    let advance: ReturnType<typeof advanceDiplomacyTurn> = { ...standing(), events: [] };
    const paid: number[] = [];
    for (let step = 0; step < 4; step++) {
      advance = advanceDiplomacyTurn(advance.state, advance.cognition);
      paid.push(advance.tributeDue?.length ?? 0);
    }
    expect(paid).toEqual([1, 1, 0, 0]);
  });

  it("owes nothing on a truce, which was never a debt", () => {
    const truce = say("I propose a truce for 2 turns");
    const sealed = say(`__deal:${truce.truceTerms!.dealId}:accept`, truce.state, truce.cognition);
    expect(advanceDiplomacyTurn(sealed.state, sealed.cognition).tributeDue).toBeUndefined();
  });
});

describe("when an installment does not arrive", () => {
  it("counts as a broken word when the ground was still theirs to pay from", () => {
    const sealed = standing();
    const missed = missedTribute(sealed.state, sealed.state.deals[0].id, true, sealed.cognition);
    expect(missed.cognition.trustCeiling).toBeLessThan(sealed.cognition.trustCeiling);
    expect(missed.state.memory.playerBrokeDeals).toBe(1);
    expect(missed.events[0]).toMatchObject({ type: "breached" });
  });

  it("costs nothing when she took the ground it was owed from", () => {
    // Charging for this would mean charging the player for her own conquest.
    const sealed = standing();
    const lost = missedTribute(sealed.state, sealed.state.deals[0].id, false, sealed.cognition);
    expect(lost.cognition.trustCeiling).toBe(sealed.cognition.trustCeiling);
    expect(lost.state.memory.playerBrokeDeals).toBe(0);
    expect(lost.events[0]).toMatchObject({ type: "expired" });
  });

  it("ends the terms either way, so nothing falls due after it", () => {
    const sealed = standing();
    for (const held of [true, false]) {
      const missed = missedTribute(sealed.state, sealed.state.deals[0].id, held, sealed.cognition);
      expect(advanceDiplomacyTurn(missed.state, missed.cognition).tributeDue).toBeUndefined();
    }
  });

  it("does nothing to a deal that owes nothing", () => {
    const once = say("I'll pay 6 troops from H1 for 3 turns if you spare H2");
    const sealed = say(`__deal:${once.tributeTerms!.dealId}:accept`, once.state, once.cognition);
    expect(missedTribute(sealed.state, sealed.state.deals[0].id, true, sealed.cognition).events).toEqual([]);
  });
});

describe("what a small home can bear", () => {
  // The point of paying by the turn is that a garrison never has to survive the
  // whole term at once. Judging the plan against the lump sum refuses every
  // player it exists for.
  const thin: BattleState = { monuments: [
    { name: "Empress Ruby Palace", owner: "ruby", troops: 20, kind: "castle" },
    { name: "Your Castle", owner: "player", troops: 4, kind: "castle" },
    { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
    { name: "H2", id: "H2", owner: "player", troops: 3, kind: "home" },
  ] } as never;
  const askThin = (message: string) =>
    negotiateDiplomacy(thin, message, fresh(), initialRubyCognition());

  it("takes by the turn what it would refuse in one payment", () => {
    const lump = askThin("I'll pay 6 troops from H1 for 3 turns if you spare H2");
    expect(lump.tributeTerms).toBeUndefined();
    const spread = askThin("I'll pay 2 troops a turn from H1 for 3 turns if you spare H2");
    expect(spread.tributeTerms).toMatchObject({ perTurn: true });
  });

  it("still refuses a rate the garrison cannot survive", () => {
    const answer = askThin("I'll pay 4 troops a turn from H1 for 3 turns if you spare H2");
    expect(answer.tributeTerms).toBeUndefined();
    // Refused by name, never in silence.
    expect(answer.reply).toContain("H1");
  });

  it("never refuses a rate without saying which side of it failed", () => {
    for (const message of [
      "I'll pay 4 troops a turn from H1 for 3 turns if you spare H2",
      "I'll pay 6 troops from H1 for 3 turns if you spare H2",
    ]) {
      const answer = askThin(message);
      expect(answer.reply.length).toBeGreaterThan(20);
      expect(answer.reply).toMatch(/H1|garrison/);
    }
  });
});

describe("what the record says ended", () => {
  const summaryOf = (advance: { events: { type: string; summary: string }[] }) =>
    advance.events.find(event => event.type === "expired")?.summary;

  it("does not announce a truce nobody struck", () => {
    let advance: ReturnType<typeof advanceDiplomacyTurn> = { ...standing(), events: [] };
    let ending: string | undefined;
    for (let step = 0; step < 4 && !ending; step++) {
      advance = advanceDiplomacyTurn(advance.state, advance.cognition);
      ending = summaryOf(advance);
    }
    expect(ending).toBe("TRIBUTE PAID IN FULL — THE TERMS ARE DISCHARGED");
  });

  it("still calls a truce a truce", () => {
    const truce = say("I propose a truce for 1 turn");
    const sealed = say(`__deal:${truce.truceTerms!.dealId}:accept`, truce.state, truce.cognition);
    let advance: ReturnType<typeof advanceDiplomacyTurn> = { ...sealed, events: [] };
    let ending: string | undefined;
    for (let step = 0; step < 3 && !ending; step++) {
      advance = advanceDiplomacyTurn(advance.state, advance.cognition);
      ending = summaryOf(advance);
    }
    expect(ending).toBe("TRUCE OVER — HOSTILITIES RESUME");
  });
});

describe("her side of it", () => {
  const demand = (act: Record<string, unknown>) =>
    proposeRubyDealFromBrain(board, fresh(), initialRubyCognition(), act);

  it("builds the rate she named rather than collapsing it into one payment", () => {
    const named = demand({ act: "demand_tribute", source: "H1", protect: "H2", troops: 2, duration: 3, perTurn: true, line: "Two a turn, and H2 keeps its walls." });
    expect(named?.tributeTerms).toMatchObject({ perTurn: true, troops: 2, duration: 3 });
    expect(named?.state.deals[0].clauses[0]).toMatchObject({ perTurn: true, to: "Empress Ruby Palace" });
  });

  it("leaves a demand she did not mark as a rate alone", () => {
    const once = demand({ act: "demand_tribute", source: "H1", protect: "H2", troops: 2, duration: 3, line: "Two troops, now." });
    expect(once?.tributeTerms?.perTurn).toBeUndefined();
    expect(once?.state.deals[0].clauses[0]).not.toHaveProperty("perTurn");
  });

  it("states the complete terms even if the proposed line leaves out the duration", () => {
    const named = demand({ act: "demand_tribute", source: "H1", protect: "H2", troops: 2, duration: 3, perTurn: true, line: "Two a turn, and H2 keeps its walls." });
    expect(named?.reply).toContain("2 troops every turn for 3 turns");
    expect(named?.reply).toContain("I will not attack H2");
  });

  it("falls back to wording that says it is a rate", () => {
    const named = demand({ act: "demand_tribute", source: "H1", protect: "H2", troops: 2, duration: 3, perTurn: true });
    expect(named?.reply).toContain("every turn");
  });

  it("does not take a rate from a payload that merely mentions one", () => {
    // `perTurn` is only ever the literal true, so a truthy string cannot smuggle
    // a standing debt through the reader.
    const forged = demand({ act: "demand_tribute", source: "H1", protect: "H2", troops: 2, duration: 3, perTurn: "yes" });
    expect(forged?.tributeTerms?.perTurn).toBeUndefined();
  });
});

describe("activeStandingTributes — readable without chat", () => {
  it("lists the rate and turns left while the debt stands", () => {
    const sealed = standing();
    const taxes = activeStandingTributes(sealed.state);
    expect(taxes).toHaveLength(1);
    expect(taxes[0]).toMatchObject({
      source: "H1",
      troops: 2,
      protect: "H2",
      turnsLeft: expect.any(Number),
    });
    expect(taxes[0]!.turnsLeft).toBeGreaterThan(0);
  });

  it("is empty after a default breaches the terms", () => {
    const sealed = standing();
    const missed = missedTribute(sealed.state, sealed.terms.dealId, true, sealed.cognition);
    expect(activeStandingTributes(missed.state)).toEqual([]);
    expect(missed.events.at(-1)?.summary).toMatch(/DEFAULTED/i);
  });
});

it("blocks both marches and volleys for exactly three protected turns", () => {
  let { state, cognition } = standing();
  for (let turn = 1; turn <= 4; turn++) {
    const battle = {
      ...board,
      protectedFromRuby: activeProtectedMonuments(state),
      monuments: board.monuments!.map(site => site.name === "S7"
        ? { ...site, roster: ["archer", "pikeman", "pikeman", "pikeman"] }
        : site),
    };
    for (const action of ["move_troops", "arrow_attack"] as const) {
      const order = validateRubyBrainPlan(battle, { action, from: "S7", to: "H2", amount: 1 }, false);
      expect(Boolean(order), action + " on turn " + turn).toBe(turn === 4);
    }
    ({ state, cognition } = advanceDiplomacyTurn(state, cognition));
  }
});
