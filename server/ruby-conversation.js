import { playerTurnsRemaining, PLAYER_TURNS } from "./battle-clock.js";
import { forecastPlayer, readFollowThrough, readMarchEvents } from "./player-trajectory.js";
import { readRubyCognition } from "./ruby-cognition.js";
import { readMind } from "./ruby-mind.js";
import { looksLikeSpeech, normalizeMessage } from "./ruby-gate.js";
import { opponentProfile, rivalVoice } from "./rival-profiles.js";
// Talking to Ruby when there is no model to talk through.
//
// Everything that made the game answerable in plain English needs a model call,
// which means with no key it fell straight back to "I hear you. Speak plainly
// when you seek a ruling." — the exact shrug that made the game feel like a
// parser. The rule in this repo is that the whole game plays without a key, and
// conversation is now part of the game.
//
// This is not an imitation of the model. It does two narrow things well: it
// answers questions about the rules of the war from the rules and the live
// board, and it says something in character to anything else. Both cost nothing
// and move nothing.
//
// Everything here is a pure function of the message, the board, her cognition
// and the turn. No wall clock and no randomness, because `tests/replay.test.ts`
// asserts a scripted match replays byte-identically, and a queen who answers
// differently on a replay breaks it.
/**
 * Words that mean the player was reaching for terms.
 *
 * A half-built offer is not small talk, and answering "you drive a hard
 * bargain" to a tribute the player fumbled would lose them the deal while
 * sounding like it had been understood. Anything in here keeps the existing
 * behaviour, which names what is missing.
 */
