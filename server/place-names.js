// Letter labels for the conquest field. Letters A, B, C… are unique across the
// whole board (one A, not "your A" vs "her A"). Bare letters always mean that
// ground. Possessives ("my A", "her A") still work as optional disambiguators
// after a side claims the letter.
/** A → Z, then AA → AZ, etc. */
export const indexToLetter = (index) => {
    let n = Math.max(0, Math.floor(index));
    let label = "";
    do {
        label = String.fromCharCode(65 + (n % 26)) + label;
        n = Math.floor(n / 26) - 1;
    } while (n >= 0);
    return label;
};
/** Engine id that stays unique while the visible letter can collide across sides. */
export const letterMonumentId = (origin, label) => origin === "player"
    ? `P-${label}`
    : origin === "ruby"
        ? `R-${label}`
        : `N-${label}`;
/** Next A, B, C… not already taken. Used when a capture would otherwise reuse a letter. */
export const nextFreeLetter = (used) => {
    const taken = new Set([...used]
        .map((label) => String(label ?? "").trim().toUpperCase())
        .filter(Boolean));
    for (let index = 0; index < 26 * 28; index++) {
        const letter = indexToLetter(index);
        if (!taken.has(letter))
            return letter;
    }
    return indexToLetter(taken.size);
};
/**
 * Letter a captured home/outpost should show for its new owner. Castles keep
 * Castle/Palace. The engine id stays put; only the visible letter moves so the
 * field never shows two of the same letter in the same colour.
 */
export const captureDisplayName = (kind, owner, ownedLetters) => {
    if (kind === "castle") {
        if (owner === "neutral")
            return nextFreeLetter(ownedLetters);
        return owner === "player" ? "Castle" : "Palace";
    }
    return nextFreeLetter(ownedLetters);
};
const sortRealmSites = (group, towardEnemy) => [...group].sort((left, right) => {
    // North first (+Z), then toward the enemy so the front line reads early.
    if (Math.abs(right.z - left.z) > 0.5)
        return right.z - left.z;
    return (right.x - left.x) * towardEnemy;
});
export const placeCompass = (displayName) => displayName;
/**
 * Visible names: Castle / Palace for the keeps, then A, B, C… for every other
 * place on that side. Engine ids are applied by the map via letterMonumentId.
 */
export const nameBattlePlaces = (sites, _rubyName = "Ruby") => {
    const names = new Map();
    for (const site of sites) {
        if (site.kind === "castle")
            names.set(site.key, site.origin === "player" ? "Castle" : "Palace");
    }
    let next = 0;
    for (const origin of ["player", "ruby", "neutral"]) {
        const own = sites.filter((site) => site.origin === origin && site.kind !== "castle");
        if (!own.length)
            continue;
        const ownX = own.reduce((sum, site) => sum + site.x, 0) / own.length;
        const others = sites.filter((site) => site.origin !== origin);
        const enemyX = others.length
            ? others.reduce((sum, site) => sum + site.x, 0) / others.length
            : ownX;
        const toward = Math.sign(enemyX - ownX) || 1;
        sortRealmSites(own, toward).forEach((site) => {
            names.set(site.key, indexToLetter(next++));
        });
    }
    return names;
};
/**
 * Phrases a player (or the queen) can type. On the conquest board letters are
 * unique, so the bare letter always resolves. Possessives remain as extras.
 */
