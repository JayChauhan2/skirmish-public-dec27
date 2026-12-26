import { describe, expect, it } from "vitest";
import { rankCandidates, volatility } from "../server/ruby-candidates";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState, Monument } from "../server/sovereign-engine";

const monument = (name: string, owner: Monument["owner"], troops: number, kind = "outpost", origin?: Monument["origin"]): Monument =>
  ({ name, owner, troops, kind, origin });
const field = (...monuments: Monument[]): BattleState => ({ monuments });
const calm = initialRubyCognition();

const wide = field(
  monument("Empress Ruby Palace", "ruby", 14, "castle"),
  monument("S9", "ruby", 8),
  monument("S10", "ruby", 6),
  monument("H4", "ruby", 5, "home"),
  monument("S1", "player", 2),
  monument("S2", "player", 9),
  monument("H1", "player", 3, "home"),
  monument("H2", "player", 4, "home"),
  monument("Your Castle", "player", 10, "castle"),
);

describe("rankCandidates", () => {
  it("cuts a wide board down to a shortlist", () => {
    // Every source against every target is far more than she can weigh; the point
    // of the layer is that she is handed a menu, not a catalogue.
    const all = rankCandidates(wide, calm, false);
    expect(all.length).toBeGreaterThan(0);
    expect(all.length).toBeLessThanOrEqual(14);
  });

  it("puts the best move first", () => {
    const ranked = rankCandidates(wide, calm, false);
    for (let index = 1; index < ranked.length; index++)
      expect(ranked[index - 1].utility).toBeGreaterThanOrEqual(ranked[index].utility);
  });

  it("ranks a soft target above a dug-in one of the same kind", () => {
    const ranked = rankCandidates(wide, calm, false).filter(candidate => candidate.kind === "attack");
    const soft = ranked.findIndex(candidate => candidate.to === "S1");
    const dug = ranked.findIndex(candidate => candidate.to === "S2");
    expect(soft).toBeGreaterThanOrEqual(0);
    expect(soft).toBeLessThan(dug === -1 ? Infinity : dug);
  });

  it("offers only reinforcement while a truce holds", () => {
    for (const candidate of rankCandidates(wide, calm, true)) expect(candidate.kind).toBe("reinforce");
  });

  it("never launches an attack from anywhere but a station", () => {
    for (const candidate of rankCandidates(wide, calm, false))
      if (candidate.kind === "attack") expect(["S9", "S10"]).toContain(candidate.from);
  });

  it("lets a castle garrison reach the front", () => {
    const stalled = field(monument("Empress Ruby Palace", "ruby", 12, "castle"), monument("S9", "ruby", 0), monument("H1", "player", 3, "home"));
    expect(rankCandidates(stalled, calm, false).some(candidate =>
      candidate.from === "Empress Ruby Palace" && candidate.to === "S9")).toBe(true);
  });

  it("never sends a monument's whole garrison to reinforce", () => {
    for (const candidate of rankCandidates(wide, calm, true)) {
      const source = wide.monuments!.find(m => m.name === candidate.from)!;
      expect(candidate.amount).toBeLessThan(source.troops);
    }
  });

  it("never names a move onto itself, or one with nothing to send", () => {
    for (const candidate of rankCandidates(wide, calm, false)) {
      expect(candidate.from).not.toBe(candidate.to);
      expect(candidate.amount).toBeGreaterThanOrEqual(1);
    }
  });

  it("is the same shortlist for the same board and state of mind", () => {
    expect(rankCandidates(wide, calm, false)).toEqual(rankCandidates(wide, calm, false));
  });

  it("marks ground that was hers so she can see what she is retaking", () => {
    const lost = field(monument("S9", "ruby", 9), monument("S10", "player", 2, "outpost", "ruby"));
    expect(rankCandidates(lost, calm, false).find(candidate => candidate.to === "S10")?.reclaim).toBe(true);
  });

  it("returns nothing when she holds nothing to move", () => {
    expect(rankCandidates(field(monument("Your Castle", "player", 4, "castle")), calm, false)).toEqual([]);
  });
});

