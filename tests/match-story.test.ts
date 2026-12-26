import { describe, expect, it } from "vitest";
import { matchStory } from "../server/match-story";
import {
  resolveSessionOutcome,
  sessionOutcomeMeta,
} from "../server/session-outcome";

describe("resolveSessionOutcome", () => {
  it("distinguishes territory wins, territory losses and tied turn limits", () => {
    expect(resolveSessionOutcome({result:"victory", conclusion:"time"})).toBe("territory_victory");
    expect(resolveSessionOutcome({result:"defeat", conclusion:"time"})).toBe("territory_defeat");
    expect(sessionOutcomeMeta(resolveSessionOutcome({result:"draw", conclusion:"time"})).side).toBe("draw");
  });
  it("maps conquest paths", () => {
    expect(resolveSessionOutcome({ result: "victory", conclusion: "conquest" })).toBe(
      "total_conquest",
    );
    expect(resolveSessionOutcome({ result: "defeat", conclusion: "conquest" })).toBe(
      "overrun",
    );
  });

  it("maps diplomacy endings", () => {
    expect(resolveSessionOutcome({ result: "defeat", conclusion: "surrender" })).toBe(
      "yielded",
    );
    expect(
      resolveSessionOutcome({ result: "victory", conclusion: "rival_surrender" }),
    ).toBe("sued_for_peace");
    expect(resolveSessionOutcome({ result: "victory", conclusion: "terms" })).toBe(
      "terms_sealed",
    );
  });
});

describe("matchStory named outcomes", () => {
  it("uses the current match record instead of counting a rival's retained episodes", () => {
    const story = matchStory({result:"victory", conclusion:"time", rivalName:"Ruby",
      record:{holdings:{player:15,ruby:11},holdingsGained:4},
      episodes:[{kind:"gain",summary:"A capture from an older match."},{kind:"loss",summary:"A retained capture."}]});
    expect(story.title).toBe("TERRITORY VICTORY");
    expect(story.blurb).toContain("15 yours, 11 Ruby's");
    expect(story.blurb).not.toMatch(/every monument/i);
    expect(story.citations).toEqual(["You took 4 sites, counting recaptures."]);
  });
  it("describes a draw without claiming either side lost", () => {
    const story = matchStory({result:"draw",conclusion:"time",rivalName:"Ruby",record:{holdings:{player:13,ruby:13},holdingsGained:0}});
    expect(story.title).toBe("STALEMATE");
    expect(story.blurb).toContain("draw");
    expect(story.citations).toEqual([]);
  });
  it("titles Total Conquest on victory", () => {
    const story = matchStory({
      result: "victory",
      rivalName: "Ruby",
      episodes: [{ kind: "loss", summary: "Lost S7 to the player." }],
    });
    expect(story.outcome).toBe("total_conquest");
    expect(story.title).toBe("TOTAL CONQUEST");
    expect(story.blurb).toMatch(/You captured every site/i);
  });

  it("titles Overrun on defeat by conquest", () => {
    const story = matchStory({
      result: "defeat",
      rivalName: "Ruby",
      episodes: [{ kind: "gain", summary: "Took S3." }],
    });
    expect(story.outcome).toBe("overrun");
    expect(story.title).toBe("OVERRUN");
    expect(story.blurb).toMatch(/captured every site/i);
  });

  it("titles Yielded on player surrender", () => {
    const story = matchStory({
      outcome: "yielded",
      rivalName: "Cinder",
    });
    expect(story.title).toBe("YIELDED");
    expect(sessionOutcomeMeta(story.outcome).side).toBe("defeat");
  });

  it("labels an opponent surrender as a victory and keeps agreed terms distinct", () => {
    expect(
      matchStory({ outcome: "sued_for_peace", rivalName: "Marigold" }).title,
    ).toBe("VICTORY");
    expect(
      matchStory({ outcome: "terms_sealed", rivalName: "Bramble" }).title,
    ).toBe("TERMS SEALED");
  });

  it("still cites broken deals", () => {
    const story = matchStory({
      result: "victory",
      rivalName: "Ruby",
      playerBrokeDeals: 2,
      episodes: [{ kind: "betrayal", summary: "Player broke the truce." }],
    });
    expect(story.citations).toContain("Player broke the truce.");
    expect(story.citations.some((line) => /2 broken deals/i.test(line))).toBe(true);
  });
});

it("reports a wrong prediction alongside correct ones without counting unpredicted moves", () => {
  const story = matchStory({
    rivalName:"Bramble", record:{holdings:{player:17,ruby:15},holdingsGained:5},
    predictions:[{expected:"A", actual:"A", hit:true}, {expected:"B", actual:"M", hit:false}],
    playerBrokeDeals:1, playerHonoredDeals:2,
  });
  expect(story.citations).toEqual([
    "Bramble predicted 1 of 2 targets correctly. You attacked M instead of B.",
    "You kept 2 deals and broke 1.",
  ]);
});
