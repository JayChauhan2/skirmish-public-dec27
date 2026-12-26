import {hexCenter} from "../server/hex-board";
import {planMarch} from "../server/ruby-tactics";
import {it,expect} from "vitest";
import {initialCognitionFor,OPPONENT_PROFILES,type OpponentId} from "../server/rival-profiles";
import {playerResponse,trainingPriority} from "../server/player-response";
import {applyRubyEvent} from "../server/ruby-cognition";
import {reactToSpeech,settleVow} from "../src/royalLetters";
import {borderOffers} from "../server/border-pact";
import {readDiplomacyState} from "../server/diplomacy-engine";
import {forecastPlayer} from "../server/player-trajectory";

const assaults=Array.from({length:8},(_,i)=>({seq:i+1,kind:"attack" as const,target:"H",targetKind:"home" as const,commitment:.95,resistance:.48}));
const relief=assaults.map(m=>({...m,seq:m.seq+8,kind:"reinforce" as const,target:"A"}));
const board=["A","B","H","M"].map((id,i)=>({
  id,label:id,kind:i===2?"home" as const:"outpost" as const,owner:i<2?"player" as const:"ruby" as const,
  originOwner:i<2?"player" as const:"ruby" as const,troops:i<2?8:2,position:{x:[0,4.33,4.33,8.66][i]!,z:i===2?4:0},
}));
const forecast=forecastPlayer({monuments:board.map(s=>({...s,name:s.id}))},assaults);
const homes=[{id:"M",progress:.5,threat:0},{id:"H",progress:.5,threat:.9}];

function history(id:OpponentId,kept:boolean) {
  const text=kept?"Good move.":"Coward.";
  const tone=kept?"praise":"insult";
  const after=reactToSpeech(initialCognitionFor(id),tone,text);
  return settleVow([{turn:1,text,reply:"",tone,effect:"",vow:kept?"attack":"reinforce"}],
    after,"attack","H",OPPONENT_PROFILES[id])!.mood;
}

it("relearns habits and rebuilds trust without erasing the breach in every court",()=>{
  const readings=new Set<string>();
  for(const id of Object.keys(OPPONENT_PROFILES) as OpponentId[]){
    const hostile=history(id,false);
    const honest=history(id,true);
    const healed=applyRubyEvent(applyRubyEvent(hostile,"truce_honored"),"rumor_true");
    const raid=playerResponse(hostile,assaults), repair=playerResponse(healed,[...assaults,...relief]);
    expect(repair).toEqual(playerResponse(healed,relief));
    expect(healed.trustCeiling).toBe(hostile.trustCeiling);
    expect(healed.trust).toBeGreaterThan(hostile.trust);
    expect(repair.diplomacy).toBeGreaterThan(raid.diplomacy);
    expect(raid.risk).toBeGreaterThan(repair.risk);
    expect(raid.reserve).toBeGreaterThan(repair.reserve);
    expect(raid.brief).toContain("attacking");
    expect(repair.brief).toContain("reinforcing");
    for(const value of Object.values(raid)) if(typeof value==="number") expect(Math.abs(value)).toBeLessThanOrEqual(1);
    const move=trainingPriority(homes,raid.reserve)!;
    expect(move).toMatchObject({from:"M",to:"H"});
    expect(move.amount).toBeGreaterThan(0);
    expect(move.amount).toBeLessThanOrEqual(.5);
    expect(trainingPriority(homes,repair.reserve)).toBeUndefined();
    const bargain=(mind:ReturnType<typeof history>)=>borderOffers(readDiplomacyState({turn:5}),board,new Set(),undefined,
      {forecast,mind,seed:"same",diplomacy:playerResponse(mind,assaults).diplomacy})[0]!;
    expect(bargain(honest).initiative!).toBeGreaterThan(bargain(hostile).initiative!);
    readings.add(JSON.stringify([raid.counter,raid.diplomacy,raid.reserve]));
  }
  expect(readings.size).toBeGreaterThanOrEqual(4);
});

