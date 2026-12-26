export const readerModel={url:"https://huggingface.co/mradermacher/Qwen3-Embedding-0.6B-GGUF/resolve/8c605f43dcb0b43cf6e4afc7203888d912a67ace/Qwen3-Embedding-0.6B.Q4_K_M.gguf",integrity:"sha256-eTyxXI4NpP4p8yrgs9YEqSqbHs9QSMv9ZRB/qjgQi4M="};
export const writerModel={url:"https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf",integrity:"sha256-ahouttFWIr88loVyBjUbqX4a8Www16dO44lw5DTpQH4="};

export function classify(head:Record<string,number[]>,vector:readonly number[]){
  const scores = Object.entries(head).map(([label,row])=>({
    label, mass:Math.exp(row.reduce((sum,v,i)=>sum+v*vector[i],0)/1000),
  })).sort((a,b)=>b.mass-a.mass);
  const best=scores[0];
  if (best.label!=="other" && best.mass/scores.reduce((sum,v)=>sum+v.mass,0) >= .60) return best.label;
}

// Both runtimes use the same constrained, single-sentence openings.
export const courtGrammar=[
  '("Why" | "How" | "What" | "Did" | "Is")',
  '("You" | "Your" | "I" | "My" | "What" | "How" | "Say" | "Come")',
  '("What did your spies" | "Which of my" | "How much did you pay" | "Did your spies")',
  '("I" | "My" | "Yes," | "No,")',
  '("I need" | "Your apology" | "Show me" | "Prove" | "I will trust you")',
  '("I" | "You" | "My" | "Your" | "We" | "Do" | "What" | "How" | "Why" | "If")',
  '[A-Z]',
].map((start,index)=>{
  // Require a word boundary after constrained openings, including contractions.
  const prefix=start==="[A-Z]" ? start : start+" [ ,’']";
  return "root ::= "+prefix+" [a-zA-Z ,’\'-]+ "+(index===2?'"?"':"[.!?]");
});
// Give each ruler a distinct angle on the move. Only the board may name a site.
const letterStarts={
  scout:["Is that the best insult you|Do you always insult people who", "What did your spies learn about my", "What did you hope to hide behind that bluff about","Which of my guards took your"],
  guardian:["Would you speak that way to your|Would you say that in front of your", "Which of my guards let your spies past", "Whose loyalty were you trying to shake with that story about","Which of my guards did you"],
  trader:["How much ink did you waste", "What did those spies cost you in", "What did you hope to buy with that lie about","How much did you pay my guards"],
  raider:["Would you call me that in front of", "Did your spies see", "Why hide behind a lie about spies","Which guard dared take your"],
};
export function letterGrammar(role:keyof typeof letterStarts,kind:"insult"|"spies"|"retract"|"bribe"|"retractBribe") {
  if(kind==="retractBribe") return sentenceGrammar({
    scout:"Were you hoping that lie about my guards would",
    guardian:"Why did you lie about bribing my",
    trader:"Did you invent that bribe to",
    raider:"Did you lie about bribing my guards to",
  }[role],true);
  const start=letterStarts[role][kind==="insult"?0:kind==="spies"?1:kind==="retract"?2:3];
  return sentenceGrammar(start,true);
}

