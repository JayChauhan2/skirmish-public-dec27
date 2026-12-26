import { expect, it, vi, afterEach } from "vitest";
import { trainPlayer, sampleLimit } from "../server/player-network";
import { forecastPlayer, type MarchEvent } from "../server/player-trajectory";
import { playerLearning } from "../src/playerLearning";

afterEach(() => vi.unstubAllGlobals());
const attack: MarchEvent = {seq:1, kind:"attack", target:"hidden", targetKind:"home", commitment:.8, resistance:.4};
const train = (kind: number) => trainPlayer(Array.from({length:32}, () => [3,5,5,kind]), [3,5,5,0])!;
it("trains separate networks, with bounded influence and no illegal target", () => {
  const home = train(0), fort = train(1);
  expect(train(0)).toEqual(home);
  expect(home[0]).toBeGreaterThan(.9);
  expect(fort[1]).toBeGreaterThan(.9);
  const board = { monuments: [
    {name:"P", owner:"player", kind:"castle", troops:10},
    {name:"H", owner:"ruby", kind:"home", troops:2},
    {name:"F", owner:"ruby", kind:"outpost", troops:2},
  ] } as const;
  const state = {monuments:[...board.monuments]};
  const events = [1,2,3].map(seq => ({...attack,seq,targetKind:"castle"}));
  const read = (p: unknown, blocked=false) => forecastPlayer(state, events, blocked, undefined, p);
  expect(read(home).targets[0].name).toBe("H");
  expect(read(fort).targets[0].name).toBe("F");
  expect(read(home,true).targets).toEqual([]);
  expect(read([0,0,NaN])).toEqual(read(undefined));
});
it("learns transitions, not only totals", () => {
  const data = Array.from({length:64}, (_,i)=>[i%2,5,5,1-i%2]);
  expect(trainPlayer(data,[0,5,5,0])![1]).toBeGreaterThan(.8);
  expect(trainPlayer(data,[1,5,5,0])![0]).toBeGreaterThan(.8);
  expect(trainPlayer(data.slice(0,5),[0,5,5,0])).toBeUndefined();
  expect(trainPlayer([...data,[0,0,0,-1]],[0,5,5,0])).toBeUndefined();
});
it("retains only attack features, resets match context and isolates players", () => {
  const db = new Map();
  vi.stubGlobal("localStorage", {getItem:db.get.bind(db),setItem:db.set.bind(db)});
  const a=playerLearning("alice");
  a.observe({...attack,kind:"reinforce"});
  expect(a.snapshot().samples).toHaveLength(0);
  for(let i=0;i<200;i++) a.observe(attack);
  expect(a.snapshot().samples).toHaveLength(sampleLimit);
  expect(db.get("alice")).not.toContain("hidden");
  expect(playerLearning("alice").snapshot()).toEqual({...a.snapshot(), context:[3,5,5,0]});
  expect(playerLearning("bob").snapshot().samples).toEqual([]);
});
it("keeps learning in memory if storage is denied", () => {
  vi.stubGlobal("localStorage", undefined);
  playerLearning("private").observe(attack);
  expect(playerLearning("private").snapshot().samples).toEqual([[3,5,5,0]]);
});

it("changes a close defensive decision with the same current board and moves", async () => {
  const {runQueenTurn} = await import("../server/queen-turn");
  const monuments = [
    { name: "Your Castle", owner: "player", kind: "castle", troops: 12 },
    { name: "S1", owner: "player", kind: "outpost", troops: 12 },
    { name: "Ruby Palace", owner: "ruby", kind: "castle", troops: 24 },
    { name: "H7", owner: "ruby", kind: "home", troops: 2 },
    { name: "S7", owner: "ruby", kind: "outpost", troops: 2 },
  ];
  const playerEvents = Array.from({length:8}, (_,i)=>({...attack,seq:i+1,targetKind:i%2 ? "home" : "outpost",target:i%2 ? "H7" : "S7"}));
  for (const [i,to] of ["H7","S7"].entries()) {
    const {body} = await runQueenTurn({mode:"turn",monuments,playerEvents,preference:train(i)});
    expect(body).toMatchObject({action:"move_troops",to});
  }
});

