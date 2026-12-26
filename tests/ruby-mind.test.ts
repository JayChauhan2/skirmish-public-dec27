import { describe, expect, it } from "vitest";
import { carryPlan, mindReport, perceive, readMind, remember, rememberConversation, unseenDiplomacy, whatItCost, type RubyMind } from "../server/ruby-mind";
import { applyRubyEvent, initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState, Monument } from "../server/sovereign-engine";
import type { DiplomaticEvent } from "../server/diplomacy-engine";
import { append, emptyLedger } from "../server/ruby-ledger";

const monument = (name: string, owner: Monument["owner"], troops: number, kind = "outpost"): Monument => ({ name, owner, troops, kind });
const field = (...monuments: Monument[]): BattleState => ({ monuments });
const blank: RubyMind = { memory: { episodes: [] } };

const board = field(
  monument("Empress Ruby Palace", "ruby", 8, "castle"),
  monument("S9", "ruby", 4),
  monument("H1", "player", 3, "home"),
  monument("Your Castle", "player", 6, "castle"),
);
const seen = (state: BattleState, turn: number, mind = blank) => {
  const perception = perceive(state, turn, mind);
  return { perception, memory: remember(mind, perception, state.monuments ?? []) };
};

describe("perceive", () => {
  it("counts the board and the balance", () => {
    const { perception } = seen(board, 1);
    expect(perception.rubyTroops).toBe(12);
    expect(perception.playerTroops).toBe(9);
    expect(perception.troopBalance).toBe(3);
    expect(perception.territoryBalance).toBe(0);
  });

  it("knows the first turn has nothing to compare against", () => {
    const { perception } = seen(board, 1);
    expect(perception.first).toBe(true);
    expect(perception.lost).toEqual([]);
    expect(perception.taken).toEqual([]);
    expect(perception.troopSwing).toBe(0);
  });

  it("reports ground lost since she last looked", () => {
    const { memory } = seen(board, 1);
    const after = field(monument("Empress Ruby Palace", "ruby", 8, "castle"), monument("S9", "player", 2), monument("H1", "player", 3, "home"), monument("Your Castle", "player", 6, "castle"));
    const perception = perceive(after, 2, { memory });
    expect(perception.lost).toEqual(["S9"]);
    expect(perception.taken).toEqual([]);
  });

  it("reports ground taken since she last looked", () => {
    const { memory } = seen(board, 1);
    const after = field(monument("Empress Ruby Palace", "ruby", 8, "castle"), monument("S9", "ruby", 4), monument("H1", "ruby", 1, "home"), monument("Your Castle", "player", 6, "castle"));
    const perception = perceive(after, 2, { memory });
    expect(perception.taken).toEqual(["H1"]);
  });

  it("reports which way the troop count swung", () => {
    const { memory } = seen(board, 1);
    const bled = field(monument("Empress Ruby Palace", "ruby", 3, "castle"), monument("S9", "ruby", 1), monument("H1", "player", 3, "home"), monument("Your Castle", "player", 6, "castle"));
    expect(perceive(bled, 2, { memory }).troopSwing).toBe(-8);
  });

  it("survives a battlefield that is not one", () => {
    expect(perceive({}, 1, blank).rubyTroops).toBe(0);
  });
});

describe("remember", () => {
  it("keeps the turns worth keeping and skips the quiet ones", () => {
    const { memory } = seen(board, 1);
    expect(memory.episodes).toEqual([]);
    const after = field(monument("Empress Ruby Palace", "ruby", 8, "castle"), monument("S9", "player", 2), monument("H1", "ruby", 1, "home"), monument("Your Castle", "player", 6, "castle"));
    const perception = perceive(after, 2, { memory });
    const next = remember({ memory }, perception, after.monuments ?? []);
    expect(next.episodes.map(episode => episode.kind).sort()).toEqual(["gain", "loss"]);
  });

  it("marks a broken deal as a betrayal rather than ordinary business", () => {
    const perception = perceive(board, 3, blank, undefined, [{ turn: 3, type: "breached", summary: "Player broke the truce." }]);
    expect(remember(blank, perception, board.monuments ?? []).episodes[0].kind).toBe("betrayal");
  });

  it("does not grow without bound over a long match", () => {
    let mind: RubyMind = blank;
    for (let turn = 1; turn <= 80; turn++) {
      const perception = perceive(board, turn, mind, undefined, [{ turn, type: "proposed", summary: `terms ${turn}` }]);
      mind = { memory: remember(mind, perception, board.monuments ?? []) };
    }
    expect(mind.memory.episodes).toHaveLength(24);
    expect(mind.memory.episodes.at(-1)?.summary).toBe("terms 80");
  });

  it("records where the board stood so the next turn has something to compare", () => {
    const { memory } = seen(board, 1);
    expect(memory.snapshot?.holdings.S9).toBe("ruby");
    expect(memory.snapshot?.rubyTroops).toBe(12);
  });
});

