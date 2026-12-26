import { hexCenter } from "../server/hex-board";
import { conversationRecall } from "../server/ruby-conversation";
import { describe, expect, it } from "vitest";
import { readFollowThrough, forecastPlayer, readMarchEvents, type MarchEvent } from "../server/player-trajectory";
import { predictiveCandidates } from "../server/predictive-policy";
import { validateRubyBrainPlan } from "../server/ruby-brain";
import type { BattleState } from "../server/sovereign-engine";
import { runQueenTurn } from "../server/queen-turn";
import { vi } from "vitest";

const board: BattleState = { monuments: [
  { name: "Your Castle", owner: "player", kind: "castle", troops: 12 },
  { name: "S1", owner: "player", kind: "outpost", troops: 12 },
  { name: "Ruby Palace", owner: "ruby", kind: "castle", troops: 24 },
  { name: "H7", owner: "ruby", kind: "home", troops: 3 },
  { name: "S7", owner: "ruby", kind: "outpost", troops: 3 },
] };
const events = (kind: MarchEvent["targetKind"], count = 8, start = 1): MarchEvent[] => Array.from({ length: count }, (_, i) => ({
  seq: start + i, kind: "attack", target: kind === "home" ? "H7" : "S7", targetKind: kind, commitment: .8, resistance: .3,
}));