const marchStarts={
  scout:["What did you see at SITE that", "While you were calling me names, who at SITE", "Who sent you running back to SITE"],
  guardian:["Did you tell the men at SITE", "What would your men at SITE say if", "Who are you trying to protect at SITE"],
  trader:["Was SITE worth", "How much would you pay to keep SITE", "What are you hiding at SITE that needs"],
  raider:["Will you face me at SITE with", "Would you call me that at SITE in front of", "Are you guarding SITE or"],
};
const frontierMarch:Record<string,[string,string,string]>={
  "Queen Astrid":["How many would you risk at SITE for","Would you insult a sentry at SITE who","Who holds the pass if SITE needs"],
  "Sultan Azran":["How many coins would you wager on SITE if","What did that insult at SITE buy you besides","What makes SITE worth another"],
  "Lady Elowen":["What did your scouts see at SITE before","While you mocked me at SITE who","What are you expecting at SITE after"],
  "King Rorik":["Will you lead the next charge at SITE or","Would you dare repeat that at SITE if","Are you ready at SITE for"],
  "Empress Ren":["Did you ask your captains at SITE whether","What would your captains at SITE think of","Do the soldiers at SITE know why you sent"],
  "Lord Vesper":["What were you trying to hide from my scouts at SITE when you","What did you hope I’d miss at SITE while you","What do you know about SITE that"],
  "Duchess Aurelia":["What do you hope to gain at SITE besides","Does calling me names make SITE any","What have you invested in SITE that"],
  "King Magnus":["Who will hold SITE if","Could you defend SITE with","How long could SITE hold if I"],
  "Queen Nalia":["What would you trade for a clear route to SITE through","Would you risk SITE for the pleasure of","What are you guarding at SITE that"],
  "Admiral Drake":["Who gets first pick at SITE if","Would you shout that at SITE from the deck of","Are you anchoring at SITE until"],
};
export function marchGrammar(role:keyof typeof marchStarts,reinforce:boolean,insult:boolean,id="") {
  const own=Object.hasOwn(frontierMarch,id) && frontierMarch[id][reinforce?2:insult?1:0];
  if(own) return sentenceGrammar(own,true);
  const start=marchStarts[role][reinforce?2:insult?1:0];
  return sentenceGrammar(start,true);
}
// A fixed opening can be evaluated in one batch. Keep the full grammar for hosted clients.
export const localOpenings=new Map<string,{prefix:string,grammar:string}>();
function sentenceGrammar(start:string,ask:boolean,prefill=false) {
  const starts=start.split("|").map(s=>JSON.stringify(s)).join(" | ");
  const tail='(" " word){1,16} '+(ask?'"?"':'[.!]')+'\nword ::= [a-zA-Z] [a-zA-Z’\'-]*';
  const grammar='root ::= ('+starts+') '+tail;
  if(prefill && !start.includes("|"))
    localOpenings.set(grammar,{prefix:start,grammar:"root ::= "+tail});
  return grammar;
}
for(const role of Object.keys(marchStarts) as (keyof typeof marchStarts)[]) {
  courtGrammar.push(letterGrammar(role,"insult"),letterGrammar(role,"spies"),letterGrammar(role,"retract"));
  courtGrammar.push(marchGrammar(role,false,false),marchGrammar(role,false,true),marchGrammar(role,true,false));
}

// Anchor perspective without giving the writer a complete line to repeat.
const responses={
  scout:["What makes you think you can|How do you intend to","Which of my moves surprised|Which part of my plan impressed","I fear what my scouts might miss|I worry about what my scouts"],
  guardian:["My people need|I will stand with my people","I respect a rival who|My soldiers deserve credit for","I worry about my people when|I fear for my soldiers when"],
  trader:["How much would you wager|What would you bet on your","What would you pay to learn|What do you hope that compliment will","I fear my gold cannot buy|I fear losing the trust of"],
  raider:["Come and prove it on|Show me how you fight with","Save that praise for|I like a rival who","I fear dying before|I fear the day my sword"],
};
export function responseGrammar(role:keyof typeof responses,kind:"threat"|"praise"|"fear") {
  const index=kind==="threat"?0:kind==="praise"?1:2;
  const ask=index!==2 && (role==="scout" || role==="trader");
  return sentenceGrammar(responses[role][index],ask);
}
for(const role of Object.keys(responses) as (keyof typeof responses)[]) {
  courtGrammar.push(responseGrammar(role,"threat"),responseGrammar(role,"praise"),responseGrammar(role,"fear"));
}

// Keep civilian fears distinct from questions about personal courage.
const people={
  scout:"I fear for my people if|I worry about my people when",
  guardian:"I fear for my people when|Every family I lose",
  trader:"No gold can bring back the people|I would pay any price to keep my people",
  raider:"I fear burying my own|I can face death but losing my people",
};
export const peopleGrammar=(role:keyof typeof people)=>sentenceGrammar(people[role],false);
for (const role of Object.keys(people) as (keyof typeof people)[]) courtGrammar.push(peopleGrammar(role));

const relapse={
  scout:"How long did that apology last before you|Was your apology just a way to",
  guardian:"Would you apologize to your soldiers and then|Why apologize if you intend to",
  trader:"How much is that apology worth|Did you think I would buy",
  raider:"Why bother apologizing if|Did you think an apology would",
};
export const relapseGrammar=(role:keyof typeof relapse)=>sentenceGrammar(relapse[role],true);
for(const role of Object.keys(relapse) as (keyof typeof relapse)[]) courtGrammar.push(relapseGrammar(role));

const apology={
  scout:"Next time you lose your temper,|I accept your apology but next time",
  guardian:"Next time we speak,|I can forgive you if",
  trader:"An apology costs you nothing but|I'll take an apology over",
  raider:"Save your breath for the next|Prove it the next time you",
};
export const apologyGrammar=(role:keyof typeof apology)=>sentenceGrammar(apology[role],false);
for(const role of Object.keys(apology) as (keyof typeof apology)[]) courtGrammar.push(apologyGrammar(role));

