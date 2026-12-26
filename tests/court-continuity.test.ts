import * as reader from "../src/courtReader";
import { afterEach, expect,it,vi } from "vitest";
import { OPPONENT_PROFILES,initialCognitionFor } from "../server/rival-profiles";
import { applyCampaignMatch, visitingReputation, resetCampaignProgress,__forceSeasonRollForTests } from "../src/campaignProgress";
import { priceTruce,readDiplomacyState } from "../server/diplomacy-engine";
import { composeCourtReply, soundReply } from "../src/courtWriter";
import { withdrewSpies,sealTone,sealError,answerSeal,courtConduct,recallCourtFact,settleVow } from "../src/royalLetters";
import {offerSpeech} from "../src/offerDialogue";

afterEach(resetCampaignProgress);
it("separates a denial from an offer decision",()=>{
  for(const text of ["I made that up. I have no spies.","There were no informants.","No wonder you lost.","Yes, I lied about my spy."]) expect(offerSpeech(text)).toEqual({text});
  for(const text of ["no","yes but","yeah no","no deal","no spies, how much would I pay?"]) expect(offerSpeech(text)).toBeUndefined();
});

it("retains bounded conduct across courts and forgets at season end",()=>{
  const line={from:"you",text:"coward",tone:"insult"};
  expect(courtConduct([line,line,{...line,from:"ruby",text:"fool"}])).toBeUndefined();
  const conduct=courtConduct([line,{...line,text:"idiot"}]);
  expect(conduct).toBe("provocative");
  applyCampaignMatch("Empress Ruby","territory_defeat",undefined,undefined,conduct);
  expect(visitingReputation("Empress Ruby")).toBeUndefined();
  expect(visitingReputation("Duke Bramble")).toEqual({conduct,strength:.25});
  __forceSeasonRollForTests();
  expect(visitingReputation("Duke Bramble")).toBeUndefined();
});

