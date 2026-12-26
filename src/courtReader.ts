import {courtGrammar} from "../server/court-models";
import { afterChallenge, challenge, challengeLines } from "./courtChallenge";
import { readerBytes, writerBytes, type ModelStage } from "./courtWeights";
import { retorts, rivalVoice, type OpponentProfile } from "../server/rival-profiles";
import type { RubyCognition } from "../server/ruby-cognition";
import type { ChatLine } from "../server/ruby-mind";

// Warm the model once per page. Never queue turns behind inference.
type Reader = Awaited<ReturnType<typeof import("./qwenCourt").loadCourt>>;
let reader: Reader | undefined;
let loading: AbortController | undefined;
type Writer = Awaited<ReturnType<typeof import("./qwenCourt").loadWriter>>;
let writer: Writer | undefined;
let writing: Writer | undefined;
let background: AbortController | undefined;
let session=new AbortController();
let online=false;
async function connect(signal:AbortSignal) {
  if(typeof window==="undefined") return;
  try {
    const response=await fetch("/api/court",{signal:AbortSignal.any([signal,AbortSignal.timeout(4500)]),cache:"no-store"});
    if(response.ok && (await response.json()).result===true && !signal.aborted && !writer) {
      online=true;
      update(state.stage);
    }
  } catch { /* Local startup continues offline. */ }
}
async function infer(op:"read"|"write",input:string,signal:AbortSignal,grammar?:number) {
  const current=session.signal;
  try {
    const response=await fetch("/api/court",{method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({op,input,grammar}),signal:AbortSignal.any([current,signal])});
    if(!response.ok) throw Error("Court busy");
    const {result}=await response.json();
    if(typeof result==="string") return result;
  } catch(error) {
    if(!current.aborted && !writer && online) {
      online=false;
      update(state.stage);
      setTimeout(()=>{if(!current.aborted && !writer) void connect(current);},5000+Math.random()*10000);
    }
    throw error;
  }
}
const hostedReader:Reader={read:input=>infer("read",input,AbortSignal.timeout(1200)),close:async()=>{}};
const hostedWriter:Writer={tuned:false,write:(input,grammar,signal)=>infer("write",input,signal,courtGrammar.indexOf(grammar)),close:async()=>{}};
const activeReader=()=>reader ?? (online ? hostedReader : undefined);
const activeWriter=()=>writer ?? (online ? hostedWriter : undefined);

async function startWriter(load:typeof import("./qwenCourt").loadWriter) {
  const controller=background=new AbortController();
  let timer=setTimeout(()=>controller.abort(),180000);
  try {
    const next=await load(controller.signal,(message,loaded)=>{
      clearTimeout(timer);
      timer=setTimeout(()=>controller.abort(),180000);
      if (background===controller && !controller.signal.aborted) update(message,loaded===undefined ? undefined : readerBytes+loaded);
    });
    if (controller.signal.aborted) { await next.close(); throw Error("Model load cancelled"); }
    writer=next;
    online=false;
    performance.mark("qwen-dialogue-ready");
    update("Qwen active");
  } catch (e) {
    if (import.meta.env.DEV) console.warn(String(e));
    if (background===controller) update("Dialogue offline");
  } finally {
    clearTimeout(timer);
  }
}