const repair={
  scout:"How will I know|Where will you send your",
  guardian:"I accept your apology but next time|I can forgive you if",
  trader:"What price will you pay if you break your|What will you offer as proof of",
  raider:"Prove it when you march|I'll judge you by what you do",
};
export const repairGrammar=(role:keyof typeof repair)=>sentenceGrammar(repair[role],role==="scout" || role==="trader");
for (const role of Object.keys(repair) as (keyof typeof repair)[]) courtGrammar.push(repairGrammar(role));

// A backhanded compliment and a genuine change of heart call for different questions.
const retorts={
  scout:["Save the mockery until|You can laugh once you have beaten","What changed your mind about my"],
  guardian:["Save your mockery for|My soldiers deserve better than","What made you trade insults for"],
  trader:["I wouldn't pay a copper for your|Keep your praise and","What are you trying to buy with"],
  raider:["Keep laughing until you face","What turned your insult into"],
};
export const retortGrammar=(role:keyof typeof retorts,reversal:boolean)=>sentenceGrammar(retorts[role][Number(reversal)],reversal);
for(const role of Object.keys(retorts) as (keyof typeof retorts)[]) courtGrammar.push(retortGrammar(role,false),retortGrammar(role,true));
for(const role of Object.keys(letterStarts) as (keyof typeof letterStarts)[]) {
  courtGrammar.push(letterGrammar(role,"bribe"),letterGrammar(role,"retractBribe"));
}
export const withdrawnBribe=sentenceGrammar("I will remember that lie about my guards when|You lied about bribing my guards to",false);
courtGrammar.push(withdrawnBribe);

const betrayal={
  scout:["Which secret did my","Were you trying to make me doubt my"],
  guardian:["Which of my","Why would you have me doubt my"],
  trader:["How much did you offer my","What did you hope to gain by lying about my"],
  raider:["Which of my","Did you think I would doubt my"],
};
export const betrayalGrammar=(role:keyof typeof betrayal,retracted:boolean)=>sentenceGrammar(betrayal[role][Number(retracted)],true);
for(const role of Object.keys(betrayal) as (keyof typeof betrayal)[]) courtGrammar.push(betrayalGrammar(role,false),betrayalGrammar(role,true));

export const fearReason=sentenceGrammar("Because",false);
export const scoutFearReason=sentenceGrammar("Because one missed",false);
export const trustFearReason=sentenceGrammar("Because without their trust",false);
export const soldierFearReason=sentenceGrammar("Because my soldiers",false,true);
courtGrammar.push(fearReason,scoutFearReason,trustFearReason,soldierFearReason);

const repeatedInsult={
  scout:"Try surprising me with something sharper than|You were more convincing before you started",
  guardian:"Save your breath for your|My soldiers have heard worse from",
  trader:"Two insults and you still owe me|You waste more ink on",
  raider:"Save that breath for|Say it again when",
};
export const repeatedInsultGrammar=(role:keyof typeof repeatedInsult)=>sentenceGrammar(repeatedInsult[role],false);
for(const role of Object.keys(repeatedInsult) as (keyof typeof repeatedInsult)[]) courtGrammar.push(repeatedInsultGrammar(role));

// Append only. Existing clients send grammar indices to the optional hosted writer.
for(const openings of Object.values(frontierMarch))
  for(const start of openings) courtGrammar.push(sentenceGrammar(start,true,true));

// Give the writer a court-specific opening. It still has to finish the thought.
const frontierLetters:Record<string,[string,string,string]>={
  "Queen Astrid":["Would you say that to the men who guard","What made you change your tune about","Save your breath for"],
  "Sultan Azran":["How much did you pay a scribe to","What do you want in return for","I’ll forgive the insult if"],
  "Lady Elowen":["Do you always mock people who","Which of my tricks changed","I’ll forget the insult if you"],
  "King Rorik":["Can you make yourself heard over the roar of","What turned that insult into","We can drink to that after the"],
  "Empress Ren":["Shall I have my scribes record that as","What made you reconsider my","I accept your apology but next time"],
  "Lord Vesper":["Did you think that insult would make me","What are you hoping I won’t notice while","I’ll remember the apology next time you"],
  "Duchess Aurelia":["Would you speak that way at my table in front of","Why follow an insult with","We can leave that unpleasantness"],
  "King Magnus":["Do you think insults can break through","What did you see in my defenses that made","I’d sooner mend this quarrel than"],
  "Queen Nalia":["Do you talk to your crew like","What are you trying to slip past my","I’ve heard worse from sailors on"],
  "Admiral Drake":["Would you dare say that aboard my","What made you change course so","I’ve heard worse from a"],
};
export function frontierLetterGrammar(id:string,kind:"insult"|"reversal"|"apology",prefill=false) {
  if(!Object.hasOwn(frontierLetters,id)) return;
  const index=kind==="insult"?0:kind==="reversal"?1:2;
  return sentenceGrammar(frontierLetters[id][index],index!==2,prefill);
}
for(const id of Object.keys(frontierLetters))
  for(const kind of ["insult","reversal","apology"] as const) courtGrammar.push(frontierLetterGrammar(id,kind,true)!);