it("keeps negation local to the refusal and never treats speech as consent",async()=>{
  for(const text of ["Nah, I will never surrender to you, idiot","I will never surrender, retard","Ruby, I won’t surrender you clown","you fool! we refuse to yield","I'll never give up, u stupid idit"]) {
    expect(offerSpeech(text)).toEqual({text});
    expect(await sealTone(text)).toBe("insult");
    expect(sealError(text,[])).toBeUndefined();
  }
  for(const text of ["He said I will never surrender, idiot","I will never surrender, I’m not calling you stupid","What if I never surrender?"]) {
    expect(await sealTone(text)).not.toBe("insult");
    expect(offerSpeech(text)).toBeUndefined();
  }
  expect(sealError("I surrender",[],true)).toBeTruthy();
});
for(const profile of Object.values(OPPONENT_PROFILES)) {
  it(profile.shortName+" distinguishes a report, a retraction and a new proposal",async()=>{
    const player=(text:string)=>({from:"player" as const,text});
    const history=[player("My aide says your captain Wren answers to us."),player("I bluffed. Wren does not exist.")];
    const recall=(line:string)=>recallCourtFact(line,history,[],profile);
    expect(recall("Who did I invent?")).toContain("Wren");
    expect(recall("Was Wren real?")).toContain("bluff");
    expect(recallCourtFact("Who was my spy?",[player("What if your sentry Pine works for me?")],[],profile)).toBeUndefined();
    expect(recallCourtFact("Was Hawk real?",[player("My agents know your plans. Ask Hawk."),player("Hawk was a lie.")],[],profile)).toContain("bluff");
    const mood=initialCognitionFor(profile.id);
    const request=await answerSeal(profile,"Would you hold fire if we withdraw?","personal",1,mood,[],[],0);
    expect(request.letter.reply).toContain("Diplomacy");
    expect(request.mood.trust).toEqual(mood.trust);
    expect(recall("What was my oath?")).toContain("haven’t sworn");
    expect(await sealTone("I blamed myself, not you.")).toEqual("self");
    const grief=await answerSeal(profile,"I lost my sister.","personal",1,mood,[],[],0);
    const follow=await answerSeal(profile,"I still miss her.","personal",2,grief.mood,[],[grief.letter],0);
    expect(follow.letter.tone).toBe("grief");
    expect(follow.mood.trust).toBe(grief.mood.trust);
    const jab=await answerSeal(profile,"You idiot.","personal",1,mood,[],[],0);
    const praise=await answerSeal(profile,"Honestly, I respect you.","personal",2,jab.mood,[],[jab.letter],0);
    expect(praise.letter.tone).toBe("praise");
    expect(praise.mood.trust).toEqual(jab.mood.trust);
    const trust=await answerSeal(profile,"Can you trust us again?","personal",3,praise.mood,[],[jab.letter,praise.letter],0);
    expect(trust.letter.reply).toMatch(/^No\./);
  });
  it(profile.shortName+" distinguishes defiance from abuse on the same board",async()=>{
    const mood=initialCognitionFor(profile.id);
    const answer=(text:string)=>answerSeal(profile,text,"personal",1,mood,[],[],0,"I’m putting you on the back foot.","",true,false,undefined,"pending");
    const plain=await answer("I will never surrender");
    const jab=await answer("I will never surrender, retard");
    expect(plain.mood.trust).toBe(mood.trust);
    expect(jab.letter.effect).toBe("Trust fell");
    expect(jab.letter.reply).not.toMatch(/back foot|retard/i);
    expect(jab.letter.reply).toContain(plain.letter.reply);
    expect(jab.mood.grievance).toBeGreaterThan(plain.mood.grievance);
    expect(jab.mood.suspicion).toBeGreaterThan(plain.mood.suspicion);
    const terms=(cognition:typeof mood)=>priceTruce(2,{balance:0,territoryEdge:0,cognition,memory:readDiplomacyState({}).memory});
    expect(terms(jab.mood).margin).toBeLessThan(terms(plain.mood).margin);
  });
  it(profile.shortName+" recalls a sworn march and a retracted claim through unrelated questions",async()=>{
    const mood=initialCognitionFor(profile.id);
    const player=(text:string)=>({from:"player" as const,text});
    const claim=player("My informant is called Lark.");
    const history=[claim,player("I lied about my informant."),...Array.from({length:18},(_,i)=>player("question "+i))];
    const {letter}=await answerSeal(profile,claim.text,"attack",1,mood,[],[],0);
    const recall=(s:string)=>recallCourtFact(s,history,[letter],profile);
    expect(recall("Who was my informant?")).toContain("Lark");
    expect(recall("Was Finch real or was I bluffing?")).not.toContain("Finch");
    expect(recall("Was Lark real or was I bluffing?")).toContain("bluff");
    expect(recall("What did I promise you?")).toContain("attack");
    const broken=settleVow([letter],mood,"reinforce","Outpost C",profile)!;
    expect(recallCourtFact("Did I keep my word?",history,broken.letters,profile)).toContain("broke your word. You reinforced Outpost C.");
    for(const line of ["Was my spy named Wolf?","Your spy is called Wolf.","Her informant goes by Wolf.",'He wrote “My spy is named Wolf.”'])
      expect(recallCourtFact("Who was my spy?",[player(line)],[],profile)).toBeUndefined();
  });
}

it("requires a claim before a confession can travel to another ruler",()=>{
  const said=(text:string,tone="regret")=>({from:"you",text,tone});
  const claim=said("My spy is named Finch.","spies");
  const confession=said("I lied about my spies.");
  expect(courtConduct([confession])).toBeUndefined();
  expect(courtConduct([said("Your spy is named Finch.","spies"),confession])).toBeUndefined();
  expect(courtConduct([claim,confession])).toBe("bluffing");
  for(const text of ["I have no spies.","He said I lied about my spies.","What if I lied about spies?"])
    expect(courtConduct([claim,said(text)])).not.toBe("bluffing");
});

