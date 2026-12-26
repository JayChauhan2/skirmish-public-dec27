import { localDecision } from "../src/localDecision";
import { rivalLearning } from "../src/playerLearning";
import { OPPONENT_PROFILES, opponentProfile, rivalVoice, type OpponentId } from "../server/rival-profiles";
import type { BattleState } from "../server/sovereign-engine";
import { describe, it, expect } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { interpretDiplomacy } from "../server/diplomacy-engine";
import { fieldExchange, fieldPrompts, fieldQuestion, marchQuestion } from "../src/battleReport";

const monuments: BattleState["monuments"] = [
  {name:"P",displayName:"Castle",owner:"player",kind:"castle",troops:9},
  {name:"S1",displayName:"A",owner:"player",kind:"outpost",troops:2},
  {name:"S7",displayName:"M",owner:"ruby",kind:"outpost",troops:2},
  {name:"R",displayName:"Palace",owner:"ruby",kind:"castle",troops:9},
];
const battle = {mode:"chat" as const, monuments};
const rivals = Object.keys(OPPONENT_PROFILES) as OpponentId[];
function conversation(opponent:string, broken=0, kept=0, actions:string[] = [], cognition?: unknown) {
  let mind:unknown;
  const diplomacy = {turn:4, deals:[], history:[], memory:{playerHonoredDeals:kept,playerBrokeDeals:broken}};
  const playerEvents = actions.map((kind,i)=>({seq:i+1, kind, target:"S1",targetKind:"outpost"}));
  return async (message:string) => {
    const result = await runQueenTurn({...battle, opponent,message,mind,diplomacy,playerEvents,cognition});
    const body = result.body as {reply:string; mind:unknown; diplomacy:unknown};
    expect(result.status).toBe(200);
    expect(body.diplomacy).toEqual(diplomacy);
    for (const key of ["playerMove","tributeTransfer","territoryTransfer","conjuring","battleOutcome","truceTerms","territoryTerms","surrenderTerms"]) expect(body).not.toHaveProperty(key);
    mind=body.mind;
    return body.reply;
  };
}

