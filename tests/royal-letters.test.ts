import {offerSpeech} from "../src/offerDialogue";
import {expect,it} from "vitest";
import {opponentProfile} from "../server/rival-profiles";
import {initialRubyCognition} from "../server/ruby-cognition";
import {challenge} from "../src/courtChallenge";
import {answerSeal,sealError,settleVow,sealTone} from "../src/royalLetters";

const profile=opponentProfile();
const mood=initialRubyCognition();
it("recognizes direct defeat predictions and messy personal attacks",()=>{
  for(const s of ["ur so cooked","Hey Ruby, youre going to lose badly.","you'll regret trying","u dont stand a chance","I'll wreck you"])
    expect(challenge(s),s).toBe("threat");
  for(const s of ["Youre a fuckingn dumbass","u r an idiot","you absolute clown"])
    expect(challenge(s),s).toBe("insult");
  for(const s of ["I’m going to lose","You said you're going to lose","I never said you're stupid","You won't lose","youre not a loser","what if you lose?","I accept if you lose"])
    expect(challenge(s),s).toBeUndefined();
});
it("distinguishes slang, corrections and quoted insults across courts",async()=>{
  for(const [tone,messages] of Object.entries({
    threat:["ur cooked lmao","I'll steamroll you"],
    praise:["nah you ate that","u ate that up fr"],
    spies:["your sentries take my coin","I have a mole in your ranks"],
    sarcasm:["bravo genius /s","ur a clown /s"],
    regret:["mb that was harsh","sorry for being a dick","i shouldn't have mocked you"],
    reported:["he called you a clown"],personal:["I'm not calling you a clown"],
  })) for(const text of messages){
    const {letter}=await answerSeal(profile,text,"personal",1,mood,[],[],0);
    expect(letter.tone,text).toBe(tone);
  }
});
it("seals survive invalid submissions and stop at three",async()=>{
  const {letter}=await answerSeal(profile,"You’re toast","personal",1,mood,[],[],0);
  for(const s of ["","…","I will","yes","deal","I accept if","__confirm_truce__","You’re toast","x".repeat(301)])
    expect(sealError(s,[letter]),s).toBeTruthy();
  expect(sealError("Good luck",[letter,letter,letter])).toBeTruthy();
});
it("carries an oath past personal letters and settles it only once, even offline",async()=>{
  const first=await answerSeal(profile,"You will lose","attack",1,mood,[],[],0);
  const second=await answerSeal(profile,"Youre a fuckingn dumbass","personal",1,first.mood,[{from:"player",text:first.letter.text}],[first.letter],0);
  expect(second.letter.reply).toContain("lose");
  expect(second.mood.trust).toBeLessThan(first.mood.trust);
  for(const kind of ["attack","reinforce"] as const) {
    const result=settleVow([first.letter,second.letter],second.mood,kind,"E",profile)!;
    expect(result.mood.trustCeiling<1).toBe(kind==="reinforce");
    expect(result.mood.trust>second.mood.trust).toBe(kind==="attack");
    expect(settleVow(result.letters,result.mood,kind,"F",profile)).toBeUndefined();
  }
});

it("changes the actual truce decision on an identical board",async()=>{
  const {evaluateTruceOffer,readDiplomacyState}=await import("../server/diplomacy-engine");
  const terms=(cognition:typeof mood)=>evaluateTruceOffer(2,{
    cognition,balance:0,territoryEdge:0,memory:readDiplomacyState({}).memory,
  });
  const first=await answerSeal(profile,"You will lose","reinforce",1,mood,[],[],0);
  expect(terms(mood).kind).toBe("accept");
  expect(terms(first.mood).kind).toBe("counter");
  const apology=await answerSeal(profile,"I went too far","personal",1,first.mood,[],[first.letter],0);
  const kept=settleVow([first.letter,apology.letter],apology.mood,"reinforce","E",profile)!;
  const broken=settleVow([first.letter,apology.letter],apology.mood,"attack","E",profile)!;
  expect(terms(kept.mood).kind).toBe("accept");
  expect(terms(broken.mood).kind).toBe("counter");
});

it("keeps the meaning of a challenge distinct from hearsay and a rejected insult",async()=>{
  for (const text of ["My scout said you're going to lose.","I never called you stupid.","I’m not saying you’re a loser."]) {
    const answer=await answerSeal(profile,text,"personal",1,mood,[],[],0);
    expect(answer.mood.grievance).toBeLessThanOrEqual(mood.grievance);
    expect(answer.letter.reply).not.toContain("regret staying home");
  }
});

it("reads the direction of the score correctly when answering a late challenge",async()=>{
  for (const lead of [4,-4]) {
    const result=await answerSeal(profile,"You will lose","personal",23,mood,[],[],lead);
    expect(result.letter.reply).toContain(lead>0?"4 points ahead":"4 points behind");
  }
});

