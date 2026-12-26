import {priceTruce,readDiplomacyState} from "../server/diplomacy-engine";
import {initialCognitionFor,opponentProfile,OPPONENT_PROFILES} from "../server/rival-profiles";
import {answerSeal,settleVow} from "../src/royalLetters";
import { localDecision } from "../src/localDecision";
import { trainPlayer } from "../server/player-network";
import { forecastPlayer } from "../server/player-trajectory";
import { expect, it } from "vitest";
import { hexCenter } from "../server/hex-board";
import { runQueenTurn as runTurn } from "../server/queen-turn";

async function runQueenTurn(...args: Parameters<typeof runTurn>) {
  const result = await runTurn(...args);
  const {body} = result;
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("Expected a turn response");
  return {...result, body: body as Record<string, unknown>};
}
import { planMarch } from "../server/ruby-tactics";
import type { Monument } from "../server/sovereign-engine";

const site = (q: number, owner: Monument["owner"], troops: number, kind = "home"): Monument =>
  ({ name: "Site " + q, owner, troops, kind, position: hexCenter({q,r:0}) });
const state = {
  mode: "turn" as const, liveContext:{tacticalSearch:true}, ignored:true, struck:true, playerTurnsLeft:2,
  monuments:[site(0,"ruby",4,"outpost"),site(1,"player",0),site(2,"player",2)],
  strongholdRoles:{"Site 2":"bridge_head" as const},
};
const forecast = { samples:6, attacks:6, readiness:"tracking" as const, attackProbability:1,
  commitment:1, targets:[{name:"Site 2",probability:1,expectedLoss:1}], pattern:"" };
const plan = (monuments: Monument[], events: unknown = [], protectedFromRuby: string[] = []) =>
  planMarch({...state,monuments,protectedFromRuby},state.strongholdRoles,forecast,events,[],{action:"wait",reason:""});
it("checks bridge defenses and takes a two-point site under pressure", async () => {
  expect((await runQueenTurn(state)).body).toMatchObject({tactical:true,to:"Site 2",amount:4});
  const early = await runQueenTurn({...state,playerTurnsLeft:20});
  expect(early.body).toMatchObject({to:"Site 2",reply:expect.stringContaining("bridge blocks one hit")});
  expect(plan([site(0,"ruby",3,"outpost"),...state.monuments.slice(1)])?.order.to).toBe("Site 1");
  expect(plan(state.monuments,[],["Site 2"])?.order.to).toBe("Site 1");
  expect(plan([{...state.monuments[0],frozenMs:1},...state.monuments.slice(1)])).toBeUndefined();
});
it("changes defense when repeated attacks predict a different target", () => {
  const monuments=[site(0,"ruby",4,"castle"),site(1,"ruby",0),site(2,"ruby",0),site(3,"player",3,"outpost")];
  const events=Array.from({length:6},(_,i)=>({seq:i+1,kind:"attack",target:"Site 2",targetKind:"home"}));
  const search=(history:unknown[])=>planMarch({...state,monuments},{},forecast,history,[],{action:"wait",reason:""});
  expect(search([])?.order.to).toBe("Site 1");
  expect(search(events)).toMatchObject({adapted:true,order:{to:"Site 2",reason:expect.stringContaining("6 times")}});
});
it("keeps ceasefires even after an attack signal", async () => {
  const diplomacy = { turn:3, truce:{endsAfterTurn:4,proposedBy:"player",duration:2} };
  const {body} = await runQueenTurn({...state,diplomacy});
  expect(body).not.toHaveProperty("tactical");
  expect(body).not.toMatchObject({action:"move_troops"});
  expect(body).toMatchObject({reply:expect.stringContaining("1 more round")});
});
it("rejects a grab that leaves a more valuable stronghold open", () => {
  const monuments = [site(0,"ruby",5,"outpost"), site(1,"player",0),site(2,"player",4,"outpost")];
  const result=planMarch({...state,monuments},{"Site 0":"granary"},forecast,[],[],{action:"wait",reason:""});
  expect(result?.order).toMatchObject({to:"Site 2",amount:5});
});

it("Bramble prefers an empty target early but uses the same closing calculation as Ruby", () => {
  const monuments = [site(0,"ruby",6,"outpost"),site(1,"player",0),site(2,"player",2)];
  const choose = (playerTurnsLeft:number, opponent:"Empress Ruby"|"Duke Bramble") =>
    planMarch({...state,monuments,playerTurnsLeft,strongholdRoles:{}},{},forecast,[],[],{action:"wait",reason:""},opponent)?.order.to;
  expect(choose(20,"Empress Ruby")).toBe("Site 2");
  expect(choose(20,"Duke Bramble")).toBe("Site 1");
  expect(choose(2,"Duke Bramble")).toBe(choose(2,"Empress Ruby"));
});

it("Cinder takes a staging post to threaten the next home", () => {
  const monuments = [site(0,"ruby",6,"outpost"),site(1,"player",0,"outpost"),site(2,"player",2)];
  const choose = (opponent:"Empress Ruby"|"Lord Cinder"|"Queen Marigold") =>
    planMarch({...state,monuments,playerTurnsLeft:20,strongholdRoles:{}},{},forecast,[],[],{action:"wait",reason:""},opponent)?.order;
  expect(choose("Empress Ruby")?.to).toBe("Site 2");
  expect(choose("Lord Cinder")?.to).toBe("Site 1");
});

it("explains a recorded stronghold choice after the board changes", async () => {
  const {body} = await runQueenTurn(state);
  const answer = await runQueenTurn({...state,mode:"chat",message:"Why did you do that?",mind:body.mind,
    monuments:[site(0,"ruby",0,"outpost"),site(1,"player",0),site(2,"ruby",1)]});
  expect(answer.body.reply).toMatch(/Site 0 to Site 2.*two points/);
});

it("can explain an attack triggered by a rejected offer", async () => {
  const {body} = await runQueenTurn({...state,diplomacy:{turn:3,spiteTarget:"Site 1"}});
  const answer = await runQueenTurn({...state,mode:"chat",message:"Why did you do that?",mind:body.mind});
  expect(answer.body.reply).toContain("turned down my offer");
});
it("can choose a two-step march over arrows and respects protected targets", () => {
  const monuments = [site(0,"ruby",4,"castle"),site(1,"ruby",0,"outpost"),site(2,"player",2)];
  const choose = (protectedFromRuby: string[]) => planMarch(
    {...state, playerTurnsLeft:16, monuments, protectedFromRuby}, {}, forecast, [], [],
    {action:"arrow_attack",reason:""});
  expect(choose([])?.nextTarget).toBe("Site 2");
  expect(choose(["Site 2"])?.nextTarget).toBeUndefined();
});
it("uses a clear defensive shot before a staging move, respecting cooldown and treaties", () => {
  const battery = {...site(-1,"ruby",2),roster:["archer","archer"]};
  const choose = (cooldown:number, protectedFromRuby:string[] = []) => planMarch({
    ...state,playerTurnsLeft:12,protectedFromRuby,monuments:[
      {...battery,archerCooldownMs:cooldown},site(0,"ruby",4,"castle"),site(1,"ruby",0,"outpost"),
      site(2,"player",2,"outpost"),site(3,"ruby",0)]},
    {},forecast,[],[],{action:"wait",reason:""});
  expect(choose(0)?.order).toMatchObject({action:"arrow_attack",to:"Site 2",amount:2});
  expect(choose(500)?.order.action).not.toBe("arrow_attack");
  expect(choose(0,["Site 2"])?.order.action).not.toBe("arrow_attack");
});