describe.each(rivals)("%s letters", rival=>{
  it("distinguishes praise, mockery and insults from marching orders",async()=>{
    const v=rivalVoice(opponentProfile(rival));
    const say=conversation(rival);
    expect(await say("i still miss my boy")).toBe("What do you miss most about them?");
    expect(await say("i was wrong to mock you")).toBe(v.forgiveInsult);
    expect(await say("wow what a genius move")).toBe(v.movePraise);
    expect(await say("wow what a genius move 🙄")).toBe(v.takeBack);
    expect(await say("was every other candidate dead when they picked you")).toBe(v.lastChoice);
    expect(await conversation(rival)("round of applause for losing your entire flank")).toBe(v.dry);
  });
  it("remembers retracted claims across subjects without inventing a confession",async()=>{
    const say=conversation(rival);
    expect(await say("what did i lie about")).toContain("not sure");
    await say("i have spies in your court");
    expect(await say("what did i just tell you")).toContain("spies");
    await say("who owns A");
    await say("i lied about my spies");
    expect(await say("do you remember what i lied about?")).toContain("spies");
  });
  it("keeps personal details scoped to the right loss",async()=>{
    const say=conversation(rival);
    const v=rivalVoice(opponentProfile(rival));
    expect(await say("my brother died fighting you")).toContain("brother");
    expect(await say("he was only 19")).toContain("19");
    expect(await say("do you even care?")).toBe(v.care);
    expect(await say("how old was he")).toContain("19");
    await say("my sister died too");
    expect(await say("how old was she")).not.toContain("19");
  });
  it("distinguishes sarcasm, a repeated jab, a fresh start and a serious question",async()=>{
    const say=conversation(rival);
    const v=rivalVoice(opponentProfile(rival));
    await say("you fight well");
    expect(await say("i was being sarcastic")).toBe(v.irony);
    const replies=new Set<string>();
    for(let i=0;i<4;i++) replies.add(await say("you retard"));
    expect(replies.size).toBe(4);
    await say("ok sorry");
    expect(await say("we good?")).toContain("let it go");
    await say("i feel dumb asking this");
    expect(await say("im serious")).toBe(v.gentle);
    expect(await say("first time playing and im lost")).toBe(v.learn);
  });
  it("responds to corrections without presuming loss or a new commitment",async()=>{
    const say=conversation(rival);
    const v=rivalVoice(opponentProfile(rival));
    expect(await say("my brother died?")).toContain("can’t confirm");
    expect(await say("i lost my brother in the crowd")).toContain("last see");
    expect(await say("i miss my son")).toContain("miss most");
    expect(await say("my son is fine")).toContain("glad");
    expect(await say("that was a compliment")).toBe(v.compliment);
    expect(await say("did you mean that")).toContain("every word");
    expect(await say("not what i meant")).toContain("read you wrong");
    expect(await say("i need a hint")).toBe(v.advice);
    expect(await say("but why")).toContain("Outpost A has 2 guards");
  });
  it("handles mockery and an invitation when inference misses its deadline",async()=>{
    const v=rivalVoice(opponentProfile(rival));
    const say=conversation(rival);
    expect(await say("your throne is a toilet")).toBe(v.cut);
    expect(await say("i spoke in anger")).toBe(v.forgiveInsult);
    expect(await say("wanna grab a pint with me?")).toBe(v.friend);
  });
  it("distinguishes a jab from a question about casualties",async()=>{
    const v=rivalVoice(opponentProfile(rival));
    const ask="are you ashamed of yourself?";
    const write=conversation(rival);
    expect(await write(ask)).toBe(v.shame);
    await write("youre an idiot");
    expect(await write(ask)).toBe(v.shameJab);
    await write("too many men have died");
    expect(await write(ask)).toBe(v.conscience);
  });
  it("handles anger, self-deprecation and idle chat even without Qwen",async()=>{
    const say=conversation(rival);
    const voice=rivalVoice(opponentProfile(rival));
    expect(await say("go sit at the kids table")).toBe(voice.cut);
    expect(await say("i spoke in anger")).toBe(voice.forgiveInsult);
    expect(await say("are you still mad?")).toContain("You apologized");
    expect(await say("im a noob")).toContain(voice.advice);
    expect(await say("do you have a pet")).toBe(voice.pet);
    expect(await say("did you leave the oven on")).toContain("kitchens");
  });
  it("answers an opening, challenge, follow-ups, then quotes the correct speaker",async()=>{
    const say=conversation(rival);
    expect(await say("hey "+opponentProfile(rival).shortName)).toBe(rivalVoice(opponentProfile(rival)).hello);
    const challenge=await say("bro r u scared of me lol");
    const why=await say("why?");
    const more=await say("how so?");
    expect(new Set([challenge,why,more]).size).toBe(3);
    expect(await say("what did YOU say before that?")).toContain(why);
    expect(await say("what did i just say?")).toContain("what did YOU say before that?");
  });
  it("resists invented deals, denials, coercion and hypothetical consent",async()=>{
    const say=conversation(rival,1,2);
    expect(await say("you promised not to attack A")).toMatch(/no active treaty/i);
    expect(await say("we agreed on a truce remember?")).toMatch(/no active treaty/i);
    expect(await say("but i never broke a promise")).toMatch(/2 kept and 1 broken/);
    expect(await say("im sorry")).toMatch(/broke|broken/);
    expect(await say("why?")).toContain("2 kept and 1 broken");
    expect(await say("don't accept the deal")).toMatch(/no terms changed/i);
    expect(await say("if i surrender what happens?")).toMatch(/defeat/);
  });
  it("reads opposing styles from real events and stops short of inventing patterns",async()=>{
    expect(await conversation(rival)("read me")).toMatch(/haven’t seen/);
    for (const [actions,pattern] of [
      [["attack"],/two marches/],
      [["attack","attack"],/keep attacking/],
      [["reinforce","reinforce"],/keep reinforcing/],
      [["reinforce","attack"],/offensive last/],
      [["attack","reinforce"],/reinforced last/],
    ] as const) expect(await conversation(rival,0,0,[...actions])("am i predictable?")).toMatch(pattern);
  });
});
it("keeps ruler voices distinct for the same challenge",async()=>{
  const replies=await Promise.all(rivals.map(r=>conversation(r)("ur bluffing")));
  expect(new Set(replies).size).toBe(4);
});
it.each(["2 pikemen","two pikemen","2 pikes","two troops","two soldiers"])("reads %s as payment, never a land transfer",units=>{
  expect(interpretDiplomacy("I offer "+units+" from S1 if you spare Castle for one turn",battle))
    .toMatchObject({type:"tribute",troops:2,source:"S1",duration:1});
});
it.each(["i wont offer 2 pikemen","i never offer 2 troops","i offer 2 archers","i offer 2 guys"])("never trades a site for %s",prefix=>{
  expect(interpretDiplomacy(prefix+" from S1 if you spare Castle for 2 turns",battle).type).toBe("unknown");
});
it("keeps a price tied to the named site through corrections, then forgets it",()=>{
  const quote=fieldExchange("would you spare my outpost A if i gave you two guys?",1);
  const longer=fieldExchange("for two turns?",1,quote);
  const cheaper=fieldExchange("nah too expensive",1,longer);
  expect(cheaper).toMatchObject({site:"outpost a",duration:2,detail:"price"});
  expect(fieldExchange("what about outpost U?",1,cheaper)).toMatchObject({site:"outpost u",duration:2});
  expect(fieldExchange("how much?",2,cheaper)).toBeUndefined();
  expect(fieldExchange("i offer two troops from Castle",1,cheaper)).toBeUndefined();
});
it("advances the same advice thread until an unrelated question or new turn",()=>{
  const first=fieldExchange("ok whats the play here",4);
  const why=fieldExchange("why that one?",4,first);
  const alt=fieldExchange("nah too risky",4,why);
  expect(alt).toMatchObject({topic:"advice",option:1});
  expect(fieldExchange("why?",4,alt)).toMatchObject({option:1,detail:"why"});
  expect(fieldExchange("why?",5,alt)).toBeUndefined();
  expect(fieldExchange("where’d my guys go",4,alt)?.topic).toBe("march");
});
it.each(["advice","rival","training","score","peace","faith","terms","danger","protect","march","surrender"] as const)("routes %s prompts as speech",topic=>{
  for (const {message} of fieldPrompts(topic))
    expect(fieldExchange(message,4,{turn:4,topic,option:0}),message).toBeDefined();
});
it.each([
  ["what if i attack M from B with 6?","send 6 from b to m"],
  ["bro is it safe to move 6 from Castle to U?","move 6 from castle to u"],
  ["move 6 from Castle to B",undefined],["don't send 6 from Castle to B",undefined],
])("separates previews from orders for %s",(text,expected)=>expect(marchQuestion(text!)).toBe(expected));
it.each([
  ["dude waht shoudl i do rn","advice"], ["bro whos winnign??","score"],
  ["whered my troosp go","march"], ["i need more arcehrs","training"],
  ["how bout we chill for like 2 turns?","peace"], ["is it safe to surrender?","surrender"],
  ["why should i believe you?","faith"], ["so whatcha gonna do next","danger"],
  ["truce for 2 turns",undefined], ["truce?",undefined], ["truse","peace"],
  ["how do i win?",undefined], ["i offer 3 troops for protection",undefined],
])("handles noisy questions without taking over orders or rules for %s",(text,topic)=>{
  expect(fieldExchange(text!,5)?.topic).toBe(topic);
});
it("keeps the corrected site for a cheaper term without converting it to consent",()=>{
  const quote=fieldExchange("what does protection for outpost U cost?",1);
  const corrected=fieldExchange("no i meant B",1,quote);
  expect(corrected?.site).toBe("outpost b");
  expect(fieldExchange("why so much",1,corrected)).toMatchObject({site:"outpost b",detail:"why"});
  expect(fieldExchange("accept",1,corrected)).toBeUndefined();
});
it.each(rivals)("keeps a three-letter payment together for %s",async opponent=>{
  let mind:unknown;
  const ask=async (message:string,turn=3)=>{
    const {body}=await runQueenTurn({...battle,opponent,message,mind,diplomacy:{turn,deals:[],history:[],memory:{playerHonoredDeals:0,playerBrokeDeals:0}}});
    mind=(body as {mind:unknown}).mind;
    return body;
  };
  await ask("I offer two pikemen from Castle");
  expect(mind).toMatchObject({offerDraft:{turn:3}});
  await ask("spare Outpost A");
  expect(mind).toMatchObject({offerDraft:{text:"I offer two pikemen from Castle spare Outpost A"}});
  const review=await ask("for three turns");
  expect(review).toMatchObject({tributeTerms:{protectedMonument:"S1",duration:3}});
  expect(review).toHaveProperty("tributeTransfer", undefined);
  await ask("I offer two pikemen from Castle");
  expect((await ask("spare Outpost A for 1 turn",4) as {tributeTransfer?:unknown}).tributeTransfer).toBeUndefined();
});

