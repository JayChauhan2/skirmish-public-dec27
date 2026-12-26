import { activeDeals } from "../server/diplomacy-engine";
import type { DiplomacyState } from "../server/diplomacy-types";
import { rivalVoice, type OpponentProfile } from "../server/rival-profiles";
import { letterWords, rulerName } from "../server/letter-words.js";
import { captureSwing } from "../server/stronghold-roles";

// Checked on Blue's turn. Even taking a stronghold on every reply must fall short.
export function rivalCanConcede(lead: number, sharedTurns: number, castles=0) {
  return sharedTurns > 1 && lead > captureSwing(Math.floor(sharedTurns / 2),castles);
}

export function troopCount(count: number) {
  return `${count} ${count === 1 ? "troop" : "troops"}`;
}

export function battleLosses(rival: string, yours: number, theirs: number, past = false) {
  const verb = past ? "lost" : "loses";
  if (!yours && !theirs) return past ? "" : "You lose no troops.";
  if (yours === theirs) return `Each side ${verb} ${troopCount(yours)}.`;
  const player = yours ? `You ${past ? "lost" : "lose"} ${troopCount(yours)}` : "";
  const opponent = theirs ? `${rival} ${verb} ${troopCount(theirs)}` : "";
  return [player, opponent].filter(Boolean).join(" and ") + ".";
}

export function battleReport(site: string, rival: string, playerAttacked: boolean, captured: boolean,
  survivors: number, attackersLost: number, defendersLost: number, bridge = false) {
  const winner = playerAttacked === captured ? "You" : rival;
  if (!captured && !survivors && bridge && attackersLost) {
    const loss = battleLosses(rival, playerAttacked ? attackersLost : defendersLost,
      playerAttacked ? defendersLost : attackersLost, true);
    return `The bridge blocked one hit. ${winner} kept ${site}. ${loss}`;
  }
  const result = survivors
    ? `${winner} ${captured ? "captured" : "held"} ${site} with ${troopCount(survivors)}.`
    : `${winner} still ${winner === "You" ? "control" : "controls"} ${site}, but it’s undefended.`;
  const losses = playerAttacked ? battleLosses(rival, attackersLost, defendersLost, true)
    : battleLosses(rival, defendersLost, attackersLost, true);
  return [result, losses].filter(Boolean).join(" ");
}

// A capture adds the site's value to one score and removes it from the other.
// A capture adds its value to Blue and removes it from the opponent.
// Each remaining stronghold can swing the score by four.
export function requiredCapture(gap: number, turns: number, castles=0) {
  const later = Math.ceil(turns / 2) - 1;
  return Math.max(0, Math.ceil((gap - captureSwing(Math.max(0,later),castles)) / 2));
}

export function comebackAdvice(gap: number, turns: number, castles=0) {
  if (gap <= 0 || turns < 3 || turns > 5) return;
  const required = requiredCapture(gap, turns, castles);
  if (castles && gap > captureSwing(Math.ceil(turns/2),castles)) return "Even the biggest captures won’t close the gap.";
  if (castles && required===3) return "Only a castle capture keeps you in the game this turn.";
  if (castles && required===2) return "You need a stronghold or castle this turn.";
  if (castles && !required && gap>=5) return "Taking a castle cuts the gap by 6 points.";
  if (required > 2) return "Even taking a stronghold every move won’t close the gap.";
  if (required) return required === 2
    ? "You need a stronghold this turn to stay in the game."
    : "You need a capture this turn to stay in the game.";
  if (gap === 4) return "Taking two regular sites or one stronghold ties the score.";
  if (gap > 2) return "Take a stronghold to cut the gap by 4 points.";
  return "Take a regular site to tie or a stronghold to lead.";
}

export function finalMoveAdvice(gap: number, capture?: { name: string; points: number }) {
  if (gap < 0) return "You lead. Choose End turn to win.";
  if (capture?.points) {
    const swing = 2 * capture.points;
    if (swing >= gap) return `Take ${capture.name} to ${swing === gap ? "force overtime" : "win"}.`;
    return "This capture still leaves you behind.";
  }
  if (!gap) return "Your opponent moves first in overtime. The first capture wins.";
  return "Your pikemen can’t take a site right now. Archers can’t capture sites.";
}

