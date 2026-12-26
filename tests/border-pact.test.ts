import {expect,test} from "vitest";
import {borderOffers,explainBorder,sealBorder} from "../server/border-pact";
import {breachPromise,activeProtectedMonuments,playerPromisedMonuments,advanceDiplomacyTurn,readDiplomacyState} from "../server/diplomacy-engine";
const sites = [0,1,2].map(i=>({
  id:["P-A","P-B","R-M"][i]!,label:["A","B","M"][i]!,kind:"outpost" as const,
  owner:i===2?"ruby" as const:"player" as const,originOwner:i===2?"ruby" as const:"player" as const,
  troops:2,position:{x:i*4.33,z:0},
}));
const state = readDiplomacyState({turn:5});
const offers = borderOffers(state,sites,new Set(),"P-B");
test("a negotiated swap tracks recent play, survives reload, binds both sides, and ends after two responses",()=>{
  expect(offers[0]?.blue.id).toBe("P-B");
  const sealed=readDiplomacyState(sealBorder(state,offers[1]!,offers));
  expect(activeProtectedMonuments(sealed)).toEqual(["P-A"]);
  expect(playerPromisedMonuments(sealed)).toEqual(["R-M"]);
  expect(borderOffers(sealed,sites,new Set())).toHaveLength(0);
  const next = advanceDiplomacyTurn(sealed).state;
  expect(playerPromisedMonuments(next)).toEqual(["R-M"]);
  expect(activeProtectedMonuments(advanceDiplomacyTurn(next).state)).toEqual([]);
});
test("no stale, one-sided or duplicate pact",()=>{
  expect(sealBorder(state,offers[0]!,[])).toBe(state);
  expect(borderOffers(state,sites.slice(0,2),new Set())).toEqual([]);
  const later={...state,turn:6};
  expect(sealBorder(later,offers[0]!,offers)).toBe(later);
});

test("breaking either side's shared border agreement releases both sites and leaves a record",()=>{
  const sealed = sealBorder(state,offers[0]!,offers);
  const broken = breachPromise(sealed,"R-M");
  expect(activeProtectedMonuments(broken.state)).toEqual([]);
  expect(playerPromisedMonuments(broken.state)).toEqual([]);
  expect(broken.events[0]?.type).toBe("breached");
  expect(borderOffers(broken.state,sites,new Set())).toEqual([]);
});

test("each ruler names the live defenders and the unequal stakes without promising a capture",()=>{
  const offer = offers[0]!;
  const rich = {...offer.rival,role:"granary",troops:0};
  const replies = (["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const)
    .map(id=>explainBorder({...offer,rival:rich},id));
  expect(new Set(replies).size).toBe(4);
  for(const reply of replies){
    expect(reply).toContain("M (2 points, undefended)");
    expect(reply).toContain("B (1 point, 2 defenders)");
    expect(reply).toContain("I protect more points");
  }
  expect(explainBorder(offer,"Empress Ruby")).toContain("worth the same");
  expect(explainBorder({...offer,blue:rich},"Empress Ruby")).toContain("You protect more points");
});

import { forecastPlayer } from "../server/player-trajectory";
import { initialCognitionFor } from "../server/rival-profiles";

test.each(["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const)("%s negotiates around learned targets on the same board",id=>{
  const board = [...sites.map(s=>({...s,troops:s.owner==="player"?10:2})),
    {...sites[2]!,id:"R-H",kind:"home" as const,position:{x:4.33,z:4}}];
  const monuments = board.map(s=>({...s,name:s.id}));
  const ask = (kind:"home"|"outpost",n=8)=>{
    const forecast = forecastPlayer({monuments},Array.from({length:n},(_,seq)=>({
      seq:seq+1,kind:"attack" as const,target:kind==="home"?"R-H":"R-M",targetKind:kind,commitment:.8,resistance:.3,
    })));
    return borderOffers(state,board,new Set(),undefined,{forecast,mind:initialCognitionFor(id),seed:"same"});
  };
  expect(ask("home")[0]?.rival.id).toBe("R-H");
  expect(ask("outpost")[0]?.rival.id).toBe("R-M");
  expect(ask("home")).toEqual(ask("home"));
  expect(ask("home",0)[0]?.initiative).toBeUndefined();
});

test("a ruler stays silent if the learned player cannot attack",()=>{
  const forecast = forecastPlayer({monuments:sites.map(s=>({...s,name:s.id}))},[],true);
  const options = borderOffers(state,sites,new Set(),undefined,{forecast:{...forecast,readiness:"tracking",attackProbability:0},mind:initialCognitionFor(),seed:"same"});
  expect(options.length).toBeGreaterThan(0);
  expect(options.every(o=>o.initiative! < 0)).toBe(true);
});