// A counterpunch after a challenge. Keep the local model in the ruler's voice.
const counter:Record<string,string>={
  "Empress Ruby":"You’d better fight harder than",
  "Queen Marigold":"My youngest page has better",
  "Duke Bramble":"I wouldn't pay a penny for",
  "Lord Cinder":"Save that breath for",
  "Queen Astrid":"I've heard sharper words from",
  "Sultan Azran":"Even a beggar could afford",
  "Lady Elowen":"I expected a cleverer insult from",
  "King Rorik":"I’ve heard better insults from",
  "Empress Ren":"My scribes will enjoy",
  "Lord Vesper":"I wonder what you’re trying to hide behind",
  "Duchess Aurelia":"At my table you’d be",
  "King Magnus":"You’ll need more than insults to",
  "Queen Nalia":"I’ve thrown sailors overboard for less than",
  "Admiral Drake":"I’d make you scrub the deck for",
};
export function counterGrammar(id:string) {
  if(Object.hasOwn(counter,id)) return sentenceGrammar(counter[id],false,true);
}

// Give a first challenge a concrete test of the claimed access. A repeated
// claim uses the whole conversation instead of restating the same test.
const challenge:Record<string,string>={
  "Empress Ruby":"Can your spies tell a decoy from",
  "Queen Marigold":"How did your spies get past my",
  "Duke Bramble":"How much did you pay your spies for",
  "Lord Cinder":"Can your spies fight as well as",
  "Queen Astrid":"Can your spies survive a night",
  "Sultan Azran":"Who else paid your spies for",
  "Lady Elowen":"Do your spies know how to hide",
  "King Rorik":"Can your spies keep up with",
  "Empress Ren":"Can your spies tell which letters I",
  "Lord Vesper":"How sure are you that your spies",
  "Duchess Aurelia":"Where did your spies sit at",
  "King Magnus":"Did your spies count the",
  "Queen Nalia":"Can your spies read the",
  "Admiral Drake":"What would you pay to get your spies",
};
export function challengeGrammar(id:string) {
  if(Object.hasOwn(challenge,id)) return sentenceGrammar(challenge[id],true,true);
}

// Ground the first clause in a known decision. The writer supplies the consequence.
const negotiationStarts={
  scout:["How can I trust you after","Then watch your flank when"],
  guardian:["How can I trust you with my people after","Then what will you tell the families of"],
  trader:["What is peace worth if","What will another day of fighting cost"],
  raider:["Why should I trust a rival who","Then meet me in battle and"],
};
// The court supplies the speaker and the decision. Leave the consequence open.
const refusal:Record<string,[string,boolean]>={
  "Queen Astrid":["How many of your soldiers can survive",true],
  "Sultan Azran":["How long will your gold last when",true],
  "Lady Elowen":["Then watch for my scouts when",false],
  "King Rorik":["Then bring your strongest fighters to",false],
  "Empress Ren":["What will your scribes tell the families of",true],
  "Lord Vesper":["Then keep a closer watch on",false],
  "Duchess Aurelia":["How many soldiers will you spend to",true],
  "King Magnus":["Then keep your soldiers clear of",false],
  "Queen Nalia":["How many ships would you risk for",true],
  "Admiral Drake":["Then meet me on the water and",false],
};
export function negotiationGrammar(role:keyof typeof negotiationStarts,peace:boolean,id?:string) {
  if(!peace && id && Object.hasOwn(refusal,id)) return sentenceGrammar(...refusal[id]!,true);
  return sentenceGrammar(negotiationStarts[role][peace ? 0 : 1],peace || role==="trader" || role==="guardian",true);
}
for(const role of Object.keys(negotiationStarts) as (keyof typeof negotiationStarts)[]){
  courtGrammar.push(negotiationGrammar(role,true),negotiationGrammar(role,false));
}
for(const [prefix,ask] of Object.values(refusal)) courtGrammar.push(sentenceGrammar(prefix,ask,true));
