import { frontierFor } from "../server/frontiers";
import {asksAboutFear,composeCourtReply} from "./courtWriter";
import { battleClaims } from "../server/speech-topic";
import { unfinishedLetter } from "../server/letter-integrity";
import { rivalVoice, type OpponentProfile } from "../server/rival-profiles";
import { applyRubyCognitionDelta, applyRubyEvent, type RubyCognition } from "../server/ruby-cognition";
import type { ChatLine } from "../server/ruby-mind";
import { challenge, challengeLines, defiance } from "./courtChallenge";
import { personalTone, readCourtTone } from "./courtReader";

export const SEALS=3;
export type Vow="personal"|"attack"|"reinforce";
export type RoyalLetter={turn:number;text:string;reply:string;tone:string;effect:string;vow:Vow;warning?:string;outcome?:string;resolution?:{kept:boolean;kind:Exclude<Vow,"personal">;place:string;response:string}};
export const pendingVow=(letters:RoyalLetter[])=>letters.find(l=>l.vow!=="personal" && !l.outcome);

// A personal refusal spends a seal. Only Diplomacy controls an actual offer.
const declinesPause=(s:string)=>!/[?"“”]|\b(?:if|unless|said|heard|told|maybe)\b/i.test(s) &&
  /\b(?:i|we) (?:won[’']?t|will not|will never|refuse to) (?:accept|take|agree to|sign) (?:a|your|the) (?:truce|ceasefire)[.! ]*$/i.test(s);
export function sealError(raw:string,letters:RoyalLetter[],event=false) {
  const s=raw.trim();
  if (letters.length>=SEALS) return "All three seals are spent.";
  if (!/\p{L}/u.test(s) || s.length>300 || s.startsWith("__")) return "Write a personal message of up to 300 characters.";
  if (letters.some(l=>l.text.toLowerCase()===s.toLowerCase())) return "You’ve already sealed those words.";
  if (event && s.length>180) return "Keep your reply within 180 characters.";
  if (/^(?:yes|no|ok|sure|deal|agreed|i do)[.! ]*$|\b(?:i surrender|i accept|i agree|protect my|offer you|peace for)\b|^(?:move|send|march|attack|transfer|pay|give)\b/i.test(s) || (!event && !defiance(s) && !declinesPause(s) && /\b(?:truce|ceasefire|surrender)\b/i.test(s))) return "Use Diplomacy for terms and the map for orders.";
  return unfinishedLetter(s) ?? (/\b(?:because|and|but|unless|if|going to|you will|i will|youre a)[,.…! ]*$/i.test(s) ? "Finish the thought before sending." : undefined);
}

export function settleVow(letters:RoyalLetter[],mood:RubyCognition,kind:Exclude<Vow,"personal">,place:string,profile:OpponentProfile) {
  const vow=pendingVow(letters);
  if (!vow) return;
  const kept=vow.vow===kind;
  const next=applyRubyEvent(mood,kept?"pledge_honored":"pledge_broken");
  next.sealedWord=kept ? 1 : -1;
  const line=frontierFor(profile.id)?.dialogue[kept?"kept":"broken"] ?? (kept ? {
    scout:"I saw the banners. Next time I’ll give your word more weight.",
    guardian:"You did as you swore. I’ll remember that when we talk peace.",
    trader:"Your signature is worth a little more to me now.",
    raider:"You called your move and had the nerve to make it. Good.",
  } : {
    scout:"I almost trusted that seal. I won’t make that mistake twice.",
    guardian:"I gave your word to my captains. You’ve made a liar of me.",
    trader:"I’ll want more than your signature next time.",
    raider:"You broke your oath. Don’t ask me to take your word again.",
  })[profile.archetype];
  const response=line+(kept?" Protection costs one fewer pikeman.":" Protection costs one extra pikeman.");
  const outcome=(kept?"Word kept":"Word broken")+" · "+(kind==="attack"?"Attacked ":"Reinforced ")+place+". "+response;
  return {mood:next,letters:letters.map(l=>l===vow?{...l,outcome,resolution:{kept,kind,place,response}}:l),outcome};
}

// Recall only claims the player made. A name in a question is not evidence.
const withdrawal=/\b(?:i (?:lied|was bluffing|invented|made up)|(?:^|i |jk[, ]+|lol[, ]+)made (?:that|it|the whole thing|that whole thing) (?:all )?up|jk[, .]+no spies)\b/i;
function assertsSpies(text:string) {
  return !/["“”?]|\b(?:no|not|never|if|said|heard|denied)\b/i.test(text)
    && !/\b(?:your|his|her|their) (?:best |own )?(?:spies|spy|mole|informant)\b/i.test(text);
}
export function withdrewSpies(text:string) {
  if (!/[?"“”]|\b(?:said|heard|if|never|not|denied|claims?|told me)\b/i.test(text) &&
    /\b(?:my|our|those|the) (?:scouts?|agents?|spies|spy|moles?|informants?) (?:were|was) (?:all |only |just )*(?:a (?:bluff|lie)|made up|imaginary|fake)\b/i.test(text)) return true;
  return !/["“”]|\b(?:said|heard|if|never|not|didn[’']?t|denied|claims?|told me)\b/i.test(text) && withdrawal.test(text) && /\b(?:spies|spy|mole|informant)\b/i.test(text) && !text.includes("?");
}

const namedSource=/\bmy (?:best |own |chief )?(?:spy|mole|informant|source) (?:goes by|is called|is named|named|called|goes under the name|is) ([\p{L}’'-]{1,32})(?=[.,!; ]|$)/iu;
function sourceName(line:string) {
  const name=assertsSpies(line) && namedSource.exec(line)?.[1];
  return name && !/^(?:a|an|the|in|at|on|near|your|here|there|still|already|watching|dead|real|lying|gone|inside|outside|safe|working|waiting|with|from|ready|close)$/i.test(name) ? name : undefined;
}
// A reported agent can be recalled without treating hearsay as a proven betrayal.
function mentionedAgent(line:string) {
  if (/[?"“”]|\b(?:if|unless|never|not|no|maybe|imagine|suppose)\b/i.test(line)) return;
  const witness=/\bmy (?:spies|agents|informants)\b[^?]{0,90}[.!;] +(?:ask|speak to|find) ([\p{L}’'-]{2,32})[.! ]*$/iu.exec(line);
  if(witness && /^\p{Lu}/u.test(witness[1])) return witness[1];
  return /\byour (?:scout|guard|captain|courier|advisor|adviser|soldier|sentry|messenger) ([\p{L}’'-]{1,32}) (?:works? for|answers? to|reports? to|spies for|serves?) (?:me|us)\b/iu.exec(line)?.[1];
}
function retracts(line:string,name:string) {
  if (new RegExp("^(?:I (?:lied|bluffed)[.,!] +)?"+name+" (?:doesn[’']?t|does not) exist[.! ]*$","iu").test(line)) return true;
  if (/[?"“”]|\b(?:said|heard|if|never|not|didn[’']?t|denied|claims?|told|thinks?|says?|wrote|unless|maybe)\b/i.test(line)) return false;
  return new RegExp("(?:^|\\s)(?:"+name+" (?:was|is) (?:a (?:bluff|lie)|fake|made up|imaginary)|(?:i (?:invented|made up|lied about)|there(?:[’']s| is| was) no) "+name+")(?=[,.! ]|$)","iu").test(line);
}
function sourceRecord(lines:string[],text:string) {
  const sources=new Map<string,{name:string;denied:boolean}>();
  for (const line of lines) {
    const name=sourceName(line) ?? mentionedAgent(line);
    if(name) {
      const key=name.toLowerCase();
      sources.delete(key);
      sources.set(key,{name,denied:false});
    }
    for(const source of sources.values()) {
      if(retracts(line,source.name) || (withdrewSpies(line) && (/\bspies\b/i.test(line) || source.name===Array.from(sources.values()).at(-1)?.name))) source.denied=true;
    }
  }
  const records=Array.from(sources.values());
  const explicit=records.findLast(({name})=>text.toLowerCase().split(/[^\p{L}’'-]+/u).includes(name.toLowerCase()));
  if(explicit) return explicit;
  if (/^who (?:did i (?:make up|invent|lie about)|was (?:fake|made up))\b/i.test(text))
    return records.findLast(record=>record.denied);
  if(/\b(?:my|the) (?:spy|mole|informant|source)|\bspies\b/i.test(text)) return records.at(-1);
}
function playerClaims(history:ChatLine[],letters:RoyalLetter[]) {
  const lines=history.filter(h=>h.from==="player").map(h=>h.spoken??h.text);
  return [...letters.map(l=>l.text).filter(t=>!lines.includes(t)),...lines];
}

export function recallCourtFact(text:string,history:ChatLine[],letters:RoyalLetter[],profile:OpponentProfile) {
  // A negotiated concession needs a real offer. Never let prose grant immunity or move units.
  if (!/["“”]|\b(?:he|she|they) (?:said|asked|wrote)\b/i.test(text) &&
      /\b(?:will|would|could|can) (?:you|we|u)\b/i.test(text) &&
      (/\b(?:allow (?:us|me) to bury|bury (?:the|our|my) dead|spare (?:my|our|the|me|us)|protect (?:my|our|the|me|us)|leave .{1,48} alone|hold (?:your )?fire|stand down|safe passage)\b/i.test(text) ||
       /\bif (?:i|we)\b/i.test(text) && /\b(?:withdraw|pull|retreat|pay|give|send|move|return|yield|back off)\b/i.test(text)))
    return /\bbury\b/i.test(text) ? "I want our dead laid to rest too. Propose a truce through Diplomacy first." : ({
      scout:"My scouts still have their orders. Propose a truce through Diplomacy.",
      guardian:"I won’t promise safety on a handshake. Send me terms through Diplomacy.",
      trader:"Name your price in Diplomacy. I haven’t agreed to anything.",
      raider:"My troops keep marching until we sign. Send terms through Diplomacy.",
    })[profile.archetype];
  const vow=letters.findLast(l=>l.vow!=="personal");
  if (!vow && /^(?:that|this|it) (?:wasn[’']?t|isn[’']?t|was not|is not) (?:a |an )?(?:oath|promise|pledge)\b/i.test(text))
    return "I heard a proposal. I won’t hold you to it.";
  if (/^(?:did i (?:ever |actually )?(?:promise|swear|pledge) (?:anything|something)|what (?:did i|was my) (?:promise|oath|swear|pledge)|did i (?:keep|break|honou?r) my (?:word|oath|promise)|do you remember my (?:oath|promise)|what about my (?:pledge|oath))\b/i.test(text)) {
    if (!vow) return "You haven’t sworn a march under seal.";
    const done=vow.resolution;
    if(done) return "You "+(done.kept?"kept":"broke")+" your word. You "+(done.kind==="attack"?"attacked ":"reinforced ")+done.place+".";
    // Older saves only kept the rendered outcome.
    const action=vow.outcome?.split(" · ")[1]?.split(". ")[0];
    return action ? "You "+(vow.outcome?.startsWith("Word kept")?"kept":"broke")+" your word. You "+action[0].toLowerCase()+action.slice(1)+"."
      : "You swore to "+vow.vow+" on your next march. I’m watching.";
  }
  if (vow?.outcome && /\btrust\b/i.test(text) && /\b(?:march|promise|oath|pledge)\b/i.test(text))
    return vow.resolution?.response ?? vow.outcome.split(". ").slice(1).join(". ");
  if (!/\?|^(?:tell me|remember|what|who|did|was)\b/i.test(text)) return;
  const source=sourceRecord(playerClaims(history,letters),text);
  if (!source) {
    if (/\b(?:bluff\w*|real|lied)\b/i.test(text) && sourceRecord(playerClaims(history,letters),"my spy"))
      return "That isn’t the name you gave me.";
    return;
  }
  const {name,denied}=source;
  if (denied && /\badmit\b/i.test(text)) return "Yes. You named "+name+", then told me the spies were invented.";
  if (denied && vow?.resolution && /\b(?:real|bluff\w*)\b/i.test(text))
    return name+" was a bluff by your own account. "+(vow.resolution.kept?"At least you kept your word on the march.":"Then you broke your word on the march too.");
  if (/\b(?:bluff\w*|lied|admit|real)\b/i.test(text))
    return denied ? "You told me "+name+" was a bluff. I remember." : "You named "+name+". You haven’t taken that back.";
  if (/\b(?:name|called|who)\b/i.test(text)) return name+". "+(denied?"Then you took it back.":({
    scout:"I’ve been watching who looks up when I say it.",
    guardian:"I won’t accuse a guard on your word alone.",
    trader:"You gave me the name for free. Why?",
    raider:"Let’s see if your spy has the nerve to show up.",
  })[profile.archetype]);
}

export function courtConduct(lines:readonly {from:string;text:string;tone?:string}[]) {
  const seen=new Set<string>();
  let balance=0,claimed=false;
  const names=new Set<string>();
  for(const {from,text,tone} of lines) {
    if(from!=="you" || !tone || seen.has(text.trim().toLowerCase())) continue;
    seen.add(text.trim().toLowerCase());
    const name=sourceName(text) ?? mentionedAgent(text);
    if(name) names.add(name);
    if([...names].some(n=>retracts(text,n))) return "bluffing";
    if(withdrewSpies(text)) {
      if(claimed) return "bluffing";
      continue;
    }
    if(tone==="spies" && assertsSpies(text)) claimed=true;
    if(["insult","threat","sarcasm"].includes(tone)) balance--;
    if(["regret","praise","fond"].includes(tone) && !text.includes("?")) balance++;
  }
  return balance<=-2?"provocative":balance>=2?"conciliatory":undefined;
}

export async function sealTone(text:string) {
  if (withdrewSpies(text)) return "regret";
  if (declinesPause(text)) return "personal";
  if (/^my bad\b/i.test(text) && !/\b(?:but|except)\b|🙄|\/s\b/i.test(text)) return "regret";
  if (/^are you (?:afraid|scared|terrified) of (?:losing|hurting|failing|letting)\b/i.test(text)) return "fear";
  if (!/[?"“”]|\b(?:if|never|not)\b/i.test(text) &&
      /\b(?:i lost my (?:father|mother|son|daughter|brother|sister|wife|husband)|my (?:father|mother|son|daughter|brother|sister|wife|husband)\b.{0,40}\b(?:died|passed away|was killed|fell in battle))\b/i.test(text)) return "grief";
  if (/^i (?:called|blamed|meant|was talking about) myself\b/i.test(text) && !/\b(?:but|and) you\b/i.test(text)) return "self";
  if (/^(?:i (?:am|was)|i[’']?m|what) (?:such |a |an |absolute |total )*(?:fool|idiot|moron|clown)\b[^?!,]*[.!]?$/i.test(text) && !/\byou\b/i.test(text)) return "self";
  if (/^(?:he|she|they|my \w+) (?:thinks?|says?|believes?|reckons?)\b[^,;.!?]*[.!?]?$/i.test(text)) return "reported";
  if (/^(?:you(?:[’']?re| are)|u r) (?:not|never) (?:a |an |that |so )*(?:fool|idiot|stupid|dumb|moron|clown)[.! ]*$/i.test(text)) return "personal";
  if (/^(?:no[, ]+)?(?:(?:seriously|honestly|for real)[., ]+)?i (?:really |genuinely )?respect (?:you|u)[.! ]*$/i.test(text)) return "praise";
  if(sourceName(text)) return "spies";
  if (/^(?:i[’']?m |i am )?sorry (?:that i called you|i called you|for calling you) [^?!"“”]+[!.]?$/i.test(text.trim()) && !/\b(?:but|except)\b|🙄|\/s\b/i.test(text)) return "regret";
  if (/^(?:actually[, ]+)?(?:your|ur) (?:moves?|tactics|plan|strategy|defen[cs]e|play) (?:are|is|were|was) (?:really |damn )?(?:brilliant|smart|clever|amazing|great|good|impressive)[.! ]*(?:🙄|\/s)?$/i.test(text.trim()))
    return /🙄|\/s/i.test(text) ? "sarcasm" : "praise";
  const stance=defiance(text);
  if (stance) return stance;
  const direct=challenge(text);
  const claims=battleClaims(text);
  const quoted=/\b(?:said|called|told me|heard)\b/i.test(text);
  const denied=/\b(?:not|never|didn[’']?t|don[’']?t|wont|no)\b/i.test(text);
  const certain=personalTone(text) ?? direct ?? (quoted?"reported":denied?"personal":(claims.has("spies") || claims.has("insider"))?"spies":
    claims.has("regret") || /\b(?:sorry|i apologi[sz]e|i was wrong|went too far|take it back)\b/i.test(text) ? "regret"
    : (["insult","threat","praise","weary"] as const).find(k=>claims.has(k)));
  const reading=certain ?? await readCourtTone(text);
  return text.includes("🙄") && reading==="praise" ? "sarcasm" : reading ?? "personal";
}

function trustAnswer(profile:OpponentProfile,mood:RubyCognition,letters:RoyalLetter[]) {
  const march=letters.findLast(l=>l.resolution)?.resolution;
  if (march && !march.kept && mood.trust<=0) return "No. I remember what you did at "+march.place+".";
  if (march?.kept && mood.trust>0) return "More than before. You kept your word at "+march.place+".";
  if (mood.trust<0 || mood.grievance>.25) return ({
    scout:"No. I’ll take my scouts’ word over yours.",
    guardian:"No. Too many lives depend on me being right about you.",
    trader:"No. I’d want payment up front.",
    raider:"No. You can talk all day. I’ll watch where you march.",
  })[profile.archetype];
  return mood.trust>.3 ? "I do. Enough to hear your terms, at least." : "I’m still deciding. "+rivalVoice(profile).trust;
}

export async function answerSeal(profile:OpponentProfile,text:string,vow:Vow,turn:number,mood:RubyCognition,
  history:ChatLine[],letters:RoyalLetter[],lead:number,contextual?:string,scene="",event=false,breach=false,offerTone?:string,truce?:"pending"|"ending") {
  const v=rivalVoice(profile);
  const trustQuestion=/^(?:so[, ]+)?(?:do|can|would|will) (?:you|u) (?:ever |still |really )?trust (?:me|us)(?: now| yet| again| after that)?[?.! ]*$/i.test(text);
  const fact=trustQuestion ? trustAnswer(profile,mood,letters) : recallCourtFact(text,history,letters,profile);
  const source=sourceRecord(playerClaims(history,letters),text);
  const admission=source && (retracts(text,source.name) || withdrewSpies(text));
  const prior=letters.at(-1);
  const priorTone=history.findLast(h=>h.from==="player" && h.tone)?.tone ?? prior?.tone;
  const mourning=priorTone==="grief" && /^i (?:still |really )?miss (?:him|her|them)\b/i.test(text);
  const tone=fact?"personal":admission?"regret":mourning?"grief":offerTone ?? await sealTone(text);
  const offended=priorTone && ["threat","insult","spies"].includes(priorTone);
  const options:Record<string,string[]>={
    spies:[/stupid|idiot|dumb/i.test(text)?v.spyInsult:v.spyClaim,v.bluffCheck],
    fear:[priorTone==="threat"?v.guardDown:v.afraid,v.gentle],
    regret:admission || withdrewSpies(text)?[v.afterBluff,v.bluffCheck]:offended || mood.grievance>0?[v.forgiveInsult,v.repair]:[v.gentle,v.trust],
    praise:offended?[v.doubtPraise,v.trust]:[v.compliment,v.fondness],
    sarcasm:[v.dry,v.irony], grief:[v.grief,v.care], boast:[v.brag,v.challenge],
    weary:[v.weary,v.pauseReason], reported:[v.hearsay,v.trust], fond:[v.friend,v.fondness],
    banter:[v.laugh,v.laughAgain], absurd:[v.absurd,v.oddAgain], self:[v.selfDoubt,v.gentle],
    confused:[v.learn,v.advice], bored:[v.impatient,v.advice],
  };
  const neutral=[lead>0?v.pressed:lead<0?v.advice:v.trust,v.afterBluff,v.tradeoff];
  const specific=contextual && contextual!==v.clarify && !challenge(text) &&
    (tone==="personal" || tone==="reported" || tone==="absurd" || text.endsWith("?"));
  const choices=specific?[contextual]:tone==="threat" || tone==="insult" ? challengeLines(tone,profile,history) : options[tone] ?? neutral;
  if (tone==="threat" && Math.abs(lead)>=2 && !specific) {
    const gap=Math.abs(lead)+" points";
    choices.unshift(lead>0 ? {
      scout:"You’re "+gap+" ahead. Why warn me while I still have time to catch you?",
      guardian:"You have "+gap+" on me. My people still need me here.",
      trader:"You lead by "+gap+". What would it cost to buy your silence?",
      raider:"You’re up "+gap+" and you’ve stopped to write? Keep coming.",
    }[profile.archetype] : {
      scout:"You’re "+gap+" behind. What have you seen that I’ve missed?",
      guardian:"You’re down "+gap+". Do your soldiers believe this too?",
      trader:"You owe me "+gap+" before we can even call it a draw.",
      raider:"You’re "+gap+" behind. I like your nerve.",
    }[profile.archetype]);
  }
  const fresh=choices.filter(l=>!history.slice(-12).some(m=>m.from==="ruby" && m.text.includes(l)));
  const lines=fresh.length?fresh:neutral.filter(l=>!letters.some(x=>x.reply.includes(l)));
  const lastReply=history.findLast(h=>h.from==="ruby");
  const previous=lastReply?.spoken ?? lastReply?.text;
  // If the writer times out, keep the subject of the last answer ahead of unrelated treaty context.
  const reason=asksAboutFear(text,previous) ? ({
    scout:"Because a warning that comes too late costs me good riders.",
    guardian:"Because I’m the one who has to tell their families.",
    trader:/spies|informants/i.test(previous??"") ? "Because a spy who doubts me can sell my secrets twice."
        : "Because once my people stop trusting me, gold won’t buy them back.",
    raider:"Because my men follow me into a fight. They’ll see me falter first.",
  })[profile.archetype] : undefined;
  const stance=defiance(text);
  const refusal=declinesPause(text);
  const retort=refusal ? {
    scout:"Then keep your eyes on the crossings.",
    guardian:"Then I’ll get my people behind the walls.",
    trader:"A longer war costs us both. I hope you’ve counted the price.",
    raider:"Good. I was getting restless.",
  }[profile.archetype] : truce==="pending" ? {
    scout:"You can keep your crown during a truce.",
    guardian:"I asked for a truce so our soldiers could rest.",
    trader:"Your throne was never part of the bargain.",
    raider:"I want a pause before our next fight.",
  }[profile.archetype] : truce==="ending" ? {
    scout:"Save that nerve for when the truce lifts.",
    guardian:"When the truce lifts, remember who fights for you.",
    trader:"Your crown was never in the truce terms.",
    raider:"Good. I want a fight when the truce lifts.",
  }[profile.archetype] : {
    scout:"Then let’s see how long you can hold out.",
    guardian:"Then stand by your soldiers.",
    trader:"Keep your crown. We’ll see what it costs you.",
    raider:"Good. I came for a fight.",
  }[profile.archetype];
  const denial=tone==="reported" && /^i (?:never|didn[’']?t) (?:said|say|call)\b/i.test(text);
  const opening=refusal || stance==="personal" ? retort : denial ? "Then I’ll take your word for it." : fact ?? reason ?? lines[0] ?? v.trust;
  const endings=vow==="personal"?[""]:vow==="attack"?[" I’ll watch for that attack."," Let’s see if you charge as promised."]:
    [" I’ll watch for those reinforcements."," I’ll be watching where you send those reinforcements."];
  const next=(admission && source.denied) || (tone==="grief" && priorTone==="grief") ? mood : reactToSpeech(mood,tone,text,priorTone,admission);
  const evidence=refusal?"Rival refuses a pause. Keep fighting. ":admission || withdrewSpies(text)?"Admitted spy bluff. ":source?source.name+(source.denied?" was a bluff. ":" is an alleged spy. "):"";
  const selected=fact || stance==="personal" ? undefined : await composeCourtReply(profile,text,history,next,opening,
    "Tone: "+tone+". "+evidence+"Turn "+turn+", your lead "+(-lead)+". "+(prior?.outcome??priorTone??"")+" "+scene,event?"field":"letter",breach,priorTone,vow).catch(error=>{ if (tone!=="spies" && tone!=="grief" && tone!=="self" && !reason && !offerTone && !stance && !refusal && !withdrewSpies(text)) throw error; });
  const reply=(stance==="insult" ? retort+" " : "")+(selected ?? opening+(endings[mood.grievance>.35?1:0] ?? endings[0]));
  const effect=next.trust<mood.trust?"Trust fell":next.trust>mood.trust?"Trust grew":
    next.grievance>mood.grievance?"Resentment grew":next.grievance<mood.grievance?"Resentment eased":tone==="insult"?"Trust at minimum":"Trust held";
  return {letter:{turn,text,reply,tone,effect,vow},mood:next,policy:opening,selected:!!selected};
}

export function reactToSpeech(mood:RubyCognition,tone:string,text:string,priorTone="",admission=false) {
  if(tone==="praise" && ["insult","threat","spies","sarcasm"].includes(priorTone))
    return applyRubyCognitionDelta(mood,{grievance:-.02});
  if(tone==="regret" && (admission || withdrewSpies(text)))
    return applyRubyCognitionDelta(mood,{suspicion:.08,trust:-.04,grievance:-.04});
  if(tone==="regret" && mood.grievance>0 && !text.includes("?"))
    return applyRubyCognitionDelta(mood,{trust:.06,grievance:-.1});
  const hostile=["insult","spies","threat","sarcasm"].includes(tone);
  const {pride,honor}=mood;
  if(tone==="insult" && (priorTone==="regret" || priorTone==="insult")) {
    const relapse=priorTone==="regret";
    return applyRubyCognitionDelta(mood,{trust:-.1-.07*pride-(relapse?.08*honor:0),
      grievance:.25,suspicion:relapse ? .21 : .14});
  }
  const warm=["praise","regret","fond","grief","fear"].includes(tone) && !text.endsWith("?");
  return applyRubyCognitionDelta(mood,hostile?{trust:-.1-.07*pride,grievance:tone==="insult"?.25:.12+.1*pride,suspicion:.12}:
    warm?{trust:.1+.09*honor,grievance:-.1}:{});
}
