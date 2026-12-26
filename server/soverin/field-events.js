import { OPPONENT_PROFILES } from "../rival-profiles.js";
import { frontierFor } from "../frontiers.js";
import { OUTPOST_TROOP_CAP } from "../battle-production.js";
// Use the match seed so rendering, reopening the court and evaluating plans never reroll a threat.
function roll(seed) {
    let x = 2166136261;
    for (const c of seed)
        x = Math.imul(x ^ c.charCodeAt(0), 16777619);
    x = Math.imul(x ^ x >>> 16, 0x7feb352d);
    return ((x ^ x >>> 15) >>> 0) / 4294967296;
}
export function fieldDelta(kind, troops) {
    if (kind === "Raiders")
        return troops === 2 || troops === 3 ? -1 : 0;
    if (kind === "Escort")
        return troops >= 2 ? Math.max(0, Math.min(2, OUTPOST_TROOP_CAP - troops)) : 0;
    if (kind === "Saboteurs")
        return 0;
    if (kind === "Rescue")
        return troops >= 2 && troops < OUTPOST_TROOP_CAP ? 1 : 0;
    if (kind === "Volunteers" || kind === "Signal fires")
        return Math.min(2, Math.max(0, OUTPOST_TROOP_CAP - troops));
    if (kind === "Dragon")
        return troops >= 4 ? -2 : 0;
    if (kind === "Wildfire" || kind === "Flash flood")
        return troops >= 3 ? -1 : 0;
    return troops === 2 ? -1 : 0;
}
// Describe the outcome for either side. Players cannot order an enemy garrison.
export const fieldAdvice = {
    Raiders: "2 or 3 troops lose 1. Pull back to 1 or reinforce to 4.",
    Escort: "Whoever holds this post with 2+ guards gains up to 2 pikemen.",
    "Signal fires": "Whoever holds both posts gets up to 2 pikemen here.",
    Saboteurs: "Training pauses for one round below 2 guards.",
    Rescue: "With 2 or more guards, this post gains 1 pikeman.",
    Dragon: "4 or more troops here lose 2.",
    Wildfire: "3 or more troops here lose 1.",
    "Flash flood": "3 or more troops here lose 1.",
    Blizzard: "A pair loses 1 troop. Other groups are safe.",
    Sandstorm: "A pair loses 1 troop. Other groups are safe.",
    Volunteers: "The holder gets up to 2 pikemen.",
};
export function fieldTerms(e) {
    if (e.kind === "Saboteurs" && e.guards === 3)
        return "Training pauses for one round below 3 guards.";
    if (e.oath === "kept")
        return "Hold this post for up to 2 pikemen. Only you get aid.";
    return fieldAdvice[e.kind];
}
// Coral beaches use the same sand palette as Sunspire, but their storms bring water.
export function localHazard(ruler, turn) {
    const climate = frontierFor(ruler);
    if ((climate?.biome === "alpine" && ruler !== "King Rorik") || ruler === "Duke Bramble" || (ruler === "Empress Ruby" && turn >= 18))
        return "Blizzard";
    if (ruler === "Queen Marigold" || climate?.weather === "Dust winds")
        return "Sandstorm";
    if (climate?.biome === "volcanic" || ruler === "Lord Cinder")
        return "Wildfire";
    return "Flash flood";
}
const held = (s) => !s.ward && (s.owner === "ruby" || s.owner === "player");
const acceptsGuards = (s) => !s.roster?.includes("archer") && s.spawnTroopKind !== "archer";
function nearest(origin, posts) {
    if (!origin.position)
        return;
    const { x, z } = origin.position;
    const distance = (s) => s.position ? Math.hypot(s.position.x - x, s.position.z - z) : Infinity;
    return posts.filter(p => p.id !== origin.id && p.position).sort((a, b) => distance(a) - distance(b))[0];
}
// Independent courts back different operations. Never cast the opponent as its own neighbor.
function sponsor(key, ruler, kind, raids, last) {
    const role = kind === "Rescue" ? "guardian" : kind === "Raiders" ? "raider" : kind === "Escort" ? "trader" : kind === "Saboteurs" ? (raids ? "raider" : "scout")
        : kind === "Signal fires" ? "trader" : raids ? "guardian" : "scout";
    const courts = Object.values(OPPONENT_PROFILES).filter(p => p.id !== ruler && p.archetype === role && p.id !== last);
    return courts[Math.floor(roll(key + "court") * courts.length)]?.id;
}
export function fieldWarning(seed, ruler, turn, pressure, history, sites, context) {
    const gap = turn - (history.last?.turn ?? 0);
    const key = seed + "/" + ruler + "/" + turn;
    const read = context?.read;
    const aggression = Math.max(0, read?.pressure ?? 0), defense = Math.max(0, -(read?.pressure ?? 0));
    const risk = Math.max(0, read?.risk ?? 0);
    const recovery = turn - (history.lossTurn ?? -10) <= 3;
    const urgency = .26 + .42 * pressure + .16 * aggression + .11 * risk + .09 * defense;
    if (turn < 3 || gap < (read && !recovery && urgency > .65 ? 2 : 3) || (gap < 6 && roll(key) > urgency))
        return;
    const local = localHazard(ruler, turn);
    const mind = context?.mind;
    const raids = (context?.marches.slice(-4).filter(m => m.kind === "attack").length ?? 0) >= 2;
    const friction = mind ? Math.max(-1, Math.min(1, mind.suspicion + mind.grievance - mind.trust - .35 * mind.sealedWord - .35 * (context?.diplomacy ?? 0))) : 0;
    const posts = sites.filter(s => held(s) && s.kind === "outpost" && s.id !== history.last?.target);
    const options = ["Dragon", local, "Volunteers"];
    if (context) {
        if (!context.truce)
            options.push("Saboteurs");
        options.push("Signal fires");
        if (read) {
            if (!context.truce)
                options.push("Raiders");
            options.push("Escort");
        }
    }
    const candidates = [];
    for (const kind of options) {
        if (history.last?.kind === kind)
            continue;
        const signals = kind === "Signal fires", spies = kind === "Saboteurs";
        const escort = kind === "Escort", raiders = kind === "Raiders";
        if (recovery && !(signals || escort || kind === "Volunteers"))
            continue;
        const pool = spies ? sites.filter(s => held(s) && s.kind === "home" && s.id !== history.last?.target
            && (s.troops === 1 || s.troops === 2) && acceptsGuards(s))
            : posts.filter(s => fieldDelta(kind, s.troops ?? 0) !== 0 && (!(signals || kind === "Volunteers") || acceptsGuards(s)));
        const eligible = (escort ? posts.filter(s => (s.troops ?? 0) < 2 && acceptsGuards(s)) : pool).filter(s => {
            if (signals || kind === "Volunteers" || !context?.canRespond)
                return true;
            const n = s.troops ?? 0;
            const changes = escort ? [2 - n] : spies ? [1] : raiders ? [4 - n, 1 - n] : kind === "Dragon" ? [3 - n]
                : kind === "Wildfire" || kind === "Flash flood" ? [2 - n] : [1, -1];
            return changes.some(change => context.canRespond(s.id, change));
        });
        if (!eligible.length)
            continue;
        // A neighboring court can act on an oath witnessed in an earlier battle.
        const prior = context?.reputation;
        const personal = prior && prior.source !== ruler && prior.source !== history.last?.sponsor &&
            (prior.kept ? kind === "Volunteers" : spies) && eligible.some(s => s.owner === "player");
        // Retaliation and goodwill can only bias a court toward the player who earned them.
        const retaliation = spies && (friction > .25 || context?.tone === "spies" || context?.tone === "insult");
        const goodwill = kind === "Volunteers" && (friction < -.25 || context?.tone === "praise");
        const directed = (retaliation || goodwill || personal) && eligible.some(s => s.owner === "player");
        const interest = (s) => roll(key + kind + s.id) + .45 * (context?.forecast?.find(t => t.name === s.id)?.probability ?? 0)
            + (context?.marches.at(-1)?.target === s.id ? .18 : 0)
            + (s.owner === "player" && read ? (raiders ? .6 * aggression : escort ? .45 * defense : kind === "Dragon" ? .13 * ((s.troops ?? 0) - 3) : 0) : 0);
        const target = (directed ? eligible.filter(s => s.owner === "player") : eligible).sort((a, b) => interest(b) - interest(a))[0];
        const link = signals ? nearest(target, posts.filter(p => !context?.truce || p.owner === target.owner)) : undefined;
        if (signals && !link)
            continue;
        const weight = spies && target.owner === "player" ? .32 * friction + (context?.tone === "spies" ? .35 : 0) + (raids ? .12 : 0)
            : signals ? .2 * (mind?.desperation ?? 0) + (raids ? .18 : 0)
                : kind === "Volunteers" && target.owner === "player" ? -.2 * friction + (context?.tone === "praise" ? .18 : 0)
                    : kind === local ? pressure * .48 : 0;
        const habits = target.owner !== "player" || !read ? 0 :
            raiders ? .43 * aggression + .27 * risk + .14 * read.counter :
                escort ? .32 * defense + .28 * read.loyalty :
                    kind === "Dragon" ? .17 * defense + .12 * risk + .06 * ((target.troops ?? 0) - 4) :
                        signals ? .17 * defense : 0;
        const score = roll(key + "pick" + kind) + habits + weight + (personal ? .28 : 0) - (history.previous === kind ? .55 : 0);
        const court = personal ? prior.source : signals || spies || escort || raiders || kind === "Volunteers" ? sponsor(key, ruler, kind, raids, history.last?.sponsor) : undefined;
        const guards = spies ? (target.troops === 2 ? 3 : 2) : undefined;
        const reason = raiders ? (aggression > .42 && target.owner === "player" ? "Your raids drew pursuit" : "An exposed patrol")
            : escort ? "A caravan needs guards" : kind === "Dragon" ? "A massed garrison drew it" : undefined;
        candidates.push({ kind, target: target.id, turn, score, guards,
            ...(read && { formation: Math.floor(roll(key + "/art/" + kind + target.id) * 65536), reason }),
            ...(personal && { oath: prior.kept ? "kept" : "broken" }), ...(court && { sponsor: court }), ...(link && { link: link.id }) });
    }
    const best = candidates.sort((a, b) => b.score - a.score)[0];
    if (best) {
        const { score, ...warning } = best;
        return warning;
    }
}
// Only casualties create a rescue. One subsequent round, no recursive chain.
export function rescueAfter(seed, ruler, turn, event, loss, sites, canRespond) {
    if (loss >= 0 || event.kind === "Rescue")
        return;
    const origin = sites.find(s => s.id === event.target);
    if (!origin)
        return;
    const camp = nearest(origin, sites.filter(s => held(s) && s.kind === "outpost" && s.owner === origin.owner &&
        acceptsGuards(s) && (s.troops ?? 0) > 0 && (s.troops ?? 0) < OUTPOST_TROOP_CAP &&
        (s.troops !== 1 || !canRespond || canRespond(s.id, 1))));
    if (!camp)
        return;
    return { kind: "Rescue", turn, target: camp.id, cause: event.kind, sponsor: sponsor(seed + turn, ruler, "Rescue", false) };
}
export function fieldCover(event, truce, safe) {
    if (truce && (event.kind === "Raiders" || event.kind === "Saboteurs"))
        return "The truce holds.";
    if (safe.includes(event.target) || (event.kind === "Signal fires" && event.link && safe.includes(event.link)))
        return "Protected.";
}
export function resolveField(event, site, link, truce = false) {
    const troops = site.troops ?? 0;
    const blocked = site.id !== event.target || !held(site) || fieldCover(event, truce, []) || (!!event.oath && site.owner !== "player") || (event.kind === "Signal fires" && (!link || link.id !== event.link || link.ward || link.owner !== site.owner))
        || (["Escort", "Rescue", "Volunteers", "Signal fires"].includes(event.kind) && !acceptsGuards(site));
    const result = fieldResult(event.kind, troops, [...site.roster ?? []]);
    if (blocked)
        return { delta: 0, stalled: false, troops, roster: site.roster ?? [] };
    return { ...result, stalled: event.kind === "Saboteurs" && troops < (event.guards ?? 2) };
}
export function fieldResult(kind, troops, roster) {
    const delta = fieldDelta(kind, troops);
    const next = roster.slice(0, troops);
    while (next.length < troops)
        next.push("pikeman");
    if (delta < 0)
        next.splice(0, -delta);
    else
        while (next.length < troops + delta)
            next.push("pikeman");
    return { delta, roster: next, troops: next.length };
}
// Score the effect of a legal march relative to holding position.
export function fieldValue(event, site, before, after, capture = false) {
    const e = event;
    if (e?.target !== site || !e.kind || !Object.hasOwn(fieldAdvice, e.kind))
        return 0;
    if (e.oath)
        return capture && e.oath === "kept" ? 5 * fieldDelta(e.kind, before) : 0;
    if (e.kind === "Saboteurs") {
        const required = e.guards === 3 ? 3 : 2;
        return (Number(after >= required) - Number(!capture && before >= required)) * 6;
    }
    const change = fieldDelta(e.kind, after) - (capture ? 0 : fieldDelta(e.kind, before));
    return change * 5;
}
// Credit only orders that cross a real loss or sabotage threshold.
export function fieldReaction(event, source, target, from, to, sent) {
    if (sent <= 0 || sent > from || source === target)
        return;
    const before = event.target === source ? from : event.target === target ? to : 0;
    const after = event.target === source ? from - sent : to + sent;
    if (event.kind === "Saboteurs") {
        const required = event.guards ?? 2;
        if (event.target === target && before < required && after >= required)
            return "guard";
    }
    else if (fieldDelta(event.kind, before) < 0 && fieldDelta(event.kind, after) === 0) {
        return event.target === source ? "withdraw" : "guard";
    }
}
// Add the smallest useful march when the ordinary half/all choices would overspend.
export function fieldMarch(event, source, target, from, to) {
    const e = event;
    if (!e || e.oath)
        return;
    if (e.target === target) {
        if (e.kind === "Saboteurs")
            return (e.guards === 3 ? 3 : 2) - to;
        if (e.kind === "Raiders")
            return 4 - to;
        if (e.kind === "Rescue" || e.kind === "Escort")
            return 2 - to;
        if (e.kind === "Blizzard" || e.kind === "Sandstorm")
            return 3 - to;
    }
    if (e.target === source) {
        if (e.kind === "Raiders")
            return from - 1;
        if (e.kind === "Dragon")
            return from - 3;
        if (e.kind === "Flash flood" || e.kind === "Wildfire")
            return from - 2;
    }
    if (e.kind === "Signal fires" && e.link === target && !to)
        return 1;
}
// Compare both ends of a relay on the simulated board. Taking the second post
// can win the shipment or deny it, even when no troops move at the first.
export function relayValue(event, board, from, to, left, arrive) {
    const e = event;
    if (e?.kind !== "Signal fires")
        return;
    const a = board.find(s => s.name === e.target), b = board.find(s => s.name === e.link);
    if (!a || !b)
        return 0;
    const value = (after) => {
        const owner = (site) => after && site.name === to ? "ruby" : site.owner;
        const count = (site) => !after ? site.troops : site.name === to ? arrive : site.name === from ? left : site.troops;
        if (owner(a) !== owner(b) || owner(a) === "neutral")
            return 0;
        return (owner(a) === "ruby" ? 1 : -1) * fieldDelta("Signal fires", count(a)) * 5;
    };
    return value(true) - value(false);
}
//# sourceMappingURL=field-events.js.map