describe("online player trajectory", () => {
  it("learns different next targets on exactly the same board", () => {
    const homes = forecastPlayer(board, events("home"));
    const stations = forecastPlayer(board, events("outpost"));
    expect(homes.targets[0].name).toBe("H7");
    expect(stations.targets[0].name).toBe("S7");
    expect(homes.targets.reduce((sum, target) => sum + target.probability, 0)).toBeCloseTo(1);
    expect(homes.readiness).toBe("tracking");
  });

  it("learns a launch site across targets, then drops it when the route closes", () => {
    const posts = [0,1,10,11].map(q => ({...board.monuments![1], name:"S"+q,
      owner:q === 0 || q === 10 ? "player" as const : "ruby" as const, position:hexCenter({q:q-5,r:3})}));
    const chance = (source:string, count:number) => forecastPlayer({monuments:posts},
      events("outpost",count).map(e => ({...e, source, target:"old"+e.seq}))).targets.find(t => t.name === "S1")?.probability;
    expect(chance("S0",1)).toBe(.5);
    expect(chance("S0",3)).toBeGreaterThan(.5);
    expect(chance("S10",3)).toBeLessThan(.5);
    expect(chance("lost",3)).toBe(.5);
  });
  it("discounts a repeated attack after its launch site falls, even if another route exists", () => {
    const history = events("outpost").map(event => ({ ...event, source: "S1" }));
    const cut = { monuments: board.monuments!.filter(m => m.name !== "S1") };
    const chance = (state: BattleState) => forecastPlayer(state, history).targets.find(t => t.name === "S7")!.probability;
    expect(chance(cut)).toBeLessThan(chance(board));
    expect(chance(cut)).toBeGreaterThan(0);
  });

  it("relearns when a player changes tactics and bounds long-match memory", () => {
    const changed = [...events("home", 16), ...events("outpost", 16, 17)];
    expect(forecastPlayer(board, changed).targets[0].name).toBe("S7");
    expect(readMarchEvents(events("home", 500))).toHaveLength(32);
  });

  it("has an honest cold start and suppresses impossible attack forecasts", () => {
    expect(forecastPlayer(board, []).readiness).toBe("learning");
    expect(forecastPlayer(board, events("home"), true)).toMatchObject({ readiness: "truce", targets: [], attackProbability: 0 });
    const trapped = { monuments: board.monuments!.filter(m => m.owner === "ruby") };
    expect(forecastPlayer(trapped, events("home")).readiness).toBe("no-route");
  });

  it("rejects malformed events and duplicate or reversed sequence numbers", () => {
    expect(readMarchEvents([null, {}, ...events("home", 1), ...events("home", 1), { ...events("home", 1)[0], seq: 2, commitment: Infinity }]))
      .toMatchObject([{ seq: 1 }, { seq: 2, commitment: 0 }]);
    expect(readMarchEvents([{ ...events("home", 1)[0], targetKind: "dragon" }])).toEqual([]);
  });

  it("changes actual legal defensive rankings from learned behavior", () => {
    const homes = predictiveCandidates(board, {}, {}, false, events("home"));
    const stations = predictiveCandidates(board, {}, {}, false, events("outpost"));
    const value = (result: typeof homes, to: string) => result.candidates.find(c => c.from === "Ruby Palace" && c.to === to)!.anticipation;
    expect(value(homes, "H7")).toBeGreaterThan(value(stations, "H7"));
    expect(value(stations, "S7")).toBeGreaterThan(value(homes, "S7"));
    const native = predictiveCandidates(board, {}, {}, false, []);
    expect(native.changedRanking).toBe(false);
    for (const read of [homes, stations]) {
      expect(read.changedRanking).toBe(read.candidates[0].to !== native.candidates[0].to);
    }
    expect(homes.candidates[0].to).toBe("H7");
    expect(stations.candidates[0].to).toBe("S7");
    for (const candidate of [...homes.candidates, ...stations.candidates])
      expect(validateRubyBrainPlan(board, { action: "move_troops", ...candidate }, false)).toBeDefined();
    expect(JSON.stringify(homes)).toBe(JSON.stringify(predictiveCandidates(board, {}, {}, false, events("home"))));
  });

  it("cannot turn a learned habit into an attack through a truce", () => {
    const result = predictiveCandidates(board, {}, {}, true, events("home"));
    expect(result.candidates.every(c => c.kind === "reinforce")).toBe(true);
    expect(result.candidates.every(c => c.anticipation === 0)).toBe(true);
  });

  it.each([undefined, "configured-key"])("executes a different native countermove for each learned style without a provider call (%s)", async key => {
    const network = vi.fn(() => { throw new Error("Predictive turns must not call a provider"); });
    vi.stubGlobal("fetch", network);
    try {
      for (const [kind, target] of [["home", "H7"], ["outpost", "S7"]] as const) {
        const result = await runQueenTurn({ ...board, mode: "turn", playerEvents: events(kind) }, key);
        expect(result.body).toMatchObject({ action: "move_troops", to: target, anticipation: { controller: "predictive", matchedRecommendation: true } });
      }
      expect(network).not.toHaveBeenCalled();
    } finally { vi.unstubAllGlobals(); }
  });

  it("keeps learned defense in the shortlist on a full 26-monument realm", () => {
    const full: BattleState = { monuments: [
      ...board.monuments!,
      ...Array.from({ length: 5 }, (_, i) => ({ name: `H${i + 8}`, owner: "ruby" as const, kind: "home", troops: 0 })),
      ...Array.from({ length: 5 }, (_, i) => ({ name: `S${i + 8}`, owner: "ruby" as const, kind: "outpost", troops: 0 })),
      ...Array.from({ length: 6 }, (_, i) => ({ name: `H${i + 1}`, owner: "player" as const, kind: "home", troops: 0 })),
      ...Array.from({ length: 5 }, (_, i) => ({ name: `S${i + 2}`, owner: "player" as const, kind: "outpost", troops: 0 })),
    ] };
    const choices = predictiveCandidates(full, {}, {}, false, events("home")).candidates;
    const choice = choices[0];
    expect(choice.to, JSON.stringify(choices)).toBe("H7");
    expect(choice.anticipation).toBeGreaterThan(1);
  });
});

it("credits the supply order when it supersedes learned defense", async () => {
  const result = await runQueenTurn({
    mode: "turn", playerEvents: events("home"),
    monuments: board.monuments!.map((site, index) => ({ ...site, position: { x: index * 4, z: 0 } })),
    strongholdRoles: { S7: "granary" },
    supplyEvent: { id: "supply-1", target: "S7", warnedTurn: 1, arrivalTurn: 2, status: "warning" },
  });
  expect(result.body).toMatchObject({
    action: "move_troops", to: "S7", reason: expect.stringContaining("supplies"),
    anticipation: { controller: "native", matchedRecommendation: false },
  });
});

