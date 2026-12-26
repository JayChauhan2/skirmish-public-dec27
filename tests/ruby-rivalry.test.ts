import { describe, expect, it } from "vitest";
import { emptyRivalry, readRivalry, recordRivalry, resumeRivalry, rivalryAtMatchOpen, rivalryStance } from "../server/ruby-rivalry";
import { applyRubyEvent, initialRubyCognition } from "../server/ruby-cognition";
import type { MindEpisode } from "../server/ruby-mind";
import { observePlayer, readPlayerModel } from "../server/player-model";

const episode = (kind: MindEpisode["kind"], summary: string, turn = 3): MindEpisode => ({ turn, kind, summary });

// A match that went badly for the player's honour: she was betrayed once, and the
// deal record says so.
const bitterMatch = () => ({
  cognition: applyRubyEvent(initialRubyCognition(), "truce_broken"),
  diplomacy: { turn: 12, deals: [], history: [], memory: { playerHonoredDeals: 1, playerBrokeDeals: 2 } },
  mind: {
    memory: {
      episodes: [
        episode("gain", "Took S2."),
        episode("betrayal", "Player broke the truce."),
        episode("loss", "Lost H3 to the player."),
        episode("deal", "Truce sealed for 2 turns."),
      ],
      snapshot: { turn: 12, holdings: { S2: "ruby" }, rubyTroops: 9, playerTroops: 14 },
    },
    plan: { goal: "Retake the east", target: "H3", setOnTurn: 10, untilTurn: 12 },
    ledger: { entries: [{ seq: 1, turn: 1, kind: "move", summary: "Ruby held her forces in place." }], nextSeq: 2 },
    budget: { turn: 12, used: 4 },
    voice: { spent: 7 },
    seenEvents: 9,
  },
});

const carried = () => {
  const { cognition, diplomacy, mind } = bitterMatch();
  return recordRivalry(cognition, diplomacy, mind);
};

describe("what she carries out of a match", () => {
  it("keeps her reading of the player", () => {
    const { cognition } = bitterMatch();
    const rivalry = carried();
    expect(rivalry.trust).toBe(cognition.trust);
    expect(rivalry.grievance).toBe(cognition.grievance);
    expect(rivalry.perceivedPlayerTreachery).toBe(cognition.perceivedPlayerTreachery);
  });

  it("keeps the ceiling a betrayal cost her", () => {
    expect(carried().trustCeiling).toBeLessThan(initialRubyCognition().trustCeiling);
  });

  it("keeps the record of deals kept and broken", () => {
    expect(carried()).toMatchObject({ playerHonoredDeals: 1, playerBrokeDeals: 2 });
  });

  it("carries a betrayal ahead of anything that happened on a board", () => {
    // The board is gone next match; the person is not.
    expect(carried().episodes[0].kind).toBe("betrayal");
  });

  it("marks what it carries as belonging to a match that is over", () => {
    expect(carried().episodes.every(entry => entry.summary.startsWith("Last match: "))).toBe(true);
  });

  it("does not stack the mark up over a long feud", () => {
    const once = carried();
    const twice = recordRivalry(initialRubyCognition(), {}, { memory: { episodes: once.episodes } });
    expect(twice.episodes[0].summary).toBe(once.episodes[0].summary);
  });

  it("survives a match state that is not one", () => {
    expect(recordRivalry(null, undefined, "nonsense")).toEqual(emptyRivalry());
  });
});

describe("what a rematch should show", () => {
  it("opens a fresh tester with a blank memory", () => {
    const opened = rivalryAtMatchOpen(carried(), true);
    expect(rivalryStance(opened).kind).toBe("fresh");
    expect(opened.playerBrokeDeals).toBe(0);
    expect(opened.episodes).toEqual([]);
    expect(rivalryStance(opened).openingLine.toLowerCase()).not.toMatch(/broke|broken/);
  });

  it("never mistakes a tough fight for a broken promise", () => {
    const history = { ...emptyRivalry(), grievance: 0.8, perceivedPlayerTreachery: 0.5, trust: -0.5 };
    expect(rivalryStance(history).kind).toBe("wary");
    expect(rivalryStance({ ...history, playerHonoredDeals: 1 }).kind).toBe("honored");
  });

  it("stays quiet on a first meeting", () => {
    const stance = rivalryStance(emptyRivalry());
    expect(stance.kind).toBe("fresh");
    expect(stance.banner).toBeUndefined();
  });

  it("banners broken faith after a bitter carry", () => {
    const stance = rivalryStance(carried());
    expect(stance.kind).toBe("betrayed");
    expect(stance.banner).toMatch(/REMEMBERS/);
    expect(stance.openingLine.toLowerCase()).toMatch(/broke|broken|softness/);
  });

  it("banners kept terms when only honor was carried", () => {
    const honored = recordRivalry(
      initialRubyCognition(),
      { memory: { playerHonoredDeals: 2, playerBrokeDeals: 0 } },
      {
        memory: {
          episodes: [
            { turn: 2, kind: "deal", summary: "Truce sealed for 3 turns." },
          ],
        },
      },
    );
    expect(rivalryStance(honored)).toMatchObject({
      kind: "honored",
      banner: "SHE REMEMBERS · TERMS KEPT",
    });
  });
});