import {orientVow,orientBluff,orientPraise,socialReply,soundReply,trimCourtPreface} from "../src/courtWriter";
it("keeps narration, false commitments, echoes and broken output out of correspondence",()=>{
  for(const s of ["I see through your bluff, and so do I.","We meet again, traitor.","You broke your word.","I offered to lose.","Empress Ruby smirked.","I surrender.","You win the truce.","I remember that and.","You are bluffing!","My men agree","I accept your offer.","I will hold my tongue."])
    expect(soundReply(s,"You are bluffing!",["I will hold my tongue."]),s).toBe(false);
  for(const line of ["Would you talk like that to my crew if I ouched ouch you?", "I’ve forgiven sailors for worse than uth.", "How much for a ounce of praise?", "Would you say that to the watch on of my troops?", "Where were you when I was n’t looking?", "Would you dare shout that at SITE within ouches?", "I fear losing my people to your new alliances.", "Will you falter like last time?", "What did I do to earn your earned respect?", "I fear losing the game.", "Why attack SITE wit' th'ir oun ousers?"])
    expect(soundReply(line,"Idiot!",[])).toBe(false);
  expect(soundReply("Would you speak that way to urs ould soldiers?","Idiot!",[])).toBe(false);
  expect(soundReply("Where did your nerve go?","Idiot!",[])).toBe(true);
  expect(socialReply("Is the truce still on?","No.")).toBe(false);
});

it("allows discussion of an expiring truce without treating replies as commands",()=>{
  expect(sealError("I will miss our truce.",[],true)).toBeUndefined();
  for(const s of ["I surrender","I accept","yes","move 1 to E","a".repeat(181)]) expect(sealError(s,[],true)).toBeTruthy();
});

it("prevents a ruler from taking over the player's first-person claim",()=>{
  expect(soundReply("Thank you for pointing out my mistakes.","Sorry.",[])).toBe(false);
  expect(soundReply("I placed spies in your court.","I have spies in your kingdom.",[])).toBe(false);
  expect(trimCourtPreface("My answer to your question is that I am not afraid.")).toBe("I am not afraid.");
  expect(soundReply("You felt wary.","Idiot!",[])).toBe(false);
  expect(soundReply("I insulted you in writing.","Idiot!",[])).toBe(false);
  for (const line of ["Did I strike a nerve when I insulted you?","Prove it when you say you'll join us.","You must honor our agreement."])
    expect(soundReply(line,"I went too far.",[])).toBe(false);
  expect(soundReply("I fear for my soldiers when the enemy strikes.","What scares you most?",[])).toBe(true);
  expect(soundReply("Enemy, face me in battle.","Idiot!",[])).toBe(false);
  expect(soundReply("Laugh while you still have uthers ight uto nderstand.","Nice work.",[])).toBe(false);
  expect(soundReply("Save your mockery for a worthy foe.","Nice work.",[])).toBe(true);
  expect(soundReply("I wouldn't pay a copper for that.","Nice work.",[])).toBe(true);
  expect(soundReply("Diddy, how do you figure that?","Idiot!",[])).toBe(false);
  expect(soundReply("Well, how do you figure that?","Idiot!",[])).toBe(true);
  expect(soundReply("They said earlier, Move they have spies in my territory.","Are you afraid?",[])).toBe(false);
  expect(soundReply("They apologize to you, but you remain proud.","Sorry.",[])).toBe(false);
  expect(soundReply("I went too far.","I went too far. I'm sorry.",[])).toBe(false);
  expect(soundReply("Your apology is sincere, but proving it is mine by keeping my word.","I'm sorry.",[])).toBe(false);
  expect(soundReply("I will trust you only if you keep your apology.","Sorry.",[])).toBe(false);
  expect(soundReply("I accept your apology.","Sorry.",[])).toBe(true);
  const taunt="Your scouts missed me once. Are you afraid?";
  expect(soundReply("I’m afraid they missed me once.",taunt,[])).toBe(false);
  expect(soundReply("I’m afraid they missed you twice.",taunt,[])).toBe(true);
});

it("recognizes indirect barbs and rejects role reversals",()=>{
  expect(challenge("Your crown does all your thinking for you.")).toBe("insult");
  expect(challenge("Your horse has more sense than you.")).toBe("insult");
  expect(challenge("He said your horse has more sense than you.")).toBeUndefined();
  expect(soundReply("I can forgive your apology.","I'm sorry.",[])).toBe(false);
});