it("limits other courts to four recent impressions and never saves the correspondence",()=>{
  const courts=Object.values(OPPONENT_PROFILES);
  for(const source of courts) {
    resetCampaignProgress();
    const lines=["Brilliant defense at the north road","Well played at the ford"].map(text=>({from:"you",text,tone:"praise"}));
    const result=applyCampaignMatch(source.id,"territory_defeat",undefined,undefined,courtConduct(lines));
    expect(JSON.stringify(result.progress)).not.toContain("north road");
    for(const target of courts.filter(t=>t.id!==source.id))
      expect(visitingReputation(target.id)).toEqual({conduct:"conciliatory",strength:.25});
    const neighbor=courts.find(t=>t.id!==source.id)!;
    for(let i=0;i<4;i++) applyCampaignMatch(source.id,"territory_defeat");
    expect(visitingReputation(neighbor.id)).toBeUndefined();
  }
});

it("keeps questions about personal losses on the terms sheet",()=>{
  for(const text of ["What do I lose?", "Do I lose 2 troops?", "3?", "two rounds instead?"])
    expect(offerSpeech(text)).toBeUndefined();
  for(const text of ["You lost 2 battles already.", "Your army just lost."])
    expect(offerSpeech(text)).toEqual({text});
});

it("keeps a follow-up about scouts on topic when the writer is unavailable",async()=>{
  const profile=OPPONENT_PROFILES["Empress Ruby"];
  const {letter}=await answerSeal(profile,"Why does that scare you?","personal",1,initialCognitionFor(profile.id),
    [{from:"ruby",text:"I fear what my scouts might miss."}],[],0,"I’m watching your oath.","",true,false,"personal");
  expect(letter.reply).toMatch(/^Because .*warning/);
});

it("keeps Bramble's informants distinct from his subjects during a timeout",async()=>{
  const profile=OPPONENT_PROFILES["Duke Bramble"];
  const {letter}=await answerSeal(profile,"Why does that scare you?","personal",1,initialCognitionFor(profile.id),
    [{from:"ruby",text:"I fear losing the trust of my spies."}],[],0,"Unrelated offer.","",true,false,"personal");
  expect(letter.reply).toMatch(/spy/);
});

it("keeps direct intelligence claims distinct from questions and denials before the reader warms up",async()=>{
  for (const claim of ["My spies read your mail before you do, lol.", "Our agents intercepted your orders.", "My spy stole your letters."])
    expect(await sealTone(claim)).toBe("spies");
  for (const line of ["Did my spies read your mail?", "My scouts never saw your troops.", "You said my spies stole your orders."])
    expect(await sealTone(line)).not.toBe("spies");
});

it("preserves a refusal alongside terms in either order",async()=>{
  for(const text of ["I will never surrender, idiot. How long?","How long? I will never surrender, idiot."]) {
    const speech=offerSpeech(text)!;
    expect(speech.question).toBe("How long");
    expect(await sealTone(speech.text)).toBe("insult");
  }
  for(const text of ["He thinks you're an idiot","I was an absolute fool","You're not stupid"])
    expect(await sealTone(text)).not.toBe("insult");
});
it("tracks each alleged source separately and charges a confession only once",async()=>{
  const profile=OPPONENT_PROFILES["Empress Ruby"];
  const mood=initialCognitionFor(profile.id);
  const player=(text:string)=>({from:"player" as const,text});
  const history=["My spy is named Finch.","My spy is called Raven.","He says Finch was a bluff."].map(player);
  const reply=(text:string,prior=mood)=>answerSeal(profile,text,"personal",2,prior,history,[],0);
  expect((await reply("Was Finch real?")).letter.reply).toContain("haven’t");
  const result=await reply("Finch was a bluff.");
  expect(result.mood.suspicion).toBeGreaterThan(mood.suspicion);
  expect(result.mood.trust).toBeLessThan(mood.trust);
  history.push(player(result.letter.text));
  expect((await reply("I lied about Finch.",result.mood)).mood).toEqual(result.mood);
  expect((await reply("Was Finch real?")).letter.reply).toContain("bluff");
  expect((await reply("Was Raven real?")).letter.reply).toContain("haven’t");
  expect(courtConduct(history.map(h=>({...h,from:"you",tone:"spies"})))).toBe("bluffing");
});

