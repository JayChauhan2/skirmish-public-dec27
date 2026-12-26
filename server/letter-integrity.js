// Keep the whole letter. A clipped condition can reverse consent.
export function unfinishedLetter(raw) {
    const text = raw.trim();
    if (text.length > 600)
        return "Shorten your letter to 600 characters. Nothing changed.";
    if (/^(?:\.{2,}|…|[-,]+)$/.test(text))
        return "I only got punctuation. Send the words again.";
    if (/\b(?:i (?:accep|agre|accept i)|accep|accept as lo|on one cond|(?:agree|accept) when|but can i get|if (?:you|u) don[’']?t take)[,.…!? ]*$/i.test(text))
        return "I’m missing the rest of your terms. Send the full message. Nothing changed.";
    if (!/\b(?:truce|peace|ceasefire|deal|accept|agree|surrender|offer|pay|give|spare|protect|send|march|move|attack|yes|sure|ok|take)\b/i.test(text))
        return;
    if (/\b(?:but|unless|provided|as long as|and then|except|becau(?:s|se)?|on condition that|only if|if(?: (?:you|u|i|we)(?: don[’']?t| wont| will| can| just)?)?|in return for)[,.…!? ]*$/i.test(text) ||
        /(?:\.{2,}|…|[,—-])$/.test(text))
        return "I’m missing the rest of your terms. Send the full message. Nothing changed.";
    if (!text.endsWith("?") && /\b(?:truce|peace|ceasefire)\b.*\bfor[ .!?]*$/i.test(text))
        return "How many rounds of peace do you want? Send the full offer.";
}
export function completeReply(value) {
    if (typeof value !== "string")
        return false;
    const line = value.trim();
    return /[\p{L}\p{N}]/u.test(line) &&
        !/(?:\b(?:undefined|null|NaN)|\[object Object\]|�)/.test(line) &&
        !/(?:\.{2,}|…|[,—:-]|\b(?:because|unless|but|and|or|if|for|from|with|the|your|my|to|at))$/i.test(line);
}
//# sourceMappingURL=letter-integrity.js.map