describe("carryPlan", () => {
  const perception = perceive(board, 4, blank);

  it("adopts a goal she has just named", () => {
    const plan = carryPlan(blank, perception, board, { goal: "Break the eastern line", target: "H1" });
    expect(plan).toMatchObject({ goal: "Break the eastern line", target: "H1", setOnTurn: 4, untilTurn: 6 });
  });

  it("refuses to anchor a goal to a monument that does not exist", () => {
    expect(carryPlan(blank, perception, board, { goal: "Take the sky fort", target: "Cloud Keep" })?.target).toBeUndefined();
  });

  it("keeps a standing goal when she names nothing new", () => {
    const standing = { goal: "Starve their centre", target: "H1", setOnTurn: 3, untilTurn: 5 };
    expect(carryPlan({ ...blank, plan: standing }, perception, board)).toEqual(standing);
  });

  it("drops a goal once its window has closed", () => {
    const stale = { goal: "Starve their centre", target: "H1", setOnTurn: 1, untilTurn: 3 };
    expect(carryPlan({ ...blank, plan: stale }, perception, board)).toBeUndefined();
  });

  it("drops a goal the moment its target is already hers", () => {
    const taken = field(monument("H1", "ruby", 2, "home"), monument("Your Castle", "player", 6, "castle"));
    const standing = { goal: "Take H1", target: "H1", setOnTurn: 3, untilTurn: 6 };
    expect(carryPlan({ ...blank, plan: standing }, perceive(taken, 4, blank), taken)).toBeUndefined();
  });

  it("lets a new goal replace one still standing", () => {
    const standing = { goal: "Starve their centre", target: "H1", setOnTurn: 3, untilTurn: 5 };
    expect(carryPlan({ ...blank, plan: standing }, perception, board, { goal: "Storm the castle" })?.goal).toBe("Storm the castle");
  });
});

describe("unseenDiplomacy", () => {
  const history = (...types: DiplomaticEvent["type"][]): unknown =>
    ({ history: types.map((type, index) => ({ turn: index + 1, type, summary: `${type} ${index + 1}` })) });

  it("hands her everything that happened while she was not looking", () => {
    const unseen = unseenDiplomacy(blank, history("proposed", "accepted"));
    expect(unseen.events.map(event => event.type)).toEqual(["proposed", "accepted"]);
    expect(unseen.seen).toBe(2);
  });

  it("does not hand her the same event on the next turn", () => {
    const first = unseenDiplomacy(blank, history("proposed", "accepted"));
    const later = unseenDiplomacy({ ...blank, seenEvents: first.seen }, history("proposed", "accepted", "breached"));
    expect(later.events.map(event => event.type)).toEqual(["breached"]);
  });

  it("survives a diplomatic record that is not one", () => {
    expect(unseenDiplomacy(blank, undefined).events).toEqual([]);
    expect(unseenDiplomacy({ ...blank, seenEvents: 9 }, history("proposed")).events).toEqual([]);
  });

  it("reaches her memory as a betrayal when the player broke faith", () => {
    const unseen = unseenDiplomacy(blank, { history: [{ turn: 2, type: "breached", summary: "Player broke the truce." }] });
    const perception = perceive(board, 2, blank, undefined, unseen.events);
    expect(remember(blank, perception, board.monuments ?? []).episodes[0].kind).toBe("betrayal");
  });
});

