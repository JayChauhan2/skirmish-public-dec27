import { describe, expect, it } from "vitest";
import {
  actOnIntent,
  clarifyIntent,
  confidenceFloor,
  intentBriefing,
  isSmallTalk,
  readIntentReading,
  wellFormed,
} from "../server/ruby-intent";
import { canonicalDiplomacyMessage, interpretDiplomacy, negotiateDiplomacy } from "../server/diplomacy-engine";
import { smallTalkBriefing } from "../server/ruby-brain";
import { gateMessage } from "../server/ruby-gate";
import { initialRubyCognition } from "../server/ruby-cognition";
import { recordTurn, emptyLedger, readLedger } from "../server/ruby-ledger";
import type { BattleState } from "../server/sovereign-engine";

const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 20, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 8, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 6, kind: "home" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  { name: "H7", id: "H7", owner: "ruby", troops: 3, kind: "home" },
] } as never;
const fresh = () => ({ turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } });
const sure = (over: Record<string, unknown>) => readIntentReading({ confidence: 0.9, ...over });

// The model's reading, rewritten into a sentence, must arrive somewhere real.
const throughTheFunnel = (reading: ReturnType<typeof sure>) => {
  if (reading.kind === "conjure") throw new Error("Conjuring bypasses diplomacy");
  const text = canonicalDiplomacyMessage("what they actually typed", {...reading, kind:reading.kind});
  const answer = negotiateDiplomacy(board, text, fresh(), initialRubyCognition());
  return { text, answer, terms: answer.territoryTerms ?? answer.tributeTerms ?? answer.truceTerms ?? answer.surrenderTerms };
};

describe("the catalog covers what the game can actually do", () => {
  // Every one of these is a real, sealable deal in the engine. While the catalog
  // was six kinds wide and the briefing said territory "is not available", the
  // only way to reach them was to hit the deterministic parser's exact phrasing.
  it("names territory, pledges and standing tribute as reachable", () => {
    for (const kind of ["territory", "pledge"] as const)
      expect(readIntentReading({ kind, confidence: 1 }).kind).toBe(kind);
    expect(readIntentReading({ kind: "tribute", perTurn: true, confidence: 1 }).perTurn).toBe(true);
  });

  it("no longer tells the model that ground cannot be traded", () => {
    const briefing = intentBriefing("H1 (player, home)", "give me S7");
    expect(briefing).not.toMatch(/not available/);
    expect(briefing).toMatch(/territory/);
    expect(briefing).toMatch(/pledge/);
  });

  it("turns each kind into a sentence the engine seals", () => {
    expect(throughTheFunnel(sure({ kind: "pledge", promised: "S7", duration: 3 })).terms).toBeDefined();
    expect(throughTheFunnel(sure({ kind: "pledge", promised: "S7", requested: "H7" })).terms).toBeDefined();
    expect(throughTheFunnel(sure({ kind: "territory", offered: "H1", requested: "S7" })).terms).toBeDefined();
    expect(throughTheFunnel(sure({ kind: "tribute", perTurn: true, troops: 2, source: "H1", protectedMonument: "H2", duration: 3 })).terms)
      .toMatchObject({ perTurn: true });
  });

  it("keeps a rate a rate through the rewrite", () => {
    const { text } = throughTheFunnel(sure({ kind: "tribute", perTurn: true, troops: 2, source: "H1", protectedMonument: "H2", duration: 3 }));
    expect(interpretDiplomacy(text, board)).toMatchObject({ perTurn: true, troops: 2 });
  });

  it("does not let a pledge read as a gift of the player's own ground", () => {
    // "I offer S7..." would send this down the exchange branch and hand over the
    // wrong monument entirely.
    const { text } = throughTheFunnel(sure({ kind: "pledge", promised: "S7", duration: 2 }));
    expect(text).not.toMatch(/\boffer\b/i);
    expect(interpretDiplomacy(text, board)).toMatchObject({ promised: "S7" });
  });
});

describe("knowing what it meant is not the same as it being sayable", () => {
  // "give me S7" is unmistakable and still cannot be sealed, because nothing was
  // offered for it. Acting on it produced a sentence the engine could not parse
  // and the player got "speak plainly" — a refusal that named nothing.
  const bareRequest = sure({ kind: "territory", requested: "S7" });

  it("refuses to act on a confident reading that cannot become terms", () => {
    expect(bareRequest.confidence).toBeGreaterThan(confidenceFloor);
    expect(wellFormed(bareRequest)).toBe(false);
    expect(actOnIntent(bareRequest)).toBe(false);
  });

  it("says what is missing rather than that it did not understand", () => {
    const asked = clarifyIntent(bareRequest);
    expect(asked).toContain("S7");
    expect(asked).toMatch(/give/i);
    expect(asked).not.toMatch(/not clearly enough/);
  });

  it("holds the same line for a half-named tribute or pledge", () => {
    expect(wellFormed(sure({ kind: "tribute", troops: 4, source: "H1" }))).toBe(false);
    expect(wellFormed(sure({ kind: "pledge" }))).toBe(false);
    expect(wellFormed(sure({ kind: "tribute", troops: 4, source: "H1", protectedMonument: "H2" }))).toBe(true);
  });

  it("still lets a complete reading through", () => {
    expect(actOnIntent(sure({ kind: "territory", offered: "H1", requested: "S7" }))).toBe(true);
  });
});