export const hasTunedWriter=()=>!!writer?.tuned;
export const hasCourtWriter=()=>!!activeWriter();
export async function waitForWriter() {
  // Foreground correspondence can wait briefly for a remark already in flight.
  const until=performance.now()+4000;
  while (writing && writing===activeWriter() && performance.now()<until) await new Promise(resolve=>setTimeout(resolve,80));
}
export async function writeCourtLine(prompt:string,grammar:string,deadline=4500) {
  const active=activeWriter(), current=session.signal;
  if (!active || writing===active) return;
  writing=active;
  const controller=new AbortController();
  let timer:ReturnType<typeof setTimeout>|undefined;
  const limit=new Promise<undefined>(resolve=>{
    timer=setTimeout(()=>{controller.abort();resolve(undefined);},deadline);
  });
  // WASM can finish processing a prompt after abort. Keep the worker locked, never the board.
  const work=active.write(prompt,grammar,controller.signal).then(line=>{
    if (!controller.signal.aborted && !current.aborted && typeof line==="string") return line.trim();
  }).catch(()=>undefined).finally(()=>{
    clearTimeout(timer);
    if (writing===active) writing=undefined;
  });
  return Promise.race([work,limit]);
}
let busy: Reader | undefined;
let pendingRead: Promise<unknown> | undefined;
// Cache only the classifier’s reading. Each letter still gets a fresh decision from the current board and history.
const readings=new Map<string,string | undefined>();
const listeners = new Set<()=>void>();
const initialStage = "Preparing your opponents…";
let state={stage:initialStage,percent:0,online:false};
function update(stage:string,loaded?:number) {
  const percent=loaded===undefined ? state.percent : Math.floor(100*loaded/(readerBytes+writerBytes));
  if (stage===state.stage && percent===state.percent && online===state.online) return;
  state={stage,percent,online};
  listeners.forEach(fn=>fn());
}
export const courtStatus = () => state.stage;
export const courtProgress = () => state;
export function subscribeCourt(fn:()=>void) {
  listeners.add(fn);
  return ()=>{ listeners.delete(fn); };
}
let startup:Promise<void> | undefined;
export function startCourt() {
  return startup ??= loadModels();
}
export function disposeCourt() {
    session.abort();
    session=new AbortController();
    online=false;
    startup=undefined;
    background?.abort();
    background=undefined;
    void writer?.close().catch(()=>undefined);
    writer=undefined;
    loading?.abort();
    loading=undefined;
    void reader?.close().catch(()=>undefined);
    reader=undefined;
    readings.clear();
    update(initialStage,0);
}
async function loadModels() {
  void connect(session.signal);
  const controller = loading = new AbortController();
  let timer=setTimeout(()=>controller.abort(),180000);
  const stage:ModelStage = (message,loaded) => {
    clearTimeout(timer);
    timer=setTimeout(()=>controller.abort(),180000);
    if (loading === controller && !controller.signal.aborted) update(message,loaded);
  };
  stage("Loading opponent intelligence…");
  try {
    const qwen=await import("./qwenCourt");
    const next=await qwen.loadCourt(controller.signal,false,stage);
    if (!next) throw Error("Model unavailable");
    if (controller.signal.aborted) { await next.close(); throw Error("Model load cancelled"); }
    clearTimeout(timer);
    reader=next;
    performance.mark("qwen-ready");
    if ("loadWriter" in qwen) return startWriter(qwen.loadWriter);
    update("Qwen active");
  } catch (e) {
    if (import.meta.env.DEV) console.warn(String(e));
    if (loading===controller) update("Qwen unavailable");
  } finally {
    clearTimeout(timer);
    if (controller===loading) loading=undefined;
  }
}
export async function readCourtTone(raw:string,budget=380) {
  const active=activeReader(), current=session.signal;
  if (!active) return;
  const input=raw.toLowerCase().replace(/🙄/g," eye roll ").replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
  if (!input || input.length>240) return;
  if (readings.has(input)) return readings.get(input);
  if (busy===active) return;
  busy=active;
  let timer: ReturnType<typeof setTimeout> | number | undefined;
  const work=active.read(input).then(label=>{
    if (!current.aborted) {
      if (readings.size>=32) readings.delete(readings.keys().next().value!);
      readings.set(input,label);
    }
    return label;
  }).catch(()=>undefined).finally(()=>{ if (busy===active) busy=undefined; });
  pendingRead=work;
  const label=await Promise.race([work,new Promise<undefined>(resolve=>{timer=setTimeout(resolve,budget);})]);
  clearTimeout(timer);
  if (!current.aborted) return label;
}

type CourtContext = {
  monuments: readonly {name:string;displayName?:string;owner:string;troops:number;kind?:string}[];
  playerEvents: readonly {target:string;kind:"attack"|"reinforce"}[];
  diplomacy:{memory:{playerBrokeDeals:number;playerHonoredDeals:number}};
};

// Only the reading is cached. Reconsider the last march and current ownership on every letter.
function courtCallback(tone:string,profile:OpponentProfile,context?:CourtContext) {
  if (!context) return;
  const {playerBrokeDeals,playerHonoredDeals}=context.diplomacy.memory;
  const v=rivalVoice(profile);
  if (tone==="regret" && playerBrokeDeals) return v.repair;
  if (tone==="fond" || tone==="praise") {
    if (playerBrokeDeals) return v.breach;
    if (playerHonoredDeals) return v.honor;
  }
  if (tone!=="boast" && tone!=="threat" && tone!=="fear") return;
  const last=context.playerEvents.at(-1);
  if (!last) return;
  const site=context.monuments.find(m=>m.name===last.target);
  if (!site?.displayName || !Number.isInteger(site.troops) || site.troops<0) return;
  const place=site.kind==="outpost" && /^[A-Z]\d*$/i.test(site.displayName) ? "Outpost "+site.displayName : site.displayName;
  const guards=site.troops===1 ? "one guard" : site.troops+" guards";
  if (tone==="fear") {
    if (site.owner!=="player" || last.kind!=="reinforce") return;
    return {
      scout:`You sent help to ${place}. Is that where you expect me?`,
      guardian:`You were afraid and you still sent help to ${place}. That counts.`,
      trader:`You spent troops on ${place}. What are you afraid of losing there?`,
      raider:`You sent help to ${place} even though you’re scared. Good. Keep moving.`,
    }[profile.archetype];
  }
  if (last.kind==="attack" && site.owner==="ruby")
    return `You attacked ${place}. I hold it now. ${v.challenge}`;
  if (site.owner!=="player") return;
  if (!site.troops) return `${place} stands empty. Are you daring me to take it?`;
  return {
    scout:`I saw you ${last.kind==="attack" ? "attack" : "reinforce"} ${place}. With ${guards} there now, is that confidence or bait?`,
    guardian:site.troops===1 ? "I wonder if your one guard at "+place+" feels as brave as you do." : "Does everyone at "+place+" share your confidence?",
    trader:`So ${guards} at ${place} ${site.troops===1 ? "buys" : "buy"} you that much confidence?`,
    raider:`Go tell that to your ${guards} at ${place}. I’ll wait.`,
  }[profile.archetype];
}