it("ignores uniform predictions and caps a confident model at half the kind weight", () => {
  const state = { monuments: [
    {name:"P", owner:"player", kind:"castle", troops:10},
    {name:"H", owner:"ruby", kind:"home", troops:2},
    {name:"F", owner:"ruby", kind:"outpost", troops:2},
    {name:"C", owner:"ruby", kind:"castle", troops:2},
  ] } as const;
  const read = (preference?: number[]) => forecastPlayer(
    { monuments: [...state.monuments] }, [attack], false, undefined, preference,
  ).targets;
  const current = read();
  expect(read([1/3, 1/3, 1/3])).toEqual(current);
  const confident = read([0, 1, 0]);
  for (const target of current) {
    const shifted = confident.find(t => t.name === target.name)!;
    expect(shifted.probability).toBeCloseTo(.5 * target.probability + (target.name === "F" ? .5 : 0));
  }
});
it("learns alternating targets even when overall frequencies match", () => {
  const samples = Array.from({length:24}, (_,i) => [i%2,5,5,1-i%2]);
  expect(trainPlayer(samples,[0,5,5,0])![1]).toBeGreaterThan(.7);
  expect(trainPlayer(samples,[1,5,5,0])![0]).toBeGreaterThan(.7);
});

it("learns how much to send after different attacks, without mixing matches", async () => {
  const { predictPlayer } = await import("../server/player-network");
  const data = Array.from({length: 10}, () => [[3,5,5,0],[0,2,0,1],[1,9,5,0]]).flat();
  const after = (context: number[]) => predictPlayer(data, context)!.styles[0]!;
  expect(after([3,5,5,0]).force).toBeCloseTo(.2);
  expect(after([1,9,5,0]).force).toBeCloseTo(.2);
  const alternating = Array.from({length: 20}, () => [[0,9,5,0],[0,2,0,0]]).flat();
  const next = (amount:number, defense:number) =>
    predictPlayer(alternating, [0,amount,defense,0])!.styles[0]!;
  expect(next(2,0).force).toBeGreaterThan(.75);
  expect(next(9,5).force).toBeLessThan(.35);
});

it("learns different plans against different rulers while keeping the same cold start", async () => {
  const { rivalLearning } = await import("../src/playerLearning");
  const { predictPlayer } = await import("../server/player-network");
  const db = new Map();
  vi.stubGlobal("localStorage", {getItem: db.get.bind(db), setItem: db.set.bind(db)});
  for (const name of ["Marigold", "Bramble"]) {
    const memory = rivalLearning(name,"matchups");
    for (let i=0; i<24; i++) memory.observe({...attack, targetKind:name === "Marigold" ? "home" : "outpost"});
  }
  const read = (name: string) => {
    const {samples,context,personal} = rivalLearning(name,"matchups").snapshot();
    expect(samples.length).toBe(48);
    return predictPlayer(samples,context,personal)!.probabilities;
  };
  expect(read("Marigold")[0]).toBeGreaterThan(.75);
  expect(read("Bramble")[1]).toBeGreaterThan(.75);
  expect(read("Ruby")).toEqual(read("Cinder"));
});

it("learns a consistent opening after three attacks and waits on mixed openings", () => {
  for (const kind of [0, 1, 2]) {
    const attacks = [[3, 5, 5, kind], [kind, 7, 2, kind], [kind, 9, 4, kind]];
    const context = [kind, 8, 3, 0];
    expect(trainPlayer(attacks.slice(0, 2), context)).toBeUndefined();
    expect(trainPlayer(attacks, context)![kind]).toBeGreaterThan(.5);
    expect(trainPlayer([...attacks, [kind, 8, 3, (kind + 1) % 3]], context)).toBeUndefined();
  }
});

it("keeps retake habits private to each matchup and counts current replies only once", async () => {
  const { rivalLearning } = await import("../src/playerLearning");
  const { retakeEstimate } = await import("../server/player-trajectory");
  const db = new Map();
  vi.stubGlobal("localStorage", {getItem: db.get.bind(db), setItem: db.set.bind(db)});
  const battle = rivalLearning("Cinder","player");
  for (let i=0;i<21;i++) battle.observe({...attack,contested:attack.target});
  battle.observe(attack);
  expect(battle.snapshot().retakes).toEqual([]);
  expect(rivalLearning("Ruby","player").snapshot().retakes).toEqual([]);
  expect(rivalLearning("Cinder","other").snapshot().retakes).toEqual([]);
  const prior = rivalLearning("Cinder","player").snapshot().retakes;
  expect(prior).toEqual(Array(16).fill(true));
  expect(retakeEstimate([],prior)!.probability).toBeGreaterThan(.7);
  expect(retakeEstimate(Array(3).fill({...attack,contested:"elsewhere"}),prior)!.probability).toBeLessThan(.4);
  expect(forecastPlayer({},[],false,undefined,{retakes:[true,true,1]}).retakes).toBeUndefined();
});

