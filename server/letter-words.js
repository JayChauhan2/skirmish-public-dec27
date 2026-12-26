import { OPPONENT_PROFILES } from "./rival-profiles.js";
export function rulerName(text) {
    return Object.values(OPPONENT_PROFILES).some(profile => [profile.shortName, profile.displayName].some(name => name.toLowerCase() === text.toLowerCase()));
}
// Only repair unique, adjacent-key transpositions of words used in questions.
// Never guess site letters, amounts, orders or consent.
const transposed = new Map();
for (const word of ["score", "points", "winning", "losing", "advice", "should", "archers", "pikemen",
    "spawning", "training", "troops", "happened", "trust", "scared", "bluffing", "sorry", "spies",
    "protection", "expensive", "danger", "price", "turns", "truce", "please", "what", "where", "would", "could"]) {
    for (let i = 0; i < word.length - 1; i++) {
        const typo = word.slice(0, i) + word[i + 1] + word[i] + word.slice(i + 2);
        if (typo !== word)
            transposed.set(typo, word);
    }
}
// For interpreting speech only. Orders and agreements always use the original letter.
export function letterWords(raw, preserveLetters = false) {
    let text = raw.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim()
        .replace(/\b[a-z]{4,}\b/g, word => transposed.get(word) ?? word)
        .replace(/([a-z])\1{2,}/g, "$1")
        .replace(/\bur\b/g, "your").replace(/\bwut\b/g, "what").replace(/\bwat\b/g, "what")
        .replace(/\b(?:shud|shld)\b/g, "should").replace(/\b(?:plz|plss)\b/g, "pls")
        .replace(/\bwhered\b/g, "where did").replace(/\bwhatcha\b/g, "what are you")
        .replace(/\b(?:gonna|gon)\b/g, "going to").replace(/\b(?:trucee|truse|truc)\b/g, "truce")
        .replace(/^(?:(?:yo|hey|hi|ok|okay|so|wait|well|look|dude|bro|bruh|please|pls|plz|honestly|can you tell me|tell me) )+/, "")
        .replace(/(?: (?:lol|lmao|rn|pls|please|bro|tho|fr))+$/, "");
    const [first, second] = text.split(" ", 2);
    const name = first + " " + second;
    if (text.startsWith(name + " ") && rulerName(name))
        text = text.slice(name.length + 1);
    else if (second && rulerName(first))
        text = text.slice(first.length + 1);
    return preserveLetters ? text : text.replace(/\bu\b/g, "you");
}
//# sourceMappingURL=letter-words.js.map