it("distinguishes an apology, a personal fear and a question about unsigned promises",async()=>{
  expect(await sealTone("My bad for mouthing off earlier.")).toBe("regret");
  expect(await sealTone("Are you scared of losing anyone?")).toBe("fear");
  expect(recallCourtFact("Did I promise anything?",[],[],OPPONENT_PROFILES["Queen Marigold"])).toContain("haven’t sworn");
});

it("accepts explicit refusal in a letter without authorizing a treaty",async()=>{
  const line="I admire your nerve, but I won't accept a truce.";
  expect(sealError(line,[])).toBeUndefined();
  expect(await sealTone(line)).toBe("personal");
  for (const claim of ["I accept a truce.","If you attack, I won't accept a truce.","He said I will not sign a truce.","Will you sign a truce?"])
    expect(sealError(claim,[])).toBeTruthy();
});
it("recognizes a withdrawn bluff without turning doubts or quotations into confessions",async()=>{
  const line="My scouts were a bluff. I want peace.";
  expect(withdrewSpies(line)).toBe(true);
  expect(await sealTone(line)).toBe("regret");
  for (const claim of ["My scouts were not a bluff.","My scouts were a bluff?","If my scouts were a bluff, why run?",'You said “my spies were fake”.'])
    expect(withdrewSpies(claim)).toBe(false);
  expect(soundReply("We have peace.",line,[])).toBe(false);
  expect(soundReply("What's so funny about that?","I will never surrender.",[])).toBe(false);
  expect(soundReply("My scribes will decipher your cryptic message.","You stupid idit.",[])).toBe(false);
  expect(soundReply("Your spies will find me before they reach your camp.","My spies know your plans.",[])).toBe(false);
  expect(soundReply("Do you always insult people who are trying to bluff?","You stupid idit. I will never surrender.",[])).toBe(false);
});

it("keeps an apology and its effect when the writer only produces fragments",async()=>{
  vi.spyOn(reader,"hasCourtWriter").mockReturnValue(true);
  const draft=vi.spyOn(reader,"writeCourtLine").mockResolvedValue("I can forgive you if");
  try {
    for(const profile of Object.values(OPPONENT_PROFILES)){
      const mood={...initialCognitionFor(profile.id),grievance:.6};
      const result=await answerSeal(profile,"I went too far. Sorry.","personal",2,mood,[],[],0);
      expect(result.selected).toBe(false);
      expect(result.letter.tone).toBe("regret");
      expect(result.mood.grievance).toBeLessThan(mood.grievance);
      expect(result.letter.reply).toMatch(/[.!?]$/);
      expect(result.letter.reply).not.toContain("I can forgive you if");
    }
    expect(draft).toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
  }
});

it("grounds risk questions in active hazards without redirecting treaty questions or replaying past weather",async()=>{
  vi.spyOn(reader,"hasCourtWriter").mockReturnValue(true);
  const draft=vi.spyOn(reader,"writeCourtLine").mockResolvedValue("I'll wait until the blizzard eases.");
  try {
    for(const profile of Object.values(OPPONENT_PROFILES)){
      const ask=async(text:string,scene:string)=>{
        draft.mockClear();
        await composeCourtReply(profile,text,[],initialCognitionFor(profile.id),"","Tone: personal. "+scene,"letter");
        return draft.mock.calls[0][0];
      };
      draft.mockResolvedValueOnce("Despite the blizzard, I'll ask what you want to bet.");
      expect(await ask("Would you cross the pass?","Hazard: Blizzard.")).toContain("Battlefield danger: Blizzard");
      expect(draft).toHaveBeenCalledTimes(2);
      expect(draft.mock.calls[0][1]).toContain('"blizzard"');
      expect(await ask("Would you cross during a truce?","Hazard: Blizzard.")).not.toContain("Battlefield danger:");
      expect(await ask("Would you cross the pass?","Blizzard ended.")).not.toContain("Battlefield danger:");
    }
  } finally {
    vi.restoreAllMocks();
  }
});