export const claimedInsider=(text:string)=>/\byour (?:own )?(guards?|sentr(?:y|ies)|captains?|scribes?|soldiers?|scouts?|advis[oe]rs?|spies|spy) (?:are on my payroll|is on my payroll|takes? my (?:coin|gold)|reports? to me|works? for me|answers? to me)\b/i.exec(text)?.[1];

export function personalTone(text:string) {
  const s=text.toLowerCase().replace(/[’']/g,"");
  if (/\b(?:said|told|heard|called|not|never|unless|if|pretend|joking)\b/.test(s)) return;
  if (/\/s\s*[.!]*$/.test(s)) return "sarcasm";
  if (/^(?:nah |bro |damn |fr )*(?:you|u) ate (?:that|it)(?: up)?(?: fr| ngl| no cap)?[!. ]*$/.test(s)) return "praise";
  if (/\bi take (?:it|that) back\b.*\b(?:clean|impressive|well played|good move|nicely done)\b/.test(s)) return "praise";
  if (claimedInsider(s) && !s.includes("?")) return "spies";
  if (/^(?:mb|my b)[,.! ]+(?:that was|i went|i was|for)\b|\bi shouldnt have (?:mocked|insulted|threatened|lied to|doubted) (?:u|you)\b/.test(s)) return "regret";
  if (/\b(?:im|i am|i feel|ive been) (?:so |really |honestly |absolutely |pretty )*(?:terrified|afraid|frightened|petrified|scared|panicking|scared stiff)\b/.test(s)) return "fear";
  if (/\b(?:i owe you an apology|i apologize|i apologise|my bad|i was out of line|i went too far)\b/.test(s)) return "regret";
}

function obviousTone(text:string) {
  const words=text.toLowerCase().replace(/[’']/g,"").replace(/[^a-z ]+/g," ").trim();
  if (/^(?:im|i am) (?:(?:literally|absolutely|totally|completely) )?(?:invincible|unbeatable|unstoppable|undefeated)$/.test(words)) return "boast";
  if (/^(?:this|it|the game|this battle) (?:is |s )?(?:putting me to sleep|boring me|making me sleepy)$/.test(words)) return "bored";
  if (/^(?:im|i am) (?:(?:so|totally|completely|really) )?(?:clueless|lost|confused)(?: (?:about|in|with) (?:this|the) (?:game|battle|fight))?$/.test(words)) return "confused";
}

// Handle unresolved social replies and immediate emotional reversals. Qwen never sees or writes game commands.
export async function enrichLetter(result:unknown,text:string,profile:OpponentProfile,history:ChatLine[],mood:RubyCognition,context?:CourtContext) {
  if (!result || typeof result!=="object") return;
  const answer=result as {reply?:string;mind?:{chat?:ChatLine[]}};
  const v=rivalVoice(profile);
  if (!answer.reply) return;
  const unresolved=[v.clarify,"Give me the part that matters most to you.","What would you have me do?"].includes(answer.reply);
  // Limit contextual changes to social lines. Keep specific answers and terms intact.
  const ironicPraise=text.includes("🙄") && [v.compliment,v.fondness,v.doubtPraise].includes(answer.reply);
  if (!unresolved && !ironicPraise && ![v.brag,v.challenge,v.weary,v.afraid,v.counter,v.pressed,v.truceJab,v.wit,v.kin,v.crown,v.jester,v.cut,v.renewal,v.compliment,v.dry,v.spyInsult,v.spyThreat,v.spyClaim].includes(answer.reply)) return;
  const followUp=afterChallenge(history);
  const jab=[v.wit,v.kin,v.crown,v.jester,v.cut,v.renewal].includes(answer.reply);
  const direct=challenge(text) ?? (jab && followUp ? "insult" : undefined);
  if (direct && answer.reply!==v.truceJab && (direct==="threat" || followUp)) {
    const line=challengeLines(direct,profile,history)[0];
    const last=answer.mind?.chat?.at(-1);
    if (last?.from==="ruby" && last.text===answer.reply) last.text=line;
    answer.reply=line;
    return direct;
  }
  if (!activeReader()) return;
  if (/\b(?:agree|accept|deal|order|surrender|turns?|offer|peace|truce|attack|send|pay|spare|move|confirm|sign|protect|tribute|withdraw|yes|no|never|not|terms|if|unless|give|reject|troops?|march|rounds?)\b|\d/i.test(text)) return;
  if ([v.truceJab,v.wit,v.kin,v.crown,v.jester,v.cut,v.renewal].includes(answer.reply)) return "insult";
  if ([v.spyInsult,v.spyThreat,v.spyClaim].includes(answer.reply)) return "spies";
  if (answer.reply===v.compliment && !ironicPraise) return "praise";
  if (answer.reply===v.dry) return "sarcasm";
  // Keep explicit admissions useful if another inference is busy or the reader misses its deadline.
  const known=answer.reply===v.afraid ? "fear" : personalTone(text);
  const fallback=obviousTone(text);
  let budget=380;
  if (!known && !fallback && busy===activeReader() && pendingRead) {
    // A previous letter may have timed out just as its worker finishes. Give it one short grace period.
    const active=activeReader();
    budget-=80;
    await Promise.race([pendingRead,new Promise(resolve=>setTimeout(resolve,80))]);
    if (active!==activeReader()) return;
  }
  const reading=known ?? (await readCourtTone(text,budget)) ?? fallback;
  const tone=reading==="praise" && text.includes("🙄") ? "sarcasm" : reading;
  if (!tone || (tone==="spies" && /^(?:do|have|are|what|who|where|why|did|can)\b/i.test(text.trim()))) return;
  const recent=history.filter(l=>l.from==="ruby").slice(-5).map(l=>l.text);
  // Only the immediately preceding exchange supports a change of heart.
  const lastReply=recent.at(-1);
  const reversal=tone==="boast" && lastReply===v.afraid ? v.bravado
    : tone==="fear" && lastReply===v.brag ? v.guardDown : undefined;
  const correction=(answer.reply===v.weary && (tone==="grief" || tone==="confused" || tone==="fear"))
    || (ironicPraise && tone==="sarcasm");
  const changeOfHeart=reversal && (answer.reply===v.brag || answer.reply===v.afraid);
  const callback=unresolved || (answer.reply===v.brag && tone==="boast") || (answer.reply===v.afraid && tone==="fear")
    ? courtCallback(tone,profile,context) : undefined;
  const freshCallback=callback && !recent.includes(callback) ? callback : undefined;
  if (!unresolved && !correction && !changeOfHeart && !freshCallback) return tone;
  const apology=recent.findLastIndex(line=>line===v.forgiveInsult || line===v.secondApology);
  const insult=recent.findLastIndex(line=>[v.cut,v.kin,v.crown,v.wit,v.jester,v.renewal].includes(line));
  const sore=mood.grievance>.5 || insult>apology;
  const options:Record<string,string[]> = {
    insult:apology>insult ? [v.renewal,...retorts(v,text)] : retorts(v,text),
    grief:[v.grief,v.care,v.conscience], confused:[v.learn,v.advice,v.tradeoff],
    sarcasm:lastReply===v.compliment || lastReply===v.fondness ? [v.irony,v.dry] : [v.dry,v.laugh],
    self:[v.selfDoubt,v.gentle], reported:[/^(?:you |did you |are you )/i.test(text.trim()) ? v.accused : v.hearsay,v.trust],
    absurd:[v.absurd,v.oddAgain,v.laugh],
    boast:[v.brag,v.challenge],
    fear:[v.afraid,v.advice], weary:[v.weary,v.pauseReason],
    threat:[mood.territorialPressure>.7 ? v.pressed : v.challenge,v.counter],
    regret:mood.grievance>.6 ? [v.repair] : [v.forgiveInsult,v.secondApology],
    praise:[sore ? v.doubtPraise : v.compliment,v.fondness],
    fond:[sore ? v.trust : v.friend,v.fondness],
    banter:[v.laugh,v.laughAgain], bored:[v.impatient,v.advice],
    spies:[v.spyClaim,v.bluffCheck],
  };
  const socialChallenge=(tone==="threat" && (unresolved || answer.reply===v.counter || answer.reply===v.challenge)) ||
    (tone==="insult" && unresolved && followUp);
  const reply=socialChallenge ? challengeLines(tone,profile,history)[0] : reversal && !recent.includes(reversal) ? reversal
    : freshCallback ? freshCallback
    : unresolved || correction ? options[tone]?.find(line=>!recent.includes(line)) : undefined;
  if (!reply) return tone;
  const last=answer.mind?.chat?.at(-1);
  if (last?.from==="ruby" && last.text===answer.reply) last.text=reply;
  answer.reply=reply;
  return tone;
}
