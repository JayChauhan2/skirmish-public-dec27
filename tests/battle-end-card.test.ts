import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { BattleEndCard, scoreHighlight } from "../src/components/BattleEndCard";

const recap = (overtime: boolean, decisiveSite?: string) =>
  renderToStaticMarkup(createElement(BattleEndCard, {
    outcome: "territory_defeat",
    rivalShortName: "Ruby",
    citations: [],
    holdings: { player: 14, ruby: 18 },
    stats: { monumentsCaptured: 0, troopsMarched: 1, troopsLost: 0, troopsKilled: 0, peakTerritory: 16 },
    onReturn() {},
    overtime,
    decisiveSite,
  }));

test("recap distinguishes the first overtime lead from a regulation points win", () => {
  expect(recap(false)).toContain("Ruby led by 4 points after the last turn.");
  expect(recap(true, "Outpost E")).toContain("Ruby captured Outpost E and took the first lead in overtime, winning by 4 points.");
  expect(recap(true)).toContain("Ruby took the first lead in overtime");
});

test("the turning point names the capture that secured the lead, never a later gain or a deal", () => {
  const scores = [
    { player: 16, ruby: 16 },
    { player: 17, ruby: 15, site: "Home B" },
    { player: 15, ruby: 17, site: "Bridge" },
    { player: 14, ruby: 18, site: "Outpost T" },
  ];
  expect(scoreHighlight(scores, "Bramble")).toBe("Bramble took Bridge and kept the lead from 17–15 onward.");
  expect(scoreHighlight(scores.slice(0, 2), "Ruby")).toBe("You took Home B to take the lead, 17–15.");
  expect(scoreHighlight([...scores, { player: 17, ruby: 15 }], "Ruby")).toBeUndefined();
  expect(scoreHighlight([{player:14,ruby:18}, {player:16,ruby:16,site:"M"}, {player:14,ruby:18,site:"M"}], "Cinder")).toContain("Cinder retook M");
  expect(scoreHighlight([], "Ruby")).toBeUndefined();
});