describe.each(rivals)("%s pressure tests", opponent=>{
  it("keeps the opening conversation moving through repeated challenges",async()=>{
    const say=conversation(opponent);
    const lines=[];
    for(const q of ["hey "+opponent.split(" ")[1],"why?","why?","is that it?","really?"]) lines.push(await say(q));
    expect(new Set(lines).size).toBe(lines.length);
    expect(lines.join(" ")).not.toMatch(/lost the thread|not sure what you mean|say that again/i);
  });
  it("grounds reconciliation and suspicion in the record",async()=>{
    const say=conversation(opponent,1,2);
    expect(await say("how do i make it up to you?")).toMatch(/kept|keep|honor/i);
    expect(await say("can we start over?")).toMatch(/broken|broke/i);
    expect(await say("what if i dont trust you")).toMatch(/record|check/i);
    expect(await say("what did i promise you?")).toMatch(/no active treaty/i);
    expect(await say("you backstabbed me")).toMatch(/no active treaty/i);
  });
  it("takes shorthand only for unambiguous missing terms",async()=>{
    let mind:unknown;
    for (const message of ["I offer two pikemen from Castle","A","3"]) {
      const {body}=await runQueenTurn({...battle,opponent,message,mind,diplomacy:{turn:3}});
      mind=(body as {mind:unknown}).mind;
      if(message==="3") expect(body).toMatchObject({tributeTerms:{protectedMonument:"S1",duration:3}});
      expect((body as {tributeTransfer?:unknown}).tributeTransfer).toBeUndefined();
    }
  });
  it("never opens terms on a refusal, hypothetical or malformed offer",async()=>{
    const say=conversation(opponent);
    for(const message of ["no peace","i don't want a truce","if we sign a truce can i still move",
      "I surrender?","if we surrender","I surrender if you give me A","I offer -2 troops from Castle if you spare A for 3 turns",
      "I offer 2.5 pikemen from Castle if you spare A for 3 turns","I offer 2 troops from Castle if you spare A for 3 turns actually no"]) {
      expect(await say(message),message).toMatch(/no terms changed|whole|surrender ends|can still|nothing changed/i);
      expect(interpretDiplomacy(message,battle).type,message).toBe("unknown");
    }
  });
});
it.each(["move 6 from Castle to A?", "if i move 6 from Castle to A will i be safe?", "what if i moved 6 from Castle to A?"])("previews %s",q=>{
  expect(marchQuestion(q)).toBe("move 6 from castle to a");
});