it("keeps compliments with their author and uses battlefield language",()=>{
  expect(orientPraise("What do you hope to gain from my flattery?")).toBe("What do you hope to gain from your flattery?");
  expect(orientPraise("What did you see in my game today?")).toBe("What did you see in my tactics today?");
  expect(orientBluff("Was that just bluff?")).toBe("Was that just a bluff?");
});
it("keeps the identity of the spy master through a bluff and apology",()=>{
  expect(orientBluff("Should I still worry about the spies I claimed to have?")).toBe("Should I still worry about the spies you claimed to have?");
  expect(orientBluff("Which of my guards was I bribing?")).toBe("Which of my guards were you bribing?");
  expect(orientBluff("Which of my guards did I bribe?")).toBe("Which of my guards did you bribe?");
  expect(orientBluff("How much did you pay for the information about my spies?")).toBe("How much did you pay for that information?");
  expect(orientBluff("Should I still worry about spies in your court?")).toBe("Should I still worry about spies in my court?");
});
it("does not demand a second apology with the blame reversed",()=>expect(soundReply("I will trust you after you admit I was wrong and apologize.","Sorry.",[])).toBe(false));

it("can question an insider claim without inventing a broken treaty",()=>{
  expect(soundReply("How much did you offer my scouts to betray me?","Your scouts work for me now",[])).toBe(true);
  expect(soundReply("You betrayed me.","Your scouts work for me now",[])).toBe(false);
  expect(soundReply("How much did you offer my scouts to betray me?","Nice move.",[])).toBe(false);
});

it("keeps the rival's spending separate from the ruler's treasury",()=>{
  for(const line of ["I fear the day my gold is depleted by your reckless spending.","You spent my fortune."])
    expect(soundReply(line,"What scares you?",[])).toBe(false);
  expect(soundReply("I fear your soldiers will take my gold.","What scares you?",[])).toBe(true);
});

it("cleans awkward speech without changing the next order",()=>{
  expect(trimCourtPreface("Would you say it in front of my face?")).toBe("Would you say it to my face?");
  expect(trimCourtPreface("Prove it when next march comes.")).toBe("Prove it on your next march.");
  expect(trimCourtPreface("Will you say that in front of my men?")).toBe("Will you say that in front of my men?");
});

it("retries a clipped possessive before returning a reply",()=>{
  for(const end of ["enemy's.","enemy’s!","sentinel's?"])
    expect(soundReply("I fear the day my sword breaks under the weight of the "+end,"What scares you?",[])).toBe(false);
  expect(soundReply("I fear the day my sword breaks under the weight of the enemy's blade.","What scares you?",[])).toBe(true);
});

it("keeps social speech separate from deal decisions and pricing",async()=>{
  for(const line of ["why are you so stupid?", "you stupid idit", "I went too far. Sorry.", "Can I trust you?"])
    expect(offerSpeech(line)).toEqual({text:line});
  for(const line of ["yes?", "I accept but", "why not?", "how long?", "one more round", "what if I refuse?", "is this free?"])
    expect(offerSpeech(line)).toBeUndefined();
  for(const line of ["you idiot how long?","you idiot how long"]) expect(offerSpeech(line)).toEqual({text:"you idiot",question:"how long"});
  expect(offerSpeech("you idiot, what if I refuse?")).toEqual({text:"you idiot",question:"what if I refuse"});
  expect(offerSpeech("you are going to lose")).toEqual({text:"you are going to lose"});
  expect(offerSpeech("what do I lose?")).toBeUndefined();
  expect(await sealTone("why are you so stupid?")).toBe("insult");
});

it("keeps the spy report addressed to its buyer and rejects unfinished retorts",()=>{
  expect(orientBluff("How much did you pay those spies to tell me about my weakness?"))
    .toBe("How much did you pay those spies to tell you about my weakness?");
  expect(orientBluff("How much did you pay those spies to tell you your weakness?"))
    .toBe("How much did you pay those spies to tell you my weakness?");
  expect(soundReply("Save your breath and face.","Sorry.",[])).toBe(false);
  expect(soundReply("I'm furious with you for insulting me.","you idiot",[])).toBe(false);
});

it("keeps complete phrasal questions and addresses the signer",()=>{
  expect(soundReply("Is that the best insult you can come up with?","you idiot",[])).toBe(true);
  expect(soundReply("How do you plan to fight with?","you idiot",[])).toBe(false);
  expect(soundReply("I am furious.","you idiot",[])).toBe(false);
  expect(orientVow("How will I know if they keep their pledge?")).toBe("How will I know if you keep your pledge?");
  expect(orientVow("Prove it when I march.")).toBe("Prove it when you march.");
});

it("rejects a broken pronoun in an otherwise complete dispatch",()=>{
  expect(soundReply("I fear what my scouts might miss ouselves too.","Are you afraid?",[])).toBe(false);
  expect(soundReply("I worry that my scouts will get themselves killed.","Are you afraid?",[])).toBe(true);
});

it("rejects praise that confuses a ruler with a move and chat refusals",()=>{
  for(const s of ["Which of my moves made you think I was a smart move?","I accept your apology but will not engage further."])
    expect(soundReply(s,"That was clever.",[])).toBe(false);
  expect(soundReply("Which part of my plan impressed you?","That was clever.",[])).toBe(true);
});