it("limits predicted reinforcements to the space left at a post", () => {
  const state = { monuments: board.monuments!.map(site => ({ ...site, troopCap: 4 })) };
  const { candidates } = predictiveCandidates(state, {}, {}, false, events("outpost"));
  const move = candidates.find(candidate => candidate.to === "S7");
  expect(move?.amount).toBe(1);
  expect(validateRubyBrainPlan(state, { action: "move_troops", ...move, amount: 2 }, false)).toBeUndefined();
});

it("scores only reachable attacks with mobile pikemen and respects closed crossings", async () => {
  const { riverCenterX, pointHex, hexKey } = await import("../server/hex-board");
  const z = -19, x = riverCenterX(z);
  const source = { ...board.monuments![1], position: { x:x-6, z }, roster:["pikeman","pikeman"], troopKind:"archer" };
  const target = { name:"H7", owner:"ruby" as const, kind:"home", troops:10, position:{x:x+6,z} };
  const far = { ...target, name:"S7", kind:"outpost", position:{x:15,z:19} };
  const forecast = (change = {}, blocked?: Set<string>) => forecastPlayer({
    monuments:[{ ...source, ...change },target,far], nextTurnBlockedHexes:blocked,
  }, events("outpost"));
  const open = forecast();
  expect(open.targets).toEqual([{ name:"H7", probability:1, expectedLoss:2 * open.commitment }]);
  for (const denied of [forecast({ frozenMs:1000 }),forecast({ roster:[] }),forecast({},new Set([hexKey(pointHex({x,z}))]))]) {
    expect(denied).toMatchObject({ targets:[], attackProbability:0, readiness:"no-route" });
  }
});


it("revises the outpost prediction and its explanation when the player changes tactics", () => {
  const moves = events("outpost", 6).map((event, i) => ({
    ...event, target: i % 2 ? "S1" : "S2", source: !i ? "Your Castle" : i % 2 ? "S2" : "S1",
  }));
  const state = { monuments: board.monuments!.map(m => ({ ...m, displayName: m.name })) };
  const recall = () => conversationRecall("How am I playing?", undefined, state, moves);
  expect(readFollowThrough(events("outpost"))).toBeUndefined();
  expect(readFollowThrough(readMarchEvents(moves))?.weight).toBeGreaterThan(.5);
  expect(recall()).toContain("Every time you attacked an outpost");
  moves[4].source = moves[5].source = "Your Castle";
  expect(readFollowThrough(readMarchEvents(moves))?.weight).toBe(0);
  expect(recall()).toContain("Lately you’ve changed plans");
  expect(recall()).toContain("can’t count");
  moves[5].kind = "reinforce";
  expect(readFollowThrough(moves)).toBeUndefined();
});

it("only predicts a named site in chat when local training agrees with recent attacks and a route exists", () => {
  const position = { ...board, monuments:board.monuments!.map(m => m.name === "H7" ? {...m, displayName:"J"} : m) };
  const reply = (prediction: number[], state: BattleState = position) =>
    conversationRecall("How am I playing?", undefined, state, events("home", 3), prediction);
  expect(reply([.9,.05,.05])).toContain("Home J next");
  expect(reply([.05,.9,.05])).not.toContain("Home J next");
  expect(reply([.9,.05,.05], {...position, monuments:position.monuments.filter(m=>m.owner !== "player")})).not.toContain("Home J next");
});

it("separates how often a player attacks from how many troops they commit to attacks", () => {
  const attacks = events("home", 5);
  const before = forecastPlayer(board, attacks);
  const after = forecastPlayer(board, [...attacks, {...attacks[0], seq:6, kind:"reinforce", commitment:.1}]);
  expect(after.attackProbability).toBeLessThan(before.attackProbability);
  expect(after.commitment).toBe(before.commitment);
});
