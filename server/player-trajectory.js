import { playerRouteOpen } from "./battle-rules.js";
import { marchingTroops } from "./troop-rules.js";
export const validChoice = (value) => Array.isArray(value) && value.length === 3 && value.every(x => Number.isFinite(x) && Math.abs(x) <= 1);
export const trajectoryWindow = 32;
const kinds = ["home", "outpost", "castle"];
const finite = (raw, fallback = 0) => typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
const unit = (raw) => Math.max(0, Math.min(1, finite(raw)));
export const readMarchEvents = (raw) => {
    if (!Array.isArray(raw))
        return [];
    let previous = 0;
    return raw.slice(-trajectoryWindow).flatMap((row) => {
        if (!row || typeof row !== "object")
            return [];
        const event = row;
        const seq = Math.floor(finite(event.seq));
        if (seq <= previous || (event.kind !== "attack" && event.kind !== "reinforce") ||
            !kinds.includes(event.targetKind) ||
            typeof event.target !== "string" || !event.target.trim())
            return [];
        previous = seq;
        const source = typeof event.source === "string" ? event.source.trim().slice(0, 96) : "";
        const contested = typeof event.contested === "string" ? event.contested.trim().slice(0, 96) : "";
        const warned = typeof event.warned === "string" ? event.warned.trim().slice(0, 96) : "";
        const response = event.kind === "reinforce" && (event.fieldResponse === "guard" || event.fieldResponse === "withdraw") ? event.fieldResponse : undefined;
        return [{ seq, ...(response ? { fieldResponse: response } : {}), ...(warned ? { warned } : {}), ...(event.previousBlocked === true ? { previousBlocked: true } : {}), ...(contested ? { contested } : {}), ...(source && source !== event.target ? { source } : {}), kind: event.kind, target: event.target.trim().slice(0, 96),
                targetKind: event.targetKind, commitment: unit(event.commitment), resistance: unit(event.resistance) }];
    });
};
export function followsFrom(prev, next) {
    if (next.previousBlocked || prev?.targetKind !== "outpost" || !next.source || next.seq !== prev.seq + 1)
        return;
    return next.kind === "attack" && next.source === prev.target;
}
// Estimate whether an outpost becomes the launch site of the next march.
// Learn separately after reinforcements and attacks. Old replays have no origins.
export function readFollowThrough(events, preference) {
    const last = events.at(-1);
    if (!last || last.targetKind !== "outpost")
        return;
    let hits = 0, samples = 0, mass = 0, successes = 0;
    for (let i = 1; i < events.length; i++) {
        const prev = events[i - 1], next = events[i];
        const hit = followsFrom(prev, next);
        if (prev.kind !== last.kind || hit === undefined)
            continue;
        samples++;
        hits += Number(hit);
        mass = mass * .6 + 1;
        successes = successes * .6 + Number(hit);
    }
    if (samples < 2) {
        const prior = preference?.chains?.[last.kind];
        if (!Array.isArray(prior) || prior.length < 3 || prior.length > 16 || !prior.every(v => typeof v === "boolean"))
            return;
        // A single change of plan can cancel the old read. Two live examples replace it.
        const recent = prior.slice(-6);
        const count = recent.filter(Boolean).length;
        const rate = count / recent.length;
        const probability = (.5 + rate * 2 + successes * 2) / (3 + mass * 2);
        const setup = last.kind === "attack" ? "attacked" : "reinforced";
        const summary = `In earlier battles, you attacked from an outpost ${count} of the last ${recent.length} times you ${setup} it.`;
        return { site: last.target, hits: count, samples: recent.length, probability, weight: Math.max(0, 2 * probability - 1), summary };
    }
    const probability = (successes + .5) / (mass + 1);
    const setup = last.kind === "attack" ? "attacked" : "reinforced";
    const summary = hits === samples
        ? `Every time you ${setup} an outpost, your next march was an attack from there.`
        : hits > samples / 2 && probability <= 0.5
            ? `You used to attack from an outpost after you ${setup} it. Lately you’ve changed plans.`
            : hits > samples / 2
                ? `After you ${setup} an outpost, you usually attacked from there.`
                : hits === 0
                    ? `After you ${setup} an outpost, you never attacked from there on your next march.`
                    : `After you ${setup} an outpost, you sometimes attacked from there and sometimes switched plans.`;
    return { site: last.target, hits, samples, probability, weight: Math.max(0, 2 * probability - 1), summary };
}
// Learn only from the first march after a reachable loss. Older turns have
// less influence so a player can change course or bait a bad prediction.
export function retakeEstimate(events, prior) {
    return responseEstimate(events, "contested", "attack", prior);
}
export function defenseEstimate(events) {
    return responseEstimate(events, "warned", "reinforce");
}
function responseEstimate(events, cue, kind, prior) {
    let mass = 0, attempts = 0, opportunities = 0, hits = 0;
    for (const event of events) {
        mass *= .9;
        hits *= .9;
        if (!event[cue])
            continue;
        opportunities++;
        mass++;
        if (event.kind === kind && event.target === event[cue]) {
            hits++;
            attempts++;
        }
    }
    // At most two effective observations from older matches. Fresh evidence
    // supersedes a rival's prior quickly when the player switches strategies.
    if (prior && prior.length >= 3) {
        const weight = Math.min(2, prior.length / 3) * .6 ** opportunities;
        let estimate = .5;
        for (const reply of prior)
            estimate += .35 * (Number(reply) - estimate);
        hits += weight * estimate;
        mass += weight;
    }
    else if (opportunities < 2)
        return;
    return { attempts, opportunities, probability: (1 + hits) / (2 + mass) };
}
export function attackSizes(history, commitment, preferredKind, share) {
    // Keep small raids and full assaults separate. Averages can predict a force
    // the player never sends. Pool sparse observations with the longer-term read.
    const distributions = new Map();
    return (site, size) => {
        const key = `${site.kind}:${size}`;
        const cached = distributions.get(key);
        if (cached)
            return cached;
        const mix = new Map();
        const estimate = site.kind === preferredKind && share ? share : commitment;
        const count = (fraction) => Math.max(1, Math.min(size, Math.round(size * fraction)));
        mix.set(count(estimate), 2);
        const samples = history.slice(-6).filter(m => m.targetKind === site.kind && m.commitment > 0);
        // Don't count a steady pattern twice when the site-specific model already covers it.
        const varied = new Set(samples.map(m => count(m.commitment))).size > 1;
        if (varied || (samples.length >= 2 && !(site.kind === preferredKind && share))) {
            for (const m of samples) {
                const sent = count(m.commitment);
                mix.set(sent, (mix.get(sent) ?? 0) + 1);
            }
        }
        const total = [...mix.values()].reduce((a, b) => a + b);
        for (const [sent, mass] of mix)
            mix.set(sent, mass / total);
        distributions.set(key, mix);
        return mix;
    };
}
// A threat is conditional on the next march being an attack. A truce removes
// all attack routes. The player's native rules allow attacks from castles and
// stations, whereas Ruby may attack only from stations.
export const forecastPlayer = (state, rawEvents, attacksBlocked = false, routes = new Map(), preference) => {
    const events = readMarchEvents(rawEvents);
    const model = preference;
    const probabilities = model?.probabilities ?? preference;
    const retakes = preference?.retakes;
    const learned = Array.isArray(probabilities) && probabilities.length === 3 &&
        probabilities.every(p => Number.isFinite(p) && p >= 0 && p <= 1) &&
        Math.abs(probabilities.reduce((a, b) => a + b, 0) - 1) < 1e-6 ? probabilities : undefined;
    const style = (i) => learned ? model?.styles?.[i] : undefined;
    const estimate = (i, key, fallback) => {
        const prior = style(i);
        return prior && Number.isFinite(prior[key])
            ? fallback + unit(prior.confidence) * (unit(prior[key]) - fallback) : fallback;
    };
    const preferences = [1, 1, 1];
    const transitions = kinds.map(() => [1, 1, 1]);
    let previousKind;
    let attackMass = 1, reinforceMass = 1, commitment = .55, resistance = .5;
    for (const event of events) {
        for (let i = 0; i < 3; i++) {
            preferences[i] = 1 + (preferences[i] - 1) * .9;
            for (let j = 0; j < 3; j++)
                transitions[i][j] = 1 + (transitions[i][j] - 1) * .9;
        }
        attackMass = 1 + (attackMass - 1) * .9;
        reinforceMass = 1 + (reinforceMass - 1) * .9;
        if (event.kind === "reinforce") {
            reinforceMass++;
            continue;
        }
        commitment += .22 * (event.commitment - commitment);
        attackMass++;
        const kind = kinds.indexOf(event.targetKind);
        preferences[kind]++;
        if (previousKind !== undefined)
            transitions[previousKind][kind]++;
        previousKind = kind;
        resistance += .22 * (event.resistance - resistance);
    }
    const attacks = events.filter(event => event.kind === "attack").length;
    const board = state.monuments ?? [];
    const sources = board.filter(m => m.owner === "player" && marchingTroops(m) > 0 && !(m.frozenMs > 0));
    // Compute routes once per board, then reuse them across candidate replies.
    const targets = attacksBlocked ? [] : board.filter(m => m.owner === "ruby").flatMap(target => {
        const reachable = sources.filter(source => playerRouteOpen(source, target, state.nextTurnBlockedHexes));
        if (!reachable.length)
            return [];
        routes.set(target.name, new Set(reachable.map(m => m.name)));
        const budget = Math.max(1, Math.max(...reachable.map(marchingTroops)) * estimate(kinds.indexOf(target.kind), "force", commitment));
        return [{ ...target, budget }];
    });
    // Keep the general preference, but only repeat a specific route from a
    // launch site the player can still use. Older records may lack a source.
    const launches = new Map();
    const namedTargets = new Map();
    events.forEach((event, i) => {
        if (event.kind !== "attack")
            return;
        if (event.source) {
            const weight = .75 ** (events.length - 1 - i);
            launches.set(event.source, (launches.get(event.source) ?? 0) + weight);
            if (!routes.get(event.target)?.has(event.source))
                return;
        }
        const mass = .9 ** (events.length - 1 - i);
        namedTargets.set(event.target, (namedTargets.get(event.target) ?? 0) + mass);
    });
    // A diffuse model cannot overrule current play. At full confidence the
    // learned distribution still supplies at most half the target-kind weight.
    const trust = learned ? Math.min(.5, Math.max(0, Math.max(...learned) - 1 / 3)) : 0;
    const follow = readFollowThrough(events, preference);
    const choice = preference?.choice;
    const coefficients = validChoice(choice) ? choice : undefined;
    const features = targets.map((t) => [
        Number(!!state.strongholdRoles?.[t.name]), Number(!t.troops), Number(t.origin === "player"),
    ]);
    const weights = targets.map((target, i) => {
        const budget = target.budget;
        const index = kinds.indexOf(target.kind);
        if (index < 0)
            return 0;
        // Preference mass is divided among available monuments of that kind so a
        // realm with six homes and one castle does not manufacture a home bias.
        const count = targets.filter(m => m.kind === target.kind).length;
        const base = preferences[index] / preferences.reduce((a, b) => a + b, 0);
        const row = previousKind === undefined ? preferences : transitions[previousKind];
        const sequence = row[index] / row.reduce((a, b) => a + b, 0);
        const strength = target.troops / Math.max(1, target.troops + budget);
        const live = .6 * base + .4 * sequence;
        const likelihood = learned ? live * (1 - trust) + trust * learned[index] : live;
        const fromFront = follow && routes.get(target.name)?.has(follow.site) ? follow.weight : 0;
        // Repeated launches can point to a new target. One march alone adds
        // no bias, and losing the launch site removes its influence immediately.
        let familiar = 0;
        for (const source of routes.get(target.name) ?? [])
            familiar = Math.max(familiar, (launches.get(source) ?? 0) - 1);
        const adjustment = coefficients?.reduce((sum, w, k) => sum + w * features[i][k], 0) ?? 0;
        return Math.exp(adjustment) * (1 + familiar + 3 * fromFront) * likelihood / count * Math.exp(-3 * Math.abs(strength - estimate(index, "resistance", resistance))) * (1 + (namedTargets.get(target.name) ?? 0));
    });
    const sum = weights.reduce((a, b) => a + b, 0);
    const ranked = targets.map((target, index) => ({
        name: target.name,
        probability: sum ? weights[index] / sum : 0,
        expectedLoss: Math.min(target.troops, target.budget),
        ...(state.strongholdRoles ? { features: features[index] } : {}),
    })).sort((a, b) => b.probability - a.probability || a.name.localeCompare(b.name));
    const readiness = attacksBlocked ? "truce" : !sum ? "no-route" : attacks < 3 ? "learning" : "tracking";
    const predicted = learned ? learned.indexOf(Math.max(...learned)) : -1;
    const favorite = preferences.indexOf(Math.max(...preferences));
    const label = ["homes", "outposts", "castles"][favorite];
    return {
        samples: events.length, attacks, readiness,
        ...(coefficients ? { choice: coefficients } : {}),
        ...(follow ? { follow } : {}),
        ...(Array.isArray(retakes) && retakes.length >= 3 && retakes.length <= 16 &&
            retakes.every(v => typeof v === "boolean") ? { retakes } : {}),
        attackProbability: !sum ? 0 : attackMass / (attackMass + reinforceMass),
        commitment,
        targets: readiness === "truce" || readiness === "no-route" ? [] : ranked,
        ...(learned && trust > .1 && sum ? { preferred: {
                ...(style(predicted) ? { force: estimate(predicted, "force", commitment), resistance: estimate(predicted, "resistance", resistance) } : {}),
                kind: kinds[predicted], confidence: trust * 2,
            } } : {}),
        pattern: attacks < 3 ? "Too few attacks to spot a pattern" : `Your attacks favor ${label}`,
    };
};
export const expectedPlayerDamage = (board, forecast, routes) => {
    const sources = board.filter(m => m.owner === "player");
    return forecast.attackProbability * forecast.targets.reduce((loss, target) => {
        const monument = board.find(m => m.name === target.name && m.owner === "ruby");
        if (!monument)
            return loss;
        const reachable = routes.get(target.name);
        const available = Math.max(0, ...sources.filter(m => reachable?.has(m.name)).map(marchingTroops));
        if (!available)
            return loss;
        const committed = Math.max(1, available * forecast.commitment);
        const capture = committed > monument.troops ? (monument.kind === "home" ? 18 : monument.kind === "castle" ? 25 : 14) : 0;
        return loss + target.probability * (Math.min(monument.troops, committed) + capture);
    }, 0);
};
//# sourceMappingURL=player-trajectory.js.map