import { describe, expect, it } from "vitest";
import { checkSpokenLine, readRubyBrainPlan, rubyBrainBriefing, rubyDiplomacyBriefing, validateRubyBrainPlan } from "../server/ruby-brain";
import type { BattleState } from "../server/sovereign-engine";
import { initialRubyCognition } from "../server/ruby-cognition";

const field: BattleState = {
  monuments: [
    { name: "S7", owner: "ruby", troops: 6, kind: "outpost" },
    { name: "H1", owner: "player", troops: 3, kind: "home" },
    { name: "S1", owner: "player", troops: 2, kind: "outpost" },
  ],
};

describe("Ruby's AI decision boundary", () => {
  it("gives the model Ruby's state and the legal action space", () => {
    const briefing = rubyBrainBriefing(field, { aggression: .97, trust: -.4 }, { history: [{ summary: "The player broke a truce." }] }, false);
    expect(briefing).toContain("aggression");
    expect(briefing).toContain("The player broke a truce.");
    expect(briefing).toContain("S7");
    expect(briefing).toContain("H1");
    expect(briefing).toContain("Victory is making every choice feel inevitable.");
  });

  it("shortens a long player-facing goal at a word boundary", () => {
    const goal = "Break the eastern line while moving enough troops through the forward station to threaten the homes behind it without leaving the palace unguarded, then keep the pressure on the homes behind that route until their production can no longer recover the field.";
    const read = readRubyBrainPlan({ goal });
    expect(read.goal).toMatch(/…$/);
    expect(read.goal).not.toMatch(/unguarde…$/);
  });

  it("executes an AI-selected legal attack without scoring alternatives", () => {
    expect(validateRubyBrainPlan(field, { action: "move_troops", from: "S7", to: "H1", amount: 4, reason: "Break their line." }, false))
      .toMatchObject({ action: "move_troops", from: "S7", to: "H1", amount: 4 });
  });

  it("rejects an invented, overlarge, or truce-breaking move", () => {
    expect(validateRubyBrainPlan(field, { action: "move_troops", from: "S99", to: "H1", amount: 2 }, false)).toBeUndefined();
    expect(validateRubyBrainPlan(field, { action: "move_troops", from: "S7", to: "H1", amount: 7 }, false)).toBeUndefined();
    expect(validateRubyBrainPlan(field, { action: "move_troops", from: "S7", to: "H1", amount: 2 }, true)).toBeUndefined();
  });
});