it("switches from taking L to defending O only when prior attacks continued from the captured outpost", async () => {
  // Reduced from a recorded match. Both sides have the armory bonus.
  const post = (name: string, troops: number, q: number, r: number): Monument => ({
    name, troops, position: hexCenter({ q, r }), owner: name.startsWith("R-") ? "ruby" : "player",
    kind: name === "R-Palace" ? "castle" : "outpost",
  });
  const monuments = [
    post("R-Palace", 4, -11, 0), post("R-M", 5, -10, 5), post("R-O", 1, -9, 3),
    post("R-T", 2, -6, -3), post("P-L", 0, -2, -6), post("P-B", 4, -5, 3), post("P-A", 1, -6, 5),
  ];
  const choose = async (chain: boolean) => (await runQueenTurn({
    ...state, monuments, playerTurnsLeft: 8,
    liveContext: { tacticalSearch: true, rubyArmory: true, playerArmory: true },
    strongholdRoles: { "R-M": "watchtower", "R-T": "armoury", "P-L": "shrine", "P-B": "granary", "P-A": "bridge_head" },
    playerEvents: ["R-M", "R-N", "R-P", "P-A"].map((target, i, targets) => ({
      seq: i + 1, source: chain && i ? targets[i - 1] : "P-B", target, targetKind: "outpost",
      kind: "attack", commitment: .8, resistance: 0,
    })),
  })).body;
  expect(await choose(false)).toMatchObject({to: "P-L"});
  expect(await choose(true)).toMatchObject({to: "R-O", reason: expect.stringContaining("Every time you attacked an outpost")});
});

const readBoard = (monuments: Monument[], history: unknown[], opponent: Parameters<typeof planMarch>[6], protectedFromRuby: string[] = []) =>
  planMarch({...state, playerTurnsLeft:16, monuments, protectedFromRuby, strongholdRoles:{}}, {},
    {...forecast,targets:[]}, history, [], {action:"wait",reason:""}, opponent);