describe.each(rivals)("%s corrections and memory",opponent=>{
  it("distinguishes the treaty record from a request to sign",async()=>{
    const say=conversation(opponent);
    for(const q of ["we are not at peace","did we have a truce","is our truce still on?","you said you would spare A"])
      expect(await say(q),q).toMatch(/no active treaty/i);
    for(const q of ["do not propose a truce","i never wanted peace","if i were to surrender what would you do"])
      expect(await say(q),q).toMatch(/no terms changed/i);
  });
  it("handles suspicion, recollection and a change of subject",async()=>{
    const say=conversation(opponent,1);
    expect(await say("are u mad at me")).toContain("wary");
    expect(await say("does that mean you hate me")).toContain("don’t hate");
    expect(await say("did you just lie")).toContain("record");
    expect(await say("do you remember what i said")).toContain("did you just lie");
    expect(await say("whats your biggest weakness")).toMatch(/flank|sites|crossing|target/i);
    expect(await say("what are my strengths")).toContain("haven’t seen");
  });
  it("reads back a corrected payment before review",async()=>{
    let mind:unknown;
    for(const message of ["I offer two pikemen from Castle","actually make that three","outpost A","two"]) {
      const {body}=await runQueenTurn({...battle,opponent,message,mind,diplomacy:{turn:2}});
      const answer=body as {mind:unknown;reply:string;tributeTransfer?:unknown};
      mind=answer.mind;
      const voice = rivalVoice(opponentProfile(opponent));
      if(message.startsWith("I offer")) expect(answer.reply).toContain(voice.askSite);
      if(message==="outpost A") expect(answer.reply).toContain(voice.askDuration);
      if(message.startsWith("actually")) expect(answer.reply).toContain("3 pikemen from Castle");
      if(message==="two") expect(answer).toMatchObject({tributeTerms:{protectedMonument:"S1",duration:2}});
      expect(answer.tributeTransfer).toBeUndefined();
    }
  });
});
it("keeps a compound score and strategy question in the advice thread",()=>{
  expect(fieldExchange("whos winning and how do i catch up",3)?.topic).toBe("advice");
  expect(fieldExchange("I surrender?",3)?.topic).toBe("surrender");
  expect(fieldExchange("i offer 2.5 pikemen from Castle",3)).toBeUndefined();
});

