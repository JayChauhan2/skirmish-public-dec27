import { expect, it } from "vitest";
import { planRivalPotion } from "../src/rivalPotions";
import { hexCenter } from "../server/hex-board";
import type { Monument } from "../server/sovereign-engine";
const site = (q:number, owner:Monument["owner"], troops:number, kind="outpost"): Monument =>
  ({name:String(q), owner, kind, troops, position:hexCenter({q,r:0})});
const board = {monuments:[site(0,"ruby",2),site(1,"player",3),site(15,"player",8,"home")], strongholdRoles:{"1":"shrine"}};
it("spends fire to open a capture before hitting a distant garrison", () => {
  expect(planRivalPotion(board,["freeze","fire"],[],undefined,false,false)).toMatchObject({index:1,target:{name:"1"}});
  expect(planRivalPotion(board,["freeze","fire"],[],undefined,true,false)).toBeUndefined();
  expect(planRivalPotion({...board,protectedFromRuby:["1"]},["fire"],[],undefined,false,false)?.target.name).toBe("15");
});
it("saves a threatened site instead of healing an empty safe one", () => {
  const state = {...board, monuments:[...board.monuments,site(17,"ruby",0)]};
  expect(planRivalPotion(state,["heal"],[],undefined,false,false)?.target.name).toBe("0");
});
it("saves rapid fire when archers are absent or already ready with the bonus", () => {
  const pick = (archerCooldownMs:number) => planRivalPotion({...board,monuments:[
    {...site(0,"ruby",1),roster:["archer"],archerCooldownMs}]},["haste"],[],undefined,false,true);
  expect(planRivalPotion(board,["haste"],[],undefined,false,false)).toBeUndefined();
  expect(pick(0)).toBeUndefined();
  expect(pick(400)).toBeDefined();
});
it("uses learned target preferences to break a tie between two rescues", () => {
  const state = {strongholdRoles:{}, monuments:[site(0,"ruby",2),site(1,"player",3),site(2,"ruby",2,"home")]};
  const rescue = (probabilities:number[]) => planRivalPotion(state,["heal"],[],{probabilities},false,false)?.target.kind;
  expect(rescue([1,0,0])).toBe("home");
  expect(rescue([0,1,0])).toBe("outpost");
});

it("learns when two guards can stop a partial raid and switches back for full attacks", () => {
  const state = {strongholdRoles:{}, monuments:[site(0,"ruby",2),site(1,"player",6)]};
  const pick = (shares:number[]) => planRivalPotion(state,["freeze","heal"],
    shares.map((commitment,i) => ({seq:i+1,kind:"attack",target:"0",targetKind:"outpost",commitment})),
    undefined,false,false)?.index;
  const raids = Array(6).fill(.5);
  expect(pick([])).toBe(0);
  expect(pick(raids)).toBe(1);
  expect(pick([...raids,...Array(6).fill(1)])).toBe(0);
});

it("Cinder shuts down a habitual recapture only when one route can undo his gain", () => {
  const target = site(1,"player",1,"home");
  const counter = site(2,"player",4);
  const state = {monuments:[site(0,"ruby",3),target,counter],strongholdRoles:{"1":"shrine"}};
  const replies = Array.from({length:4},(_,i) => ({seq:i+1,kind:"attack",target:"1",contested:"1",targetKind:"home",commitment:1}));
  const pick = (events:unknown, extra:Monument[]=[], protectedFromRuby:string[]=[]) =>
    planRivalPotion({...state,protectedFromRuby,monuments:[...state.monuments,...extra]},["freeze","fire"],events,undefined,false,false,"Lord Cinder");
  expect(pick(replies)).toMatchObject({index:0,target:{name:"2"},reason:expect.stringContaining("counterattack")});
  expect(pick(replies)?.value).toBeGreaterThan(pick([])?.value ?? 0);
  expect(pick(replies,[site(3,"player",4)])?.value).toBeLessThan(pick(replies)!.value);
  expect(pick(replies,[],["2"])?.target.name).not.toBe("2");
});

it("Bramble trains a raiding party when a potion opens a capture", () => {
  const state = {monuments:[site(0,"ruby",1),site(1,"player",2,"home"),site(17,"ruby",0)], strongholdRoles:{"1":"shrine"}};
  const pick = (truce:boolean) => planRivalPotion(state,["heal"],[],undefined,truce,false,"Duke Bramble");
  expect(pick(false)?.target.name).toBe("0");
  expect(pick(false)?.reason).toContain("I could take 1");
  expect(pick(true)?.target.name).toBe("17");
});

it("Marigold prioritizes a garrison that closes two routes at once", () => {
  const state = {monuments:[site(0,"ruby",2),site(1,"player",3),site(-1,"player",3)],strongholdRoles:{}};
  const queen = planRivalPotion(state,["heal","freeze"],[],undefined,false,false,"Queen Marigold");
  expect(queen).toMatchObject({index:0,target:{name:"0"}});
  expect(queen!.value).toBeGreaterThan(planRivalPotion(state,["heal"],[],undefined,false,false)!.value);
});

it("heals the launch post that can retake the Watchtower on the last move", () => {
  const state = {monuments:[site(15,"ruby",0),site(0,"ruby",0),site(1,"player",0)],
    strongholdRoles:{"15":"armoury","1":"watchtower"},playerTurnsLeft:2};
  const pick = (protectedFromRuby:string[]) =>
    planRivalPotion({...state,protectedFromRuby},["heal"],[],undefined,false,false,"Lord Cinder");
  expect(pick([])?.target.name).toBe("0");
  expect(pick(["1"])?.target.name).toBe("15");
});

it("redirects hostile potions while keeping a warded site open to an ordinary march", () => {
  const protectedSite = {...board.monuments[1],blocksFireAndFreeze:true};
  const state = {...board, monuments:[board.monuments[0],protectedSite]};
  for (const opponent of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const) {
    expect(planRivalPotion(state,["fire","freeze"],[],undefined,false,false,opponent)).toBeUndefined();
    expect(planRivalPotion({...state,monuments:[...state.monuments,board.monuments[2]]},["fire","freeze"],[],undefined,false,false,opponent)?.target.name).toBe("15");
    expect(planRivalPotion({...state,playerTurnsLeft:2},["fire","heal"],[],undefined,false,false,opponent)).toMatchObject({index:1,target:{name:"0"}});
  }
});