describe("rubyBrainBriefing, what Ruby is told", () => {
  const field: BattleState = { mode: "turn", monuments: [
    { name: "Empress Ruby Palace", owner: "ruby", troops: 8, kind: "castle" },
    { name: "S9", owner: "ruby", troops: 5, kind: "outpost" },
    { name: "H1", owner: "player", troops: 3, kind: "home" },
    { name: "Your Castle", owner: "player", troops: 6, kind: "castle" },
  ] };
  const brief = (blocked = false) => rubyBrainBriefing(field, initialRubyCognition(), { turn: 4, deals: [], history: [] }, blocked);

  it("tells her what a deal is worth, not just that deals exist", () => {
    // Without the economy she reasons that force is always cheaper and never
    // negotiates. These are the facts that make terms a real option.
    for (const fact of ["kills one defender", "Homes make one new troop", "Tribute takes troops", "Surrender ends the match"])
      expect(brief()).toContain(fact);
  });

  it("frames terms as conquest by other means rather than a retreat", () => {
    expect(brief()).toMatch(/conquest by other means/i);
    expect(brief()).toMatch(/refuses to negotiate on principle is simply paying more/i);
  });

  it("does not ask her to negotiate here at all", () => {
    // Asked as a field alongside the move she answered "none" on every board ever
    // tried. The decision has its own briefing now, and asking twice would let the
    // two answers disagree.
    for (const act of ["propose_truce", "demand_tribute", "demand_surrender"]) expect(brief()).not.toContain(act);
  });

  it("names only legal moves, and only her own monuments under a truce", () => {
    expect(brief(true)).toContain("may not attack");
    const blocked = JSON.parse(brief(true).match(/move_troops" only:\n(\[.*?\])/s)![1]);
    for (const move of blocked) expect(["Empress Ruby Palace", "S9"]).toContain(move.to);
  });

  it("tells her how many player turns remain, not a fixed match allotment", () => {
    // The remaining count decreases each player turn. Never frame a static "you have N
    // turns to finish" budget that does not track the live countdown.
    const paced = rubyBrainBriefing(
      { ...field, playerTurnsLeft: 17 },
      initialRubyCognition(),
      { turn: 4, deals: [], history: [] },
      false,
    );
    expect(paced).toMatch(/17 turns remain/);
    expect(paced).not.toMatch(/twenty[- ]?five/i);
    expect(paced).not.toMatch(/25 turns to finish/i);
    expect(brief()).not.toMatch(/Match pace:/);
  });
})

describe("moving troops between her own monuments", () => {
  const stalled: BattleState = { mode: "turn", monuments: [
    { name: "Empress Ruby Palace", owner: "ruby", troops: 12, kind: "castle" },
    { name: "S9", owner: "ruby", troops: 0, kind: "outpost" },
    { name: "H1", owner: "player", troops: 3, kind: "home" },
  ] };
  const legalFrom = (state: BattleState, blocked: boolean) =>
    JSON.parse(rubyBrainBriefing(state, initialRubyCognition(), {}, blocked).match(/move_troops" only:\n(\[.*?\])/s)![1]);

  it("offers her a way to move a castle garrison to the front", () => {
    // Without this she has no legal move once her stations empty, and simply
    // waits for the rest of the match while her castle sits full.
    const moves = legalFrom(stalled, false);
    expect(moves.some((move: { from: string; to: string; kind: string }) =>
      move.from === "Empress Ruby Palace" && move.to === "S9" && move.kind === "reinforce")).toBe(true);
  });

  it("still lets her attack only out of a station", () => {
    const attacks = legalFrom(stalled, false).filter((move: { kind: string }) => move.kind === "attack");
    for (const move of attacks) expect(move.from).toBe("S9");
  });

  it("offers no attack at all while a truce holds", () => {
    expect(legalFrom(stalled, true).every((move: { kind: string }) => move.kind === "reinforce")).toBe(true);
  });

  it("accepts a castle-to-station reinforcement", () => {
    expect(validateRubyBrainPlan(stalled, { action: "move_troops", from: "Empress Ruby Palace", to: "S9", amount: 5 }, false))
      .toMatchObject({ action: "move_troops", from: "Empress Ruby Palace", to: "S9", amount: 5 });
  });

  it("still refuses an attack launched from her castle", () => {
    expect(validateRubyBrainPlan(stalled, { action: "move_troops", from: "Empress Ruby Palace", to: "H1", amount: 5 }, false)).toBeUndefined();
  });

  it("refuses any attack while a truce holds but allows reinforcement", () => {
    expect(validateRubyBrainPlan(stalled, { action: "move_troops", from: "S9", to: "H1", amount: 1 }, true)).toBeUndefined();
    expect(validateRubyBrainPlan(stalled, { action: "move_troops", from: "Empress Ruby Palace", to: "S9", amount: 3 }, true)).toBeDefined();
  });

  it("refuses to move a monument onto itself or send more than it holds", () => {
    expect(validateRubyBrainPlan(stalled, { action: "move_troops", from: "S9", to: "S9", amount: 1 }, false)).toBeUndefined();
    expect(validateRubyBrainPlan(stalled, { action: "move_troops", from: "Empress Ruby Palace", to: "S9", amount: 99 }, false)).toBeUndefined();
  });
})

describe("carrying a goal into the briefing", () => {
  const board: BattleState = { mode: "turn", monuments: [
    { name: "S9", owner: "ruby", troops: 4, kind: "outpost" },
    { name: "H1", owner: "player", troops: 3, kind: "home" },
  ] };
  const withGoal = (goal: string) => rubyBrainBriefing(board, initialRubyCognition(), {}, false, undefined,
    { memory: { episodes: [] }, plan: { goal, target: "H1", setOnTurn: 2, untilTurn: 4 } });

  it("quotes the goal so the instruction around it cannot bleed into it", () => {
    // Unquoted, the model read the whole sentence as the goal and echoed the
    // instruction back, which then showed to the player as her intent.
    expect(withGoal("Break their centre")).toContain('"Break their centre"');
    expect(withGoal("Break their centre")).toMatch(/never any of these instructions/i);
  });

  it("says plainly when she has no standing goal", () => {
    const briefing = rubyBrainBriefing(board, initialRubyCognition(), {}, false);
    expect(briefing).toMatch(/no standing goal/i);
    expect(briefing).toMatch(/MUST return a specific multi-turn aim/i);
  });

  it("reports what changed since her last turn", () => {
    const perception = { turn: 3, rubyTroops: 4, playerTroops: 3, troopBalance: 1, territoryBalance: 0, lost: ["S10"], taken: ["S1"], troopSwing: -2, newEvents: [], first: false };
    const briefing = rubyBrainBriefing(board, initialRubyCognition(), {}, false, perception);
    expect(briefing).toContain("you took S1");
    expect(briefing).toContain("you LOST S10");
    expect(briefing).toContain("-2");
  });

  it("says nothing about change on her first turn", () => {
    const first = { turn: 1, rubyTroops: 4, playerTroops: 3, troopBalance: 1, territoryBalance: 0, lost: [], taken: [], troopSwing: 0, newEvents: [], first: true };
    expect(rubyBrainBriefing(board, initialRubyCognition(), {}, false, first)).not.toMatch(/Since your last turn/);
  });
})

describe("checkSpokenLine", () => {
  const field: BattleState = { mode: "turn", monuments: [
    { name: "S9", id: "S9", displayName: "Ruby's North Outpost", owner: "ruby", troops: 4, kind: "outpost" },
    { name: "H1", id: "H1", displayName: "Your South Dwelling", owner: "player", troops: 3, kind: "home" },
  ] };

  it("checks length after expanding the site name", () => {
    expect(checkSpokenLine("Hold ".repeat(23) + "H1.", field)).toEqual({ ok: false, reason: "too long" });
  });

  it("rewrites board codes to display names before the player hears them", () => {
    expect(checkSpokenLine("H1 falls today. Your walls will not save you.", field))
      .toEqual({ ok: true, line: "Your South Dwelling falls today. Your walls will not save you." });
  });

  it("drops a line that breaks the setting", () => {
    for (const line of ["I will email my terms.", "That is a 40 percent loss.", "ok, deal"])
      expect(checkSpokenLine(line, field).ok).toBe(false);
  });

  it("drops a line citing ground that was never on the board", () => {
    expect(checkSpokenLine("S44 is mine already.", field)).toEqual({ ok: false, reason: "unknown monument" });
  });

  it("lets her name ground that is on the board, spoken as display names", () => {
    expect(checkSpokenLine("S9 holds, and H1 falls next.", field))
      .toEqual({ ok: true, line: "Ruby's North Outpost holds, and Your South Dwelling falls next." });
  });

  it("leaves ordinary capitalised words alone", () => {
    // Only monument-shaped tokens are checked; her prose is hers.
    expect(checkSpokenLine("The Empress does not bargain with Cowards.", field).ok).toBe(true);
  });

  it("drops nothing and rambling alike", () => {
    expect(checkSpokenLine("   ", field)).toEqual({ ok: false, reason: "empty" });
    expect(checkSpokenLine("x".repeat(400), field)).toEqual({ ok: false, reason: "too long" });
    for (const raw of [null, undefined, 42]) expect(checkSpokenLine(raw, field).ok).toBe(false);
  });
});

describe("asking her whether to open a negotiation", () => {
  const field: BattleState = { mode: "turn", monuments: [
    { name: "Empress Ruby Palace", owner: "ruby", troops: 4, kind: "castle" },
    { name: "S9", owner: "ruby", troops: 3, kind: "outpost" },
    { name: "H7", owner: "ruby", troops: 2, kind: "home" },
    { name: "H1", owner: "player", troops: 6, kind: "home" },
    { name: "S1", owner: "player", troops: 7, kind: "outpost" },
    { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  ] };
  const brief = () => rubyDiplomacyBriefing(field, initialRubyCognition(), { turn: 4, deals: [], history: [] });

  it("asks one question and takes the troop move off the table", () => {
    // As a field on the turn plan she answered "none" every time, with reasons
    // written after the move was already chosen. The move must not be in scope.
    expect(brief()).toMatch(/exactly one decision/i);
    expect(brief()).toMatch(/already settled and is not your concern/i);
  });

  it("offers all four acts", () => {
    for (const act of ["propose_truce", "demand_tribute", "demand_surrender", '"none"'])
      expect(brief()).toContain(act);
  });

  it("requires every opening move to state the aim the player will see", () => {
    expect(brief()).toMatch(/If act is anything other than "none", goal is required/i);
    expect(brief()).toMatch(/next three turns/i);
    expect(brief()).toMatch(/never execute game state/i);
  });

  it("corrects the three beliefs that made her refuse", () => {
    // Each of these is something she actually said while declining to negotiate,
    // and each is false in this game. Losing any of them loses the fix.
    expect(brief()).toMatch(/not a bluff that can be called/i);        // "too strong to be bluffed"
    expect(brief()).toMatch(/never "too weak to ask"/i);               //  ditto
    expect(brief()).toMatch(/worth most to whichever side would lose more/i); // "only helps them consolidate"
    // Soft free-protect doctrine is gone: spare must be contested ground, and
    // refuse invites the next march on what she named.
    expect(brief()).toMatch(/would actually attack next/i);
    expect(brief()).toMatch(/refusal is not free/i);
    expect(brief()).not.toMatch(/no intention of attacking anyway/i);
  });

  it("puts the caution about looking foolish only on surrender", () => {
    // Said of offers in general it suppressed truce and tribute too, which is how
    // the first attempt at this traded one failure for another.
    const surrender = brief().slice(brief().indexOf("- Surrender is the one demand"));
    expect(surrender).toMatch(/make you look foolish/i);
    expect(brief().slice(0, brief().indexOf("- Surrender is the one demand"))).not.toMatch(/look foolish|reveals? (your|how you)/i);
  });

  it("still tells her silence is a real answer", () => {
    // The correction must not turn into a push. A balanced board deserves nothing.
    expect(brief()).toMatch(/nothing to gain by speaking/i);
  });

  it("carries the board, the record and her memory", () => {
    const withMemory = rubyDiplomacyBriefing(field, initialRubyCognition(), { turn: 4, deals: [], history: [] }, {
      memory: { episodes: [{ turn: 2, kind: "betrayal", summary: "Player broke the truce." }] },
      ledger: { nextSeq: 2, entries: [{ seq: 1, turn: 1, kind: "move", summary: "Ruby sent 2 from S9 to H1." }] },
    } as never);
    expect(withMemory).toContain("Player broke the truce.");
    expect(withMemory).toContain("Ruby sent 2 from S9 to H1.");
    expect(withMemory).toContain("Your Castle");
  });

  it("keeps the terms legal and says what makes them illegal", () => {
    expect(brief()).toMatch(/name real player monuments exactly/i);
    expect(brief()).toMatch(/never take a garrison's last troop/i);
  });
});