it("learns which of two reachable outposts the player values and adapts when they switch", async () => {
  const { rivalLearning } = await import("../src/playerLearning");
  const db = new Map();
  vi.stubGlobal("localStorage", {getItem: db.get.bind(db), setItem: db.set.bind(db)});
  const memory = rivalLearning("Ruby","choices");
  const board = {strongholdRoles:{Z:"shrine"}, monuments:[
    {name:"P",owner:"player" as const,kind:"castle",troops:5},
    ...["A","Z"].map(name => ({name,owner:"ruby" as const,kind:"outpost",troops:2})),
  ]};
  const forecast = (choice: unknown = memory.snapshot().choice) =>
    forecastPlayer(board,[],false,undefined,{choice}).targets;
  const choose = (target:string) => memory.observe({...attack,target,targetKind:"outpost"},forecast());
  memory.observe({...attack,target:"A"},forecast().slice(0,1));
  choose("gone");
  expect(memory.snapshot().choice).toBeUndefined();
  expect(forecast([NaN,0,0])).toEqual(forecast());
  for(let i=0;i<4;i++) choose("Z");
  expect(forecast()[0].name).toBe("Z");
  expect(rivalLearning("Ruby","choices").snapshot().choice).toEqual(memory.snapshot().choice);
  expect(rivalLearning("Cinder","choices").snapshot().choice).toBeUndefined();
  // Two normal posts teach nothing about the player's taste for strongholds.
  const prior = memory.snapshot().choice![0];
  const ordinary = forecastPlayer({...board,strongholdRoles:{}},[],false,undefined,{}).targets;
  memory.observe({...attack,target:"A",targetKind:"outpost"},ordinary);
  expect(memory.snapshot().choice![0]).toBe(prior);
  for(let i=0;i<5;i++) choose("A");
  expect(forecast()[0].name).toBe("A");
  expect(forecast()[0].probability).toBeGreaterThan(.55);
});

it("backs off a misleading transition when the history has no sequence", () => {
  // Both previous sites lead to equally many homes and outposts.
  const rows = Array.from({length:8}, () =>
    [[0,5,5,0], [0,5,5,1], [1,5,5,1], [1,5,5,0]]).flat();
  const scores = trainPlayer([...rows,[0,5,5,1]], [0,5,5,0])!;
  expect(scores[1]).toBeGreaterThan(scores[0]);
  expect(scores[1] - scores[0]).toBeLessThan(.04);
  expect(scores.reduce((a,b) => a+b)).toBeCloseTo(1);
});

it("uses remembered attacks to choose which empty site to defend on the same board for every ruler", async () => {
  const { localDecision } = await import("../src/localDecision");
  const { rivalLearning } = await import("../src/playerLearning");
  const { hexCenter } = await import("../server/hex-board");
  const db = new Map();
  vi.stubGlobal("localStorage", {getItem: db.get.bind(db), setItem: db.set.bind(db)});
  const monuments = ["outpost", "home", "outpost", "outpost"].map((kind,q) => ({
    name: "Site " + q, kind, position: hexCenter({q,r:0}),
    troops: q === 0 || q === 3 ? 2 : 0, owner: q === 3 ? "player" : "ruby",
  }));
  for (const opponent of ["Empress Ruby", "Queen Marigold", "Duke Bramble", "Lord Cinder"]) {
    for (const targetKind of ["home", "outpost"] as const) {
      const key = opponent + targetKind;
      const prior = rivalLearning(opponent,key);
      for (let seq = 1; seq <= 9; seq++) prior.observe({...attack,seq,targetKind});
      const result = await localDecision({mode:"turn", liveContext:{tacticalSearch:true}, ignored:true, struck:true,
        opponent, monuments, playerTurnsLeft:22, strongholdRoles:{}, learning:rivalLearning(opponent,key).snapshot()});
      expect(result).toMatchObject({action:"move_troops",from:"Site 0",to:targetKind === "home" ? "Site 1" : "Site 2"});
    }
  }
});