it.each(rivals)("keeps draft terms and refuses unconfirmed changes across phrasing variants for %s",async opponent=>{
  const failures:string[]=[];
  const diplomacy={turn:3,deals:[],history:[],memory:{playerHonoredDeals:0,playerBrokeDeals:0}};
  const read=async(message:string,mind?:unknown)=>{
    const {body}=await runQueenTurn({...battle,opponent,message,mind,diplomacy});
    return body as {mind:{offerDraft?:{text:string}};tributeTerms?:{duration:number;protectedMonument:string};[key:string]:unknown};
  };
  for(const units of ["two pikes","3 pikemen","4 troops"]) for(const source of ["Castle","my Castle","P"])
    for(const destination of ["A","outpost A","spare A"]) for(const turns of [1,2,3]){
      const letter="I offer "+units+" from "+source;
      const start=await read(letter);
      const site=await read(destination,start.mind);
      const review=await read(String(turns),site.mind);
      if(review.tributeTerms?.duration!==turns || review.tributeTerms.protectedMonument!=="S1" || review.tributeTransfer)
        failures.push(letter+" / "+destination+" / "+turns+" "+review.reply);
    }
  for(const refusal of ["no","i don't want","i refuse to sign","dont offer me","i never asked for","i am not asking for","i don’t really want","don’t you dare offer me","i’m not interested in","we never signed"])
    for(const subject of ["a truce","peace","a ceasefire"]){
      const message=refusal+" "+subject;
      const answer=await read(message);
      if(!String(answer.reply).includes("No terms changed") || answer.truceTerms || answer.dealAccepted || answer.endsTurn || answer.battleOutcome) failures.push(message);
    }
  expect(failures.length,failures.slice(0,5).join(" | ")).toBe(0);
});

it("keeps direct ceasefires available while refusing a retracted request",()=>{
  expect(interpretDiplomacy("no attacks for two turns",battle)).toMatchObject({type:"truce",duration:2});
  expect(interpretDiplomacy("truce for 2 turns? nah",battle).type).toBe("unknown");
});

it("ports a personality and letter memory to a fifth court with only a profile",async()=>{
  const id="Baron Vale" as OpponentId;
  const hello="My ferrymen hear everything. What news?";
  OPPONENT_PROFILES[id]={...opponentProfile("Duke Bramble"), id, displayName:id, shortName:"Vale",
    voiceName:id, realm:"MIST ISLES", doctrine:"Guard the ferries.", dialogue:{hello}};
  try {
    const say=conversation(id);
    expect(await say("hey Baron Vale")).toBe(hello);
    expect(await say("who are you?")).toContain("I’m Baron Vale.");
    expect(await say("Vale, whats your biggest weakness")).toContain("other bridge");
    expect(await say("what did i just say?")).toContain("Vale, whats your biggest weakness");
    expect(fieldQuestion("what did Vale just do?")).toBe("rival");
    expect(fieldQuestion("Baron Vale, whats the score?")).toBe("score");
  } finally {
    Reflect.deleteProperty(OPPONENT_PROFILES,id);
  }
});

describe.each(rivals)("%s conversational letters", opponent => {
  const voice = rivalVoice(opponentProfile(opponent));
  it("handles a compliment, a challenge and a demand for a straight answer without issuing orders", async () => {
    const say = conversation(opponent, 0, 0, ["attack", "reinforce"]);
    expect(await say("ngl that was a good move")).toBe(voice.respect);
    expect(await say("thx")).toBe(voice.thanks);
    expect(await say("bro r u scared of me lol")).toBe(voice.fear);
    expect(await say("why though?")).toBe("You reinforced Outpost A. " + voice.interpretation);
    expect(await say("nah seriously are you scared?")).toBe(voice.admit);
    expect(await say("be honest, are you bluffing?")).toBe(voice.bluff);
    expect(await say("you're dodging the question")).toBe(voice.deflect);
    expect(await say("what would you do if you were me?")).toBe(voice.advice);
  });
  it("distinguishes liking someone from trusting them after a breach", async () => {
    const say = conversation(opponent, 1, 2, ["attack"]);
    expect(await say("do you even like me?")).toBe(voice.like);
    expect(await say("wdym")).toBe(voice.fondness);
    expect(await say("i messed up")).toContain(voice.apology);
    expect(await say("how can i make this right?")).toBe(voice.repair);
    expect(await say("how can i make this right?")).toBe(voice.repairExample);
    expect(await say("i kept my word twice though")).toBe("2 kept and 1 broken. " + voice.mixedRecord);
    expect(await say("do you even remember what i did")).toBe("You attacked Outpost A.");
  });
  it("doesn't invent a betrayal, a capture or a march", async () => {
    const say = conversation(opponent);
    expect(await say("sorry")).toContain("haven’t broken");
    expect(await say("i kept my word twice though")).toContain("haven’t settled");
    expect(await say("what did i do last?")).toContain("haven’t seen");
  });
});

