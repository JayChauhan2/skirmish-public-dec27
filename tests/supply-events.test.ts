import { describe, expect, it } from "vitest";
import { hexCenter, hexKey } from "../server/hex-board";
import { convoyInvitation, advanceSupplyEvents, applySupplyReward, initialSupplyState, readSupplyEvents, supplyCandidates, supplyCapacity, type SupplySite } from "../server/soverin/supply-events";
import { openMatchTrajectory, readMatchTrajectoryFile } from "../server/match-trajectory";
import { runQueenTurn } from "../server/queen-turn";
import arrangement from "../server/battle-map-arrangement.json";

const board = (): SupplySite[] => [
  { id: "target", owner: "player", originOwner: "player", kind: "outpost", role: "granary", troops: 1, roster: ["pikeman"], position: hexCenter({ q: 0, r: 0 }) },
  { id: "ruby-source", owner: "ruby", originOwner: "ruby", kind: "outpost", troops: 4, roster: Array(4).fill("pikeman"), position: hexCenter({ q: 2, r: 0 }) },
  { id: "second", owner: "player", originOwner: "player", kind: "outpost", role: "shrine", troops: 1, roster: ["pikeman"], position: hexCenter({ q: 0, r: 2 }) },
];

describe("supply cart events", () => {
  it("finds contestable strongholds on the shipped map", () => {
    const sites = arrangement.layout.sites.filter(site => site.kind !== "wing").map(site => ({
      id: site.key, owner: site.owner, originOwner: site.owner, kind: site.kind,
      position: site.position, role: site.role, troops: 2, roster: ["pikeman", "pikeman"],
    })) as SupplySite[];
    const candidates = supplyCandidates(sites);
    expect(candidates.length).toBeGreaterThan(0);
    expect(new Set(candidates.map(candidate => candidate.site.owner)).size).toBe(2);
  });
  it("lets Ruby make a legal move to contest the warned stronghold", async () => {
    const sites = board();
    const result = await runQueenTurn({
      mode: "turn",
      monuments: sites.map(site => ({ ...site, name: site.id, origin: site.originOwner })),
      diplomacy: { turn: 4, deals: [], history: [], memory: {} },
      strongholdRoles: { target: "granary", second: "shrine" },
      supplyEvent: { id: "supply-1", target: "target", warnedTurn: 3, arrivalTurn: 4, status: "warning" },
    });
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ action: "move_troops", from: "ruby-source", to: "target" });
  });
  it("warns a full player turn before awarding supplies and resolves only once", () => {
    const sites = board();
    const warning = advanceSupplyEvents(initialSupplyState(), 3, sites);
    expect(warning.changes[0]).toMatchObject({ status: "warning", warnedTurn: 3, arrivalTurn: 4 });
    expect(sites[0].troops).toBe(1);
    expect(advanceSupplyEvents(warning.state, 3, sites).changes).toEqual([]);
    const protectedSites = sites.map(site => site.id);
    expect(advanceSupplyEvents(initialSupplyState(), 3, sites, {protectedSites}).changes).toEqual([]);
    const arrival = advanceSupplyEvents(warning.state, 4, sites, {protectedSites});
    expect(arrival.changes).toHaveLength(1);
    expect(arrival.changes[0]).toMatchObject({ status: "delivered", amount: 3, owner: "player" });
    expect(advanceSupplyEvents(arrival.state, 4, sites).changes).toEqual([]);
    expect(advanceSupplyEvents(arrival.state, 5, sites).changes).toEqual([]);
  });

  it("awards the current owner, including Ruby after a capture", () => {
    const sites = board();
    const warning = advanceSupplyEvents(initialSupplyState(), 3, sites);
    const target = sites.find(site => site.id === warning.changes[0].target)!;
    target.owner = "ruby";
    target.troops = 5;
    target.roster = Array(5).fill("pikeman");
    const arrival = advanceSupplyEvents(warning.state, 4, sites).changes[0];
    expect(arrival).toMatchObject({ owner: "ruby", amount: 1 });
    expect(applySupplyReward(target, arrival)).toMatchObject({ troops: 6, amount: 1 });
    expect(applySupplyReward({ ...target, owner: "player" }, arrival)).toBeUndefined();
  });

  it("shows zero for full garrisons and never converts or exceeds their troops", () => {
    const sites = board();
    const warning = advanceSupplyEvents(initialSupplyState(), 3, sites);
    const target = sites.find(site => site.id === warning.changes[0].target)!;
    target.troops = 6;
    target.roster = Array(6).fill("archer");
    expect(supplyCapacity(target)).toBe(0);
    const arrival = advanceSupplyEvents(warning.state, 4, sites).changes[0];
    expect(applySupplyReward(target, arrival)).toEqual({ troops: 6, amount: 0, roster: Array(6).fill("archer") });
    expect(supplyCapacity({ ...target, kind: "home", troops: 3 })).toBe(1);
  });

  it("requires legal routes with mobile troops and respects sealed crossings", () => {
    expect(supplyCandidates(board()).length).toBeGreaterThan(0);
    const sites = board();
    sites[1].roster = Array(4).fill("archer");
    expect(supplyCandidates(sites)).toEqual([]);
    sites[1].roster = Array(4).fill("pikeman");
    const blocked = new Set<string>();
    for (let column = -6; column <= 6; column++) for (let row = -6; row <= 6; row++) blocked.add(hexKey({ q: column, r: row }));
    expect(supplyCandidates(sites, blocked)).toEqual([]);
    expect(advanceSupplyEvents(initialSupplyState(), 3, sites, { canSchedule: false }).changes).toEqual([]);
  });

  it("rejects castles, nearby castle sites, full sites and inaccessible boards", () => {
    const sites = board();
    expect(supplyCandidates(sites.map(site => ({ ...site, kind: "castle" })))).toEqual([]);
    expect(supplyCandidates(sites.map(site => ({ ...site, troops: 6 })))).toEqual([]);
    const castles = sites.filter(site => site.role).map(site => ({ ...site, id: `castle-${site.id}`, kind: "castle" as const, role: undefined }));
    expect(supplyCandidates([...sites, ...castles])).toEqual([]);
    expect(supplyCandidates([])).toEqual([]);
  });

  it("limits matches to two different sites spaced six turns apart", () => {
    let state = initialSupplyState();
    const warnings = [];
    for (let turn = 1; turn <= 30; turn++) {
      const result = advanceSupplyEvents(state, turn, board());
      state = result.state;
      warnings.push(...result.changes.filter(event => event.status === "warning"));
    }
    expect(warnings.map(event => event.warnedTurn)).toEqual([3, 9]);
    expect(new Set(warnings.map(event => event.target)).size).toBe(2);
    expect(advanceSupplyEvents(initialSupplyState(), 3, [...board()].reverse())).toEqual(advanceSupplyEvents(initialSupplyState(), 3, board()));
  });

  it("cancels a removed target and preserves warnings and outcomes in downloaded matches", () => {
    const warning = advanceSupplyEvents(initialSupplyState(), 3, board());
    const cancelled = advanceSupplyEvents(warning.state, 4, []).changes[0];
    expect(cancelled.status).toBe("cancelled");
    const file = { ...openMatchTrajectory({ matchId: "supply", opponent: "Ruby", opening: [] }), supplyEvents: [
      { event: warning.changes[0], board: [] }, { event: cancelled, board: [] },
    ] };
    expect(readMatchTrajectoryFile(JSON.parse(JSON.stringify(file)))?.supplyEvents).toEqual(file.supplyEvents);
    expect(readSupplyEvents([{ ...cancelled, arrivalTurn: cancelled.warnedTurn }])).toEqual([]);
  });
});