describe("readMind", () => {
  it("builds an empty mind from nothing", () => {
    expect(readMind(null)).toEqual({ memory: { episodes: [], snapshot: undefined }, plan: undefined, recentActions: [], ledger: { entries: [], nextSeq: 1 }, budget: { turn: 1, used: 0 }, seenEvents: 0, voice: { spent: 0 }, player: { turns: [] } });
  });

  it("discards episodes and plans it cannot trust", () => {
    const mind = readMind({ memory: { episodes: [{ kind: "gloating", summary: "x" }, { kind: "loss" }, { kind: "gain", summary: "Took S1.", turn: 4 }] }, plan: { goal: "   " } });
    expect(mind.memory.episodes).toEqual([{ turn: 4, kind: "gain", summary: "Took S1." }]);
    expect(mind.plan).toBeUndefined();
  });

  it("round-trips a mind through storage unchanged", () => {
    let mind: RubyMind = blank;
    const perception = perceive(board, 2, mind, undefined, [{ turn: 2, type: "accepted", summary: "Truce sealed." }]);
    mind = { memory: remember(mind, perception, board.monuments ?? []), plan: carryPlan(mind, perception, board, { goal: "Hold the line", target: "S9" }), recentActions: ["attack", "wait"], ledger: append(emptyLedger(), [{ turn: 2, kind: "move", summary: "Ruby held her forces in place." }]), budget: { turn: 2, used: 3 }, seenEvents: 1, voice: { spent: 4 }, player: { turns: [{ turn: 2, took: 1, spoke: true, underTruce: false, truceEnded: false }] } };
    expect(readMind(JSON.parse(JSON.stringify(mind)))).toEqual(mind);
  });
});

describe("whatItCost", () => {
  // The delta a real breach produces, so the phrasing is tested against the event
  // that matters rather than against a hand-picked one.
  const breach = () => {
    const before = initialRubyCognition();
    const after = applyRubyEvent(before, "truce_broken");
    return Object.fromEntries(
      (Object.keys(after) as (keyof typeof after)[])
        .filter(key => after[key] !== before[key])
        .map(key => [key, after[key] - before[key]]),
    );
  };

  it("leads on the thing a betrayal cost permanently", () => {
    expect(whatItCost(breach())[0]).toMatch(/never again/);
  });

  it("never shows a player a raw parameter", () => {
    const said = whatItCost(breach()).join(" ");
    expect(said).not.toMatch(/[0-9]/);
    expect(said).not.toMatch(/trust[A-Z]|perceivedPlayer|cognition|delta/);
  });

  it("says few enough things to read as a consequence", () => {
    // A breach moves six feelings at once; six clauses in a row reads as a list.
    expect(whatItCost(breach()).length).toBeLessThanOrEqual(3);
  });

  it("says which way a feeling moved", () => {
    expect(whatItCost({ trust: .2 })).toEqual(["she trusts you more"]);
    expect(whatItCost({ trust: -.2 })).toEqual(["she trusts you less"]);
  });

  it("says nothing about a ceiling that did not move, and never that it rose", () => {
    expect(whatItCost({ trustCeiling: 0 })).toEqual([]);
    expect(whatItCost({ trustCeiling: .5 })).toEqual([]);
  });

  it("says nothing at all about a turn that moved nothing", () => {
    for (const delta of [undefined, null, {}, "nonsense", { desperation: .4 }])
      expect(whatItCost(delta)).toEqual([]);
  });
});

describe("conversation memory", () => {
  it("keeps the complete match conversation, including its first exchange", () => {
    let mind = blank;
    for (let index = 0; index < 8; index++)
      mind = { ...mind, chat: rememberConversation(mind, `player ${index}`, `ruby ${index}`) };
    expect(mind.chat).toHaveLength(16);
    expect(mind.chat?.[0]).toEqual({ from: "player", text: "player 0" });
    expect(mind.chat?.at(-1)).toEqual({ from: "ruby", text: "ruby 7" });
    expect(readMind(JSON.parse(JSON.stringify(mind))).chat).toEqual(mind.chat);
  });
});

describe("mindReport", () => {
  it("shows her intent and recent memory without exposing raw parameters", () => {
    const perception = perceive(board, 2, blank);
    const mind: RubyMind = { memory: { episodes: [{ turn: 1, kind: "loss", summary: "Lost S9 to the player." }] }, plan: { goal: "Retake the east", target: "S9", setOnTurn: 2, untilTurn: 4 } };
    const report = mindReport(mind, perception);
    expect(report).toMatchObject({ goal: "Retake the east", goalTarget: "S9" });
    expect(report.remembers).toEqual(["Lost S9 to the player."]);
    expect(JSON.stringify(report)).not.toMatch(/aggression|desperation|confidence/);
  });

  it("shows the factual board change that Ruby is reacting to", () => {
    const { memory } = seen(board, 1);
    const after = field(
      monument("Empress Ruby Palace", "ruby", 8, "castle"),
      monument("S9", "player", 2),
      monument("H1", "player", 3, "home"),
      monument("Your Castle", "player", 6, "castle"),
    );
    const perception = perceive(after, 2, { memory }, undefined, [
      { turn: 2, type: "breached", summary: "Player broke the truce." },
    ]);
    expect(mindReport(blank, perception).observations).toEqual([
      "You took S9.",
      "Player broke the truce.",
    ]);
  });
});