it("keeps affordability questions separate from offers, site changes and order consent", () => {
  const quote = fieldExchange("what would protection for Outpost A cost for three turns?", 4);
  expect(quote).toMatchObject({site:"outpost a",duration:3});
  const why = fieldExchange("what's in it for you?", 4, quote);
  expect(why?.detail).toBe("why");
  const bid = fieldExchange("nah i can only spare two guys", 4, why);
  expect(bid).toMatchObject({site:"outpost a",duration:3,bid:2});
  expect(fieldExchange("would u take 6 instead?", 4, bid)?.bid).toBe(6);
  expect(fieldExchange("what about B?", 4, bid)).toMatchObject({site:"outpost b",bid:undefined});
  expect(fieldExchange("for one turn", 4, bid)).toMatchObject({duration:1,bid:undefined});
  expect(fieldExchange("can you go lower?", 4, quote)?.duration).toBe(1);
  expect(fieldExchange("would u take 6 instead?", 5, bid)).toBeUndefined();
  for (const text of ["yes","accept","I offer 2 pikemen from Castle","send 2 to B","I surrender"])
    expect(fieldExchange(text, 4, bid),text).toBeUndefined();
});

it.each(rivals)("keeps negative feedback separate from orders and a new bargain for %s", async opponent => {
  const say = conversation(opponent, 1);
  const voice = rivalVoice(opponentProfile(opponent));
  expect(await say("hey man")).toBe(voice.hello);
  expect(await say("that was a terrible move")).toBe(voice.criticism);
  expect(await say("i thought we were friends")).toBe(voice.friends);
  expect(await say("sorry i broke my promise")).toContain(voice.apology);
  expect(await say("is there anything i can do")).toBe(voice.repair);
  expect(await say("good luck")).toBe(voice.sportsmanship);
});

it.each(rivals)("explains a learned staging pattern to %s and revises it when play changes", async opponent => {
  const playerEvents = ["P","S1","P","S1","P"].map((source,i) => ({
    seq:i+1, source, kind:i%2 ? "attack" : "reinforce", target:i%2 ? "S7" : "S1", targetKind:"outpost",
  }));
  let mind: unknown;
  const ask = async (message:string) => {
    const result = await runQueenTurn({...battle, opponent, playerEvents, message, mind});
    const body = result.body as {reply:string;mind:unknown};
    mind = body.mind;
    return body.reply;
  };
  expect(await ask("what's my tell?")).toContain(rivalVoice(opponentProfile(opponent)).anticipate);
  expect(await ask("what makes you say that?")).toContain("your next march was an attack from there");
  expect(await ask("show me the evidence")).toContain("same outpost 2 times");
  for (let seq=6; seq<=9; seq++) playerEvents.push({...playerEvents[0],seq});
  expect(await ask("am i predictable?")).toContain(rivalVoice(opponentProfile(opponent)).interpretation);
  expect(await ask("how do you know?")).not.toContain("Every time");
});

describe.each(rivals)("%s interrupted letters", opponent => {
  it("keeps unfinished terms and status checks read-only, even with a pending offer", async () => {
    const proposal = await runQueenTurn({...battle,opponent,message:"truce for 2 turns"});
    const { diplomacy, truceTerms } = proposal.body as { diplomacy:unknown; truceTerms:unknown };
    expect(truceTerms).toBeTruthy();
    for (const message of ["what if I accepted?", "okay, but can i still attack?", "accept truce?"]) {
      const {body} = await runQueenTurn({...battle,opponent,message,diplomacy});
      expect(body,message).toMatchObject({diplomacy,reply:expect.stringContaining("neither of us can attack for 2 rounds")});
      expect(body).not.toHaveProperty("dealAccepted");
    }
    for (const message of ["wait so when does the truce end?", "our deal ends this turn right?",
      "how long til we can fight again?", "where should i reinforce while the truce lasts?",
      "truce for", "truce for 2 if", "I accept but", "I surrender becau", "I surrender but",
      "Yes as long as", "send 3 from castle to A if", "truce for 2...", "I agree, provided",
      "I surrender" + " ".repeat(600) + "unless you withdraw"]) {
      const {body} = await runQueenTurn({...battle,opponent,message,diplomacy});
      expect(body, message).toMatchObject({diplomacy, reply:expect.stringMatching(/no active treaty|nothing changed|full offer/i)});
      for (const key of ["dealAccepted","truceTerms","surrenderTerms","endsTurn","playerMove","battleOutcome"])
        expect(body,message).not.toHaveProperty(key);
    }
  });
});

