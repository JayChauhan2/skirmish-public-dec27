import { letterWords } from "../server/letter-words";
import { challenge,defiance } from "./courtChallenge";
import { battleClaims } from "../server/speech-topic";

// Keep rule questions exact. A separate taunt can accompany a real question.
export function offerSpeech(raw:string) {
  if (defiance(raw)) return {text:raw};
  const words=letterWords(raw);
  // A decision word alone belongs to the sheet. "No wonder" or "yes, I lied" are speech.
  if (/^(?:yes|no|ok|okay|sure|agreed|confirm|yeah|yep|nah)(?: (?:please|thanks|thank you|no|yes|but|wait|not yet|actually|maybe|i guess|i agree|i accept))*$/.test(words)) return;
  // Losing a battle and risking a payment are different questions.
  const stakes=/\b(?:lose|lost)\b/.test(words) && !/\b(?:you|u|youve|your army) (?:already |just |have |will |gonna |are going to )*(?:lost|lose)\b/.test(words);
  const factual=stakes || /\b(?:accept|agree|agreed|reject|refuse|withdraw|decline|surrender|deal|confirm|sign|terms|price|pay|cost|free|pikemen|hostages?|troops?|rounds?|turns?|truce|protect|offer|attack|reinforce|peace|spare|longer|shorter|extend|another|instead|duration|expires?|lasts?|break|collateral|return|allowed|outpost|site|catch|what if|how much|how long|what about|make it|one more|one less|never mind|nevermind|scratch that|forget it)\b|^\d+$/.test(words) || /^(?:why|why not|whats in it for you|what do you get|how come|motive)$/.test(words);
  if (!factual && !/^(?:one|two|three|four|five|yeah|yep|nah|i guess so)$/.test(words)) return {text:raw};
  if (/\b(?:said|heard|called|quoted|told|unless)\b/.test(words) || /^(?:if|what if) /.test(words)) return;
  const parts=raw.split(/[,.!?;]+|\s+(?=how (?:much|long|many)\b|what if\b|you (?:idiot|moron|fool)\b)/i).map(s=>s.trim()).filter(Boolean);
  const terms=parts.filter(p=>/^(?:how (?:much|long|many)|what (?:does|will|can|is)|when (?:will|does)|can (?:i|we)|do (?:i|we))\b/i.test(p));
  const stance=parts.filter(p=>!terms.includes(p)).join(", ");
  if(terms.length && defiance(stance)) return {text:stance,question:terms.join(" ")};
  const jab=parts.find(part=>challenge(part) || (!/\b(?:not|never|sorry|if)\b/i.test(part) && battleClaims(part).has("insult")));
  if (jab && parts.length>1) return {text:jab,question:parts.filter(p=>p!==jab).join(" ")};
  if (challenge(raw)) return {text:raw};
}