export function convoyReply(profile:OpponentProfile, site:string, kept:boolean) {
  const lines = {
    scout: kept ? `So that's why you chose ${site}. I'll watch that road.` : `You chose ${site}. Did you count my flags before you sent the cart?`,
    guardian: kept ? `The watch at ${site} can sleep in shifts now. You did well by them.` : `My watch at ${site} needed relief. I doubt you meant to send it.`,
    trader: kept ? `You got reinforcements at ${site} without paying me a coin. I hate a good bargain when it's yours.` : `You arranged the delivery to ${site}, and I collected. My kind of trade.`,
    raider: kept ? `You got them through to ${site}. Let's see what they can do.` : `I should let you pick all my roads. Look who marched into ${site} for me.`,
  };
  return lines[profile.archetype];
}

export function convoyOffer(donor: string, rival: string, site: string, held: boolean, vulnerable = false) {
  const condition = held ? `Hold ${site} until your next turn or ${rival} could get them.`
    : vulnerable ? `You need to take ${site}. ${rival} could take it back and get them.`
    : `Take ${site} and hold it until your next turn or ${rival} could get them.`;
  return `${donor} offers up to 3 pikemen. ${condition}`;
}

// Explain the same modifiers used in the order preview and the settled fight.
export function defenseNote(bridge: boolean, archers: boolean) {
  return [bridge && "The bridge adds one defensive hit.", archers && "Archers deal extra damage to pikemen."].filter(Boolean).join(" ");
}

export function scoreDetail(points: number, sites: number) {
  const bonus = points - sites;
  return `${sites} site${sites === 1 ? "" : "s"} + ${bonus} bonus = ${points}`;
}

export function marchQuestion(raw: string) {
  const text = letterWords(raw, true);
  if (/^what (?:happens )?if i attack anyway$/.test(text)) return;
  const query = text.replace(/^if i (.+?) (?:will i (?:win|lose|be safe)|what happens|is that safe|can i win)$/, "what if i $1")
    .replace(/^(what if i|suppose i) (moved|sent|attacked|marched|took|captured)\b/, (_, prefix, verb:string) =>
      prefix + " " + ({moved:"move",sent:"send",attacked:"attack",marched:"march",took:"take",captured:"capture"} as Record<string,string>)[verb]);
  const order = /^(?:is it safe to|what if i|what happens if i|should i|could i|can i|would it work to|suppose i|what would happen if i) ((?:send|move|march|attack|push|take|capture)\b.+)$/.exec(query)?.[1]
    ?? (/\?+\s*$/.test(raw) && /^(?:send|move|march|attack|push|take|capture)\b.+\b(?:to|from|with)\b/.test(text) ? text : undefined);
  // Put a target-first question in the order reader’s unambiguous source-first form.
  return order?.replace(/^(?:attack|take|capture) ((?:(?:home|outpost) )?[a-z]\d*|palace) from ((?:(?:home|outpost) )?[a-z]\d*|castle) with (\d+|one|two|three|four|five|six|seven|eight|nine)(?: pikemen| troops)?$/, "send $3 from $2 to $1");
}

