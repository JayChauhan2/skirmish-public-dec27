import type { OpponentProfile } from "../server/rival-profiles";
import type { RubyCognition } from "../server/ruby-cognition";
import { composeCourtReply } from "./courtWriter";

export type MarchLetter = {tone:string; turn:number; text:string};
export function rememberLetter(prior:MarchLetter|undefined,turn:number,text:string,tone?:string) {
  if (/\b(take it back|made it up|went too far|spoke in anger|just kidding|only joking)\b/i.test(text)) return;
  if (tone && ["threat","boast","insult","fear","weary","spies","praise","sarcasm"].includes(tone))
    return {tone,turn,text};
  if (tone || /\b(sorry|apologi[sz]e|take it back|forget it|kidding|joking|truce|surrender)\b/i.test(text)) return;
  return prior;
}

const voice={
  scout:{attack:["What gap did you see at SITE?","While I’m watching SITE, where should I be looking?","You knew I’d look at SITE."],
    reinforce:["Is SITE where you expect me?","Was I meant to see those troops heading to SITE?","Who’s watching the road behind SITE?"]},
  guardian:{attack:["Would you have led the charge at SITE yourself?","What did you tell them before they marched on SITE?","Was SITE worth the risk to them?"],
    reinforce:["I’d have sent help to SITE too.","Someone at SITE will sleep easier.","I’m glad you remembered the people at SITE."]},
  trader:{attack:["What’s SITE worth to you?","Show me the arithmetic that made SITE worth it.","How much more would you risk for SITE?"],
    reinforce:["That’s expensive insurance for SITE.","What’s so precious at SITE?","Why spend good troops on SITE?"]},
  raider:{attack:["That charge at SITE got my attention.","You’ve got nerve charging SITE.","I came for a fight like that one at SITE."],
    reinforce:["Expecting company at SITE?","I’d rather face those troops than watch them dig in at SITE.","Are you daring me to try SITE?"]},
};
const echoes:Record<string,Record<OpponentProfile["archetype"],string>>={
  boast:{scout:"So sure of yourself.",guardian:"Your men had better share that confidence.",trader:"I’d hate to bet against you.",raider:"Full of yourself, aren’t you?"},
  insult:{scout:"I nearly let that jab distract me.",guardian:"Call me what you like.",trader:"You got that jab in for free.",raider:"That one stung."},
  threat:{scout:"I wondered when you’d act.",guardian:"I heard your warning.",trader:"Time to price that threat.",raider:"I was hoping you meant it."},
  spies:{scout:"About those spies of yours…",guardian:"You mentioned spies.",trader:"I hope your spies earn their pay.",raider:"Spies, eh?"},
  fear:{scout:"You hid your nerves well.",guardian:"That took courage.",trader:"You know the risk.",raider:"Scared and still marching."},
  weary:{scout:"I thought you were spent.",guardian:"You sound worn out.",trader:"You’re running on fumes.",raider:"Still got some fight left."},
  praise:{scout:"I liked the compliment.",guardian:"That was kind of you.",trader:"I do enjoy flattery.",raider:"I’ll take the compliment."},
  sarcasm:{scout:"I caught the joke.",guardian:"You’ve had your laugh.",trader:"That wit could earn you a living.",raider:"Still laughing?"},
};

export async function marchDialogue(profile:OpponentProfile,mood:RubyCognition,letter:MarchLetter,
  kind:"attack"|"reinforce",place:string,prior:string[],broken:number,honored:number) {
  const opening=echoes[letter.tone]?.[profile.archetype];
  if (!opening || !place || place.length>42) return;
  const memory=broken ? ["I haven’t forgotten your broken word."] : honored ? ["You kept your word before."] : [];
  const starts=[opening,...memory].filter(a=>!prior.some(p=>p.includes(a))).map(a=>a+" ");
  starts.push("");
  const ends=voice[profile.archetype][kind].filter(b=>!prior.some(p=>p.includes(b.replace("SITE",()=>place))));
  if (!ends.length) return;
  const line=await composeCourtReply(profile,letter.text,prior.map(text=>({from:"ruby",text})),mood,
    starts[0]+ends[0],"They "+(kind==="attack"?"attacked":"reinforced")+" SITE. Tone: "+letter.tone+".","march");
  if (line?.match(/\bSITE\b/g)?.length!==1) return;
  const spoken=line.replace("SITE",()=>place);
  if (!prior.includes(spoken)) return spoken;
}
