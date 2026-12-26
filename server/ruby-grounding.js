// L2 grounding. Turning what the player typed into a thing that exists on the
// board. Exact and alias matching happen first, upstream; this is the last resort
// for a name that is close but not right — "Sultrium" for "Sutrium".
//
// A misresolved monument is worse than an unresolved one: an unresolved name
// becomes a question to the player, a wrong one silently signs away the wrong
// ground. Everything here errs toward returning nothing.
// Compact IDs are one edit from each other — S2 and S7, H1 and H4 — so fuzzy
// matching must never touch them. Below this length only exact matches count.
const shortestFuzzy = 4;
const levenshtein = (first, second) => {
    if (Math.abs(first.length - second.length) > 2)
        return 3;
    let previous = Array.from({ length: second.length + 1 }, (_, index) => index);
    for (let row = 1; row <= first.length; row++) {
        const current = [row];
        for (let column = 1; column <= second.length; column++)
            current[column] = Math.min(previous[column] + 1, current[column - 1] + 1, previous[column - 1] + (first[row - 1] === second[column - 1] ? 0 : 1));
        previous = current;
    }
    return previous[second.length];
};
const trigrams = (value) => {
    const padded = `  ${value} `;
    const grams = new Set();
    for (let index = 0; index + 3 <= padded.length; index++)
        grams.add(padded.slice(index, index + 3));
    return grams;
};
export const trigramJaccard = (first, second) => {
    const left = trigrams(first), right = trigrams(second);
    if (!left.size || !right.size)
        return 0;
    let shared = 0;
    for (const gram of left)
        if (right.has(gram))
            shared++;
    return shared / (left.size + right.size - shared);
};
// The closest monument to what was typed, or nothing. Never a guess between two
// equally close names — an ambiguous reference is a question, not a decision.
export const nearestMonument = (raw, battle) => {
    const typed = raw?.trim().toLowerCase();
    const monuments = battle?.monuments ?? [];
    if (!typed || !monuments.length)
        return undefined;
    const labels = (monument) => [monument.name, monument.id, monument.displayName, ...(monument.aliases ?? [])].filter(Boolean);
    const exact = monuments.find((monument) => labels(monument).some((name) => name.toLowerCase() === typed));
    if (exact)
        return exact;
    if (typed.length < shortestFuzzy)
        return undefined;
    let best;
    let tied = false;
    for (const monument of monuments)
        for (const name of labels(monument)) {
            const candidate = name.toLowerCase();
            if (candidate.length < shortestFuzzy)
                continue;
            const distance = levenshtein(typed, candidate);
            const overlap = trigramJaccard(typed, candidate);
            if (distance > 2 && overlap < 0.6)
                continue;
            if (!best || distance < best.distance || (distance === best.distance && overlap > best.overlap)) {
                tied = best ? best.monument.name === monument.name : false;
                best = { monument, distance, overlap };
            }
            else if (best.monument.name !== monument.name && distance === best.distance && overlap === best.overlap) {
                tied = true;
            }
        }
    return best && !tied ? best.monument : undefined;
};
//# sourceMappingURL=ruby-grounding.js.map