export function fieldQuestion(raw: string) {
  const text = letterWords(raw);
  if (/^(?:but )?whose turn(?: is it)?$/.test(text)) return "turn";
  if (/^(?:is your (?:castle|palace|keep) (?:safe|exposed|in danger|vulnerable)|(?:can|could) i (?:even )?(?:take|hit|attack|reach|capture) your (?:castle|palace|keep))$/.test(text)) return "palace";
  if (/\bmy castle\b/.test(text) && /^(?:(?:can|could|will|would) you (?:even )?(?:take|hit|attack|reach|capture)|is my castle (?:safe|exposed|in danger)|you said my castle was exposed)/.test(text)) return "castle";
  if (/^(?:why |how )?(?:should|could|can|would) i trust you after (?:that|this|what happened)$/.test(text)) return "faith";
  if (/\b(?:how (?:do|can) i (?:turn (?:this|it) around|come back|catch up)|can i still win|where should i reinforce|where (?:can i|i can) (?:hit|attack|strike))\b/.test(text)) return "advice";
  if (/^(?:i (?:need|want)|gimme|give me|how (?:do|can) i (?:get|make|train)) (?:more |some )?(?:archers?|pikem[ae]n|troops?)$/.test(text)) return "training";
  if (/^(?:is it too late for me|if you were me|whats (?:the |my )?(?:play|move|plan)(?: here)?|(?:(?:do )?(?:you|u) think )?(?:im|i am|am i) (?:cooked|getting smoked|getting crushed)|where (?:to|next))$/.test(text)) return "advice";
  if (/^(?:what (?:are you |you )?(?:going to|gonna) do next|where (?:will|might|can) you attack(?: next)?|which sites are in danger|what(?:s| is) (?:at risk|vulnerable)|am i safe)$/.test(text)) return "danger";
  if (/^(?:why (?:should|would|can) i |can i |how can i |i dont |what if i dont )?(?:believe|trust) you(?: again)?$/.test(text)) return "faith";
  if (/^(?:can we talk (?:this|it) (?:out|over)|i (?:aint|am not|wont|refuse to) (?:giving|give|pay|paying) .+|im not (?:giving|paying) .+)$/.test(text)) return "terms";
  // Let the treaty engine review explicit offers, even in a running advice thread.
  if (/^truce\b/i.test(raw.trim())) return;
  if (/^(?:(?:how )?(?:about|bout) we |(?:can|could|should|shall) we |lets |wanna |we )?(?:chill|stop fighting|hold off|call (?:it even|a truce)|make peace|truce|cease ?fire)(?: for (?:like )?(?:a|one|two|three|\d+) (?:round|turn)s?)?$/.test(text)) return "peace";
  if (/^(?:send|move|attack|march|offer|accept|reject|i will|i promise)\b/.test(text)) return;
  if (/^(?:how (?:can|do) i (?:catch up|come back|turn this around)|where (?:do i go|should i attack)(?: next)?|what (?:would you do|should i (?:try|play|attack))|any advice|help me (?:out|win)|im (?:stuck|losing|getting (?:wrecked|destroyed|cooked))|i have no (?:clue|idea)(?: what to do)?|give me (?:a hint|advice)|what now)[ ]*(?:bro|pls|please)?$/.test(text)) return "advice";
  if (/^(?:what (?:did (?:u|you|she|he) (?:do|play)|just happened)|how did (?:you|u|he|she) (?:do that|take it back)|why did (?:you|u) do that|what was that|what was (?:his|ur) (?:last )?move)$/.test(text)) return "rival";
  if (/^(?:why (?:didnt|did not) (?:i|that) (?:win|work|capture it)|where (?:are|did) my (?:pikes?|pikem[ae]n|guys|men|troops?)(?: go)?|what happened to my (?:guys|troops|attack|pikemen))$/.test(text)) return "march";
  if (/^(?:help(?: me)?|any tips|what (?:now|next)|what (?:should|can|do) i do(?: next)?|i (?:need help|am lost|dont (?:get it|understand))|im (?:lost|confused)|best move)(?: pls| please)?$/.test(text)) return "advice";
  const named = /^what did (.+?) (?:just )?do\b/.exec(text)?.[1];
  if (named && rulerName(named)) return "rival";
  if (/^(?:what did (?:you|she|u|they) (?:just )?do|what was (?:your|her|their) (?:last )?move|what just happened|your last move|how did .* (?:back|again))\b/.test(text)) return "rival";
  if (/^(?:why|what|how|where|i (?:sent|moved|attacked)|my)\b/.test(text) &&
      /\b(?:zero|0|vanish\w*|disappear\w*|my (?:last )?(?:attack|move|march)|my (?:pike\w*|troops?|men) go|3 (?:vs|against|v) 2)\b/.test(text)) return "march";
  if (/\b(?:offer|pay|give|trade|tribute|pledge)\b/.test(text)) return;
  if (/\b(?:winning|ahead|behind|losing|score)\b/.test(text) &&
      /\b(?:catch up|come back|take the lead|what should i do|what do i do)\b/.test(text)) return "advice";
  if (/^(?:score|points|wh\w+|how|explain|im|i|does|can|who|\d+ (?:to )?\d+)\b/.test(text) &&
      /\b(?:scor\w*|points?|pts|winning|losing|ahead|behind|\d+ (?:to )?\d+)\b/.test(text)) return "score";
  if (/^(?:why|how|when|what|where|which|are|my|next|spawn\w*|recruit\w*)\b/.test(text) &&
      /\b(?:spaw\w*|spown\w*|recruit\w*|train\w*|produc\w*|next (?:troops?|pikem[ae]n|archers?)|more (?:troops?|pikem[ae]n|archers?))\b/.test(text)) return "training";
  if (/^(?:(?:can|could|would) (?:you|u) |please )?(?:leave (?:my |the )?(?:home|outpost|castle)(?: [a-z]\d*)? alone|(?:dont|do not|stop) (?:attack|attacking|hit|hitting) (?:my |the )?(?:home|outpost|castle)(?: [a-z]\d*)?)(?: please| pls)?$/.test(text)) return "protect";
  if (/^(?:what (?:do (?:you|u) want(?: from me)?|(?:are you|r u) (?:doing|planning))|how (?:can|do) (?:i|we) (?:get protection|negotiate|talk|make a deal))$/.test(text)) return "terms";
  if (/^(?:(?:can|could|shall) we |lets |i want (?:a )?)?(?:stop fighting|make peace|cease ?fire|truse|peace|team up|be allies|be friends)(?: for (?:a|one|two|three|\d+) (?:round|turn)s?)?$/.test(text)) return "peace";
}