it.each(["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const)(
  "%s cuts a repeated route, respects protection and changes course when the player moves on", opponent => {
    const board = [site(0,"ruby",4,"outpost"),site(1,"player",0,"outpost"),site(2,"player",0,"outpost")];
    const events = [1,2,3,4].map(seq => ({seq, kind:"reinforce",targetKind:"outpost",target:seq<=2?"Site 2":"Other"}));
    const choose = (count:number, protectedSites?:string[]) => readBoard(board,events.slice(0,count),opponent,protectedSites);
    expect(choose(1)?.order.to).toBe("Site 1");
    expect(choose(2)).toMatchObject({adapted:true, order:{to:"Site 2",reason:expect.stringContaining("2 of your last 2")}});
    expect(choose(2,["Site 2"])?.order.to).toBe("Site 1");
    expect(choose(4)).toMatchObject({adapted:false, order:{to:"Site 1"}});
  });

it("learns to cover an exposed post after empty-site raids and unlearns it after defended attacks", () => {
  const board = [site(0,"ruby",1,"outpost"),site(1,"ruby",0,"outpost"),site(2,"player",0,"outpost"),site(3,"player",1,"outpost")];
  const choose = (...attacks:number[]) => readBoard(board,attacks.map((resistance,i) =>
    ({seq:i+1,kind:"attack",target:"Other",source:"Home",targetKind:"home",resistance})), "Empress Ruby");
  expect(choose(0)?.order.to).toBe("Site 2");
  expect(choose(0,0)).toMatchObject({adapted:true,order:{to:"Site 1"}});
  expect(choose(0,0,1,1)).toMatchObject({adapted:false,order:{to:"Site 2"}});
});

it("Marigold keeps her launch post against a repeated advance while still taking the home", () => {
  const board = [site(0,"ruby",4,"outpost"),site(1,"player",1),site(2,"player",2,"outpost")];
  const choose = (chain:boolean) => readBoard(board,[0,1,2].map(i => ({
    seq:i+1,kind:"attack",target:i===2?"Site 2":"Other"+i,
    source:chain && i ? "Other"+(i-1) : "Home",targetKind:"outpost",resistance:.3,
  })),"Queen Marigold",["Site 2"]);
  expect(choose(false)?.order).toMatchObject({to:"Site 1",amount:3});
  expect(choose(true)).toMatchObject({adapted:true,order:{to:"Site 1",amount:2,
    reason:expect.stringContaining("leaving guards at Site 0")}});
});

it("Cinder keeps a launch post guarded when the next capture exposes it", () => {
  // Site 2 is protected from Cinder and can already take Home 3.
  // Avoid creating a second opening even though the worst single reply is unchanged.
  const board = [site(0,"ruby",6,"outpost"),site(1,"player",0,"outpost"),
    site(2,"player",2,"outpost"),site(3,"ruby",0)];
  const move = readBoard(board,[],"Lord Cinder",["Site 2"]);
  expect(move?.order).toMatchObject({from:"Site 0",to:"Site 1"});
  expect(move?.order.amount).toBeGreaterThanOrEqual(2);
  expect(move?.order.amount).toBeLessThanOrEqual(4);
});

it("uses local training to choose between reachable sites without overriding the endgame or a truce", () => {
  const monuments = [site(0,"ruby",5,"outpost"),site(1,"player",0),site(2,"player",0,"outpost"),site(3,"player",5,"castle")];
  const choose = (kind: number, playerTurnsLeft = 16, blocked = false) => {
    const position = {...state, monuments, playerTurnsLeft, strongholdRoles:{}};
    const prediction = trainPlayer(Array.from({length:12}, () => [1,5,5,kind]), [1,5,5,0]);
    const read = forecastPlayer(position, [], blocked, undefined, prediction);
    if (blocked) expect(read.preferred).toBeUndefined();
    return planMarch(position, {}, read, [], [], {action:"wait",reason:""})?.order.to;
  };
  expect(choose(0)).toBe("Site 1");
  expect(choose(1)).toBe("Site 2");
  expect(choose(0,2)).toBe(choose(1,2));
  expect(choose(0,16,true)).toBe(choose(1,16,true));
});

it("covers a raid of the player's usual size even when a full raid would still succeed", () => {
  const monuments = [site(0,"ruby",4,"castle"), site(1,"ruby",0), site(2,"player",6,"outpost")];
  const choose = (commitment:number) => planMarch({...state,playerTurnsLeft:16,strongholdRoles:{},monuments},{},
    {...forecast,targets:[],preferred:{kind:"home",confidence:1}},
    [1,2,3].map(seq => ({seq,kind:"attack",source:"Old "+seq,target:"Home A",targetKind:"home",commitment,resistance:.5})),
    [],{action:"wait",reason:""});
  expect(choose(.67)?.order.amount).toBe(4);
  expect(choose(.67)).toMatchObject({adapted:true, intent:"protect", order:{reason:expect.stringContaining("You attacked homes 3 times")}});
  expect(choose(.33)?.order.amount).toBeLessThan(4);
});

it("sets up a comeback, then rechecks the target before the last reply", () => {
  const decide = (turns:number, guards:number, safe:string[] = []) =>
    planMarch({...state,playerTurnsLeft:turns,protectedFromRuby:safe,monuments:[
      site(0,"ruby",turns === 4 ? 4 : 1,"castle"),site(1,"ruby",guards,"outpost"),
      site(2,"player",3,"outpost"),site(3,"player",4),site(4,"player",4,"castle"),
    ]},{},forecast,[],[],{action:"wait",reason:""});
  const setup = decide(4,1);
  expect(setup).toMatchObject({order:{from:"Site 0",to:"Site 1"},nextTarget:"Site 2"});
  expect(setup!.order.amount).toBeGreaterThanOrEqual(3);
  expect(decide(2,4)?.order.to).toBe("Site 2");
  expect(decide(2,4,["Site 2"])?.order.to).not.toBe("Site 2");
});

it("does not shuttle the same force between posts to threaten a site already in reach", () => {
  const board = [site(0,"ruby",1,"outpost"),site(1,"ruby",0,"outpost"),
    site(2,"player",0,"outpost"),site(7,"player",2,"outpost")];
  expect(readBoard(board,[],"Duke Bramble")?.order).toMatchObject({from:"Site 0",to:"Site 2"});
});

it("Bramble stages only the pikemen needed to take a site and accounts for the bridge", () => {
  const board = [site(0,"ruby",8,"castle"),site(1,"ruby",1,"outpost"),site(2,"player",1)];
  const prepare = (bridge:boolean) => planMarch({...state,playerTurnsLeft:18,monuments:board},
    bridge ? state.strongholdRoles : {},forecast,[],[],{action:"wait",reason:""},"Duke Bramble");
  expect(prepare(false)).toMatchObject({order:{amount:1,to:"Site 1"},nextTarget:"Site 2"});
  const split = [...board,site(3,"player",2)];
  const reserve = readBoard(split, [], "Duke Bramble");
  expect(reserve?.order.amount).toBeGreaterThan(1);
  expect(reserve?.order.reason).toContain("either Site 2 or Site 3");
  expect(readBoard(split, [], "Duke Bramble", ["Site 3"])?.order.amount).toBe(1);
  expect(prepare(true)).toMatchObject({order:{amount:2,to:"Site 1"},nextTarget:"Site 2"});
});

it("Bramble reserves a second raid and drops it under a treaty", () => {
  const board = [site(0,"ruby",4,"outpost"),site(1,"player",0),site(2,"player",1)];
  const raid = readBoard(board,[],"Duke Bramble");
  expect(raid?.order.amount).toBe(1);
  expect(raid?.nextTarget).toBe("Site 2");
  expect(readBoard(board,[],"Duke Bramble",["Site 2"])?.nextTarget).toBeUndefined();
});

it("Cinder only threatens two targets if the surviving troops can take both individually", () => {
  const board = [site(0,"ruby",6,"outpost"),site(1,"player",1,"outpost"),site(2,"player",1),site(3,"player",2)];
  const fork = readBoard(board,[],"Lord Cinder");
  expect(fork?.order.reason).toContain("either Site 2 or Site 3");
  board[3].troops = 9;
  expect(readBoard(board,[],"Lord Cinder")?.order.reason).not.toContain("either");
});

it("learns whether the player contests reachable losses and discounts stale choices", async () => {
  const {readMarchEvents, retakeEstimate} = await import("../server/player-trajectory");
  const choices = readMarchEvents(Array.from({length:8},(_,i) => ({
    seq:i+1, kind:"attack", targetKind:"home", target:i<3?"H":"X", contested:"H",
  })));
  expect(retakeEstimate(choices.slice(0,1))).toBeUndefined();
  expect(retakeEstimate(choices.slice(0,3))?.probability).toBeGreaterThan(.7);
  expect(retakeEstimate(choices)?.probability).toBeLessThan(.4);
  expect(retakeEstimate(choices.map(({contested,...move}) => move))).toBeUndefined();
});

it("Cinder prepares a counterattack only if the predicted raid leaves beatable survivors", () => {
  const monuments = [site(0,"ruby",3,"outpost"),site(-1,"player",0,"outpost"),
    site(1,"player",0,"outpost"),site(6,"ruby",0),site(7,"player",3,"outpost")];
  const events = Array.from({length:6},(_,i) => ({seq:i+1,kind:"attack",target:"Other",targetKind:"home",commitment:.75}));
  const choose = (force:number) => planMarch({...state,monuments,strongholdRoles:{},playerTurnsLeft:12},{},
    {...forecast, preferred:{kind:"home",confidence:1,force}, targets:[{name:"Site 6",probability:1,expectedLoss:0}]},
    events,[],{action:"wait",reason:""},"Lord Cinder");
  expect(choose(.5)).toMatchObject({adapted:true,order:{to:"Site 1",amount:3,reason:expect.stringContaining("strike back")}});
  expect(choose(1)?.order.to).toBe("Site -1");
  // Taking Blue's castle does not allow Cinder to raid a home from it.
  monuments[2].kind = "castle";
  expect(choose(.5)?.order.reason).not.toContain("strike back");
});

it("lets Marigold use a learned forecast before she has live attacks", () => {
  const monuments = [site(0,"ruby",2,"castle"),site(1,"ruby",0),site(2,"ruby",0),site(3,"player",2,"outpost")];
  const guard = (name: string) => planMarch({...state,monuments,playerTurnsLeft:22},{},
    {...forecast, samples:0, attacks:0, readiness:"learning", preferred:{kind:"home",confidence:1,force:.5},
      targets:[{name,probability:1,expectedLoss:0}]},[],[],{action:"wait",reason:""},"Queen Marigold");
  expect(guard("Site 1")?.order.to).toBe("Site 1");
  expect(guard("Site 2")?.order.to).toBe("Site 2");
});

it("Marigold covers a predicted smaller raid even when the full army would overwhelm her", () => {
  const monuments = [site(0,"ruby",2,"castle"),site(1,"ruby",0),site(2,"ruby",0),site(3,"player",5,"outpost")];
  const events = Array.from({length:6},(_,i) => ({seq:i+1,kind:"attack",target:"Other",targetKind:"home",commitment:.4}));
  const guard = (name:string) => planMarch({...state,monuments,playerTurnsLeft:14},{},
    {...forecast, commitment:.4, targets:[{name,probability:1,expectedLoss:0}]},events,[],
    {action:"wait",reason:""},"Queen Marigold");
  for (const name of ["Site 1","Site 2"])
    expect(guard(name)).toMatchObject({adapted:true,order:{to:name,amount:2,reason:expect.stringContaining(name)}});
});

it("explains buying protection without creating an offer", async () => {
  const {body} = await runQueenTurn({...state,mode:"chat",message:"Why would I pay you for protection?"});
  expect(body.reply).toContain("keep one site safe");
  expect(body.offerReply).toBeFalsy();
});

it("keeps the final reply for play when a deal would normally be offered", async () => {
  const play = async (playerTurnsLeft: number, trailing = false) => (await runQueenTurn({
    liveContext:{tacticalSearch:true}, strongholdRoles:trailing ? {"Your Castle":"granary"} : {},
    mode:"turn",playerTurnsLeft,cognition:{desperation:.8,territorialPressure:.6},
    monuments:[
      {name:"Empress Ruby Palace",owner:"ruby",troops:4,kind:"castle"},
      {name:"Your Castle",owner:"player",troops:16,kind:"castle"},
    ],
  })).body;
  expect((await play(10)).offerReply).toBeTruthy();
  expect((await play(6)).offerReply).toBeFalsy();
  expect((await play(6,true)).offerReply).toBeFalsy();
  expect((await play(2)).offerReply).toBeFalsy();
});

it("ends overtime with a legal capture even when the player can immediately retake it", async () => {
  const overtime = {...state, playerTurnsLeft:0, suddenDeath:true, strongholdRoles:{},
    monuments:[site(0,"ruby",1,"outpost"),site(1,"player",0,"outpost"),site(2,"player",5,"outpost"),site(-1,"ruby",4)]};
  for (const opponent of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"]) {
    expect((await runQueenTurn({...overtime, opponent})).body).toMatchObject({
      action:"move_troops", from:"Site 0", to:"Site 1", amount:1, reply:expect.stringContaining("overtime"),
    });
  }
  const capture = (protectedFromRuby:string[], roles:typeof state.strongholdRoles | {"Site 1":"bridge_head"}) =>
    planMarch({...overtime,protectedFromRuby},roles,forecast,[],[],{action:"wait",reason:""},"Empress Ruby",true);
  expect(capture(["Site 1"],state.strongholdRoles)).toBeUndefined();
  expect(capture([],{"Site 1":"bridge_head"})).toBeUndefined();
});

it("refuses a player truce that leaves too few attacks to catch up", async () => {
  const ask = async (playerTurnsLeft:number) => (await runQueenTurn({
    mode:"chat", opponent:"Queen Marigold", playerTurnsLeft, liveContext:{tacticalSearch:true},
    message:"Can we have a truce for 2 rounds?", diplomacy:{turn:10,deals:[],history:[]},
    monuments:[site(0,"ruby",4,"outpost"), ...[1,2,3,4,5,6,7].map(i => site(i,"player",2))],
  })).body;
  expect(await ask(7)).toMatchObject({reply:expect.stringContaining("one round")});
  expect(await ask(5)).toMatchObject({reply:expect.stringContaining("can’t catch up")});
  expect((await ask(9)).reply).not.toContain("catch up");
});

it("weighs a secure capture against a truce without publishing both", async () => {
  const choose = async (castle: number, playerTurnsLeft = 14) => (await runQueenTurn({
    mode: "turn", playerTurnsLeft, liveContext: { tacticalSearch: true },
    cognition: { desperation: 1, territorialPressure: 1 },
    diplomacy: { turn: 6, deals: [], history: [] },
    monuments: [site(0,"ruby",4,"outpost"), site(1,"player",0,"outpost"),
      site(2,"player",0), site(castle,"player",9,"castle"), site(-12,"ruby",0,"castle"),site(-14,"player",0)],
  })).body;
  expect(await choose(3, 12)).not.toHaveProperty("truceTerms", expect.anything());
  expect(await choose(3, 10)).not.toHaveProperty("truceTerms", expect.anything());
  expect(await choose(3, 7)).not.toHaveProperty("truceTerms", expect.anything());
  const tied = await runQueenTurn({
    mode:"turn", playerTurnsLeft:7, liveContext:{tacticalSearch:true},
    cognition:{ desperation:1, territorialPressure:1 }, diplomacy:{ turn:10, deals:[], history:[] },
    monuments:[site(0,"ruby",1,"outpost"),site(-1,"ruby",1,"castle"),
      site(1,"player",5,"outpost"),site(3,"player",9,"castle")],
  });
  expect(tied.body.truceTerms).toBeUndefined();
  const request = await runQueenTurn({
    mode:"chat", message:"Can we have a truce for 2 rounds?", playerTurnsLeft:3,
    liveContext:{tacticalSearch:true}, diplomacy:{turn:12,deals:[],history:[]},
    monuments:[site(0,"ruby",4,"outpost"),site(1,"player",4,"outpost")],
  });
  expect(request.body.reply).toContain("We’re tied");
  expect(request.body.truceTerms).toBeUndefined();
  const secure = await choose(15);
  expect(secure).toMatchObject({action:"move_troops",to:"Site 1"});
  for (const field of ["offerReply","truceTerms","diplomacy"]) expect(secure).not.toHaveProperty(field, expect.anything());
  expect(await choose(3)).toMatchObject({action:"wait",truceTerms:{duration:3}});
});

it("Ruby threatens a launch site only when the predicted march would leave it open", () => {
  const monuments = [site(0,"ruby",4,"outpost"), site(-2,"player",1), site(4,"player",0,"outpost"),
    site(6,"ruby",0), site(7,"player",4,"outpost")];
  const events = [1,2,3,4,5,6].map(seq => ({seq,kind:"attack",target:"Other",targetKind:"home"}));
  const play = (commitment:number, protectedFromRuby:string[] = []) => planMarch({
    ...state, playerTurnsLeft:12, monuments, protectedFromRuby,
  }, {"Site 7":"bridge_head"}, {...forecast,commitment,targets:[{name:"Site 6",probability:1,expectedLoss:1}]},
    events,[],{action:"wait",reason:""});
  expect(play(1)).toMatchObject({adapted:true,nextTarget:"Site 7",order:{to:"Site 4",reason:expect.stringContaining("If you send troops away")}});
  expect(play(.25)?.order.to).toBe("Site -2");
  expect(play(1,["Site 7"])?.order.to).toBe("Site -2");
});

it("only seals a bridge when doing so cuts off a winning attack", async () => {
  const crossing = (troops: number, bypass = false) => runQueenTurn({
    mode: "turn", playerTurnsLeft: 12, liveContext: { tacticalSearch: true },
    strongholdRoles: { "P-A": "bridge_head" },
    monuments: [
      { ...site(-10, "player", troops, "outpost"), origin:"ruby", name: "R-M", displayName: "M", position: hexCenter({ q: -10, r: 5 }) },
      { ...site(-11, "ruby", 6, "castle"), origin:"ruby", name: "R-Palace" },
      { ...site(-6, "ruby", 1, "outpost"), origin:"player", name: "P-A", displayName: "A", position: hexCenter({ q: -6, r: 5 }) },
      ...(bypass ? [{ ...site(-5, "player", 3, "outpost"), name: "P-B", position: hexCenter({ q: -5, r: 5 }) }] : []),
    ],
  });
  expect((await crossing(3)).body).toMatchObject({action:"close_bridge", at:"P-A", reason:expect.stringContaining("Outpost A from Outpost M")});
  expect((await crossing(2)).body).not.toMatchObject({action:"close_bridge"});
  expect((await crossing(3,true)).body).not.toMatchObject({action:"close_bridge"});
});

it("keeps the march when shooting one outpost cannot stop the other", () => {
  const battery = {...site(-1,"ruby",2),roster:["archer","archer"]};
  const result = planMarch({...state,playerTurnsLeft:12,monuments:[
    battery,site(0,"ruby",4,"castle"),site(1,"ruby",0,"outpost"),
    site(2,"player",2,"outpost"),site(3,"player",2,"outpost")]},
    {},forecast,[],[],{action:"wait",reason:""});
  expect(result?.order.action).toBe("move_troops");
});

it("returns to the ruler's strategy when the rejected offer names an unreachable site", async () => {
  const {body} = await runQueenTurn({...state,diplomacy:{turn:3,spiteTarget:"Lost site"}});
  expect(body.to).toBe("Site 2");
  const answer = await runQueenTurn({...state,mode:"chat",message:"Why did you do that?",mind:body.mind});
  expect(answer.body.reply).not.toContain("turned down my offer");
});

it("changes which flank to guard from learned preferences before a new match has a history", () => {
  const monuments = [site(0,"ruby",4,"castle"),site(1,"ruby",0),site(-1,"ruby",1),
    site(-2,"player",2,"outpost"),site(2,"player",2,"outpost")];
  const choose = (empty: number) => planMarch({...state,monuments,playerTurnsLeft:14},{},
    {...forecast,choice:[0,empty,0],targets:[],samples:0,attacks:0,readiness:"learning"},
    [],[],{action:"wait",reason:""},"Queen Marigold")?.order.to;
  expect(choose(.6)).toBe("Site 1");
  expect(choose(-.6)).toBe("Site -1");
});

it("Marigold covers alternating small and large raids even when their average stays the same", () => {
  const monuments = [site(0,"ruby",5,"castle"), site(1,"ruby",0), site(2,"ruby",0), site(3,"player",6,"outpost")];
  const guard = (spread: number, targetKind = "home") => planMarch({...state,monuments,strongholdRoles:{},playerTurnsLeft:14},{},
    {...forecast,commitment:.5}, Array.from({length:6},(_,i) => ({
      seq:i+1,kind:"attack",target:"Other",targetKind,commitment:(3 + (i%2 ? spread : -spread))/6,
    })),[],{action:"wait",reason:""},"Queen Marigold")?.order;
  expect(guard(0)).toMatchObject({to:"Site 2",amount:3});
  expect(guard(1)).toMatchObject({to:"Site 2",amount:4});
  expect(guard(2)).toMatchObject({to:"Site 2",amount:5});
  expect(guard(2,"outpost")).toEqual(guard(0));
});

it("saves the final lead with a partial volley only if no other attack gets through", async () => {
  const battery = {...site(-4,"ruby",2),roster:["archer","archer"]};
  const board = {...state,monuments:[battery,site(0,"ruby",2),site(1,"player",4,"outpost"),site(6,"player",0)],
    strongholdRoles:{"Site 0":"granary" as const}};
  const choose = (monuments = board.monuments, roles: Parameters<typeof planMarch>[1] = board.strongholdRoles) =>
    planMarch({...board,monuments},roles,forecast,[],[],{action:"wait",reason:""})?.order;
  expect(choose()).toMatchObject({action:"arrow_attack",to:"Site 1",amount:2});
  expect(choose(undefined,{...board.strongholdRoles,"Site 1":"bridge_head"})?.action).not.toBe("arrow_attack");
  expect(choose([...board.monuments,site(-1,"player",3,"outpost")])?.action).not.toBe("arrow_attack");
  expect((await runQueenTurn(board)).body).toMatchObject({tactical:true,action:"arrow_attack",to:"Site 1"});
});

it("Bramble baits a habitual retake only when his reserve can raid the vacated stronghold", () => {
  const choose = (retakes:boolean, force=1, protectedFromRuby:string[]=[]) => planMarch({
    ...state,playerTurnsLeft:12,protectedFromRuby,
    monuments:[site(0,"ruby",5,"outpost"),site(1,"player",0),site(2,"player",4,"outpost")]},
    {"Site 2":"bridge_head"},{...forecast,commitment:force},Array.from({length:6},(_,i)=>({
      seq:i+1,kind:"attack",targetKind:"home",target:retakes?"H":"X",contested:"H",commitment:force
    })),[],{action:"wait",reason:""},"Duke Bramble");
  expect(choose(true)).toMatchObject({order:{to:"Site 1",amount:1},nextTarget:"Site 2"});
  expect(choose(false)?.nextTarget).toBeUndefined();
  expect(choose(true,.25)?.nextTarget).toBeUndefined();
  expect(choose(true,1,["Site 2"])?.nextTarget).toBeUndefined();
});

it("guards an empty launch site before one pikeman can take two sites in a row", () => {
  const choose = (kind: string, troops: number) => {
    const monuments = [site(0,"ruby",3,"castle"), site(1,"ruby",0), site(2,"ruby",troops,kind),
      site(4,"ruby",0), site(3,"player",1,"outpost")];
    return planMarch({...state, monuments, playerTurnsLeft:4}, {}, {...forecast,targets:[]}, [], [],
      {action:"wait",reason:""})?.order.to;
  };
  expect(choose("home",0)).toBe("Site 1");
  expect(choose("outpost",0)).toBe("Site 2");
  expect(choose("outpost",1)).toBe("Site 1");
});

it("keeps the ruler's strategy for a second attack but prioritizes the final score", () => {
  const monuments = [site(0,"ruby",4,"outpost"),site(1,"player",0,"outpost"),
    site(2,"player",0,"outpost"),site(3,"ruby",0)];
  const decide = (turns:number, ruler:"Queen Marigold" | "Lord Cinder") =>
    planMarch({...state,monuments,playerTurnsLeft:turns}, {}, {...forecast,targets:[]}, [], [],
      {action:"wait",reason:""}, ruler);
  const behind = [site(0,"ruby",4,"outpost"),site(1,"player",0),...[20,21,22,23,24].map(q=>site(q,"player",0))];
  const reply = planMarch({...state,monuments:behind},{"Site 1":"shrine"}, {...forecast,targets:[]},[],[],{action:"wait",reason:""});
  expect(reply?.order.reason).toContain("leaves me 2 points behind");
  const defense = decide(4,"Queen Marigold");
  const push = decide(4,"Lord Cinder");
  expect(defense?.order.amount).toBeLessThan(push!.order.amount!);
  expect(push?.nextTarget).toBe("Site 2");
  expect(decide(2,"Queen Marigold")?.order).toEqual(decide(2,"Lord Cinder")?.order);
});

it("takes a secure site instead of asking for payment to spare it", async () => {
  const choose = async (q:number) => (await runQueenTurn({
    mode:"turn", playerTurnsLeft:6, liveContext:{tacticalSearch:true},
    cognition:{aggression:1,confidence:1}, diplomacy:{turn:10,deals:[],history:[]},
    monuments:[site(-2,"ruby",8,"castle"),site(0,"ruby",4,"outpost"),
      site(q,"player",0),site(18,"player",4,"castle")],
  })).body;
  expect((await choose(15)).tributeTerms).toBeUndefined();
  const hit = await choose(1);
  expect(hit).toMatchObject({action:"move_troops", to:"Site 1"});
  expect(hit.tributeTerms).toBeUndefined();
});

it("Cinder funds two attack routes only while both are open and manned", () => {
  const board = [site(0,"ruby",6,"outpost"),site(1,"player",1,"outpost"),site(2,"player",1),
    site(5,"ruby",2,"outpost"),site(7,"player",1)];
  const split = "attack Site 2 from Site 1 or Site 7 from Site 5";
  expect(readBoard(board, [], "Lord Cinder")?.order.reason).toContain(split);
  expect(readBoard(board, [], "Lord Cinder", ["Site 7"])?.order.reason).not.toContain(split);
  board[3].troops = 1;
  expect(readBoard(board, [], "Lord Cinder")?.order.reason).not.toContain(split);
});

it("does not charge for protection at an unreachable home when the local plan is to reinforce", async () => {
  const choose = async (tacticalSearch: boolean) => (await runQueenTurn({
    mode:"turn", playerTurnsLeft:14, liveContext:{tacticalSearch},
    cognition:{confidence:.4, aggression:.9}, diplomacy:{turn:6,deals:[],history:[]},
    monuments:[site(0,"ruby",20,"castle"),site(1,"ruby",1,"outpost"),site(-1,"ruby",4),
      site(-2,"ruby",4),site(14,"player",4),site(15,"player",6,"castle"),site(3,"player",5,"outpost")],
  })).body;
  expect(await choose(false)).toMatchObject({tributeTerms:{protectedMonument:"Site 14"}});
  const local = await choose(true);
  expect(local).toMatchObject({action:"move_troops"});
  for (const field of ["offerReply","tributeTerms","diplomacy"]) expect(local).not.toHaveProperty(field, expect.anything());
});

it("takes the defended bridge before Blue can use it for two captures", () => {
  const monuments = [site(0,"ruby",0,"outpost"), site(1,"ruby",4,"outpost"),
    site(2,"player",2,"outpost"), site(3,"player",0,"outpost")];
  const before = structuredClone(monuments);
  const result = planMarch({...state,playerTurnsLeft:4,monuments}, state.strongholdRoles, forecast, [], [], {action:"wait",reason:""});
  expect(result?.order).toMatchObject({from:"Site 1", to:"Site 2", amount:4});
  expect(monuments).toEqual(before);
});

it("drops an old target to stop a winning attack in overtime", async () => {
  const battery = {...site(-4,"ruby",2),roster:["archer","archer"]};
  const overtime = {...state, playerTurnsLeft:0, suddenDeath:true, opponent:"Lord Cinder",
    liveContext:{tacticalSearch:true,nextTarget:"Site 6"}, strongholdRoles:{},
    monuments:[battery,site(0,"ruby",2),site(1,"player",4,"outpost"),site(6,"player",0)]};
  expect((await runQueenTurn(overtime)).body).toMatchObject({action:"arrow_attack",to:"Site 1",amount:2});
});

it("shifts reserves away from repeated volleys only while a battery can fire", () => {
  const search = (volleyTargets: string[], cooldown = 0, frozenMs = 0) => planMarch({
    ...state, playerTurnsLeft: 14, liveContext: {tacticalSearch:true, volleyTargets},
    monuments: [site(0,"ruby",4,"castle"), site(1,"ruby",0,"outpost"), site(-1,"ruby",0,"outpost"),
      site(3,"player",3,"outpost"), {...site(2,"player",3), roster:["archer","archer","archer"], archerCooldownMs:cooldown, frozenMs}],
  }, {}, {...forecast,targets:[]}, [], [], {action:"wait",reason:""});
  const normal = search([]);
  expect(normal?.order.to).toBe("Site 1");
  const hits = ["Site 1","Site 1","Site 1"];
  expect(search(hits)).toMatchObject({adapted:true,order:{to:"Site -1"}});
  expect(search(hits,5000)).toEqual(normal);
  expect(search(hits,0,5000)).toEqual(normal);
  expect(search(["unknown"])).toEqual(normal);
});

it("lets Cinder seize the three-point Palace even early in the war", () => {
  const monuments = [site(0,"ruby",4,"outpost"), site(2,"ruby",2,"outpost"),
    site(-2,"player",1,"castle"), site(6,"player",5,"outpost"),
    ...Array.from({length:5}, (_,i) => site(15+i,"player",0))];
  const choose = (playerTurnsLeft:number) => planMarch({...state, monuments, playerTurnsLeft,
    liveContext:{tacticalSearch:true,nextTarget:"Site -2"}}, {"Site 2":"watchtower"},
    forecast, [], [], {action:"wait",reason:""}, "Lord Cinder");
  expect(choose(24)?.order.to).toBe("Site -2");
  expect(choose(10)?.order.to).toBe("Site -2");
});

it("keeps the palace guarded when losing it opens two undefended homes", () => {
  const choose = (home:number) => planMarch({...state, playerTurnsLeft:16, monuments:[
    site(0,"ruby",3,"castle"),site(-3,"ruby",0),site(home,"ruby",0),
    site(3,"ruby",2,"outpost"),site(5,"player",3,"outpost"),site(7,"player",0),
  ]},{},forecast,[],[],{action:"wait",reason:""})?.order;
  expect(choose(-9)).toMatchObject({from:"Site 3",to:"Site 7",amount:1});
  expect(choose(-4)).toMatchObject({from:"Site 3",to:"Site 7",amount:1});
});

it("stops a lone pikeman from taking an empty site even late in the match", () => {
  const choose = (playerTurnsLeft:number) => planMarch({...state, playerTurnsLeft, monuments:[
    {...site(-6,"ruby",3),roster:["archer","archer","archer"]},
    site(0,"ruby",0,"outpost"), site(1,"player",1,"outpost"),
  ]},{},forecast,[],[],{action:"wait",reason:""},"Lord Cinder");
  for (const left of [8,4]) expect(choose(left)?.order).toMatchObject({action:"arrow_attack",to:"Site 1"});
});

it("Marigold breaks a tie between empty posts by checking the next capture", () => {
  const choose = (home:number) => planMarch({...state, playerTurnsLeft:16, monuments:[
    site(0,"ruby",1,"outpost"), site(-3,"player",0,"outpost"), site(3,"player",0,"outpost"),
    site(home,"player",0), site(-6,"ruby",0),
  ]},{},{...forecast,targets:[]},[],[],{action:"wait",reason:""},"Queen Marigold")?.order.to;
  expect(choose(12)).toBe("Site -3");
  expect(choose(6)).toBe("Site 3");
});

it("Cinder changes his route against a player who repeatedly guards the warned site", () => {
  const board = [
    ["Palace", -11, 0, "player", 2], ["M", -10, 5, "ruby", 5],
    ["O", -9, 3, "ruby", 0], ["U", -8, -3, "ruby", 0], ["N", -12, 4, "player", 1],
  ] as const;
  const monuments = board.map(([name,q,r,owner,troops]) => ({
    ...site(q,owner,troops,name === "Palace" ? "castle" : "outpost"), name, position:hexCenter({q,r})
  }));
  const choose = (answers:boolean[]) => planMarch({...state,playerTurnsLeft:12,monuments},
    {M:"watchtower"},{...forecast,targets:[]},answers.map((guard, i) => ({
      seq:i+1,kind:"reinforce",targetKind:"home",target:"Home "+i,warned:guard ? "Home "+i : "Other",
      commitment:1,resistance:0,
    })),[],{action:"wait",reason:""},"Lord Cinder")?.order;
  expect(choose(Array(5).fill(false))?.to).toBe("N");
  expect(choose(Array(5).fill(true))).toMatchObject({to:"O",reason:expect.stringContaining("5 out of 5")});
  expect(choose([...Array(5).fill(true),...Array(6).fill(false)])?.to).toBe("N");
});

it("recognizes a blocked plan only when the original attack no longer works", () => {
  const change = (guards:number) => planMarch({...state,playerTurnsLeft:14,
    monuments:[site(0,"ruby",4,"outpost"),site(1,"player",guards),site(2,"player",0)],
    liveContext:{plannedAttack:"Site 1",plannedLaunch:"Site 0"}}, {"Site 2":"granary"},
    forecast,[],[],{action:"wait",reason:""})?.order.reason;
  expect(change(4)).toContain("can’t take Site 1 from Site 0");
  expect(change(1)).not.toContain("anymore");
});

it("Cinder rebuilds an empty front through the palace, then takes the exposed site", () => {
  const home = site(-4,"ruby",3);
  const palace = {...site(0,"ruby",0,"castle"),displayName:"Palace"};
  const post = site(4,"ruby",0,"outpost");
  const target = site(8,"player",1);
  const monuments = [home,palace,post,target];
  const step = (turns:number, nextTarget?:string) => planMarch({
    ...state, monuments, playerTurnsLeft:turns, liveContext:{tacticalSearch:true,nextTarget},
  },{},forecast,[],[],{action:"wait",reason:""},"Lord Cinder");
  expect(step(4)).toBeUndefined();
  post.troopCap = 1;
  expect(step(6)).toBeUndefined();
  post.troopCap = 6;
  const start = step(6);
  expect(start).toMatchObject({order:{from:home.name,to:palace.name},nextTarget:target.name});
  home.troops -= start!.order.amount!;
  palace.troops = start!.order.amount!;
  const advance = step(4,start!.nextTarget);
  expect(advance?.order).toMatchObject({from:palace.name,to:post.name});
  palace.troops -= advance!.order.amount!;
  post.troops = advance!.order.amount!;
  expect(step(2,advance!.nextTarget)?.order).toMatchObject({from:post.name,to:target.name});
});

it("splits the opening by strategy when both river crossings are available", () => {
  // Reduced from a live match. The southern bridge leads to a second attack,
  // while the northern route lets the palace reinforce its own armoury.
  const board = [
    ["Palace",-11,0,"ruby",9], ["O",-9,3,"ruby",0], ["T",-6,-3,"ruby",0],
    ["L",-2,-6,"player",0], ["E",-3,2,"player",1], ["A",-6,5,"player",0],
  ] as const;
  const monuments = board.map(([name,q,r,owner,troops]) => ({
    ...site(q,owner,troops,name === "Palace" ? "castle" : "outpost"),
    name, position:hexCenter({q,r}), troopCap:name === "Palace" ? 9 : 6,
  }));
  const choose = (id: "Empress Ruby" | "Queen Marigold" | "Duke Bramble" | "Lord Cinder") =>
    planMarch({...state,monuments,playerTurnsLeft:24},{T:"armoury",L:"shrine",A:"bridge_head"},
      {...forecast,samples:0,attacks:0,attackProbability:.5,targets:[]},[],[],{action:"wait",reason:""},id);
  const ruby = choose("Empress Ruby"), cinder = choose("Lord Cinder");
  const marigold = choose("Queen Marigold"), bramble = choose("Duke Bramble");
  expect(ruby).toMatchObject({order:{to:"O"},nextTarget:"A"});
  expect(cinder).toMatchObject({order:{to:"O"},nextTarget:"A"});
  expect(cinder!.order.amount).toBeGreaterThan(ruby!.order.amount!);
  expect(marigold).toMatchObject({order:{to:"T"},nextTarget:"L"});
  expect(bramble).toMatchObject({order:{to:"T"},nextTarget:"L"});
  expect(bramble!.order.amount).toBeLessThan(marigold!.order.amount!);
});

it("keeps Marigold’s last guard home when archers can cover a repeatedly hit outpost", () => {
  const events = Array.from({length:6}, (_,i) => ({seq:i+1,kind:"attack",target:"Site 2",targetKind:"outpost"}));
  const defend = (volleyTargets:string[], archerCooldownMs = 0) => planMarch({
    ...state, playerTurnsLeft:8, liveContext:{tacticalSearch:true,volleyTargets},
    monuments:[site(0,"ruby",1,"castle"),site(2,"ruby",0,"outpost"),site(5,"player",1,"outpost"),
      {...site(-2,"ruby",3),roster:Array(3).fill("archer")},
      {...site(7,"player",3),roster:Array(3).fill("archer"),archerCooldownMs}],
  }, {"Site 2":"shrine"}, forecast, events, [], {action:"wait",reason:""}, "Queen Marigold")?.order;
  const hits = ["Site 2","Site 2"];
  expect(defend([])).toMatchObject({action:"move_troops",from:"Site 0",to:"Site 2"});
  expect(defend(hits)).toMatchObject({action:"arrow_attack",from:"Site -2",to:"Site 5"});
  expect(defend(hits,3000)).toEqual(defend([]));
});

it("can rebuild a lost front from the palace without raiding foreign sites or breaking protection", () => {
  const post: Monument = {...site(4,"player",1,"outpost"),origin:"ruby"};
  const ahead = [post,site(6,"player",0)];
  const search = (monuments:Monument[], playerTurnsLeft:number, protectedFromRuby:string[] = []) =>
    planMarch({...state,playerTurnsLeft,monuments,protectedFromRuby}, {"Site 4":"shrine"}, forecast,
      [], [], {action:"wait",reason:""}, "Queen Marigold");
  const prepare = search([site(-4,"ruby",3),site(0,"ruby",0,"castle"),...ahead],6);
  expect(prepare).toMatchObject({order:{from:"Site -4",to:"Site 0",amount:2},nextTarget:"Site 4"});
  const palace = site(0,"ruby",2,"castle");
  expect(search([palace,...ahead],4)?.order).toMatchObject({from:"Site 0",to:"Site 4",amount:2});
  expect(search([palace,...ahead],4,["Site 4"])).toBeUndefined();
  expect(search([palace,{...post,origin:"player"}],4)).toBeUndefined();
  expect(search([palace,{...post,kind:"home"}],4)).toBeUndefined();
  expect(search([{...palace,frozenMs:1000},...ahead],4)).toBeUndefined();
});

it("learns to leave enough guards for Fire followed by a march when the Shrine can restore it", () => {
  const search = (fireTargets:string[], fireRefill:boolean, owner:Monument["owner"] = "player") => planMarch({
    ...state, playerTurnsLeft:14, liveContext:{tacticalSearch:true,fireTargets,fireRefill},
    monuments:[site(0,"ruby",6,"castle"),site(1,"ruby",2,"outpost"),site(3,"player",3,"outpost"),site(5,owner,2)],
  }, {"Site 5":"shrine"}, {...forecast,targets:[]}, [], [], {action:"wait",reason:""});
  const hits = ["Site 1","Site 1"];
  const normal = search([],true);
  expect(normal?.order).toMatchObject({to:"Site 1",amount:1});
  expect(search(hits,true)).toMatchObject({adapted:true,order:{to:"Site 1",amount:3,reason:expect.stringContaining("Fire")}});
  expect(search(hits,false)).toEqual(normal);
  expect(search(["unknown"],true)).toEqual(normal);
  expect(search(hits,true,"ruby")).toEqual(search([],true,"ruby"));
});

it("learns to cut off repeated potion refills without chasing an unused or protected Shrine", () => {
  const search = (shrineUses:number, protectedFromRuby:string[] = []) => planMarch({
    ...state, playerTurnsLeft:14, protectedFromRuby,
    liveContext:{tacticalSearch:true,shrineUses,shrineRefills:3},
    monuments:[site(0,"ruby",6,"outpost"),site(1,"player",2),site(2,"player",1)],
  }, {"Site 1":"armoury","Site 2":"shrine"}, {...forecast,targets:[]}, [], [], {action:"wait",reason:""});
  expect(search(0)?.order.to).toBe("Site 1");
  expect(search(3)).toMatchObject({adapted:true,order:{to:"Site 2",reason:expect.stringContaining("refills")}});
  expect(search(3,["Site 2"])?.order.to).toBe("Site 1");
  expect(search(4)?.order.to).toBe("Site 1");
});

it.each([
  ["Empress Ruby",3,4], ["Queen Marigold",3,4], ["Lord Cinder",5,5], ["Duke Bramble",1,4],
] as const)("%s weighs defenses without exceeding its available troops", (ruler, baseline, guarded) => {
  const choose = (responses: boolean[], frozenMs = 0) => planMarch({...state,playerTurnsLeft:14,
    monuments:[site(-4,"ruby",5),site(-2,"ruby",0,"outpost"),site(2,"player",0,"outpost"),
      {...site(8,"player",3), frozenMs}]}, {}, {...forecast,targets:[]},
    responses.map((guard,i) => ({seq:i+1,kind:"reinforce",targetKind:"outpost",target:"A",
      warned:guard ? "A" : "B",commitment:1,resistance:0})),[],{action:"wait",reason:""},ruler)?.order;
  const defended = Array(5).fill(true);
  const ignored = Array(6).fill(false);
  expect(choose(ignored)).toMatchObject({to:"Site -2",amount:baseline});
  expect(choose(defended)).toMatchObject({to:"Site -2",amount:guarded});
  expect(choose(defended,1)?.amount).toBe(baseline);
  expect(choose([...defended,...ignored])?.amount).toBe(baseline);
});

it("Ruby can take the outpost emptied to protect her announced target", () => {
  const move = planMarch({...state,playerTurnsLeft:14,monuments:[
    site(0,"ruby",2,"outpost"), site(1,"player",0,"outpost"),site(2,"player",4,"outpost")]},
    {}, {...forecast,targets:[]}, [{seq:1,kind:"reinforce",source:"Site 1",target:"Site 2",
      targetKind:"outpost",warned:"Site 2",commitment:1,resistance:0}],[],{action:"wait",reason:""});
  expect(move?.order).toMatchObject({to:"Site 1",reason:expect.stringContaining("empty to defend")});
});

it.each(["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"])("%s responds to Rapid Fire and visible starting guards", async opponent => {
  const play = async (playerHaste: boolean, guards = 0, archerCooldownMs = 0) => {
    const monuments = [site(0,"ruby",4,"outpost"), {...site(1,"player",2), troopKind:"archer", archerCooldownMs:1000},
      {...site(2,"player",2+guards), troopKind:"archer", archerCooldownMs}];
    return localDecision({...state, opponent, monuments, strongholdRoles:{}, playerTurnsLeft:20,
      liveContext:{tacticalSearch:true, playerHaste}});
  };
  expect(await play(false)).toMatchObject({to:"Site 1"});
  expect(await play(true)).toMatchObject({to:"Site 2", reply:expect.stringContaining("reload faster")});
  expect(await play(true,0,1000)).toMatchObject({to:"Site 1"});
  expect(await play(true,2)).toMatchObject({to:"Site 1"});
});

it("Marigold keeps a reserve in a dust storm against an aggressive player", () => {
  const monuments = [site(0,"ruby",2,"outpost"),site(1,"player",0),site(2,"player",2,"outpost"),site(3,"ruby",2)];
  const search = (weatherPressure:number, attackProbability:number) =>
    planMarch({...state, monuments, playerTurnsLeft:16, liveContext:{weatherPressure}}, {},
      {...forecast,attackProbability}, [], [], {action:"wait",reason:""}, "Queen Marigold")?.order;
  expect(search(0,1)).toMatchObject({from:"Site 0",to:"Site 1",amount:2});
  expect(search(1,0)).toEqual(search(0,1));
  expect(search(1,1)).toMatchObject({from:"Site 3",to:"Site 0",amount:1});
});

it("Marigold explains repeated recaptures with her actual launch site and surviving guards", () => {
  const monuments = [
    {...site(0,"ruby",2,"outpost"),displayName:"A"},
    {...site(1,"player",1,"outpost"),origin:"ruby" as const,displayName:"M"},
  ];
  const events = [1,2].map(seq => ({seq,kind:"attack",target:"Site 1",targetKind:"outpost"}));
  const order = planMarch({...state, monuments, playerTurnsLeft:12, liveContext:{tacticalSearch:true,rubyArmory:true}},
    {"Site 1":"watchtower"},forecast,events,[],{action:"wait",reason:""},"Queen Marigold")?.order;
  expect(order?.reason).toContain("You’ve attacked Outpost M 2 times. I’m taking back Outpost M from Outpost A.");
  expect(order?.reason).toContain(`leave ${order?.amount} guard`);
});

it("weighs a newly considered defense against the incumbent using the same credibility score",()=>{
  const monuments=[site(0,"ruby",6,"castle"),site(1,"ruby",2),site(2,"ruby",0),site(3,"player",3,"outpost")];
  const defend=(credibility:number)=>planMarch({...state,monuments,playerTurnsLeft:20,strongholdRoles:{}},{},
    {...forecast,samples:0,attacks:0,attackProbability:0,targets:[]},[],[],{action:"wait",reason:""},
    "Duke Bramble",false,{target:"Site 2",credibility})?.order;
  expect(defend(.85)).toMatchObject({to:"Site 2",amount:3});
  expect(defend(.08)).toMatchObject({to:"Site 1",amount:1});
});

for(const {id:opponent} of Object.values(OPPONENT_PROFILES)){
  it(opponent+" weighs an attack warning against the last sworn march",async()=>{
    const profile=opponentProfile(opponent);
    const {letter,mood}=await answerSeal(profile,"Watch the road.","reinforce",1,initialCognitionFor(opponent),[],[],0);
    const decide=async(action:"attack"|"reinforce")=>{
      const cognition=settleVow([letter],mood,action,"E",profile)!.mood;
      const monuments=[site(0,"ruby",6,"castle"),site(1,"ruby",2),site(2,"ruby",0),site(3,"player",3,"outpost")];
      const diplomacy={turn:3,deals:[],history:[],memory:{playerHonoredDeals:0,playerBrokeDeals:0},
        rumors:[{id:"test",by:"player",kind:"attack",target:"Site 2",proposedOnTurn:3,endsAfterTurn:4,status:"open"}]};
      const {body}=await runQueenTurn({...state,strongholdRoles:{},opponent,cognition,monuments,diplomacy,playerTurnsLeft:20});
      expect(body.tactical).toBe(true);
      if(action==="reinforce") expect(body.reply).toContain("warned of an attack on Site 2");
      return body.to;
    };
    expect(await decide("reinforce")).toBe("Site 2");
    expect(await decide("attack")).toBe("Site 1");
  });
}

for(const opponent of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const)
it(opponent+" weighs an insult during a legal counterattack but honors a truce",async()=>{
  const respond=(text:string)=>answerSeal(opponentProfile(opponent),text,"personal",1,initialCognitionFor(opponent),[],[],0);
  const {mood:calm}=await respond("I will never surrender");
  const {mood}=await respond("I will never surrender, retard");
  const board={...state,opponent,ignored:false,struck:false,playerTurnsLeft:20,strongholdRoles:{},
    monuments:[site(0,"ruby",7,"outpost"),site(1,"player",1),site(2,"player",0)]};
  const before=(await runQueenTurn({...board,cognition:calm})).body;
  const after=(await runQueenTurn({...board,cognition:mood})).body;
  const price=(cognition:typeof calm)=>priceTruce(2,{balance:0,territoryEdge:0,cognition,memory:readDiplomacyState({}).memory}).margin;
  if (process.env.SKIRMISH_LEDGER) console.log("March",opponent,before.to,before.amount,after.to,after.amount,price(calm),price(mood));
  expect(price(mood)).toBeLessThan(price(calm));
  const [target,initial,provoked]=({
    "Empress Ruby":["Site 1",4,6],"Queen Marigold":["Site 1",4,4],
    "Duke Bramble":["Site 2",1,1],"Lord Cinder":["Site 2",6,6],
  } as const)[opponent];
  expect([before.to,before.amount,after.to,after.amount]).toEqual([target,initial,target,provoked]);
  const diplomacy={turn:3,truce:{endsAfterTurn:4,proposedBy:"player",duration:2}};
  expect((await runQueenTurn({...board,cognition:mood,diplomacy})).body).not.toMatchObject({action:"move_troops"});
});
