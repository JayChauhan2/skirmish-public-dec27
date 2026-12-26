import type { OpponentProfile } from "../server/rival-profiles";
import type { ChatLine } from "../server/ruby-mind";

import { letterWords } from "../server/letter-words";

// Negation governs the act of yielding. Check the remaining address independently.
export function defiance(raw:string) {
  if (/[?"“”]/.test(raw)) return;
  const line=letterWords(raw).replace(/^(?:no|nah) /,"");
  const rest=line.replace(/\b(?:(?:i|we) (?:will never|wont|will not|would never|wouldnt|refuse to|never|am not going to|are not going to)|(?:ill|well) never|im not(?: going to)?|never) (?:surrender(?:ing)?|yield(?:ing)?|give up|giving up|bow(?: down)?|kneel|back down|capitulate)(?: to you)?\b/,"").trim().replace(/ +/g," ");
  if (line===rest) return;
  if (!rest) return "personal";
  if (/^(?:(?:you|youre|you are|your|a|an|absolute|total|stupid|fucking|damn|little|pathetic) )*(?:idiot|idit|moron|dumb ?ass|fool|clown|coward|retard(?:ed)?|loser|asshole|bastard|stupid|dumb|pathetic)$/.test(rest)) return "insult";
}

const words=(s:string)=>s.toLowerCase().replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
export function challenge(raw:string) {
  const line=words(raw);
  if (/^(?:why (?:are you|r u)|how (?:are you|can you be)|are you|r u) (?:so |such |really |a |an |that |this |fucking )*(?:idiot|idit|moron|stupid|dumb|dense|pathetic|useless|clown)\b/.test(line)) return "insult";
  if (/\b(?:said|says?|told|called|heard|wrote|quoted?|if|unless|sorry|kidding|joking|not|wont|wouldnt|never|might|hope|think|spies|spy|feel|imagine|pretend|quoting|asks?|wonder|rumou?r|truce|peace|terms|deal|surrender|pay|troops?|march|offer|accept|reject|protect)\b/.test(line) || raw.includes("?")) return;
  if (/\b(?:your|ur) (?:\w+ ){1,3}(?:(?:does|did) (?:all )?(?:your|the) thinking for (?:you|u)|has more (?:sense|brains|wit) than (?:you|u))\b/.test(line)) return "insult";
  if (/\b(?:(?:youre|ur|you are|u r|you|u) (?:going to|gonna|gon|bout to|about to|will|ll) |youll )(?:really |so |fucking |absolutely )*(?:lose|regret|fall|be sorry|get (?:wrecked|crushed|destroyed))\b|\b(?:you|u) (?:dont stand a chance|cant win|have already lost)\b|\b(?:youre|ur|you are|u r) (?:so |already )*(?:cooked|toast|finished|doomed)\b|\b(?:ill|i will|im gonna|im going to) (?:crush|beat|destroy|bury|humiliate|wreck|steamroll|flatten|fold|demolish) (?:you|u)\b/.test(line)) return "threat";
  if (/\b(?:youre|ur|you are|u r|you|u) (?:(?:such|a|an|so|really|total|absolute|f+u+c?k\w*|damn) )*(?:dumb ?ass|idiot|moron|stupid|pathetic|loser|clown|trash|retard|joke|useless)\b/.test(line)) return "insult";
}

export function afterChallenge(history:ChatLine[]) {
  const previous=history.findLast(m=>m.from==="player");
  return previous && (previous.tone ?? challenge(previous.text))==="threat";
}

export function challengeLines(tone:"threat"|"insult",profile:OpponentProfile,history:ChatLine[]) {
  const afterThreat=afterChallenge(history);
  const key=profile.archetype;
  const lines=tone==="threat" ? {
    scout:["I’d regret staying home. I want to see how you mean to beat me.","I’ll keep that prediction. Imagine having to ask me for terms after that."],
    guardian:["If I lose, I’ll regret every life it costs. Will you?","I could lose here. I still owe my people a fight."],
    trader:["Put a price on that prediction. How much of your kingdom would you wager?","I’ve heard shorter victory speeches from men who’d actually won."],
    raider:["Regret it? I came all this way for a good fight.","Save some breath. I want to hear you say it across the field."],
  }[key] : {
    scout:["Call me that again when you’ve earned a victory over me.","Do you talk to your captains like that when they disagree with you?"],
    guardian:["My soldiers have called me worse. They had the decency to tell me why.","I’ll spare my council the pleasure of reading that one."],
    trader:["All that fine ink and this is what you buy with it?","I’d ask for my money back if I’d paid a scribe for that."],
    raider:["Ha! Come closer and say it again.","There’s the temper I wanted to see."],
  }[key];
  const retort=profile.dialogue?.[tone==="insult"?"cut":"challenge"];
  if(retort) lines.unshift(retort);
  if (tone==="insult" && afterThreat) {
    lines.unshift({
      scout:"You had a whole speech ready for my defeat. Is that all you’ve got for me while I’m still here?",
      guardian:"You were certain I’d lose. You sound less certain now.",
      trader:"I’d sooner hear the odds on that victory you promised.",
      raider:"Where’s that beating you promised me?",
    }[key]);
    lines.unshift({
    scout:"I liked the part where you told me how badly I’d lose. You sounded so sure of yourself then.",
    guardian:"A moment ago you were certain of victory. Why are you already angry?",
    trader:"First you promise me defeat. Now you’re haggling over whether I’m an idiot.",
    raider:"You promised me a beating. Is this it?",
    }[key]);
  }
  const fresh=lines.filter(line=>!history.slice(-12).some(m=>m.from==="ruby" && m.text.includes(line)));
  return fresh.length ? fresh : lines.filter(line=>line!==history.at(-1)?.text);
}