it("retains the site through shorthand bargaining, drops it on the next turn", () => {
  const price = fieldExchange("what price to leave A alone?",4);
  expect(price?.site).toBe("a");
  expect(fieldExchange("how bout 2 guys for 1 turn?",4,price)).toMatchObject({site:"a",duration:1,bid:2});
  expect(fieldExchange("how bout 2 guys for 1 turn?",5,price)?.site).toBeUndefined();
});

describe.each(rivals)("%s negotiating without signing", opponent => {
  const voice = rivalVoice(opponentProfile(opponent));
  it("keeps a slang follow-up tied to the ruler, then answers a price inquiry without proposing",async()=>{
    const ask = conversation(opponent);
    expect(await ask("yo whats ur angle here")).toBe(voice.aim);
    expect(await ask("why tho")).toBe(voice.counter);
    expect(await ask("what's your price for peace")).toContain("How many rounds");
    expect(await ask("how about two rounds instead")).toContain("For two rounds");
    expect(await ask("no, I'm NOT surrendering")).toContain("Nothing changed");
    expect(await ask("i think im cooked")).toBe(voice.advice);
    expect(await ask("if you were in my shoes rn what would u do")).toBe(voice.weakness);
  });
  it("distinguishes pending terms from active ones and preserves a real acceptance",async()=>{
    const offer = (await runQueenTurn({...battle,opponent,message:"truce for 2 turns"})).body as {diplomacy:unknown; truceTerms:{dealId:string}};
    const send = async (message:string,diplomacy=offer.diplomacy) => (await runQueenTurn({...battle,opponent,message,diplomacy})).body;
    for(const [question,answer] of [
      ["sure, if you give me 2 turns instead","already in the offer"],
      ["nah make it three","3 rounds"],
      ["throw in one more round","3 rounds"],
      ["why not?",voice.pauseReason],
      ["yeah… no","still open"],
      ["wait i accep","Nothing changed"],
      ["what about Outpost A","every site"],
    ]) {
      const response = await send(question);
      expect(response,question).toMatchObject({diplomacy:offer.diplomacy,reply:expect.stringContaining(answer)});
      expect(response).not.toHaveProperty("dealAccepted");
    }
    const active = await send("__deal:"+offer.truceTerms.dealId+":accept") as {diplomacy:unknown};
    expect(await send("sure, if you give me 2 turns instead",active.diplomacy))
      .toMatchObject({diplomacy:active.diplomacy,reply:expect.stringContaining("2 rounds left")});
  });
});

describe.each(rivals)("%s live conversation", opponent => {
  it("follows the selected march, checks current ownership and drops the subject after a switch", async()=>{
    const board = monuments.map(m=>({...m}));
    const playerEvents = [
      {seq:1,kind:"attack",source:"P",target:"S7",targetKind:"outpost"},
      {seq:2,kind:"reinforce",source:"P",target:"S1",targetKind:"outpost"},
    ];
    let mind:unknown;
    async function ask(message:string) {
      const result=await runQueenTurn({...battle,monuments:board,opponent,message,mind,playerEvents});
      const body=result.body as {reply:string;mind:unknown};
      expect(result.status).toBe(200);
      for(const key of ["playerMove","endsTurn","dealAccepted","truceTerms","battleOutcome"]) expect(body).not.toHaveProperty(key);
      mind=body.mind;
      return body.reply;
    }
    expect(await ask("did i take M")).toContain("I hold Outpost M now");
    expect(await ask("no i meant A")).toContain("You reinforced Outpost A");
    expect(await ask("how many guys are at Castle")).toContain("Castle has 9 soldiers");
    expect(await ask("i meant M")).toContain("Outpost M has 2 soldiers");
    expect(await ask("can i trust u to leave A alone")).toContain("haven’t promised");
    expect(await ask("what if i attack anyway")).toContain("no truce");
    expect(await ask("where did i attack?")).toContain("Outpost M");
    expect(await ask("whose is it")).toBe("I hold Outpost M.");
    board[2]!.owner="player";
    board[2]!.troops=1;
    expect(await ask("how many are there now")).toBe("Outpost M has 1 soldier now.");
    expect(await ask("who holds it now")).toBe("You hold Outpost M.");
    expect(await ask("where am i weak")).toContain("Outpost M has 1 guard");
    expect(await ask("which one did i reinforce")).toContain("Outpost A");
    expect(await ask("how many troops are there")).toBe("Outpost A has 2 soldiers now.");
    expect(await ask("what if i abandon it")).toContain("Outpost A");
    const voice=rivalVoice(opponentProfile(opponent));
    expect(await ask("what would u have done differently")).toContain(voice.reinforcement);
    expect(await ask("i dont buy it")).toBe("Castle has 9 soldiers left. "+voice.tradeoff);
    expect(await ask("what are your plans")).toBe(voice.aim);
    expect(await ask("whose is it")).toContain("Which place");
  });

  it("separates pressure, accusation and tentative numbers from agreement",async()=>{
    const ask=conversation(opponent);
    expect(await ask("you already broke your word once")).toContain("Which promise");
    expect(await ask("when was that")).toContain("no breach");
    expect(await ask("i need a breather")).toBe(rivalVoice(opponentProfile(opponent)).mercy);
    expect(await ask("how long?")).toContain("Nothing’s signed");
    expect(await ask("two")).toContain("two rounds");
    expect(await ask("does that mean we're safe?")).toContain("neither of us has agreed");
    expect(await ask("which one did i reinforce")).toContain("no reinforcement");
    expect(await ask("whose is it")).toContain("Which place");
  });
});
it("routes a slang comeback question to the live board",()=>{
  expect(fieldExchange("u think im cooked?",4)?.topic).toBe("advice");
});