export function courtAlert(border: boolean, convoy: boolean, threatened: string | false | undefined, price?: number) {
  if (border) return "A border offer awaits your reply.";
  if (convoy) return "Up to 3 pikemen are available. Review the route.";
  if (threatened && price) return threatened + " is at risk. Offer " + price + (price === 1 ? " pikeman" : " pikemen") + " for protection?";
}

export type CourtSituation = {
  turn: number;
  remaining: number;
  overtime: boolean;
  gap: number;
  previousGap?: number;
  diplomacy: DiplomacyState;
  border?: string;
  convoy?: string;
  castle: boolean;
  pressure?: string;
  threatened?: string;
  price?: number;
  canPropose: boolean;
};

export type CourtNotice = {
  id: string;
  turn: number;
  kind: "border" | "convoy" | "castle" | "final" | "breach" | "expiry" | "protection" | "comeback" | "lead" | "pressure";
  line: string;
  question?: string;
  subject?: string;
  gap?: number;
  truce?: boolean;
};

// Only classify events here. Reviewing a notice never runs a command or sends terms.
export function courtPrompt(profile: OpponentProfile, scene: CourtSituation): CourtNotice | undefined {
  const {turn, remaining, gap, previousGap, diplomacy, overtime, border, convoy, pressure} = scene;
  if (turn < 1 || remaining <= 0) return;
  const voice = rivalVoice(profile);
  const prompt = (kind: CourtNotice["kind"], line: string, question?: string, event = String(turn)): CourtNotice =>
    ({id: [profile.id, kind, event].join("/"), turn, kind, line, question, gap, truce,
      subject:kind==="protection"?scene.threatened:kind==="pressure"?pressure:border});
  const advice = "What should I do next?";
  const danger = "Which sites are in danger?";
  const active = activeDeals(diplomacy);
  const truce = active.some(d => d.clauses.some(c => c.kind === "ceasefire"));
  if (remaining === 1) return prompt("final", overtime ? "Last chance in overtime. A capture wins." :
    (gap === 0 ? "We’re tied. " : gap > 0 ? "I lead by " + gap + ". " : "You lead by " + -gap + ". ") + voice.lastCall, advice);
  // The border sheet replaces the normal menu. Keep its decision reachable.
  if (border && !truce) return prompt("border", "I’ll spare " + border + " in a border deal. Read it before moving.", undefined, turn + "/" + border);
  if (!truce && scene.castle) return prompt("castle", voice.castleWarning, "Can you take my castle?");
  if (convoy) return prompt("convoy", convoy, undefined, turn + "/" + convoy);
  const breach = diplomacy.history.findLast(e => e.type === "breached" && e.turn === diplomacy.turn - 1);
  if (breach) return prompt("breach", voice.breach, "How can I make this right?", breach.turn + "/" + (breach.dealId ?? "pledge"));
  const ending = active.find(d => d.expiry?.endsAfterTurn === diplomacy.turn && d.proposedOnTurn < diplomacy.turn &&
    d.clauses.some(c => c.kind === (truce ? "ceasefire" : "spare")));
  if (ending) return prompt("expiry", (truce ? "Our truce" : "Our protection deal") +
    " ends after this round. " + voice.expiry, advice, ending.id);
  if (truce) return;
  if (!overtime && previousGap !== undefined) {
    if (scene.canPropose && remaining >= 7 && gap >= 4 && previousGap < 4)
      return prompt("comeback", "I lead by " + gap + ". " + voice.regroup, "Can we make peace?");
    if (gap !== previousGap && Math.sign(gap) !== Math.sign(previousGap)) {
      const lead = gap === 0 ? "We’re level again." : gap > 0 ? "I’ve pulled ahead by " + gap + "." : "You’ve pulled ahead by " + -gap + ".";
      return prompt("lead", lead + " " + voice.pressure, gap > 0 ? "How do I catch up?" : advice);
    }
  }
  const offer = !overtime && scene.canPropose && courtAlert(false, false, scene.threatened, scene.price);
  if (offer) return prompt("protection", offer, undefined, turn + "/" + scene.threatened);
  if (pressure) return prompt("pressure", pressure + " is exposed. " + voice.pressure, danger, turn + "/" + pressure);
}