it("offers different convoy routes based on recent moves and pays the actual holder once", () => {
  const sites = board();
  sites[1].role = "granary";
  const state = {lastTurn:5,events:[]};
  const raid = {kind:"attack" as const,target:"ruby-source"};
  expect(convoyInvitation(state,sites,new Set(),[])?.owner).toBe("player");
  const event = convoyInvitation(state,sites,new Set(),[raid,raid])!.event;
  expect(event.target).toBe("ruby-source");
  const called = {...state,events:[event]};
  expect(convoyInvitation(called,sites,new Set(),[raid,raid])).toBeUndefined();
  sites[1].owner = "player";
  const arrival = advanceSupplyEvents(called,6,sites);
  expect(arrival.changes).toEqual([expect.objectContaining({owner:"player",amount:2})]);
  expect(advanceSupplyEvents(arrival.state,6,sites).changes).toEqual([]);
});

it("uses tone only alongside a matching march and preserves the ordinary route", () => {
  const sites = board();
  sites[1].role = "granary";
  const state = {lastTurn:4,events:[]};
  const raid = {kind:"attack" as const,target:"ruby-source"};
  const aid = {kind:"reinforce" as const,target:"second"};
  const plan = (moves:(typeof raid|typeof aid)[], tone?:string) =>
    convoyInvitation(state,sites,new Set(),moves,tone)!;
  for (const tone of ["threat","boast","fear","weary","insult",undefined]) {
    expect(plan([],tone).influence).toBeUndefined();
    expect(plan([raid],tone).owner).toBe(["threat","boast"].includes(tone ?? "") ? "ruby":"player");
    expect(plan([raid,raid,aid],tone).owner).toBe(["fear","weary"].includes(tone ?? "") ? "player":"ruby");
  }
  const challenge = plan([raid],"boast");
  expect(challenge.alternate?.event.target).toBe(plan([raid]).event.target);
  expect(challenge.baseline).toBe(challenge.alternate?.event.target);
  sites[1].troops = 99;
  expect(plan([raid],"boast").influence).toBeUndefined();
  expect(plan([raid],"boast").alternate?.owner).toBe("player");
});