describe("anything that is not an offer", () => {
  it("is a kind of its own rather than a failure to parse", () => {
    expect(isSmallTalk("question")).toBe(true);
    expect(isSmallTalk("banter")).toBe(true);
    expect(isSmallTalk("truce")).toBe(false);
    expect(isSmallTalk("unknown")).toBe(false);
  });

  it("is never acted on or cached, however sure the model is", () => {
    // A cached canonical rewrite of a joke would be terms the next time it was said.
    expect(actOnIntent(sure({ kind: "banter" }))).toBe(false);
    expect(actOnIntent(sure({ kind: "question" }))).toBe(false);
  });

  it("cannot move the board even if the rewrite is attempted", () => {
    for (const kind of ["banter", "question"] as const) {
      const { text, answer } = throughTheFunnel(sure({ kind }));
      expect(text).toBe("what they actually typed");
      expect(answer.state.deals).toEqual([]);
      expect(answer.dealAccepted).toBeUndefined();
    }
  });

  it("is briefed as talk, with the board in front of her and no terms allowed", () => {
    const briefing = smallTalkBriefing(board, initialRubyCognition(), fresh(), "do you even like being queen?", false);
    expect(briefing).toMatch(/Nothing you say here changes the board/);
    expect(briefing).toMatch(/do not name a deal/i);
    expect(briefing).toContain("S7");
  });

  it("asks the question straight when it is a question", () => {
    expect(smallTalkBriefing(board, initialRubyCognition(), fresh(), "what does a home do?", true)).toMatch(/Answer the question straight/);
    expect(smallTalkBriefing(board, initialRubyCognition(), fresh(), "you fight like a baker", false)).toMatch(/needle them back/);
  });

  it("leaves a trace in the record, so a talking match is not a silent one", () => {
    const ledger = recordTurn(emptyLedger(), 4, { spoke: "answered the player without terms on the table" });
    expect(ledger.entries).toHaveLength(1);
    expect(ledger.entries[0]).toMatchObject({ turn: 4, kind: "talk" });
    // And it survives the round trip through storage that every other kind does.
    expect(readLedger(JSON.parse(JSON.stringify(ledger))).entries[0].kind).toBe("talk");
  });
});

describe("the gate stops junk, not sentences", () => {
  // It exists to keep keyboard mash out of a paid model call. It used to decide
  // that on a hundred-word game dictionary at a 30% hit rate, which made those
  // hundred words the price of being heard: "hand over that outpost" scored 0.25
  // and was answered with "Speak plainly, or do not speak."
  const heard = (line: string) => gateMessage(line).status === "pass";

  it("hears plain English that happens to avoid the game's vocabulary", () => {
    for (const line of [
      "hand over that outpost",
      "lets work something out",
      "do you actually enjoy this",
      "that was a mistake and you know it",
      "how long until reinforcements arrive",
      "nice weather for a siege",
    ])
      expect({ line, heard: heard(line) }).toEqual({ line, heard: true });
  });

  it("still turns away a fistful of keys", () => {
    for (const line of [
      "asdkjh asdkjh qwequh",
      "aaaaaaaa bbbbbbb ccccc",
      "zzzzz xxxxx vvvvv",
      "kjhgfd mnbvcx lkjhgf",
    ])
      expect({ line, heard: heard(line) }).toEqual({ line, heard: false });
  });

  it("keeps turning away what it always did for other reasons", () => {
    expect(gateMessage("")).toMatchObject({ status: "reject", reason: "empty" });
    expect(gateMessage("a truce ".repeat(200))).toMatchObject({ status: "reject", reason: "too long" });
  });

  it("never lets the gate be the thing that decides a message is meaningless", () => {
    // Anything it passes is read by the classifier, which is allowed to answer
    // "banter" — a judgement about meaning, made where meaning is understood,
    // rather than by counting dictionary words.
    expect(heard("i have been thinking about your offer from earlier")).toBe(true);
    expect(isSmallTalk("banter")).toBe(true);
  });
});