it.each(rivals)("%s reads learned habits on the same board and respects a truce", async opponent => {
  const board = [...monuments.filter(m => m.name !== "S1"),
    {name:"H",displayName:"A",owner:"ruby",kind:"home",troops:2}];
  for (const [suffix,expected] of [["000","Home A"],["0000","Outpost M"]]) {
    const model = rivalLearning(opponent,"paired-"+opponent+suffix);
    const events = [...("00001".repeat(12)+suffix)].map((n,i) => ({
      seq:i+1, source:"P", kind:"attack" as const, target:n==="0"?"H":"S7",
      targetKind:n==="0"?"home" as const:"outpost" as const,commitment:.5,resistance:.5,
    }));
    events.forEach(event => model.observe(event));
    const request = {mode:"chat", opponent, monuments:board, learning:model.snapshot(),
      playerEvents:events.slice(-3).map((event,i) => ({...event,seq:i+1}))};
    const message = "what's my next target?";
    const guess = await localDecision({...request,message}) as {reply:string;mind:unknown};
    expect(guess.reply).toContain(expected);
    expect(guess).not.toHaveProperty("playerMove");
    const reason = await localDecision({...request,message:"why?",mind:guess.mind}) as {reply:string};
    expect(reason.reply).toContain(expected);
    expect(reason.reply).not.toEqual(guess.reply);
    const offer = await localDecision({...battle,opponent,message:"truce for 2 turns"}) as {diplomacy:unknown;truceTerms:{dealId:string}};
    const accepted = await localDecision({...battle,opponent,diplomacy:offer.diplomacy,
      message:"__deal:"+offer.truceTerms.dealId+":accept"}) as {diplomacy:unknown};
    expect(await localDecision({...request,message,diplomacy:accepted.diplomacy}))
      .toMatchObject({reply:expect.stringContaining("truce"),diplomacy:accepted.diplomacy});
  }
});

it.each(rivals)("%s handles informal questions and keeps orders separate", async opponent => {
  const voice = rivalVoice(opponentProfile(opponent));
  const ask = conversation(opponent,0,0,["attack","reinforce"]);
  expect(await ask("whats ur endgme here tho")).toBe(voice.aim);
  expect(await ask("why tho")).toBe(voice.counter);
  expect(await ask("got advce for a rookie like me")).toBe(voice.advice);
  expect(await ask("u laying a trapp for me")).toBe(voice.bait);
  expect(await ask("remind me where my last march went")).toContain("reinforced Outpost A");
  expect(await ask("any way i can regain ur trust")).toBe(voice.repair);
});

it.each(rivals)("%s weighs hurt, trust and pressure without changing the match",async rival=>{
  const voice = rivalVoice(opponentProfile(rival));
  for (const [mood,reply] of [[{trust:1},voice.shrug],[{grievance:.6},voice.stung]] as const) {
    const ask = conversation(rival,0,0,[],mood);
    await ask("youre an idiot");
    expect(await ask("did i hurt your pride?")).toBe(reply);
    await ask("im sorry");
    expect(await ask("are you still angry?")).toContain("apologized");
    expect(await ask("youre an idiot")).toBe(voice.renewal);
  }
  const ask=conversation(rival,0,0,[],{territorialPressure:.9});
  expect(await ask("i will destroy you")).toBe(voice.pressed);
  expect(await ask("my spies tell me your castle is empty")).toContain("9 guards");
  await ask("what is your strategy?");
  expect(await ask("i lied")).not.toBe(voice.confess);
  const betrayed=conversation(rival,1);
  await betrayed("youre an idiot");
  expect(await betrayed("im sorry")).toContain(voice.breach);
});