it("sends the next cart closer to a successful commission only across equally viable routes",()=>{
  const sites = board();
  sites[0].id = "first"; sites[2].position = hexCenter({q:2,r:2});
  sites.push({...sites[0],id:"anchor",position:hexCenter({q:2,r:3})});
  const next = (amount:number,owner:"player"|"ruby",protectedSites:string[]=[]) =>
    advanceSupplyEvents({lastTurn:8,events:[{id:"invited",target:"anchor",status:"delivered",amount,owner,warnedTurn:5,arrivalTurn:6}]},
      9,sites,{protectedSites}).changes[0]?.target;
  expect(next(0,"player")).toBe("first");
  expect(next(2,"ruby")).toBe("first");
  expect(next(2,"player")).toBe("second");
  expect(next(2,"player",["second"])).toBe("first");
  sites[3].owner = "ruby";
  expect(next(2,"player")).toBe(next(0,"player"));
});

it("changes the invitation only when conduct, letter and march agree",()=>{
  const sites=board();
  sites[1].role="granary";
  const state={lastTurn:4,events:[]};
  const raid={kind:"attack" as const,target:"ruby-source"};
  const aid={kind:"reinforce" as const,target:"second"};
  const plan=(tone:string,playerBrokeDeals:number,playerHonoredDeals:number,moves=[raid] as (typeof raid|typeof aid)[])=>
    convoyInvitation(state,sites,new Set(),moves,tone,{playerBrokeDeals,playerHonoredDeals})!;
  expect(plan("insult",0,0).owner).toBe("player");
  expect(plan("insult",1,0)).toMatchObject({owner:"ruby",influence:"insult",alternate:{owner:"player"}});
  expect(plan("insult",1,0,[aid]).influence).toBeUndefined();
  expect(plan("praise",0,1,[raid,raid,aid])).toMatchObject({owner:"player",influence:"praise",alternate:{owner:"ruby"}});
  expect(plan("praise",1,1,[raid,raid,aid]).influence).toBeUndefined();
  expect(state.events).toEqual([]);
});

it("lets choices open a route early and lets it return after a long truce",()=>{
  const sites=board();
  sites[1].role="granary";
  const raid={kind:"attack" as const,target:"ruby-source"};
  const early={lastTurn:1,events:[]};
  expect(convoyInvitation(early,sites,new Set(),[raid])).toBeUndefined();
  expect(convoyInvitation(early,sites,new Set(),[],"threat")).toBeUndefined();
  expect(convoyInvitation(early,sites,new Set(),[raid],"threat")?.owner).toBe("ruby");
  expect(convoyInvitation(early,sites,new Set(),[],undefined,{playerHonoredDeals:1,playerBrokeDeals:0})?.owner).toBe("player");
  const late=convoyInvitation({...early,lastTurn:16},sites,new Set(),[raid,raid])!;
  expect(late.event).toMatchObject({warnedTurn:16,arrivalTurn:17});
  expect(convoyInvitation({...early,lastTurn:16,events:[late.event]},sites,new Set(),[raid])).toBeUndefined();
});