export const placeAliases = (displayName, origin, rubyName = "Ruby") => {
    const ruby = rubyName.toLowerCase();
    const id = letterMonumentId(origin === "neutral" ? "neutral" : origin, displayName);
    if (displayName === "Castle") {
        return [
            "my castle",
            "our castle",
            "castle",
            "the castle",
            "p-castle",
            id.toLowerCase(),
        ];
    }
    if (displayName === "Palace") {
        // Players often say "her castle" for the enemy keep even though the
        // display name is Palace — keep those phrases off the player's Castle.
        return [
            `${ruby}'s palace`,
            `${ruby}'s castle`,
            "the queen's palace",
            "the queen's castle",
            "queen's palace",
            "queen's castle",
            "her palace",
            "her castle",
            "your palace",
            "your castle",
            "palace",
            "r-castle",
            id.toLowerCase(),
        ];
    }
    const letter = displayName.toUpperCase();
    const lower = letter.toLowerCase();
    const bare = [letter, lower, `N-${letter}`, `n-${lower}`, id, id.toLowerCase()];
    if (origin === "neutral")
        return bare;
    if (origin === "player") {
        return [
            ...bare,
            `my ${letter}`,
            `my ${lower}`,
            `our ${letter}`,
            `our ${lower}`,
        ];
    }
    return [
        ...bare,
        `her ${letter}`,
        `her ${lower}`,
        `the queen's ${letter}`,
        `the queen's ${lower}`,
        `queen's ${letter}`,
        `queen's ${lower}`,
        `${ruby}'s ${letter}`,
        `${ruby}'s ${lower}`,
    ];
};
const isLetterPhrase = (phrase) => /^(?:my|our|her|the queen's|queen's|.+?'s)\s+[a-z]{1,3}$/i.test(phrase) ||
    /^[a-z]{1,3}$/i.test(phrase) ||
    /^[pr]-[a-z0-9]+$/i.test(phrase);
// Longest phrase wins. Letter phrases are allowed even when short; bare English
// "a"/"i" never become monuments because player letters are matched as the
// capital form and possessives first.
export const placesMentioned = (text, monuments) => {
    const hay = text.toLowerCase();
    const candidates = monuments.flatMap((monument) => (monument.aliases ?? [])
        .filter((phrase) => phrase.length >= 4 ||
        isLetterPhrase(phrase) ||
        /^(?:castle|palace)$/i.test(phrase))
        .map((phrase) => ({
        name: monument.name,
        phrase: phrase.toLowerCase(),
        bareLetter: /^[a-z]{1,3}$/i.test(phrase),
    })));
    // Prefer possessives and long phrases over bare letters.
    candidates.sort((left, right) => {
        if (left.bareLetter !== right.bareLetter)
            return left.bareLetter ? 1 : -1;
        return right.phrase.length - left.phrase.length;
    });
    const used = [];
    const found = [];
    const overlaps = (start, end) => used.some(([from, to]) => start < to && end > from);
    for (const candidate of candidates) {
        // Bare single-letter aliases only match the capital form in the original
        // text so "a deal" does not become monument A.
        if (candidate.bareLetter && candidate.phrase.length <= 3) {
            const capital = candidate.phrase.toUpperCase();
            const capitalHay = text;
            let from = 0;
            while (from <= capitalHay.length) {
                const index = capitalHay.indexOf(capital, from);
                if (index < 0)
                    break;
                const end = index + capital.length;
                const before = index === 0 || !/[a-z0-9]/i.test(capitalHay[index - 1] ?? "");
                const after = end >= capitalHay.length ||
                    !/[a-z0-9]/i.test(capitalHay[end] ?? "");
                const isCapital = capitalHay.slice(index, end) === capital;
                if (before && after && isCapital && !overlaps(index, end)) {
                    used.push([index, end]);
                    if (!found.some((hit) => hit.name === candidate.name))
                        found.push({ name: candidate.name, index });
                    break;
                }
                from = index + 1;
            }
            continue;
        }
        let from = 0;
        while (from <= hay.length) {
            const index = hay.indexOf(candidate.phrase, from);
            if (index < 0)
                break;
            const end = index + candidate.phrase.length;
            const before = index === 0 || !/[a-z0-9]/i.test(hay[index - 1] ?? "");
            const after = end >= hay.length || !/[a-z0-9]/i.test(hay[end] ?? "");
            if (before && after && !overlaps(index, end)) {
                used.push([index, end]);
                if (!found.some((hit) => hit.name === candidate.name))
                    found.push({ name: candidate.name, index });
                break;
            }
            from = index + 1;
        }
    }
    return found.sort((left, right) => left.index - right.index);
};
//# sourceMappingURL=place-names.js.map