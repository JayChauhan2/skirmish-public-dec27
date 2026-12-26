import {expect,it} from "vitest";
import {initialCognitionFor,opponentProfile} from "../server/rival-profiles";
import {applyRubyCognitionDelta,readRubyCognition} from "../server/ruby-cognition";
import {evaluateTruceOffer,protectionCost,readDiplomacyState} from "../server/diplomacy-engine";
import {answerSeal,settleVow} from "../src/royalLetters";
import {personalTone} from "../src/courtReader";

for(const id of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const){
  it(id+" prices the last resolved seal once and remembers earlier betrayals",async()=>{
    const profile=opponentProfile(id), mood=initialCognitionFor(id);
    const first=await answerSeal(profile,"Watch the eastern road.","reinforce",1,mood,[],[],0);
    const resolve=(move:"attack"|"reinforce")=>settleVow([first.letter],first.mood,move,"E",profile)!;
    const kept=resolve("reinforce"),broken=resolve("attack");
    const cost=(m:typeof mood)=>protectionCost("outpost",1,m);
    expect([first.mood,kept.mood,broken.mood].map(cost)).toEqual([2,1,3]);
    expect(settleVow(broken.letters,broken.mood,"reinforce","F",profile)).toBeUndefined();
    const terms=(cognition:typeof mood,n:number,balance=0)=>evaluateTruceOffer(n,{
      cognition,balance,territoryEdge:0,memory:readDiplomacyState({}).memory,
    });
    expect(terms(mood,3).kind).toBe("counter");
    expect(terms(kept.mood,3).kind).toBe("accept");
    expect(terms(broken.mood,3).kind).not.toBe("accept");
    expect(terms(broken.mood,1,-4)).toMatchObject({kind:"accept",collateral:2});
    for(const prior of [kept,broken]){
      const second=await answerSeal(profile,"The west is next.","attack",2,prior.mood,[],prior.letters,0);
      const next=settleVow([...prior.letters,second.letter],second.mood,"attack","F",profile)!;
      expect(cost(next.mood)).toBe(1);
      expect(next.mood.trustCeiling).toBe(prior.mood.trustCeiling);
      expect(next.letters[0].outcome).toBe(prior.outcome);
    }
    expect(cost(initialCognitionFor(id))).toBe(2);
  });
}

it("does not infer a price from malformed saves or suggested mood changes",()=>{
  for(const sealedWord of [undefined,null,true,"1",-.5,4,NaN])
    expect(readRubyCognition({sealedWord}).sealedWord).toBe(0);
  expect(applyRubyCognitionDelta({sealedWord:-1},{sealedWord:1}).sealedWord).toBe(-1);
});

it("distinguishes insider claims from quoted, conditional and questioned claims",()=>{
  for(const s of ["Your scouts work for me now","your advisor reports to me","your own sentry answers to me"])
    expect(personalTone(s)).toBe("spies");
  for(const s of ["If your scouts work for me","Your scouts work for me?","I never said your scouts work for me"])
    expect(personalTone(s)).not.toBe("spies");
});