describe("what a new match resets", () => {
  const resumed = () => resumeRivalry(carried());

  it("starts every reading the board owns from nothing", () => {
    // She should remember you, not the last battle's field.
    const opening = initialRubyCognition();
    for (const key of ["confidence", "desperation", "territorialPressure", "momentum"] as const)
      expect(resumed().cognition[key]).toBe(opening[key]);
  });

  it("leaves her fixed traits as they always were", () => {
    const opening = initialRubyCognition();
    for (const key of ["aggression", "caution", "honor", "pride", "opportunism", "vindictiveness"] as const)
      expect(resumed().cognition[key]).toBe(opening[key]);
  });

  it("meets a player who broke faith with a colder queen", () => {
    const fresh = resumeRivalry(emptyRivalry());
    expect(resumed().cognition.trust).toBeLessThan(fresh.cognition.trust);
    expect(resumed().cognition.trustCeiling).toBeLessThan(fresh.cognition.trustCeiling);
    expect(resumed().cognition.perceivedPlayerTreachery).toBeGreaterThan(fresh.cognition.perceivedPlayerTreachery);
  });

  it("opens the next match already knowing what happened in the last", () => {
    expect(resumed().episodes.some(entry => entry.kind === "betrayal")).toBe(true);
    expect(resumed().dealRecord).toEqual({ playerHonoredDeals: 1, playerBrokeDeals: 2 });
  });

  it("carries nothing that belonged to the match itself", () => {
    // The ledger, the standing goal and both budgets are absent by construction:
    // there is nowhere in the carried record for them to be.
    expect(Object.keys(carried()).sort()).toEqual([
      "episodes", "grievance", "perceivedPlayerTreachery", "playedTurns", "playerBrokeDeals", "playerHonoredDeals", "trust", "trustCeiling",
    ]);
  });
});

describe("carrying how they play into the next match", () => {
  const styled = (turns: number) => ({
    memory: { episodes: [] },
    player: { turns: Array.from({ length: turns }, (_, i) => ({ turn: i + 1, took: 1, spoke: false, underTruce: false, truceEnded: false })) },
  });

  it("does not attribute an older battle's captures to a short rematch", () => {
    const prior = resumeRivalry(recordRivalry(initialRubyCognition(), {}, styled(6)));
    const player = observePlayer({ turns: prior.playedTurns }, { ...styled(1).player.turns[0], took: 0 });
    expect(recordRivalry(initialRubyCognition(), {}, { player }).playedTurns.map(t => t.took)).toEqual([0]);
  });

  it("keeps a bounded sample of how they played", () => {
    const record = recordRivalry(initialRubyCognition(), {}, styled(30)).playedTurns;
    expect(record.length).toBeGreaterThan(0);
    expect(record.length).toBeLessThanOrEqual(6);
  });

  it("marks what it carries, so this match cannot overwrite it", () => {
    // Both matches number their turns from 1. Without the mark, playing turn 3
    // would erase last match's turn 3 and quietly wipe what she had learned.
    const resumed = resumeRivalry(recordRivalry(initialRubyCognition(), {}, styled(6)));
    expect(resumed.playedTurns.every(entry => entry.past)).toBe(true);
  });

  it("survives being played past, so the habit still counts", () => {
    const resumed = resumeRivalry(recordRivalry(initialRubyCognition(), {}, styled(6)));
    let model: unknown = { turns: resumed.playedTurns };
    for (let turn = 1; turn <= 6; turn++)
      model = observePlayer(model, { turn, took: 0, spoke: false, underTruce: false, truceEnded: false });
    expect(readPlayerModel(model).turns.filter(entry => entry.past)).toHaveLength(resumed.playedTurns.length);
  });
});

describe("readRivalry", () => {
  it("builds an empty record from nothing", () => {
    expect(readRivalry(null)).toEqual(emptyRivalry());
    expect(readRivalry("not a record")).toEqual(emptyRivalry());
  });

  it("cannot be handed a trust it could never have reached", () => {
    expect(readRivalry({ trust: 40, grievance: -40 })).toMatchObject({ trust: 1, grievance: -1 });
  });

  it("cannot be handed a raised ceiling that then raises trust", () => {
    // The ceiling itself is restorable from a forged record — nothing on disk
    // remembers what it was — but trust can never exceed whatever it claims.
    const forged = resumeRivalry({ trust: 1, trustCeiling: 0.2 });
    expect(forged.cognition.trust).toBeLessThanOrEqual(forged.cognition.trustCeiling);
  });

  it("discards episodes it cannot trust and bounds how many it keeps", () => {
    const junk = readRivalry({ episodes: [{ kind: "gloating", summary: "x" }, { kind: "loss" }, episode("betrayal", "Player broke the truce.")] });
    expect(junk.episodes).toEqual([episode("betrayal", "Player broke the truce.")]);
    const many = readRivalry({ episodes: Array.from({ length: 40 }, (_, index) => episode("deal", `terms ${index}`)) });
    expect(many.episodes).toHaveLength(6);
  });

  it("repairs a negative deal count rather than trusting it", () => {
    expect(readRivalry({ playerBrokeDeals: -5, playerHonoredDeals: "many" })).toMatchObject({ playerBrokeDeals: 0, playerHonoredDeals: 0 });
  });

  it("round-trips through storage unchanged", () => {
    const rivalry = carried();
    expect(readRivalry(JSON.parse(JSON.stringify(rivalry)))).toEqual(rivalry);
  });
});