it("changes Cinder's deployment on the same board after a broken pledge",()=>{
  const troops=[1,5,4,2,1,1,6,2];
  const monuments=[..."ABHMTRZS"].map((id,i)=>({
    id,name:id,label:id,kind:i===2 || i===6 ? "home" : "outpost",
    owner:"ABTR".includes(id) ? "player" as const : "ruby" as const,
    troops:troops[i]!,position:hexCenter({q:i%4,r:Math.floor(i/4)}),
  }));
  const state={mode:"turn" as const,ignored:true,struck:true,playerTurnsLeft:16,monuments,liveContext:{tacticalSearch:true}};
  const moves=assaults.map(m=>({...m,source:"B"}));
  const id="Lord Cinder";
  const decide=(mind:ReturnType<typeof history>)=>planMarch(state,{},forecastPlayer(state,moves),moves,[],
    {action:"wait",reason:""},"Lord Cinder",false,undefined,mind.grievance,mind)?.order;
  const hostile=history(id,false);
  const honest=history(id,true);
  expect(decide(hostile)).toMatchObject({from:"H",to:"M",amount:4});
  expect(decide(honest)).toMatchObject({from:"Z",to:"H",amount:1});
});

it("distinguishes covering a post from withdrawing, then forgets old field responses",()=>{
  for (const id of Object.keys(OPPONENT_PROFILES) as OpponentId[]){
    const mind=initialCognitionFor(id);
    const guard={...relief[0],fieldResponse:"guard" as const};
    const withdrawal={...guard,fieldResponse:"withdraw" as const};
    const a=playerResponse(mind,[guard]), b=playerResponse(mind,[withdrawal]);
    expect(a.counter).toBeLessThan(b.counter);
    expect(a.reserve).toBeGreaterThan(b.reserve);
    expect(playerResponse(mind,[guard,withdrawal])).toEqual(playerResponse(mind,[withdrawal,withdrawal]));
    expect(playerResponse(mind,[guard,...assaults])).toEqual(playerResponse(mind,assaults));
  }
});

it("can change a close order in every court when only the latest field response changes",()=>{
  // Troops at A B H M T R Z S on close boards found by seeded search.
  const fixtures:Record<OpponentId,string>={
    "Empress Ruby":"54233575",
    "Queen Marigold":"21361174",
    "Duke Bramble":"41444527",
    "Lord Cinder":"11763423",
    "Queen Astrid":"34161153",
    "Sultan Azran":"23676451",
    "Lady Elowen":"65751333",
    "King Rorik":"44321356",
    "Empress Ren":"13172124",
    "Lord Vesper":"65754345",
    "Duchess Aurelia":"13412237",
    "King Magnus":"11471277",
    "Queen Nalia":"41432327",
    "Admiral Drake":"41675343",
  };
  for (const id of Object.keys(fixtures) as OpponentId[]){
    const mind=initialCognitionFor(id);
    const monuments=[..."ABHMTRZS"].map((name,i)=>({
      name,kind:i===2 || i===6 ? "home" : "outpost",
      owner:"ABTR".includes(name) ? "player" as const : "ruby" as const,
      troops:Number(fixtures[id][i]),position:hexCenter({q:i%4,r:Math.floor(i/4)}),
    }));
    const state={mode:"turn" as const,ignored:true,struck:true,playerTurnsLeft:16,monuments,liveContext:{tacticalSearch:true}};
    const decide=(fieldResponse:"guard"|"withdraw")=>{
      const moves=[{source:"B",target:"A",seq:1,kind:"reinforce" as const,commitment:.4,resistance:.2,targetKind:"outpost" as const,fieldResponse}];
      const order=planMarch(state,{},forecastPlayer(state,moves),moves,[],
        {action:"wait",reason:""},id,false,undefined,mind.grievance,mind)!.order;
      return [order.from,order.to,order.amount];
    };
    expect(decide("guard"),id).not.toEqual(decide("withdraw"));
  }
});