const dealWords = [
    "truce", "ceasefire", "peace", "tribute", "troops", "troop", "surrender", "yield",
    "deal", "terms", "offer", "trade", "swap", "exchange", "cede", "spare", "protect",
    "protection", "pay", "give", "hand", "take", "accept", "reject", "withdraw", "pact",
    // Overtures. "Let's make some kind of arrangement" is the opening of a
    // negotiation, and answering it with a shrug about the weather loses the
    // thread the player was trying to start.
    "arrangement", "bargain", "agreement", "agree", "negotiate", "negotiation",
    "understanding", "treaty", "alliance", "ally", "settle", "settlement", "compromise",
];
export const soundsLikeTerms = (text) => {
    const words = text.toLowerCase().match(/[a-z']+/g) ?? [];
    return words.some(word => dealWords.includes(word));
};
// Commands and half-built terms need the interpreter. Everything else is talk.
// The previous version tried to recognize a few approved kinds of small talk.
// That made "yo" and "what bro" look less human than a threat with exactly the
// right words. A player gets to speak freely; only clear attempts to alter the
// field leave this route.
const clearBoardCommand = /^\s*(?:(?:i|we)\s+(?:will\s+)?)?(?:attack|move|send|march|capture|defend|fortify|spawn|create|deploy|raise|summon|conjure|unleash|wake|awaken)\b/i;
// These are not everyday chat even when they avoid command verbs. They need the
// intent reader because they can be a creature order or a promise about ground.
const indirectConjuring = /\b(?:raise|summon|conjure|call (?:up|forth)|unleash|wake|awaken|bury|stand watch|safe from me|leave .+ alone|spare .+|protect .+)\b/i;
export const isLikelyConversation = (text) => {
    const message = text.trim();
    return !!message &&
        !soundsLikeTerms(message) &&
        !clearBoardCommand.test(message) &&
        !indirectConjuring.test(message) &&
        // A bare ? or ! is a normal conversational reaction. Other input still
        // has to resemble language, so keyboard mash does not buy model time.
        (/^[?!]+$/.test(message) || looksLikeSpeech(normalizeMessage(message)));
};
const questionOpeners = [
    "what", "whats", "how", "why", "when", "who", "where", "which", "can", "could",
    "do", "does", "did", "is", "are", "am", "will", "would", "should", "have", "has",
];
export const readsAsQuestion = (text) => {
    const trimmed = text.trim();
    if (trimmed.endsWith("?"))
        return true;
    const first = trimmed.toLowerCase().match(/[a-z']+/)?.[0];
    return !!first && questionOpeners.includes(first);
};
// "Can you fight?" is asking Ruby about herself. "How does fighting work?" is
// asking for the manual. Keyword matching erased that distinction and turned
// ordinary chat into a combat lecture.
export const asksForRules = (text) => {
    if (/^(?:can|could|would) (?:we|i|you) (?:please )?(?:have|get|make|call|agree (?:on|to)|accept|offer|declare) (?:a )?(?:truce|ceasefire|peace)(?: for (?:\d+|one|two|three|four|five) (?:turn|round)s?)?[?.!]*$/i.test(text.trim()))
        return false;
    return (/^(?:how (?:do|does|many|long)|what does|what happens|what if|can (?:i|we)|explain|tell me how)\b/i.test(text.trim()) ||
        /\b(?:rules?|mechanics?)\b/i.test(text));
};
/**
 * Whether the message is about this war at all.
 *
 * The difference between a question she should deflect and one she should
 * simply answer in character: "how many turns does this last" is about the war
 * and she has no answer for it, so saying so is honest. "Do you ever get bored
 * of this" is not about the war, and meeting it with "that is not one of the
 * terms" is a machine talking.
 */
export const mentionsTheWar = (text) => {
    const words = text.toLowerCase();
    return ["monument", "home", "station", "outpost", "castle", "troop", "turn", "attack",
        "defend", "garrison", "field", "map", "win", "lose", "match", "battle", "war",
        "truce", "deal", "terms", "kingdom", "banner", "capture"].some(term => words.includes(term));
};
/**
 * What the question is about, if it is about the war at all.
 *
 * Ordered by how specific the topic is: "how do I win" mentions winning and
 * possibly a monument, and the win condition is the better answer.
 */
export const rulesTopic = (text) => {
    const words = text.toLowerCase();
    const has = (...terms) => terms.some(term => words.includes(term));
    if (has("potion", "flask", "freeze", "rapid fire"))
        return "potions";
    if (has("archer", "pikeman", "pikemen", "arrow"))
        return "troop_roles";
    if (/\b(overtime|tie|tied|draw)\b/.test(words))
        return "overtime";
    if (has("how many turns") && !has("truce", "deal", "protect", "train", "freeze"))
        return "clock";
    if (has("win", "winning", "victory", "objective", "goal", "score", "points", "how do i beat", "end the"))
        return "winning";
    if (has("break", "broke", "betray", "backstab", "go back on"))
        return "breaking";
    if (has("truce", "ceasefire", "peace"))
        return "truce";
    if (has("home", "homes", "income", "produce", "production", "respawn"))
        return "home";
    if (has("station", "stations", "outpost", "outposts"))
        return "station";
    if (has("castle", "castles", "palace"))
        return "castle";
    if (has("attack", "attacking", "fight", "combat", "battle", "capture", "take a monument"))
        return "attacking";
    return undefined;
};
const count = (state, owner, kind) => (state.monuments ?? []).filter(monument => monument.owner === owner && (!kind || monument.kind === kind)).length;
/**
 * The rules as the manual states them, said in her voice and grounded in the
 * board in front of her.
 *
 * The numbers are read from the live field rather than written down here, so
 * this cannot drift into telling the player something that stopped being true.
 */
export const rulesAnswer = (topic, state) => {
    switch (topic) {
        case "clock":
            if (state.playerTurnsLeft == null)
                return `You get ${PLAYER_TURNS} turns. I move between yours.`;
            return `You have ${playerTurnsRemaining(state.playerTurnsLeft)} turn${playerTurnsRemaining(state.playerTurnsLeft) === 1 ? "" : "s"} left.`;
        case "potions":
            return "Fire removes defenders, Freeze blocks orders, Healing adds troops and Rapid Fire speeds up archers. Drag onto a highlighted site before moving.";
        case "troop_roles":
            return "Only pikemen move and capture sites, crossing rivers by bridge. Archers stay put and shoot across.";
        case "overtime":
            return "First to lead in 3 extra turns wins. Otherwise we draw.";
        case "winning":
            return `Finish with more points (castles score 3, strongholds 2) or take every site. You hold ${count(state, "player")} site${count(state, "player") === 1 ? "" : "s"}, I hold ${count(state, "ruby")}.`;
        case "home":
            return `Each home trains one troop at a time. You hold ${count(state, "player", "home")} and I hold ${count(state, "ruby", "home")}.`;
        case "station":
            return `Outposts hold troops but don’t train them. Move pikemen there to extend your reach.`;
        case "castle":
            return "Losing your Castle costs you 3 points and gives me 3. You can still win on score.";
        case "attacking":
            return "Tap a red site to preview an attack before spending a turn. Archers weaken defenders, pikemen capture sites.";
        case "truce":
            return "A truce stops attacks on both sides. You can still train troops and move them between your sites.";
        case "breaking":
            return `If you break a deal, I trust you less in later matches. You can’t fully earn that trust back.`;
    }
};
/**
 * Whether something she said about the board is flatly untrue.
 *
 * She is briefed to answer from the field in front of her, and nothing checked
 * that she had. A queen who tells the player they hold six homes when they hold
 * two is worse than one who refuses the question: the player acts on it.
 *
 * Deliberately narrow. It reads only claims of the form "you hold N" and "I have
 * N", which are unambiguous and checkable, and ignores every other number she
 * might use — "one troop at a time", "a monument held by five" — because a
 * validator that discards good answers costs more than the wrong one it catches.
 */
export const miscountsTheBoard = (reply, state) => {
    const claims = [...reply.matchAll(/\b(you|i)\s+(?:have|hold|holds)\s+(?:only\s+)?(\d{1,3})\b/gi)];
    if (!claims.length)
        return false;
    const yours = count(state, "player"), mine = count(state, "ruby");
    const homes = { you: count(state, "player", "home"), me: count(state, "ruby", "home") };
    return claims.some(claim => {
        const said = Number(claim[2]);
        // She may be counting the whole field or just the homes, and either is a
        // fair reading of "you hold four" — so a claim is wrong only when it matches
        // neither.
        const truths = /^you$/i.test(claim[1]) ? [yours, homes.you] : [mine, homes.me];
        return !truths.includes(said);
    });
};
// Facts the conversation itself already contains should never be guessed by a
// model. This is deliberately small: it answers the obvious memory questions
// from the transcript and leaves ordinary conversation to Ruby.
export const conversationRecall = (message, mind, state, playerEvents, preference, rival = "Empress Ruby") => {
    const words = message.toLowerCase().replace(/\bur\b/g, "your");
    if (/\b(?:the flood|your brother|ruby[’']s brother|the lord who barred the bridge)\b/.test(words)) {
        return rival === "Empress Ruby"
            ? "The lord closed the bridge during the flood. My brother drowned on the far bank. That’s why I send spies ahead."
            : "Ruby lost her brother in the flood. A lord closed the bridge before he could cross.";
    }
    if (/\b(?:your spies|what (?:did|do|have) (?:the )?spies|how (?:did|do) you know my next move|how would you describe my play|what (?:have you learned|do you remember|do you know) about me|read my (?:strategy|style)|remember me|my playstyle|how am i playing|what is my strategy)\b/.test(words)) {
        const history = mind?.player?.turns ?? [];
        const previous = history.filter(t => t.past);
        const recent = history.filter(t => !t.past);
        const asksPast = /\b(?:last|previous) (?:match|battle|game)|remember me\b/.test(words);
        if (asksPast && !previous.length)
            return "I have no record of our last battle.";
        const marches = readMarchEvents(playerEvents).slice(-4);
        const past = asksPast || (previous.length > 0 && !recent.length && !marches.length);
        if (!past && marches.length) {
            const last = marches[marches.length - 1];
            const site = state?.monuments?.find(m => m.name === last.target && m.kind === last.targetKind);
            const label = site?.displayName?.trim();
            const follow = readFollowThrough(readMarchEvents(playerEvents), preference);
            if (follow && label && site?.owner === "player") {
                const place = /^([a-z]\d*)$/i.test(label) ? "Outpost " + label : label;
                return follow.summary + (follow.weight > 0 && site.troops > 0 ? ` I’m watching ${place} now.` :
                    ` I can’t count on you attacking from ${place} next.`);
            }
            if (state && preference && last.kind === "attack" && (state.playerTurnsLeft ?? 25) > 4) {
                const forecast = forecastPlayer(state, playerEvents, false, undefined, preference);
                const expected = forecast.preferred;
                const next = state.monuments?.find(m => m.name === forecast.targets[0]?.name);
                const raids = marches.filter(m => m.kind === "attack" && m.targetKind === last.targetKind).length;
                if (expected && expected.confidence >= .5 && raids >= 2 && expected.kind === last.targetKind &&
                    next?.kind === expected.kind && next.displayName && !/^([PR]-|__)/.test(next.displayName) && next.owner === "ruby") {
                    const place = /^[a-z]\d*$/i.test(next.displayName)
                        ? expected.kind[0].toUpperCase() + expected.kind.slice(1) + " " + next.displayName : next.displayName;
                    return `You went after my ${expected.kind}s ${raids === 2 ? "twice" : raids + " times"} in your last ${marches.length} moves. I think you’ll try ${place} next.`;
                }
            }
            const same = marches.filter(m => m.kind === last.kind && m.target === last.target).length;
            if (same >= 2 && label) {
                const action = last.kind === "attack" ? "attacking" : "reinforcing";
                const read = site?.owner === "player" ? "You hold it now." :
                    site?.owner === "ruby" ? "I hold it now." : "Neither of us holds it now.";
                const frequency = same === marches.length ? (same === 2 ? "both moves" : `all ${same} recent moves`) : `${same} of your last ${marches.length} troop moves`;
                return `You spent ${frequency} ${action} ${label}. ${read}`;
            }
            const attacks = marches.filter(m => m.kind === "attack").length;
            const lastMove = label ? ` Your last march was to ${last.kind === "attack" ? "attack" : "reinforce"} ${label}.` : "";
            if (marches.length === 1)
                return `I’ve only seen one troop move. I need to see more to spot a pattern.${lastMove}`;
            const read = attacks * 2 > marches.length ? "You attack more often than you defend." :
                attacks * 2 < marches.length ? "You usually send more troops to defend your sites." : "You balance attack and defense.";
            return `${read} You attacked on ${attacks} of your last ${marches.length} troop moves.${lastMove}`;
        }
        const turns = past ? previous : recent;
        if (!turns.length)
            return "I haven’t seen you move yet. I’m watching the bridges.";
        const captures = turns.reduce((sum, t) => sum + t.took, 0);
        const ambush = turns.find(t => t.truceEnded && t.took);
        const opening = past ? "Last time we met" : "So far";
        if (ambush)
            return `${opening}, you took ground the moment peace ended on turn ${ambush.turn}. I’ll be ready when the next truce ends.`;
        if (!captures)
            return turns.some(t => t.spoke)
                ? `${opening}, you’ve talked to me but haven’t taken a site. Are you buying time?`
                : `${opening}, you’ve gone without a capture for ${turns.length} ${turns.length === 1 ? "turn" : "turns"}. What are you waiting for?`;
        const count = turns.filter(t => t.took).length;
        return `${opening}, you took ${captures} ${captures === 1 ? "site" : "sites"} in ${count === 1 ? "one turn" : count + " different turns"}. ${count * 2 >= turns.length ? "You give me little time to regroup." : "You pick your moments."}`;
    }
    if (/\b(?:who are (?:you|u)|your name|introduce yourself|how do you play|your strategy|your style)\b/.test(words)) {
        const profile = opponentProfile(rival);
        return "I’m " + profile.displayName + ". " + rivalVoice(profile).intro;
    }
    const quote = /\bwhat did (you|i|u) (?:just )?say(?: (before that|earlier|last|first))?\b/.exec(words);
    if (quote && (quote[1] !== "i" || quote[2] === "before that")) {
        const mine = quote[1] !== "i";
        const lines = (mind?.chat ?? []).filter(l => l.from === (mine ? "ruby" : "player"));
        const line = lines.at(quote[2] === "first" ? 0 : quote[2] === "before that" ? -2 : -1);
        return line ? (mine ? "I said" : "You said") + " “" + line.text.slice(0, 220) + "”" : "I have no earlier letter to quote.";
    }
    const playerLines = (mind?.chat ?? []).filter((line) => line.from === "player");
    if (/\b(?:first thing|first message|say first)\b/.test(words)) {
        const first = playerLines[0]?.text;
        return first ? `The first thing you said was: “${first}”` : "You have not said anything to me yet.";
    }
    if (/\b(?:what did i (?:just |last )?(?:say|tell you)|(?:remember|recall|repeat) what i (?:just )?said|my last message|last thing i said)\b/.test(words)) {
        const last = playerLines.at(-1)?.text;
        return last ? `You just said: “${last}”` : "You have not said anything to me yet.";
    }
    return undefined;
};
// A tiny deterministic spread, so the same question twice does not get the same
// sentence and the same replay gets the same one. Nothing here may consult a
// clock.
const spread = (text, turn, span) => {
    let hash = turn * 31;
    for (let index = 0; index < text.length; index++)
        hash = (hash * 33 + text.charCodeAt(index)) % 100003;
    return hash % span;
};
// Three moods rather than one voice. Which she is in is read from cognition, so
// a queen who is winning does not answer a taunt the way a cornered one does.
const winning = [
    "I control more sites. I plan to keep attacking.",
    "I heard you. It does not put troops on your side.",
    "Talk if you want. My next move is still an attack.",
    "I still control more sites than you.",
    "I’m going for the next outpost.",
    "Fine. I will answer by sending troops at you.",
];
const level = [
    "I heard you. It does not change my next move.",
    "Are you asking for a truce, or do you want me to spare a site?",
    "Which site do you mean?",
    "Talk if you want. I would rather you moved troops.",
    "That does not change who holds what.",
    "Maybe. Let’s see who ends up with more points.",
];
const pressed = [
    "I am behind. I am still sending troops.",
    "I heard you. I’m still trying to capture more sites.",
    "I have been further behind than this. I am still playing.",
    "Say it. I am counting troops, not speeches.",
    "You’ll have to do more than that to take my sites.",
    "I will remember that. Right now I am moving troops.",
];
const greetings = [
    "Alive, and in the match. You?",
    "Still here. What do you want?",
    "Busy moving troops, but I can answer.",
];
const confusion = [
    "Which building do you mean?",
    "That was my reaction too. Which outpost or home do you mean?",
    "Take your time. Tell me which site you mean.",
];
const wellbeing = [
    "Well enough. I am still in the match.",
    "I still have a plan. How about you?",
    "Occupied with the next move.",
];
const conversationalFallback = (message, choose) => {
    const words = message.toLowerCase().trim();
    if (/^[?!]+$/.test(words) || /^(?:what bro|huh|excuse me)\b/.test(words))
        return choose(confusion);
    if (/^(?:yo|hey|hi|hello|sup|wassup|what'?s up)[?!. ]*$/.test(words))
        return choose(greetings);
    if (/\bhow (?:are|r) you(?: today| doing)?[?!. ]*$/.test(words))
        return choose(wellbeing);
    return undefined;
};
export const banterLine = (text, rawCognition, turn) => {
    const cognition = readRubyCognition(rawCognition);
    const mood = cognition.confidence >= 0.6 ? winning : cognition.desperation >= 0.5 ? pressed : level;
    return mood[spread(text, turn, mood.length)];
};
/**
 * Her answer when there is no model, or the model call failed.
 *
 * Returns nothing when the message was reaching for terms — that case already
 * has a better answer, which names the part the player left out.
 */
export const keylessReply = (text, state, rawCognition, turn, 
/** Her record, so "why did you do that" is answered from it. */
rawMind, rival, events) => {
    const message = (text || "").trim();
    if (!message)
        return undefined;
    const rule = asksForRules(message) ? rulesTopic(message) : undefined;
    if (rule)
        return rulesAnswer(rule, state);
    if (soundsLikeTerms(message))
        return undefined;
    const recent = (readMind(rawMind).chat ?? []).filter(line => line.from === "ruby").slice(-3).map(line => line.text);
    const choose = (lines) => {
        const start = spread(message, turn, lines.length);
        const ordered = [...lines.slice(start), ...lines.slice(0, start)];
        return ordered.find(line => !recent.includes(line)) ?? ordered.find(line => line !== recent.at(-1)) ?? ordered[0];
    };
    const conversational = conversationalFallback(message, choose);
    if (conversational)
        return conversational;
    // Asked to account for herself, she reads her own record back rather than
    // reaching for a taunt. Only after the rules, so "why do homes make troops"
    // keeps the answer it already had.
    if (asksWhy(message)) {
        const accounted = whyAnswer(rawMind);
        if (accounted)
            return accounted;
    }
    // A question about the war she has no answer for is met honestly. A question
    // about anything else is just talk, and gets talk back — deflecting it with
    // "that is not one of the terms" is a machine answering.
    if (asksForRules(message) && mentionsTheWar(message))
        return "I can help with the game. Ask me about homes, outposts, attacks or truces.";
    if (rival || /\?$|^(?:who|what|why|where|when|how|can|could|would|should|will|do|does|did|is|are)\b/i.test(message)) {
        const voice = rivalVoice(opponentProfile(rival));
        const last = readMarchEvents(events).at(-1);
        const site = state.monuments?.find(m => m.name === last?.target)?.displayName;
        const focus = last && site && /\b(?:move|march|last|there)\b/i.test(message) ? "You " + (last.kind === "attack" ? "attacked " : "reinforced ") + site + ". Was that the move you meant?"
            : voice.clarify;
        const options = [focus, "Give me the part that matters most to you.", "What would you have me do?"];
        return options.find(line => !recent.includes(line)) ?? choose(options);
    }
    const first = banterLine(message, rawCognition, turn);
    if (!recent.includes(first))
        return first;
    return choose([winning, level, pressed].find(lines => lines.includes(first)) ?? level);
};
/**
 * Whether the player is asking her to account for what she just did.
 *
 * Narrow on purpose. "Why do homes make troops" is a rules question and has a
 * better answer already, so the callers try the rules first and only land here
 * for a "why" aimed at her — including a bare "why?", which is how the question
 * usually actually arrives.
 */
export const asksWhy = (text) => {
    const said = (text || "").toLowerCase();
    if (!/\bwhy\b/.test(said))
        return false;
    if (/^\s*why\b[\s?!.]*$/.test(said))
        return true;
    // Her, or something she did. The bare auxiliaries are deliberately absent:
    // "why do homes produce" is a question about the rules, and answering it
    // with an account of her last march would be worse than not hearing it.
    return /\b(you|your|that|this|there|move|moved|attack|attacked|hold|held|wait|waited|send|sent|take|took|retreat|retreated)\b/.test(said);
};
/**
 * Her account of her own last move, read back from the record.
 *
 * This is the one kind of answer that must never be improvised: an explanation
 * the player can act on has to describe the decision that was actually taken
 * and validated, not a plausible reason composed after the fact. So it is
 * assembled from the ledger's structured detail — the troops, the ground they
 * left, the ground they went to — and from the multi-turn aim she is already
 * carrying, never from her prose and never from a model.
 *
 * It returns nothing when the record holds no move of hers. Silence hands the
 * question back to the paths that were already going to answer it, which is
 * better than inventing a reason for something she has not done.
 */
export const whyAnswer = (rawMind) => {
    const mind = readMind(rawMind);
    // Her last *action*, which is a turn at the table as much as a march. Reading
    // only marches answered "why did you do that" — asked the moment she opened
    // terms — with an account of a hold two turns earlier: true, and not what was
    // asked.
    const acted = (mind.ledger?.entries ?? []).filter(entry => entry.kind === "move" || entry.kind === "deal");
    const last = acted[acted.length - 1];
    if (!last)
        return undefined;
    const detail = last.detail ?? {};
    const from = typeof detail.from === "string" ? detail.from : undefined;
    const to = typeof detail.to === "string" ? detail.to : undefined;
    const amount = Number(detail.amount);
    // Composed from the parts rather than from her own sentence: the record reads
    // "Ruby sent 4 from H11 to S10", and a queen quoting her name back at the
    // player is both odd and wrong in a rival's match.
    // Composed in her own voice from the parts. A deal is described by what kind
    // of turn it was, never by replaying the record's prose, which names Ruby and
    // would put the wrong ruler's name in a rival's mouth.
    const atTheTable = {
        proposed: "I made an offer. Check the card for details.",
        countered: "I suggested a different deal. Check the new numbers on the card.",
        accepted: "I took the terms you offered.",
        rejected: "I refused your terms.",
        breached: "You broke the deal, so I answered that.",
        expired: "The deal ran out, so I let it end.",
        honored: "You kept your promise. I remember that.",
    };
    const did = last.kind === "deal"
        ? atTheTable[String(detail.type)] ?? "I spent that turn on a deal instead of a march."
        : from && to && Number.isFinite(amount) && amount > 0
            ? `I sent ${amount} ${amount === 1 ? "troop" : "troops"} from ${from} to ${to}.`
            : "I held my forces in place.";
    if (last.kind === "move" && to && from && amount > 0) {
        const learned = detail.adapted === true ? " Your earlier attacks changed my choice." : "";
        switch (detail.intent) {
            case "archers": return `I fired from ${from} at ${to}. I could hurt your troops without moving mine.`;
            case "breach": return `${did} You broke our deal, so I hit back.`;
            case "refusal": return `${did} You turned down my offer, so I attacked instead of bargaining again.`;
            case "protect": return `${did} You could take ${to} before I sent those guards.${learned}`;
            case "stage": return `${did} I needed more troops at that outpost to launch an attack.${learned}`;
            case "chain": return `${did} Taking that outpost puts another of your sites within reach.${learned}`;
            case "stronghold": return `${did} Taking a stronghold earns me two points and costs you two.${learned}`;
            case "unguarded": return `${did} You left it empty, so I lost nobody.${learned}`;
            case "capture": return `${did} I could beat the guards.${learned}`;
        }
    }
    const aim = mind.plan?.goal?.trim();
    return aim ? `${did} My plan: ${aim}` : did;
};
//# sourceMappingURL=ruby-conversation.js.map