// Dismiss only this occurrence. Space routine nudges out even when the target changes.
export function showCourtPrompt(next: CourtNotice, last?: CourtNotice, dismissed: readonly string[] = []) {
  if (dismissed.includes(next.id)) return false;
  if (!last || last.id === next.id) return true;
  if (next.kind === "castle" && last.kind !== "castle") return true;
  if (["border","convoy","final","breach","expiry"].includes(next.kind)) return true;
  return next.turn > last.turn + 1;
}

type FieldTopic = NonNullable<ReturnType<typeof fieldQuestion>> | "surrender";
export type FieldThread = { topic: FieldTopic; turn: number; option: number; site?: string; duration?: number; bid?: number };

// Elliptical questions are read-only and expire at the next order.
export function fieldExchange(text: string, turn: number, previous?: FieldThread): (FieldThread & {detail:"ask"|"price"|"why"|"other"}) | undefined {
  const prior = previous?.turn === turn ? previous : undefined;
  const short = letterWords(text, true).replace(/^(?:(?:but|then|and|nah) )+/,"")
    .replace(/^(would|could|can) u /,"$1 you ").replace(/^(?:no |actually )?i (?:meant|mean) /,"");
  const site = /\b(?:outpost|home) [a-z]\d*\b/.exec(short)?.[0] ??
    /\b(?:leave|protect|spare) ([a-z]\d*)(?: alone|$)/.exec(short)?.[1];
  const period = /\b(one|two|three|\d+) (?:round|turn)s?\b/.exec(short)?.[1];
  const duration = period ? Number(period.replace("one","1").replace("two","2").replace("three","3")) : undefined;
  if (prior?.site) {
    const bid = /^(?:would you take|will you take|can you do|what about|how a?bout|i (?:only have|can only spare|can spare)) (one|two|three|four|five|six|seven|eight|nine|\d{1,2})(?: pikem[ae]n| troops?| pikes?| guys)?(?: for (?:one|two|three|\d+) (?:turn|round)s?)?(?: instead)?$/.exec(short)?.[1];
    if (bid) return {...prior, duration:duration ?? prior.duration, bid: /^\d/.test(bid) ? Number(bid) : ["zero","one","two","three","four","five","six","seven","eight","nine"].indexOf(bid), detail:"price" as const};
    if (/^(?:cheapest|whats the least you(?:ll)? take|best price|i cant afford (?:it|that)|can you do better|can you go lower|too steep|thats steep|lower your price)$/.test(short))
      return {...prior, duration:1, bid:undefined, detail:"price" as const};
  }
  const correction = prior?.site && /^(?:(?:what|how) (?:about|bout) )?([a-z]\d*)(?: instead)?$/.exec(short);
  if (prior?.site && correction)
    return {...prior, bid:undefined, site:prior.site.split(" ")[0]+" "+correction[1], detail:"price" as const};
  if (/^(?:(?:i|we) (?:surrender|give up)\s*\?|surrender\?)/i.test(text.trim()) ||
      /^(?:what if|if|why would|would|could|what happens|what would happen|how much|does|should|can|is it safe to|do i lose|will i lose)\b.*\bsurrender(?:ing)?\b/.test(short) && !/\byou\b/.test(short))
    return {topic:"surrender" as const,turn,option:0,detail:"ask" as const};
  if (site && /^(?:would you|could you|how much|how many|what if|what would|can you|what price|whats the price|what does|what is|what will|whats it)\b/.test(short)
    && /\b(?:spare|protect|protection|leave)\b/.test(short) && /\b(?:costs?|price|if|for|pay|how much|how many)\b/.test(short))
    return { topic:"protect" as const, site, duration:duration ?? 1, turn, option:0, detail:"price" as const };
  if (prior?.site && /^(?:(?:how|what) (?:about|bout) |instead |for )?(?:(?:outpost|home) [a-z]\d*|(?:one|two|three|\d+) (?:turn|round)s?)(?: instead)?$/.test(short))
    return {...prior, bid:undefined, site:site ?? prior.site, duration:duration ?? prior.duration, detail:"price" as const};
  const more = /^(?:why|why that one|why so much|why that much|whats in it for you|what do you get out of it|why should i pay that|why that price|why would i do that|why should i do that|why would you want that|why is that|why that site|why tho|why though|why there|why not|explain yourself|go on|what do you mean|how come|explain|explain that|what if i do|what would that cost|whats the risk|is that safe|how|how so|huh|really|tell me more|i dont get it)$/.test(short);
  const other = /^(?:nah|no|another|another one|another option|what else|anything else|something else|other options|a safer one|too risky|thats risky|thats too risky|safer|no thanks|got anything better|what about a different one)$/.test(short);
  const price = /^(?:how much|what price|whats your price|how many|what would it cost|too expensive|thats too expensive|too much|cheaper|thats too much|what do i pay)$/.test(short);
  if (prior && (prior.topic === "terms" || prior.topic === "protect") && price) return { ...prior, detail: "price" as const };
  if (prior && (more || (other && (prior.topic === "advice" || prior.topic === "danger" || prior.topic === "terms")))) return { ...prior, option: prior.option + Number(other), detail: other ? "other" as const : "why" as const };
  const topic = fieldQuestion(text);
  if (topic) return { topic, turn, option: 0, detail: "ask" as const };
}

export function fieldPrompts(topic: FieldTopic) {
  const questions = {
    palace: ["Where can I attack?"], turn: ["What should I do next?"], castle: ["Which sites are in danger?", "What should I do next?"],
    surrender: ["What should I do next?", "Can we make peace?"], danger: ["What should I do next?", "What did you just do?"], faith: ["What do you want?", "Can we make peace?"],
    advice: ["Why that one?", "What else?"], score: ["How do I catch up?", "Which sites are in danger?"],
    training: ["Which sites are in danger?", "What should I do next?"], rival: ["Why?", "Which sites are in danger?"],
    march: ["What did you just do?", "What should I do next?"], peace: ["What do you want?", "Can I trust you?"],
    terms: ["How much?", "Which sites are in danger?"], protect: ["How much?", "Can I trust you?"],
  };
  return questions[topic].map(message => ({label:message, message}));
}
