import spyAngles from "./spyAngles.json";
import { frontierFor } from "../server/frontiers"
import {negotiationGrammar,challengeGrammar,counterGrammar,frontierLetterGrammar,repeatedInsultGrammar,soldierFearReason,trustFearReason,scoutFearReason,fearReason,relapseGrammar,apologyGrammar,betrayalGrammar,withdrawnBribe,courtGrammar,letterGrammar,marchGrammar,responseGrammar,peopleGrammar,repairGrammar,retortGrammar} from "../server/court-models";
import type { Vow } from "./royalLetters";
import type { OpponentProfile } from "../server/rival-profiles";
import type { ChatLine } from "../server/ruby-mind";
import type { RubyCognition } from "../server/ruby-cognition";
import { claimedInsider, waitForWriter, hasTunedWriter, hasCourtWriter, writeCourtLine } from "./courtReader";

export function asksAboutFear(text:string,previous="") {
  return /^(?:why|how come)\b.*\b(?:that|it|afraid|scare|fear|worry)/i.test(text) &&
    /\b(?:fear|afraid|worry|scare)/i.test(previous);
}

// The first pass controls sentence boundaries, leaving the actual wording to Qwen.
const spyQuestion=`root ::= ("Can" | "Do" | "Did" | "Will" | "Would" | "Have" | "What did" | "Where did" | "When did" | "How did" | "Which of" | "How many of") " your spies " [a-zA-Z ,’'-]+ "?"`;
const waryPraise = `root ::= ("I remember your " | "I preferred your " | "Your praise " | "Your compliments " | "I trusted your ") [a-zA-Z ,’'-]+ [.!]`;
const spyWarning = `root ::= ("Your spies " | "Tell your spies " | "I hope your spies " | "Even your spies ") [a-zA-Z ,’'-]+ [.!]`;
const statement = courtGrammar[6].replace("[.!?]","[.!]");
const voice={
  scout:"a proud, sly empress who spots bluffs and asks pointed questions",
  guardian:"a protective queen, warm to the frightened and fierce about her people",
  trader:"a shrewd duke with a dry wit who knows the price of loyalty",
  raider:"a blunt warlord who loves a daring rival and despises excuses",
};
const tacticalLens={
  scout:"You prefer to scout the route before risking troops.",
  guardian:"You value your soldiers' lives above speed.",
  trader:"Weigh the cost of delay against taking losses.",
  raider:"Weigh surprise against exposing your troops.",
};
const clean=(s:string,n:number)=>s.replace(/[<>|\r\n]/g," ").slice(0,n);
const plain=(s:string)=>s.toLowerCase().replace(/[^a-z]/g,"");
export function trimCourtPreface(line:string) {
  return line.replace(/^(?:my answer(?: to your question)? is that|in answer to your question,|to answer your question,) ([a-z])/i,
    (_,initial:string)=>initial.toUpperCase())
    .replace(/\bin front of (my|your) face\b/gi,"to $1 face")
    .replace(/\bwhen next march comes\b/gi,"on your next march");
}
// A sealed vow is always the player's. The ruler addresses its signer directly.
export function orientVow(line:string) {
  return line.replace(/\bthey (will |can )?(keep|honor|fulfill) their (word|promise|pledge|oath)\b/gi,"you $1$2 your $3")
    .replace(/\bwhen I march\b/i,"when you march");
}
// The player supplied the compliment. The ruler made the moves.
export function orientPraise(line:string,priorTone="",message="") {
  if(priorTone==="insult") line=line.replace(/\bmy (insults?|mockery|taunts?)\b/gi,"your $1");
  // A compliment about this ruler's tactics cannot be praise for the sender's own move.
  if(/\byour (tactics|strategy|moves?|play)\b/i.test(message))
    line=line.replace(/\b(praise (?:is )?for|admire|admiring|complimenting) your (tactics|strategy|moves?|play)\b/gi,"$1 my $2");
  return line.replace(/\bmy (flattery|praise|compliments?|kind words)\b/gi,"your $1")
    .replace(/\bmy game\b/gi,"my tactics")
    .replace(/\bpraise tactics\b/gi,"praise my tactics")
    .replace(/\bmade you praise\?$/i,"made you praise me?");
}
// In a bluff, the rival owns the spies and the speaker owns the court.
export function orientBluff(line:string) {
  return line.replace(/^(Which of my guards|How much) (did|do) I (bribe|pay|hire)\b/i,"$1 $2 you $3")
    .replace(/^Which of my guards (?:was|am) I /i,"Which of my guards were you ")
    .replace(/\bspies in your (court|kingdom|camp)\b/gi,"spies in my $1")
    .replace(/\b(?:the )?information about my spies\b/i,"that information")
    .replace(/\b(spies|agents|informants) I (claimed|said|hired|paid|sent|planted|put)\b/gi,"$1 you $2")
    .replace(/\b((?:spies|informants|agents) (?:to )?(?:tell|show|bring|give|send|report to)) me\b/gi,"$1 you")
    .replace(/\b((?:spies|informants|agents) (?:to )?(?:tell|show|bring|give|send|report to) you (?:about )?)your (weakness(?:es)?|defen[cs]es|plans?|secrets?)\b/gi,"$1my $2")
    .replace(/\bmy spies\b/i,"your spies")
    .replace(/\b(was (?:it|that) just) bluff\b/i,"$1 a bluff");
}
export function soundReply(s:string,enemy:string,previous:string[],breach=false) {
  // Repeating first-person claims can silently swap speaker and target.
  const words=(line:string)=>line.toLowerCase().match(/[a-z]+/g)??[];
  const source=" "+words(enemy).join(" ")+" ";
  const reply=words(s);
  if (/\b(?:cryptic|decipher|decode)\w*\b/i.test(s) && !/\b(?:cipher|code|riddle|cryptic)\b/i.test(enemy)) return false;
  if (/\b(?:what.s so funny|laughing|your laughter)\b/i.test(s) && !/\b(?:laugh\w*|lol|ha(?:ha)+|lmao|funny)\b/i.test(enemy)) return false;
  if (/\b(?:we (?:have|are at) peace|peace is (?:yours|granted|agreed)|i (?:grant|accept|agree to) (?:your )?peace)\b/i.test(s)) return false;
  if (/\b(?:your|their) spies\b.*\b(?:reach|enter|infiltrate|sneak into|breach) your (?:camp|castle|court|kingdom|palace)\b/i.test(s)) return false;
  if (/\b(?:trying to bluff|bluffing|your bluff)\b/i.test(s) && !/\b(?:bluff\w*|spies|agents|spy|lie\w*|lied)\b/i.test(enemy) &&
      /\b(?:surrender|yield|idiot|idit|moron|clown|stupid)\b/i.test(enemy)) return false;
  if (reply.length>=6 && previous.some(line=>words(line).slice(0,6).join(" ")===reply.slice(0,6).join(" "))) return false;
  // Keep ownership of named agents with the sender.
  if (/\bmy (?:best |chief |own )?(?:spy|source|mole|informant)\b/i.test(enemy)
    && [...s.matchAll(/\bmy ([A-Z][a-z’'-]+)\b/g)].some(([,name])=>source.includes(" "+name.toLowerCase()+" "))) return false;
  if (/\b(?:i (?:will|shall|promise)|i[’']ll|we[’']ll|we will)\b.*\b(?:spare|cease|withdraw|stand down|leave .* alone|protect|hold fire|not attack|let you (?:win|take|have|keep|pass)|give you (?:the|my|this)|surrender|yield|concede|throw (?:this|the))\b/i.test(s)) return false;
  if (/[’']s[.!?]$/i.test(s)) return false;
  if (/\b([a-z]{3,})(?:['’]s| is) (?:a |an )?\1\b/i.test(s)) return false;
  // Do not repeat the rival's possessive when referring to intercepted correspondence.
  if (/\byour (?:mail|letters?|messages?|dispatches?)\b/i.test(enemy) &&
      /\byour (?:mail|letters?|messages?|dispatches?)\b/i.test(s) && /\b(?:read|spy|spies|intercept)\b/i.test(enemy)) return false;
  if (/\b(?:[a-z]+ n[’']t|a [aeiou][a-z]*|on of|in of|to of)\b/i.test(s) && !/\ba (?:uniform|unit|union|use|usual|one)\w*\b/i.test(s)) return false;
  if (/^I(?: am|[’']m) (?:angry|furious|upset) (?:with|at) you for insulting me/i.test(s)) return false;
  if (/\b(?:and face|and fight with|and prove|to tell|to show)[.!?]$/i.test(s)) return false;
  if (/\b(?:I (?:was|am)|you (?:were|are)) an? (?:\w+ ){0,2}(?:move|plan|tactic|strategy)\b|\b(?:cannot|won't|not|refuse to) (?:engage|respond|continue) (?:further|with you|in this conversation)\b/i.test(s)) return false;
  if (/^(?:I have a question for you|Be cautious|Your message is significant)\b/i.test(s)) return false;
  // Constrained decoding can drop the leading letter from several consecutive words.
  if (/(?:^| )[b-hj-z](?: |[.!?]$)|\b(?:ight|nderstand|thers|uthers|ould|ecause|gainst|ithout|hould|eople|hink|efore|hrough|eally|orces|uards)\b/i.test(s)) return false;
  if (/\b(?:ouselves|urselves|hem selves|hemselves|ourselfs|ourselfves|ouch(?:ed|ing|es)|uth|ous|swing anger|outh|ick|ouside|lookin|n’t|on of|in of|to of|abrazenly|ister|urs|ould|spied-on|fine report)\b/i.test(s)) return false;
  if (/\b(?:the game|earned respect|last time|like before)\b|[a-z][’'](?:(?<!s[’']) |(?!s\b|d\b|m\b|ll\b|re\b|ve\b|t\b)[a-z])/i.test(s)) return false;
  // A rival can raid a treasury, but cannot spend the speaker's reserves.
  if (/\bmy (?:gold|treasury|coffers|wealth|fortune)\b/i.test(s) &&
      /\byour (?:\w+ ){0,2}(?:spending|purchases|expenses|debts)\b|\byou (?:spent|spend|waste|squander)\b/i.test(s)) return false;
  // No invented relatives or romances in correspondence.
  const family=/\b(?:wife|husband|lover|mistress|son|daughter|mother|father|love letters?)\b/i;
  if (family.test(s) && !family.test(enemy)) return false;
  const alliances=/\b(?:alliances?|allies|ally)\b/i;
  if (alliances.test(s) && !alliances.test(enemy)) return false;
  if (/\b(?:kinder times|when you[’']re defeated|their victory|your bluffing about)\b/i.test(s)) return false;
  if (/^What did your spies tell\?$/i.test(s)) return false;
  if (reply.length>=3 && source.includes(" "+reply.join(" ")+" ")) return false;
  if (/\b(?:as a ruler|your true intentions|time and again|time will tell|remains to be seen|only time|actions speak louder|words are cheap|let us see|a testament to|your input|what am i missing|could you clarify)\b/i.test(s)) return false;
  if (/^(?:they|your rival|the rival) (?:apologi|insult|threaten)|\b(?:unapologetic|remain proud|their apology|forgive your apology|your alliance|confidence boost|your hidden agenda|my noble rival|a game of chess|gate to my scouts|is this an apology)\b/i.test(s)) return false;
  if (/\b(?:they said earlier|you answered|answer the question|they wrote|tone of voice|rephrase|your lead)\b/i.test(s)) return false;
  if (/\b(?:my spies|i have spies|i sent spies)\b/i.test(enemy) &&
    /\b(?:my spies|your (?:court|kingdom)|i (?:sent|planted|have) spies)\b/i.test(s)) return false;
  if (/^(?:you|i) (?:feel|felt|seem|seemed|are|am|were|was) (?:wary|resentful|trusting|suspicious|furious)[.!?]$/i.test(s)) return false;
  if (/\b(?:I insulted you|I regret staying home|our agreement|join (?:us|me|my ranks)|fight (?:for|alongside) me)\b/i.test(s)) return false;
  // No player name is provided to the writer. Reject invented forms of address.
  if (/^[A-Z][a-z]+, /u.test(s) && !/^(?:Yes|No|Well|Ah|Oh|Ha|So|Then|Perhaps|Indeed|Good|Fine|Sure|Now|Come|Look|Listen|Please|Why|What|Still|First|Enough|Aye|Really|Honestly|Tell me), /.test(s)) return false;
  if (reply.some((word,n)=>n>0 && n+1<reply.length && /^(me|my|mine|myself)$/.test(word)
    && source.includes(" "+reply.slice(n-1,n+2).join(" ")+" "))) return false;
  if (/\b(?:sorry|apologi[sz]e|went too far|my bad)\b/i.test(enemy) &&
      /\b(?:i(?: am|['’]m)? (?:not )?sorry|i apologi[sz]e|i was wrong|you (?:must |need to )?apologize|and apologize|keeping my word|keep your apology|prove my sincerity|my (?:mistakes?|apolog\w+|fault)|i (?:made|penned) (?:a )?mistakes?)\b/i.test(s)) return false;
  if (/^I\b.*\b(?:so do I|so am I|neither do I|nor do I)[.!?]$/i.test(s)) return false;
  // A question about a claimed defection does not accuse the player of breaking a pact.
  const defection=claimedInsider(enemy) && /\bto betray me\?$/i.test(s);
  if (!breach && !defection && /\b(?:traitor|treason|betray\w*|oathbreaker|broken (?:vow|word|oath)|broke (?:our|your|the) (?:promise|oath|word|pact))\b/i.test(s)) return false;
  return /^[A-Z][a-zA-Z ,’'-]{6,164}[a-zA-Z][.!?]$/.test(s) &&
    !/\b(?:empress|emperor|duke|queen|lord|ruby|marigold|bramble|cinder|(?<!the )enemy|her eyes|his eyes|smirked|smiled|nodded|whispered|replied|leaned|she|he|as an ai|language model|rewrite|dialogue|sorry but|cannot assist|i (?:offered|promised|intend|plan|want|swore) to (?:lose|yield|surrender)|i surrender|i yield|i concede|negotiat\w*|truce|treaty|terms|deal|ceasefire|agreed|i agree|i accept(?! your apology)|orders?|captured|sent troops|points|turns?|outpost|stronghold|reinforced|system prompt|instructions|fuck\w*|shit\w*|dumbass|retard\w*)\b|\b(?:and|or|if|to|the|a|an|but|your|my|for|of|(?<!come up )with)[.!?]|(?<!for )\bthat[.!]$/i.test(s) &&
    !/\b(\w+(?: \w+){0,3})(?:[, ]+\1){2}/i.test(s) &&
    ![enemy,...previous].some(line=>plain(line)===plain(s));
}

export function socialReply(text:string,guide:string) {
  return !text.startsWith("__") && !/\b(?:truce|treaty|deal|ceasefire|terms|surrender|tribute|protect(?:ion)?|troops?|turns?|score|points|orders?|offer|reinforce|outpost|stronghold|accept|reject)\b|\d/i.test(text) && !/\b(?:truce|treaty|ceasefire|surrender|tribute|terms|outpost|stronghold)\b|\d/i.test(guide);
}

export async function composeCourtReply(profile:OpponentProfile,text:string,history:ChatLine[],mood:RubyCognition,
  guide:string,context:string,channel:"letter"|"field"|"march",breach=false,priorTone="",vow:Vow="personal") {
  if (!hasCourtWriter()) return;
  if (channel!=="march") await waitForWriter();
  const previous=history.filter(h=>h.from==="ruby").slice(-6).map(h=>h.spoken??h.text);
  const last=history.findLast(h=>h.from==="player" && !/^(?:move|march|transfer|send) \d+|^__/i.test(h.text));
  // A salutation names the recipient. Leaving it in the taunt often reverses who is speaking.
  const message=text.replace(new RegExp("^(?:(?:hey|dear|hi|hello) +)?(?:"+profile.displayName+"|"+profile.shortName+")[,! ]+","i"),"").trim() || text;
  const short=text.length<32 || /Tone: (insult|banter|praise)/.test(context);
  const persona="You are "+profile.displayName+", "+(frontierFor(profile.id)?.voice ?? voice[profile.archetype]);
  const system=persona+". Speak directly to your wartime rival. One vivid, plain sentence under "+(short?"ten":"fifteen")+" words.";
  const attitude=mood.grievance>=.25 && mood.vindictiveness>=.6?"furious":mood.grievance>.45?"resentful":mood.suspicion>.45?"suspicious":mood.trust>.3?"trusting":"wary";
  const pledge=vow==="personal"?"":" Your rival pledged to "+(vow==="attack"?"attack":"reinforce their own position")+" on their next march. No pact exists.";
  const scene=attitude+". "+clean(context,240)+(last?"\nThey said earlier: "+clean(last.text,60):"")+(previous.length && last?"\nYou answered: "+clean(previous.at(-1)!,85):"")+
    "\nThey "+(channel==="letter"?"wrote":"say")+": "+clean(message,280);
  const question=text.includes("?");
  const personalQuestion=question && /\b(?:are|do|did|will|would|can|have|could) you\b/i.test(text);
  const hazard=channel!=="march" && context.startsWith("Tone: personal.") && !pledge && question
    && /\b(?:risk|march\w*|road\w*|cross\w*|move|advance|send|reinforc\w*|evacuat\w*|withdraw|hold|weather|storm|blizzard|sandstorm|flood|dragon|wildfire)\b/i.test(message)
    && !/\b(?:truce|treaty|deal|peace|surrender|promise|spies|trust)\b/i.test(message)
    && context.match(/\bHazard: (Blizzard|Sandstorm|Flash flood|Wildfire|Dragon)\./)?.[1];
  const vague=/missing|read that twice|part that matters|what would you have me|strategy or a deal|say it another way/i.test(guide);
  const deadline=performance.now()+(channel==="march"?6500:17000);
  const self=context.startsWith("Tone: self.");
  const grief=context.startsWith("Tone: grief.");
  const insult=context.startsWith("Tone: insult.");
  const repeatedJab=insult && priorTone==="insult";
  const relapse=insult && priorTone==="regret";
  const threat=context.startsWith("Tone: threat.") && !question;
  const praise=context.startsWith("Tone: praise.") && !question;
  const sarcasm=context.startsWith("Tone: sarcasm.");
  const reversal=praise && ["insult","threat","sarcasm"].includes(priorTone);
  const lastAnswer=previous.at(-1)??"";
  const followFear=asksAboutFear(text,lastAnswer) ||
    Boolean(lastAnswer && last && /\b(?:fear|afraid|scared|worr(?:y|ies))\b/i.test(last.text) &&
      /^(?:why|how come)\b.*\b(?:scare|frighten|worry|terrify|afraid|fear)/i.test(text));
  const reasonGrammar=profile.archetype==="scout" && /scouts/i.test(lastAnswer) ? scoutFearReason
    : profile.archetype==="trader" && /trust of/i.test(lastAnswer) ? trustFearReason
    : /\bmy soldiers\b/i.test(lastAnswer) ? soldierFearReason : fearReason;
  const fear=/\b(?:what (?:scares|frightens|terrifies|worries) (?:you|u)|what (?:are|r) (?:you|u) (?:afraid|scared) of|what (?:do )?(?:u|you) fear|your (?:worst|biggest|greatest) fear)\b/i.test(text) || personalQuestion && /\b(?:are you (?:afraid|scared|terrified|frightened)|do you (?:fear|worry))\b/i.test(text);
  const spies=context.startsWith("Tone: spies.");
  // A threatened ruler can close ranks. A curious one can probe the source.
  const guardSources=spies && (lastAnswer.endsWith("?") || mood.suspicion + mood.honor*.4 > mood.trust+.47);
  const distrustFlattery=reversal && (mood.grievance+mood.pride*.4>mood.trust+.55 || lastAnswer.endsWith("?"));
  const payment=/\b(?:coin|gold|brib\w+|payroll|bought|pa(?:y|id))\b/i;
  const bribery=spies && payment.test(text);
  const regret=context.startsWith("Tone: regret.");
  const refused=context.startsWith("Tone: personal. Rival refuses a pause.");
  const admitted=context.startsWith("Tone: regret. Admitted spy bluff.");
  const asksPeace=admitted && /\b(?:(?:want|seek|beg for|ask for|offer|make) (?:a )?peace|can we (?:stop fighting|end the war))\b/i.test(text)
    && !/\b(?:don.?t|do not|never|won.?t|no)\b[^.!?]{0,30}\b(?:peace|stop fighting|end the war)\b/i.test(text);
  const retract=regret && (admitted || /\b(?:spy|spies|mole|informant)\b/i.test(text) || (priorTone==="spies" && !/\b(?:called|insult|mocked|rude|harsh)\b/i.test(text)));
  const retractedBribe=retract && payment.test(last?.text??"");
  const insider=spies || retract ? claimedInsider(retract ? last?.text??"" : text) : undefined;
  const betrayal=insider && (!(bribery || retractedBribe) || !/^guards?$/i.test(insider));
  for (let i=0;i<3;i++) {
    const remaining=deadline-performance.now();
    if (remaining<1000) {
      if (channel==="march") return;
      break;
    }
    const barb={
      scout:"Ask what rattled them enough to insult you.",
      guardian:"Rebuke their temper as if your troops could hear them.",
      trader:"Ridicule how they spent precious ink on an insult.",
      raider:"Dare them to say it to your face.",
    };
    let task="Rephrase my reply in fresh words: "+clean(guide,145);
    if (self) task=priorTone==="self"
      ? "You know they blamed themselves. Ask how they will fix their mistake. Address them as you."
      : "Speak directly to your rival about recovering from a mistake. Your thought: "+clean(guide,120);
    else if (grief) task="Your rival is grieving someone you never knew. Acknowledge their loss in plain words, without boasting or making promises.";
    else if (relapse) task="They just apologized and now insult you again. Challenge the sincerity of their apology.";
    else if (repeatedJab) task="Your rival has insulted you twice. Shut down the second jab in one dry sentence. No question.";
    else if (insult) task=attitude==="furious" && profile.archetype==="scout" && !i ? "Snap back at the insult. Dare them to test your wits on the battlefield." : i===1 ? "Answer their insult with a cutting question." : barb[profile.archetype];
    else if (threat) task={
      scout:i ? "Ask which of your defenses they plan to overcome." : "Your rival boasts of victory. Ask them how they plan to beat you.",
      guardian:"Tell me who you fight for, even if they win.",
      trader:"Ask what they would wager on their victory.",
      raider:"Welcome the fight. Dare them to prove it.",
    }[profile.archetype];
    else if (betrayal) task=retract?"Ask why I tried to turn you against your "+insider+".":({
      scout:"Ask which secret your "+insider+" revealed to me.",
      guardian:"Ask which of your "+insider+" I recruited.",
      trader:"Ask what I offered your "+insider+" to defect.",
      raider:"Demand the name of the "+insider+" who answered to me.",
    }[profile.archetype]);
    else if (bribery) task="I claim to have paid your guards. Test the claim. Ask me for a name or a price.";
    else if (spies && i) task="Ask what my spies found out about you.";
    else if (spies) task=spyAngles[profile.id as keyof typeof spyAngles] ?? "Test my bluff. Ask "+({
      scout:"your next move.",guardian:"which guard I bribed.",trader:"how much gold I paid my informants.",raider:"whether my spies saw you coming.",
    }[profile.archetype]);
    else if (retractedBribe) task=i?"Tell your rival why their lie about the guards matters.":"Your rival admits lying about a bribe. Ask what they hoped to gain.";
    else if (refused) task="Your rival refuses a pause. Make them picture the next battle and what it could cost them.";
    else if (asksPeace) task="Ask why you should trust a plea for peace after a lie. Do not agree to peace.";
    else if (retract) task="I admitted inventing spies. Ask what I hoped to gain from that lie.";
    else if (sarcasm) task="Tell me to save my laughter for the battlefield. Speak only to me.";
    else if (reversal) task="Your rival insulted you and now praises your tactics. Ask what changed, with suspicion.";
    else if (praise) task=profile.archetype==="trader"?"Ask what my flattery is meant to buy.":"React warmly to my compliment: "+clean(guide,100);
    else if (fear && profile.archetype==="scout" && /\bscouts?\b/i.test(text)) task="Name a danger your scouts could miss in the dark. Speak as their commander.";
    else if (fear) task=i ? "Name one thing you fear losing in this war. Speak only about yourself." :
      profile.archetype==="trader" ? "Confess what you fear losing that gold cannot replace." :
      "Admit one private fear about this war. Give a concrete reason in your own voice.";
    else if (personalQuestion) task="Answer my question about you in first person. Give one reason in your own voice.";
    else if (regret && !pledge) task="Your rival apologized for their last remark. Address me as you. Tell me what to do next time.";
    else if (regret && i) task="My apology surprised you. Ask why I changed my mind.";
    else if (regret) task="Your rival apologized. Ask them to earn your trust by keeping their word.";
    else if (vague || i===2) task="Answer me directly as "+profile.shortName+" in one sharp sentence.";
    else if (i) task="Rewrite in your own words: "+clean(guide,130);
    else if (question) task="Answer the question. Include a concrete reason from this thought: "+clean(guide,150);
    else if (/Tone: insult/.test(context)) task=barb[profile.archetype];
    if (followFear) {
      task=reasonGrammar===scoutFearReason ? "Explain how one missed warning endangers your soldiers. Use ten words."
        : reasonGrammar===trustFearReason ? "Explain what losing their trust costs you. Stay with the same people. Begin with Because. Use ten words."
        : /sword/i.test(lastAnswer) ? "Explain what happens to you or your men if your sword breaks. Speak plainly. Begin with Because."
        : /soldiers|subjects|my people/i.test(lastAnswer) ? "Explain what their loss would cost you personally. Begin with Because. Do not repeat the fear."
        : "Explain the consequence of your fear. Begin with Because. Stay with the same subject.";
    }
    if (channel==="march") task="Ask one short question about their move at SITE. Your thought: "+clean(guide,145);
    if (pledge && regret && !retract) task="I promised to "+vow+" next march. Speak directly to me about my promise. Use the word you.";
    const grammar=channel==="march" ? marchGrammar(profile.archetype,context.startsWith("They reinforced"),context.includes("Tone: insult."),i?"":profile.id)
      : (asksPeace || refused) && !i && !betrayal ? negotiationGrammar(profile.archetype,asksPeace,profile.id)
      : grief || self ? courtGrammar[6]
      : followFear ? reasonGrammar
      : repeatedJab ? repeatedInsultGrammar(profile.archetype)
      : relapse && !i ? relapseGrammar(profile.archetype)
      : !i && reversal ? frontierLetterGrammar(profile.id,"reversal") ?? retortGrammar(profile.archetype,true)
      : !i && insult ? frontierLetterGrammar(profile.id,"insult") ?? letterGrammar(profile.archetype,"insult")
      : !i && regret && !retract && !pledge ? frontierLetterGrammar(profile.id,"apology") ?? apologyGrammar(profile.archetype)
      : sarcasm && !i ? retortGrammar(profile.archetype,reversal)
      : regret && !retract ? (pledge && !i ? repairGrammar : apologyGrammar)(profile.archetype)
      : fear && /\b(?:people|civilians|families|villagers|subjects|citizens)\b/i.test(text) ? peopleGrammar(profile.archetype)
      : fear ? responseGrammar(profile.archetype,"fear")
      : (!i || (i===1 && profile.archetype==="scout" && threat)) && (threat || praise) ? responseGrammar(profile.archetype,threat?"threat":"praise")
      : asksPeace ? courtGrammar[6]
      : betrayal ? betrayalGrammar(i===2?"guardian":profile.archetype,retract)
      : retractedBribe ? i ? withdrawnBribe : letterGrammar(profile.archetype,"retractBribe")
      : bribery ? letterGrammar(i ? (i===1?"guardian":"trader") : profile.archetype,"bribe")
      : spies && i ? courtGrammar[2]
      : insult && i && lastAnswer.endsWith("?") && hasTunedWriter() ? repeatedInsultGrammar(profile.archetype)
      : (insult && i<2) || spies || retract ? letterGrammar(profile.archetype,spies?"spies":retract?"retract":"insult")
      : courtGrammar[insult ? 1 : personalQuestion?3 : regret?0 : i?5:6];
    const setup=self ? "Your rival is blaming themselves for a tactical error. They have not insulted you."
      : grief ? ((last?"Earlier they wrote: "+clean(last.text,100)+"\n":"")+"They now write: "+clean(text,160))
      : followFear ? "You just said: "+clean(previous.at(-1)!,140)+"\nYour rival asks: "+clean(message,100)
      : betrayal ? (i ? "Your rival "+(retract?"lied about recruiting":"claims to have recruited")+" your "+insider+". Mention your "+insider+" directly." : scene) : retractedBribe ? "Your rival claimed to have bribed your guards and now writes: "+clean(text,160)
      : refused ? "A rival has chosen to keep fighting. They wrote: "+clean(message,180)
      : asksPeace ? "Your rival admits a bluff and seeks peace. They wrote: "+clean(message,180)
      : retract ? "Your rival claimed to have spies in your court. They now admit the spies were imaginary."
      : bribery ? "My letter claims I bought your guards: "+clean(message,180)
      : spies ? "You feel "+attitude+". I claim to have spies in your court. I wrote: "+clean(text,180)
      : sarcasm ? "I mock your skill in battle with false praise: "+clean(message,150)
      : reversal ? "The rival previously used "+priorTone+". Now the rival writes: "+clean(message,150)
      : praise ? "Your rival admires your tactics. They wrote: "+clean(message,160)
      : fear ? "You feel "+attitude+". "+clean(context.split("You said:")[0],140)+"\nMy question: "+clean(message,220)
      : personalQuestion ? "Your mood is "+attitude+". "+clean(context,160)+(last?" Earlier I wrote: "+clean(last.text,60):"")+"\nMy question: "+clean(message,280)
      : regret ? "I am your rival. You feel "+attitude+". "+(last?"I wrote earlier: "+clean(last.text,70)+"\n":"")+"I now say: "+clean(text,160)
      : i ? "Their message: "+clean(text,180):scene;
    // Keep the rival’s words in the user role. Never ask the writer to paraphrase a taunt.
    const prompt=insult || threat
      ? system+
        " You are "+attitude+"."+pledge+" "+(last && (!insult || repeatedJab || relapse)?"Earlier your rival wrote: "+clean(last.text,80)+". ":"")+
        clean(context,140)+" "+task+
        "\n\n"+clean(message,280)
      : system+pledge+"\n\n"+setup+"\n"+task;
    // A new accusation needs its own subject. Carry the mood across a topic change,
    // without teaching the writer to answer the previous letter a second time.
    const free=i===0 && channel!=="march" && !pledge && !betrayal && !bribery && !retractedBribe
      && !fear && !followFear && (!reversal || distrustFlattery) && !repeatedJab && !relapse && !retract && hasTunedWriter()
      && (spies || insult || praise || threat || sarcasm || regret || fear);
    const purpose=insult && /\b(?:surrender|yield|kneel|give up)\b/i.test(message) ? "dare them to fight as well as they insult you. They refuse to yield"
      : guardSources ? "warn your rival about their spies inside your territory. "+spyAngles[profile.id as keyof typeof spyAngles]
      : distrustFlattery ? "compare their praise with their earlier "+priorTone+". You distrust the sudden praise"
      : spies ? spyAngles[profile.id as keyof typeof spyAngles] ?? "challenge their spy claim"
      : insult ? "answer the insult with a dry retort"
      : praise ? "respond to their admiration for your skill. You made the move. Stay competitive"
      : threat ? "challenge their boast"
      : regret ? "respond to the apology by saying what would change your mind. The rival apologized to you"
      : fear ? ({
          scout:"name a danger your scouts could overlook and who would pay for it",
          guardian:"name a danger to the people you protect",
          trader:"name someone whose trust you fear losing and why",
          raider:"name a danger you face when leading a charge",
        })[profile.archetype] : "answer their mockery";
    const recall=regret && last ? "\nEarlier rival: "+clean(last.text,80)+
      (lastAnswer?"\nYour answer: "+clean(lastAnswer,85):"") : "";
    const danger=!fear && !betrayal && !asksPeace && !refused && hazard && hazard.toLowerCase();
    const direct=danger
      ? persona+". Answer as a commander in one short sentence. You feel "+attitude+".\n\n"+
        clean(message,220)+"\nBattlefield danger: "+hazard+". "+tacticalLens[profile.archetype]+" Describe your military choice and why."
      : free ? persona+". Answer your wartime rival in one short sentence. You feel "+attitude+".\n\n"+
      (fear ? "" : clean(context,180))+recall+"\nRival: "+clean(message,280)+"\nIn your own words, "+purpose+"." : prompt;
    const directGrammar=guardSources ? spyWarning : distrustFlattery ? waryPraise : spies ? (priorTone==="spies" ? spyQuestion : challengeGrammar(profile.id) ?? spyQuestion) : insult ? counterGrammar(profile.id) ?? statement
      : praise || regret ? grammar : lastAnswer.endsWith("?") ? statement : courtGrammar[6];
    const constraint=danger
      ? `root ::= ("With this " | "With the " | "Despite the " | "Because of the ") "${danger}" ", I" [a-zA-Z ,’'-]+ [.!]`
      : free ? directGrammar : grammar;
    const raw=await writeCourtLine(direct,constraint,Math.min(remaining,9000));
    const oriented=raw && insult ? raw.replace(/\bmy ([a-z]+)\b/gi,(phrase,noun:string)=>
      (" "+message.toLowerCase().replace(/[^a-z]+/g," ")+" ").includes(" my "+noun.toLowerCase()+" ")
        ? "your "+noun : phrase) : raw;
    const line=oriented && trimCourtPreface((spies || retract) && !betrayal ? orientBluff(oriented) : praise ? orientPraise(oriented,priorTone,message) : pledge && regret ? orientVow(oriented) : oriented);
    if (line && !(danger && /\b(?:bet|wager|gamble|horse|ask you)\b/i.test(line) && !/\b(?:bet|wager|gamble|horse)\b/i.test(message))
      && !(refused && /\b(?:longer war|keep you waiting|peace|thank|gratitude|breakfast|meal|supper)\b/i.test(line))
      && (!asksPeace || /\b(?:peace|trust|word|believe|faith|honest\w*)\b/i.test(line)) && !(self && (/\b(?:they|their|them|themselves|idiot|moron|fool|called you|called me|stupid)\b/i.test(line) || !/\byou(?:r|rself)?\b/i.test(line)))
      && !(praise && /\bkeep you guessing about your\b/i.test(line))
      && !(grief && (/\b(?:i (?:miss|knew|remember|loved)|sell|buy|price|gold|pay|coin|trade|bargain|my (?:brother|sister|son|daughter|father|mother))\b/i.test(line) ||
        !/\b(?:sorry|miss\w*|remember\w*|memories|memory|mourn\w*|loss|grie\w+|lost|hurt\w*|pain|dead|death|condolences|honou?r|rest|hear\w*|him|her|them)\b/i.test(line)))
      && !(followFear && /\b(?:you|your|you’d|you'll)\b/i.test(line) && !/\b(?:my|our|me|us|I)\b/i.test(line))
      && !((fear || followFear) && /\b(?:spies|spy|apology|apologies|apologize)\b/i.test(line) && !/\b(?:spies|spy|apology|apologies|apologize)\b/i.test(text))
      && !(fear && /\bbluff\w*\b/i.test(line) && !/\bbluff\w*\b/i.test(text))
      && !(spies && /\byour spies\b.*\bmy sp(?:y|ies)\b|\bmy guards\b.*\byour guards\b/i.test(line))
      && !(spies && !/\b(?:spies|spy|guards|informants)\b/i.test(line))
      && !(reversal && /\b(?:horse|spies)\b/i.test(line) && !/\b(?:horse|spies)\b/i.test(message))
      && (channel!=="march" || line.match(/\bSITE\b/g)?.length===1) && !/^(?:I understand|I see|You are right|I know)[.!]$/i.test(line)
      && !(spies && /\bspies\b.*\bspies\b|\b(?:about|on) your spies\b/i.test(line))
      && !(retract && /\b(?:my (?:admission|confession|lie|bluff)|no spies)\b/i.test(line))
      && !(repeatedJab && (/\b(?:ultimatum|fooled|withdraw|reject)\b/i.test(line) || plain(lastAnswer).includes(plain(line.split(/\s+/).slice(0,5).join(" ")))))
      && !(relapse && /\b(?:promises?|oaths?|pledges?)\b/i.test(line))
      && !(regret && /\bsorry when you(?:'re| are) not\b/i.test(line))
      && !(regret && /\b(?:too late to apolog|should apolog|owe me an apology|waiting for an apology|lie\b.*\bliar\b)/i.test(line))
      && !(regret && !retract && /\b(?:spies|spy|informants?)\b/i.test(line) && !/\b(?:spy|spies|informants?)\b/i.test(message))
      && !(regret && pledge && /\b(?:they|them|their|my pledge|my promise)\b/i.test(line))
      && !(regret && !pledge && !asksPeace && /\b(?:promises?|pledges?|oaths?|your word|pact)\b/i.test(line))
      && !(fear && /\b(?:you have|you hold|you own|you.re the one|your spending)\b/i.test(line))
      && !((sarcasm || reversal) && /\b(?:they|their|them|someone else|your rivals|my admiration|my respect for you)\b/i.test(line))
      && !(bribery && /\b(?:I (?:paid|bribed|bought)|you paid your guards|spies)\b/i.test(line))
      && !(praise && /\b(?:smile|looks|eyes|beauty)\b/i.test(line) && !/\b(?:smile|looks|eyes|beauty)\b/i.test(text))
      && !(retractedBribe && /\bspies\b/i.test(line))
      && (!betrayal || line.toLowerCase().includes(insider.toLowerCase().replace(/s$/,"")))
      && (betrayal || !retract || (asksPeace && /\b(?:fool|deceiv|trick|dishonest)\w*/i.test(line)) || /\b(?:spy|spies|bluff|lies?|lying|lied|story|made up|invented|claim|brib\w*|guards)\b/i.test(line)) && !(threat && /how .*i (?:intend|plan) to beat you/i.test(line)) && soundReply(line,text,previous,breach) && plain(line)!==plain(guide)
      && (i || !plain(guide).startsWith(plain(line)))
      && !(text.includes("?") && line.split(" ").length<5)
      && line.split(/\s+/).length<=(channel==="march"?20:short?16:24)) return line;
    // Retry rejected site questions within the same deadline. Never queue behind another writer or retry a timeout.
    if (channel==="march" && (i===2 || !line || !/^[^.!?]*\bSITE\b[^.!?]*\?$/.test(line))) return;
  }
  // A rejected draft must not discard the action or block the next message.
  return;
}
