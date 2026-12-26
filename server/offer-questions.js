import { letterWords } from "./letter-words.js";
import { rivalVoice } from "./rival-profiles.js";
const peaceInquiry = "A truce stops attacks on both sides. I may ask for pikemen as a guarantee. How many rounds do you need?";
const rounds = (n) => n + (n === 1 ? " round" : " rounds");
// Read-only. Never feed a guessed number or a follow-up back into the order parser.
export function offerQuestion(raw, profile, deal, remaining = 0, sheet, previous) {
    const s = letterWords(raw);
    const voice = rivalVoice(profile);
    const peace = deal?.clauses.some(c => c.kind === "ceasefire");
    const span = deal?.expiry && deal.expiry.endsAfterTurn - deal.proposedOnTurn + 1;
    const duration = span ? " for " + rounds(span) : "";
    if (/^(?:actually |no |nah )*(?:scratch that|never mind|nevermind|forget (?:it|that)|im not surrendering|i wont surrender|i am not surrendering)$/.test(s))
        return deal ? "Nothing changed. The offer is still open." : "Understood. Nothing changed.";
    if (/^(?:what(?:s| is) (?:your |the )?(?:price|cost|catch) (?:of|for) (?:a )?(?:peace|truce)|how much (?:for|is|would) (?:a )?(?:peace|truce)(?: cost)?)$/.test(s) && !deal)
        return remaining ? "We’re already at peace for " + rounds(remaining) + "." : peaceInquiry;
    const hesitant = /^(?:yeah no|yes no|i guess so|(?:yep|yes|sure|yeah|deal|i accept|i agree) (?:actually|but|no|wait|i guess|maybe|not yet|dont))\b/.test(s);
    const conditional = /\b(?:if you|only if|instead|make (?:it|that)|throw in|give me|how a?bout|what about|can we (?:do|get)|can i get)\b/.test(s);
    const number = /\b(\d{1,3}|one|two|three|four|five)(?: (?:turn|round)s?\b|(?: instead)?$)/.exec(s)?.[1];
    const relative = /\b(?:another|extra|one more|one less|one fewer|extend|longer|shorter)\b/.test(s) &&
        !/\b(?:troops?|guys|pikes?|pikemen|pay|price|hostage|outpost|site)\b/.test(s);
    if (!deal && !remaining && previous === peaceInquiry && number && /^(?:(?:how a?bout|what about|make it) )?(?:one|two|three|four|five|\d+)(?: (?:turn|round)s?)?(?: instead)?$/.test(s))
        return "For " + number + (/^(?:1|one)$/.test(number) ? " round" : " rounds") + ", send a truce proposal. You can review my terms before deciding.";
    if ((sheet || conditional || deal && /^(?:nah |no )?(?:make it|one more|another|extend)/.test(s)) && (number || relative) &&
        (sheet || !/\b(?:troops?|guys|pikes?|pikemen|pay|spare|protect|from|send|attack|move|outpost|home|castle|give you|in exchange)\b/.test(s))) {
        const n = relative && span ? span + (/less|fewer|shorter/.test(s) ? -1 : 1)
            : number && (Number(number) || ["zero", "one", "two", "three", "four", "five"].indexOf(number));
        if (span && (peace || sheet)) {
            if (n === span)
                return "That’s already in the offer. " + (peace ? "Neither of us can attack" : "Protection lasts") + duration + ".";
            return (n && n > 0 ? "You’re asking for " + rounds(n) + ". " : "") + "The offer still runs" + duration + ".";
        }
        if (remaining)
            return "Our truce has " + rounds(remaining) + " left. You can propose another when it ends.";
        if (!deal && /\b(?:rounds?|turns?|truce)\b/.test(s))
            return (n && n > 0 ? "For " + rounds(n) + ", do" : "Do") + " you want a truce or protection for one site? Nothing agreed yet.";
    }
    if (peace && /\bwhat about (?:[a-z]\d*|(?:outpost|home) [a-z]\d*)$/.test(s))
        return "The truce covers every site" + duration + ". Neither of us can attack.";
    if (hesitant || deal && /^(?:yes|sure|yeah)\s*\?/i.test(raw))
        return !deal ? "I’ll wait. Nothing agreed." : previous === "I’ll wait. The offer is still open." || sheet?.previous === "I’ll wait. The offer is still open."
            ? "No rush. Ask me about the terms before you decide." : "I’ll wait. The offer is still open.";
    if (deal && peace && /^(?:why not|why|whats in it for you|whats the catch)$/.test(s))
        return (sheet?.previous ?? previous) === voice.pauseReason ? voice.aim : voice.pauseReason;
    if (!deal || !sheet)
        return;
    if (/^(?:yes|sure|no|ok|okay|accept|reject|deal|agreed|i accept|i agree|confirm|refuse|i surrender)$/.test(s))
        return "Use the buttons above to decide. Nothing changed.";
    if (/\b(?:refuse|decline|reject|say no|dont sign|dont accept)\b/.test(s))
        return "If you refuse, these terms fall away. No new promises bind us.";
    if (deal.clauses.some(c => c.kind === "surrender"))
        return sheet.surrender;
    if (deal.liftBlockade && /\b(?:cost|price|pay|free|lose|troops|pikemen|collateral|hostages?|withdraw|ships|fleet|blockade)\b/.test(s))
        return "You lift the blockade when you sign. You keep your pikemen.";
    const payment = deal.clauses.find(c => c.kind === "tribute" || c.kind === "hostage");
    const price = payment ? (payment.from === "player" ? "You" : "I") + (payment.kind === "hostage" ? " risk " : " pay ") +
        payment.troops + (payment.troops === 1 ? " pikeman" : " pikemen") +
        (payment.kind === "tribute" && payment.perTurn ? " each turn" : "") + "." : "";
    if (/\b(?:why|whats in it|what do you get|how come|catch|motive)\b/.test(s)) {
        const reason = peace ? voice.pauseReason : voice.priceReason;
        if (sheet.previous !== reason)
            return reason;
        return voice.aim;
    }
    if (/\b(?:cost|price|pay|lose|lost|troops|pikemen|return|hostages?|collateral|free)\b/.test(s) && payment)
        return price + (payment.kind === "hostage" ? " They come home at expiry unless you break the truce." : " The payment stays with the recipient.");
    const terms = deal.clauses.map(c => {
        if (c.kind === "ceasefire")
            return "Neither of us can attack" + duration + ". You can still reinforce.";
        if (c.kind === "spare")
            return (c.from === "ruby" ? "I leave " : "You leave ") + sheet.place(c.monument) + " alone" + duration + ".";
        if (c.kind === "cede")
            return (c.from === "ruby" ? "I give you " : "You give me ") + sheet.place(c.monument) + ".";
        return price;
    }).join(" ");
    if (peace && !price && /\b(?:cost|price|pay|free|lose)\b/.test(s))
        return "No payment. We both give up attacks" + duration + ".";
    return terms === sheet.previous ? "Which part worries you? Ask about the price or what happens if you refuse." : terms;
}
//# sourceMappingURL=offer-questions.js.map