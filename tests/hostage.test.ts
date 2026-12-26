import { describe, expect, it } from "vitest";
import {
  advanceDiplomacyTurn,
  breachCeasefire,
  clauseTiming,
  interpretDiplomacy,
  negotiateDiplomacy,
} from "../server/diplomacy-engine";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";

// Castles carry no `id`, as the map builds them.
//
// The player is ahead here on purpose. Whether she grants a pause at all is her
// judgement and not what these tests are about — on a board where she is
// winning she refuses outright, and there is nothing to hold against a deal
// that was never struck.
const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 6, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 14, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 12, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 2, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 2, kind: "outpost" },
] } as never;
const fresh = () => ({ turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } });
const say = (message: string, state: unknown = fresh(), cognition: unknown = initialRubyCognition()) =>
  negotiateDiplomacy(board, message, state, cognition);

const pledged = (message = "truce for 2 turns and you can hold 3 troops from H1 as collateral") => {
  const offered = say(message);
  const terms = offered.truceTerms;
  if (!terms) throw new Error(`no terms: ${offered.reply}`);
  return { terms, ...say(`__deal:${terms.dealId}:accept`, offered.state, offered.cognition) };
};

describe("hearing an offer of collateral", () => {
  const same = [
    "truce for 2 turns and you can hold 3 troops from H1 as collateral",
    "I offer 3 troops from H1 as a hostage for a 2 turn truce",
    "stop attacking for 2 turns, hold 3 troops from H1 as surety",
    "ceasefire for 2 turns, keep 3 troops from H1 until it ends",
  ];

  it("reads every one as a truce with something held against it", () => {
    for (const message of same)
      expect(interpretDiplomacy(message, board)).toMatchObject({
        type: "truce", collateral: 3, collateralSource: "H1",
      });
  });

  it("does not read a plain truce as carrying collateral", () => {
    expect(interpretDiplomacy("truce for 2 turns", board)).not.toHaveProperty("collateral");
  });

  it("still reads a payment as a payment", () => {
    // The tribute branch would otherwise take these troops and keep them.
    expect(interpretDiplomacy("I offer 3 troops from H1 if you protect H2 for 2 turns", board))
      .toMatchObject({ type: "tribute", troops: 3 });
  });
});

describe("what she will hold", () => {
  it("refuses ground that is not the player's, by name", () => {
    const answer = say("truce for 2 turns, hold 3 troops from S7 as collateral");
    expect(answer.truceTerms?.collateral).toBeUndefined();
    expect(answer.reply).toMatch(/I control S7.*Choose one of your sites/i);
  });

  it("refuses a garrison that cannot spare them, and says which", () => {
    const answer = say("truce for 2 turns, hold 3 troops from H2 as collateral");
    expect(answer.truceTerms?.collateral).toBeUndefined();
    expect(answer.reply).toContain("H2");
  });

  it("never silently downgrades the offer to a truce without it", () => {
    // The player offered something; they are owed an answer about the thing
    // they offered, not a different deal wearing the same name.
    for (const message of [
      "truce for 2 turns, hold 3 troops from S7 as collateral",
      "truce for 2 turns, hold 3 troops from H2 as collateral",
    ])
      expect(say(message).truceTerms).toBeUndefined();
  });

  it("puts it on the terms card so it is not sent unannounced", () => {
    expect(pledged().terms).toMatchObject({ collateral: 3, collateralSource: "H1" });
  });
});