it("Marigold learns whether Blue attacks from a new outpost and can be fooled on a rematch", async () => {
  const { rivalLearning } = await import("../src/playerLearning");
  const { localDecision } = await import("../src/localDecision");
  const { hexCenter } = await import("../server/hex-board");
  const db = new Map();
  vi.stubGlobal("localStorage", {getItem: db.get.bind(db), setItem: db.set.bind(db)});
  const opponent = "Queen Marigold";
  const monuments = [[-9,3,6],[-12,4,4],[-14,2,1],[-6,5,0]].map(([q,r,troops],i) => ({
    name: ["O","N","P","A"][i], kind: i===2 ? "home" : "outpost", position: hexCenter({q,r}),
    troops, owner: i%2 ? "player" : "ruby",
  }));
  const opening: MarchEvent = {...attack,source:"M",target:"N",targetKind:"outpost",resistance:0};
  const playerEvents = [{...opening,source:"Home",target:"B",kind:"reinforce"},
    {...opening,source:"B",target:"M",seq:2},{...opening,seq:3}];
  for (const chain of [false,true]) {
    const key = "chain" + chain;
    const prior = rivalLearning(opponent,key);
    for (let seq=1;seq<=4;seq++) prior.observe({...opening,seq,source:chain ? "Post"+(seq-1) : "Home",target:"Post"+seq});
    expect(prior.snapshot().chains.attack).toEqual([]);
    expect(rivalLearning("Lord Cinder",key).snapshot().chains.attack).toEqual([]);
    const learning = rivalLearning(opponent,key).snapshot();
    expect(learning.chains.attack).toEqual([chain,chain,chain]);
    const result = await localDecision({mode:"turn",liveContext:{tacticalSearch:true},
      opponent,monuments,playerTurnsLeft:20,strongholdRoles:{A:"bridge_head"},learning,playerEvents});
    expect(result).toMatchObject({action:"move_troops",from:"O",to:chain ? "N" : "A",amount:chain ? 5 : 2});
    const switched = forecastPlayer({},[opening,{...opening,seq:2,source:"Home",target:"Other"}],false,undefined,learning);
    expect(switched.follow?.weight).toBe(0);
  }
});

it("ignores forced switches, missing origins, gaps and malformed outpost memory", async () => {
  const { readMarchEvents, readFollowThrough } = await import("../server/player-trajectory");
  const post = {...attack,targetKind:"outpost",source:"Home"};
  const prior = {chains:{attack:[true,true,true]}};
  for(const next of [{seq:2,previousBlocked:true},{seq:2,source:undefined},{seq:3}]) {
    const events = readMarchEvents([post,{...post,...next}]);
    expect(readFollowThrough(events,prior)?.weight).toBeCloseTo(2/3);
    expect(readFollowThrough(events,{chains:{attack:[true,1,true]}})).toBeUndefined();
  }
  const changed = readMarchEvents([post,{...post,seq:2},{...post,seq:3}]);
  expect(readFollowThrough(changed,prior)).toEqual(readFollowThrough(changed));
});

it("uses experience at other sites to refine sparse estimates within observed limits", async () => {
  const { predictPlayer } = await import("../server/player-network");
  function profile(sent: number, faced: number) {
    const data = Array.from({length:4}, (_,i) => [
      [3,5,5,1], [1,i%2 ? 3 : 9,i%2 ? 0 : 5,0], [0,sent,faced,0], [0,sent,faced,0],
    ]).flat();
    return predictPlayer(data, [0,5,5,0])!.styles[1]!;
  }
  const cautious = profile(3,0), bold = profile(9,5);
  expect(cautious.force).toBeGreaterThanOrEqual(.3);
  expect(bold.force).toBeGreaterThan(cautious.force);
  expect(bold.force).toBeLessThanOrEqual(.9);
  expect(bold.resistance).toBeGreaterThan(cautious.resistance);
  expect(bold.resistance).toBeLessThanOrEqual(.5);
});

it.each(["00001", "001100"])("predicts repeated sequences %s without seeing the next attack", pattern => {
  const seq = Array.from({length:120}, (_,i) => Number(pattern[i % pattern.length]));
  const samples = seq.map((target,i) => [i ? seq[i-1] : 3,5,5,target]);
  let hits = 0;
  for (let i=8; i<seq.length; i++) {
    const p = trainPlayer(samples.slice(0,i),[seq[i-1],5,5,0])!;
    expect(p.reduce((a,b) => a+b)).toBeCloseTo(1);
    hits += Number(p.indexOf(Math.max(...p)) === seq[i]);
  }
  expect(hits).toBeGreaterThan(100);
});

it("changes its prediction when a long-standing habit breaks", () => {
  const seq = [...Array(70).fill(0), ...Array(6).fill(1)];
  const samples = seq.map((target,i) => [i ? seq[i-1] : 3,5,5,target]);
  expect(trainPlayer(samples.slice(0,70),[0,5,5,0])![0]).toBeGreaterThan(.9);
  expect(trainPlayer(samples,[1,5,5,0])![1]).toBeGreaterThan(.8);
});
