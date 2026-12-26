import { describe, expect, it } from "vitest";
import {
  rubyBrainBriefing,
  rubyDiplomacyBriefing,
  rubyVerdictBriefing,
  smallTalkBriefing,
} from "../server/ruby-brain";
import { queenBriefing, type BattleState } from "../server/sovereign-engine";
import { initialRubyCognition } from "../server/ruby-cognition";

const field: BattleState = {
  mode: "turn",
  monuments: [
    { name: "S7", owner: "ruby", troops: 6, kind: "outpost" },
    { name: "H1", owner: "player", troops: 3, kind: "home" },
  ],
};

const offer = { kind: "truce" as const, duration: 2 };
const cognition = initialRubyCognition();

const strayShe = (text: string) => {
  expect(text).not.toMatch(/\bshe\b/i);
  expect(text).not.toMatch(/\bhers\b/i);
  expect(text).not.toMatch(/\bher\b/i);
  expect(text).not.toMatch(/\bqueen\b/i);
  expect(text).not.toMatch(/\bRuby\b/);
};

describe("briefings speak in the rival's pronouns", () => {
  it("keeps she/her/queen when no rival is named", () => {
    const brain = rubyBrainBriefing(field, cognition, {}, false);
    expect(brain).toContain("Empress Ruby");
    expect(brain).toMatch(/\bshe\b/);
    expect(brain).toMatch(/\bher\b/);
    expect(brain).toMatch(/a queen who refuses/);
    expect(brain).toContain("Ruby can only attack out of a station she holds");
    expect(brain).toContain("cost her many troops");
  });

  it("calls Bramble he, and keeps object her as him", () => {
    const brain = rubyBrainBriefing(field, cognition, { history: [{ summary: "Ruby held her forces in place." }] }, true, undefined, undefined, "Duke Bramble");
    strayShe(brain);
    expect(brain).toContain("Duke Bramble");
    expect(brain).toContain("Bramble can only attack out of a station he holds");
    expect(brain).toContain("cost him many troops");
    expect(brain).toContain("puts them on his");
    expect(brain).toContain("a duke who refuses");
    expect(brain).toContain("between his own monuments");
    expect(brain).toContain("Bramble held his forces");

    const verdict = rubyVerdictBriefing(field, cognition, {}, offer, "truce?", undefined, "Duke Bramble");
    strayShe(verdict);
    expect(verdict).toContain("put a truce of 2 turns to him");
    expect(verdict).toContain("give him real reason");
    expect(verdict).toContain("costs him least");

    const talk = smallTalkBriefing(field, cognition, {}, "do you even like being queen?", false, undefined, "Duke Bramble");
    expect(talk).toContain("do you even like being queen?");
    expect(talk).toContain("a confident duke");
    expect(talk).toMatch(/His cognitive state/);
    strayShe(talk.replace("do you even like being queen?", ""));

    const diplomacy = rubyDiplomacyBriefing(field, cognition, { history: [{ summary: "Ruby withheld her answer." }] }, undefined, "Lord Cinder");
    strayShe(diplomacy);
    expect(diplomacy).toContain("whether he speaks");
    expect(diplomacy).toContain("what Lord Cinder says as he puts these terms");
    expect(diplomacy).toContain("make it his");
    expect(diplomacy).toContain("Cinder withheld his answer");
    expect(diplomacy).toContain("how a lord loses");
  });

  it("keeps Marigold she, and still drops the leftover Ruby", () => {
    const diplomacy = rubyDiplomacyBriefing(field, cognition, {}, undefined, "Queen Marigold");
    expect(diplomacy).toContain("Queen Marigold");
    expect(diplomacy).toMatch(/\bshe speaks\b/);
    expect(diplomacy).toContain("how a queen loses");
    expect(diplomacy).not.toMatch(/\bRuby\b/);
    expect(diplomacy).toContain("Marigold can only attack");
  });

  it("names the rival on the re-voice prompt, and still says Empress Ruby by default", () => {
    expect(queenBriefing({ mode: "chat", monuments: [] })).toContain("You are Empress Ruby");
    expect(queenBriefing({ mode: "chat", monuments: [] })).toContain("Ruby troops are red");
    const cinder = queenBriefing({ mode: "chat", monuments: [] }, undefined, undefined, "Lord Cinder");
    expect(cinder).toContain("You are Lord Cinder");
    expect(cinder).toContain("Cinder troops are red");
    expect(cinder).not.toContain("Empress Ruby");
  });
});