describe("the troops themselves", () => {
  it("is held for the life of the deal, not spent on acceptance", () => {
    expect(clauseTiming({ kind: "hostage", from: "player", troops: 3 })).toBe("ongoing");
  });

  it("marches to her the moment it is sealed", () => {
    expect(pledged().tributeTransfer).toMatchObject({ from: "H1", to: "Empress Ruby Palace", troops: 3 });
  });

  it("marches home when the terms run their course", () => {
    const sealed = pledged();
    let advance = advanceDiplomacyTurn(sealed.state, sealed.cognition);
    let home = advance.hostagesReturned;
    for (let step = 0; step < 3 && !home; step++) {
      advance = advanceDiplomacyTurn(advance.state, advance.cognition);
      home = advance.hostagesReturned;
    }
    expect(home).toEqual([{ from: "Empress Ruby Palace", to: "H1", troops: 3, dealId: sealed.state.deals[0].id }]);
  });

  it("comes home once, not every turn after", () => {
    const sealed = pledged();
    let advance = advanceDiplomacyTurn(sealed.state, sealed.cognition);
    const returns: number[] = [];
    for (let step = 0; step < 4; step++) {
      returns.push(advance.hostagesReturned?.length ?? 0);
      advance = advanceDiplomacyTurn(advance.state, advance.cognition);
    }
    expect(returns.reduce((sum, n) => sum + n, 0)).toBe(1);
  });

  it("is forfeit when the truce is broken, and the record says so", () => {
    const sealed = pledged();
    const broken = breachCeasefire(sealed.state, sealed.cognition);
    expect(broken.events[0].summary).toContain("forfeit");
    expect(broken.events[0].summary).toContain("3");
    // Nothing marches: they were hers from the moment it was sealed.
    expect(broken).not.toHaveProperty("hostagesReturned");
  });

  it("does not come home after it has been forfeit", () => {
    const sealed = pledged();
    const broken = breachCeasefire(sealed.state, sealed.cognition);
    let advance = advanceDiplomacyTurn(broken.state, broken.cognition);
    for (let step = 0; step < 3; step++) {
      expect(advance.hostagesReturned).toBeUndefined();
      advance = advanceDiplomacyTurn(advance.state, advance.cognition);
    }
  });

  it("leaves a plain truce with nothing to return", () => {
    const offered = say("truce for 2 turns");
    const sealed = say(`__deal:${offered.truceTerms!.dealId}:accept`, offered.state, offered.cognition);
    let advance = advanceDiplomacyTurn(sealed.state, sealed.cognition);
    for (let step = 0; step < 3; step++) {
      expect(advance.hostagesReturned).toBeUndefined();
      advance = advanceDiplomacyTurn(advance.state, advance.cognition);
    }
  });
});

describe("her side of it: security she asks for herself", () => {
  // Collateral exists for the player she does not believe, so the half that
  // matters most is her being able to demand it rather than only accept it.
  const asked = (verdict: Record<string, unknown>) =>
    negotiateDiplomacy(board, "truce for 2 turns", fresh(), initialRubyCognition(), verdict);

  it("reads troops on a truce verdict as security, not payment", () => {
    const answer = asked({ verdict: "accept", troops: 3 });
    expect(answer.truceTerms).toMatchObject({ collateral: 3 });
    expect(answer.state.deals[0].clauses).toContainEqual(
      expect.objectContaining({ kind: "hostage", from: "player", troops: 3 }),
    );
  });

  it("lets her counter without shortening — the same pause, with security", () => {
    // "You may have your two turns, but I hold three of yours."
    const answer = asked({ verdict: "counter", troops: 3 });
    expect(answer.outcome).toMatchObject({ kind: "counter", duration: 2, collateral: 3 });
    expect(answer.truceTerms).toMatchObject({ duration: 2, collateral: 3 });
  });

  it("grounds her number against a garrison that can actually give it up", () => {
    // She names how many; the code resolves where from. H1 holds 12; H2 holds 2.
    expect(asked({ verdict: "accept", troops: 3 }).truceTerms?.collateralSource).toBe("H1");
  });

  it("says what she is taking, even when she wrote her own line", () => {
    // Her sentence may not mention it, and the troops march either way.
    const answer = asked({ verdict: "accept", troops: 3, reply: "Very well. Two turns." });
    expect(answer.reply).toContain("3");
    expect(answer.reply).toContain("H1");
  });

  it("drops a demand no garrison can meet rather than losing the truce over it", () => {
    // Nothing was promised to the player here, so the pause simply stands
    // without security. The rule against silent nothings is about their words.
    const answer = asked({ verdict: "accept", troops: 99 });
    expect(answer.truceTerms).toBeDefined();
    expect(answer.truceTerms?.collateral).toBeUndefined();
  });

  it("asks for nothing when she asks for nothing", () => {
    expect(asked({ verdict: "accept" }).truceTerms?.collateral).toBeUndefined();
  });

  it("holds what she asked for through sealing, return and forfeit", () => {
    const offered = asked({ verdict: "accept", troops: 3 });
    const sealed = negotiateDiplomacy(board, `__deal:${offered.truceTerms!.dealId}:accept`, offered.state, offered.cognition);
    expect(sealed.tributeTransfer).toMatchObject({ from: "H1", troops: 3 });
    const broken = breachCeasefire(sealed.state, sealed.cognition);
    expect(broken.events[0].summary).toContain("forfeit");
  });
});