describe("volatility", () => {
  it("widens as she grows desperate", () => {
    expect(volatility({ ...calm, desperation: 1 })).toBeGreaterThan(volatility(calm));
  });

  it("narrows for a disciplined queen", () => {
    expect(volatility({ ...calm, caution: 1 })).toBeLessThan(volatility({ ...calm, caution: 0 }));
  });

  it("widens once her last eight moves have become predictable", () => {
    // An exploit-finder meets a queen who varies, with no model involved.
    const samey = Array(8).fill("attack");
    expect(volatility(calm, samey)).toBeGreaterThan(volatility(calm));
  });

  it("leaves a varied queen alone", () => {
    const mixed = ["attack", "reinforce", "wait", "attack", "reinforce", "wait", "attack", "reinforce"];
    expect(volatility(calm, mixed)).toBe(volatility(calm));
  });

  it("judges nothing on a short history", () => {
    expect(volatility(calm, ["attack", "attack", "attack"])).toBe(volatility(calm));
  });

  it("is never negative", () => {
    for (const desperation of [-1, 0, 1]) for (const caution of [0, .5, 1])
      expect(volatility({ ...calm, desperation, caution })).toBeGreaterThanOrEqual(0);
  });
});

describe("attacks against preparation", () => {
  const both = field(
    monument("Empress Ruby Palace", "ruby", 12, "castle"),
    monument("S9", "ruby", 8),
    monument("S10", "ruby", 1),
    monument("H1", "player", 2, "home"),
    monument("Your Castle", "player", 6, "castle"),
  );

  it("puts taking ground above shuffling it when an attack is there to make", () => {
    // Undiscounted, staging outscored any attack with a negative margin and she
    // spent whole matches moving troops rearward.
    expect(rankCandidates(both, calm, false)[0].kind).toBe("attack");
  });

  it("still shows her preparation as an option", () => {
    expect(rankCandidates(both, calm, false).some(candidate => candidate.kind === "reinforce")).toBe(true);
  });

  it("gives the whole list to preparation when no attack is legal", () => {
    const ranked = rankCandidates(both, calm, true);
    expect(ranked.length).toBeGreaterThan(reservedForPreparationGuess);
    for (const candidate of ranked) expect(candidate.kind).toBe("reinforce");
  });
});
const reservedForPreparationGuess = 1;

describe("looking one move ahead", () => {
  // Two attacks worth the same on capture. One empties the station guarding her
  // castle; the other leaves it held. Ranked on gain alone they tie.
  const board = {
    monuments: [
      { name: "Empress Ruby Palace", owner: "ruby", troops: 1, kind: "castle" },
      { name: "S1", owner: "ruby", troops: 6, kind: "outpost" },
      { name: "S2", owner: "ruby", troops: 6, kind: "outpost" },
      { name: "H1", owner: "player", troops: 1, kind: "home" },
      { name: "H2", owner: "player", troops: 1, kind: "home" },
      { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
    ],
  } as BattleState;

  it("tells her what a move leaves open", () => {
    const attacks = rankCandidates(board, initialRubyCognition(), false, []).filter(c => c.kind === "attack");
    expect(attacks.length).toBeGreaterThan(0);
    expect(attacks.some(c => typeof c.exposes === "number" && c.exposes > 0)).toBe(true);
  });

  it("never claims a reinforcement exposes her", () => {
    // Moving between her own monuments hands the player nothing to answer.
    const all = rankCandidates(board, initialRubyCognition(), false, []);
    expect(all.filter(c => c.kind === "reinforce").every(c => c.exposes === undefined)).toBe(true);
  });

  it("counts the reply against the gain rather than ignoring it", () => {
    // A wary queen and a reckless one rank the same board differently, which can
    // only happen if exposure is in the score at all.
    const wary = rankCandidates(board, { ...initialRubyCognition(), caution: 1, aggression: 0, desperation: -1 }, false, []);
    const reckless = rankCandidates(board, { ...initialRubyCognition(), caution: 0, aggression: 1, desperation: 1 }, false, []);
    const top = (list: typeof wary) => list[0] && `${list[0].from}->${list[0].to}`;
    expect(wary.map(c => c.utility).join()).not.toBe(reckless.map(c => c.utility).join());
    expect(top(wary)).toBeDefined();
  });
});

it("prices Rapid Fire on the legal shortlist only for ready archers", () => {
  const score = (playerHaste: boolean, archerCooldownMs = 0) => rankCandidates({
    monuments:[monument("S9","ruby",6), {...monument("H1","player",2,"home"), troopKind:"archer", archerCooldownMs}],
    liveContext:{playerHaste},
  }, calm, false)[0].utility;
  expect(score(true)).toBeGreaterThan(score(false));
  expect(score(true,1000)).toBe(score(false));
});
