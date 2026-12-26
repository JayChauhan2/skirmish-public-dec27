import { playerResponse } from "./player-response.js";
import { fieldMarch, fieldValue, relayValue } from "./soverin/field-events.js";
import { retaliationWeight, opponentProfile } from "./rival-profiles.js";
import { resolveMarch } from "./battle-army.js";
import { playerRouteOpen, rivalCanLaunch } from "./battle-rules.js";
import { forecastCalibration, readForecastRecord } from "./forecast-record.js";
import { attackSizes, defenseEstimate, retakeEstimate, readFollowThrough, readMarchEvents } from "./player-trajectory.js";
import { validateRubyBrainPlan } from "./ruby-brain.js";
import { rapidFireThreat, volleyHits, battleSiteName as label, roomForMarch, spatiallyReachable } from "./sovereign-engine.js";
import { sitePoints } from "./stronghold-roles.js";
import { acceptsPikemen, marchingTroops, readyArrows, canFireArrows } from "./troop-rules.js";
function closingReason(name, margin) {
    if (margin === 0)
        return `Taking ${name} ties the score.`;
    const gap = `${Math.abs(margin)} ${Math.abs(margin) === 1 ? "point" : "points"}`;
    return margin > 0 ? `Taking ${name} puts me ${gap} ahead.` : `Taking ${name} leaves me ${gap} behind.`;
}
function strongholdReason(role, name) {
    switch (role) {
        case "granary": return `I'm attacking ${name}. Its granary helps your homes train troops faster.`;
        case "shrine": return `I'm going for ${name}. I want its shrine to recharge my potions.`;
        case "watchtower": return `I'm attacking ${name}. That watchtower gives you early warning.`;
        case "armoury": return `I'm going for ${name}. Its armoury helps my archers reload faster.`;
        case "bridge_head": return `I'm attacking ${name}. The bridge blocks one hit.`;
    }
}
// Search one march and the strongest immediate counterattack. All scratch state
// belongs to this turn. A work cap keeps unusual boards on the ordinary policy.
export function planMarch(state, roles, forecast, events, record, original, opponent = "Empress Ruby", decisiveOnly = false, letter, grievance = 0, mind) {
    const { archetype, fixedTraits } = opponentProfile(opponent);
    const anger = retaliationWeight(grievance, fixedTraits.vindictiveness);
    const board = state.monuments ?? [];
    if (board.length > 48 || board.some(m => !m.position || m.troops > 32 || m.kind === "node"))
        return;
    const red = board.filter(m => m.owner === "ruby");
    const blue = board.filter(m => m.owner === "player");
    const points = (m) => sitePoints(m.kind, roles[m.name]);
    const total = (sites) => sites.reduce((sum, m) => sum + points(m), 0);
    const lead = total(red) - total(blue);
    const turns = state.playerTurnsLeft ?? 25;
    const closing = turns <= 4 && turns > 0;
    const finalReply = closing && turns <= 2;
    const objective = state.liveContext?.nextTarget;
    const weatherPressure = closing ? 0 : Math.max(0, Math.min(1, Number(state.liveContext?.weatherPressure) || 0));
    let lastCapture;
    const moves = readMarchEvents(events);
    const adaptation = mind && !closing && !decisiveOnly ? playerResponse(mind, moves) : undefined;
    const retake = finalReply ? undefined : retakeEstimate(moves, forecast.retakes);
    const defense = !closing ? defenseEstimate(moves) : undefined;
    const follow = forecast.follow ?? readFollowThrough(moves);
    const history = moves.filter(e => e.kind === "attack");
    // Learn the player's routes even when they alternate between several posts.
    // A move counts once per site. Two unrelated marches retire a pair of old visits.
    const routes = new Map();
    if (!finalReply && moves.length >= 2) {
        for (const post of board) {
            if (post.kind !== "outpost")
                continue;
            let mass = 0, starts = 0, visits = 0;
            for (const move of moves.slice(-6)) {
                const launch = move.source === post.name && move.kind === "attack";
                const visit = launch || move.target === post.name;
                mass = mass * .7 + Number(visit);
                starts += Number(launch);
                visits += Number(visit);
            }
            if (mass < 1.15 || visits < 2)
                continue;
            const evidence = starts >= 2
                ? `You launched ${starts} attacks from ${label(post)}.`
                : `You used ${label(post)} on ${visits} of your last ${Math.min(6, moves.length)} troop moves.`;
            routes.set(post, { weight: Math.min(1, (mass - 1) / 1.4), evidence });
        }
    }
    // If the player has been taking empty sites, price the unguarded gap a
    // march would create. A change of targets must quickly undo this inference.
    const recent = moves.slice(-6).filter(m => m.kind === "attack" && m.source);
    const empty = recent.filter(m => m.resistance === 0).length;
    const raidBias = !finalReply && empty >= 2 ? Math.max(0, recent.reduce((bias, attack) => bias * .65 + (attack.resistance === 0 ? 1 : -1), 0)) : 0;
    const calibration = forecastCalibration(readForecastRecord(record));
    const live = Math.min(1, history.length / 6);
    const trust = forecast.readiness === "tracking" ? calibration * live : 0;
    // Each captured point swings the gap by two. As the required pace rises,
    // spending a turn on a speculative defense costs a chance to catch up.
    const pace = turns > 4 && lead < 0 ? Math.min(1, -lead / (2 * Math.ceil(turns / 2))) : 0;
    const likelihood = new Map(forecast.targets.map(t => [t.name, t.probability * trust]));
    const roster = (m) => Array.from({ length: m.troops }, (_, i) => m.roster?.[i] ?? m.troopKind ?? "pikeman");
    // Estimate where the next volley will land. Share one observation across
    // sites of the same kind, discount old shots and keep two prior misses.
    const rawShots = state.liveContext?.volleyTargets;
    const shots = !finalReply && Array.isArray(rawShots) ? rawShots.slice(-8).flatMap(id => {
        const site = board.find(m => m.name === id);
        return site ? [site] : [];
    }) : [];
    const batteries = shots.length ? blue.filter(m => !m.frozenMs && canFireArrows(m)) : [];
    const exposure = new Map();
    if (batteries.length) {
        const weights = shots.map((_, i) => .8 ** (shots.length - 1 - i));
        const total = 2 + weights.reduce((a, b) => a + b, 0);
        for (const site of board) {
            const peers = board.filter(m => m.kind === site.kind).length;
            exposure.set(site, shots.reduce((sum, m, i) => sum + weights[i] *
                (Number(m === site) + Number(m.kind === site.kind) / peers), 0) / (2 * total));
        }
    }
    const volleyDamage = (site, troops, arrows) => volleyHits(troops, arrows, site.kind === "castle" && state.liveContext?.rubyGuardTower === true, roles[site.name] === "bridge_head");
    const volleyLoss = (site, troops, arrows) => (exposure.get(site) ?? 0) * volleyDamage(site, troops, arrows);
    const mobile = new Map(board.map(m => [m, m.frozenMs > 0 ? 0 : marchingTroops(m)]));
    const strength = (m) => mobile.get(m) ?? 0;
    const front = follow?.weight && !finalReply ? blue.find(m => m.name === follow.site && m.kind === "outpost" && strength(m)) : undefined;
    const fights = new Map();
    const clash = (amount, site, guards, ruby) => {
        const bonus = roles[site.name] === "bridge_head" ? 1 : 0;
        const armory = state.liveContext?.[ruby ? "rubyArmory" : "playerArmory"] === true;
        const key = JSON.stringify([amount, guards, bonus, armory]);
        let result = fights.get(key);
        if (!result) {
            result = resolveMarch(Array(amount).fill("pikeman"), guards, armory ? ["pikeman"] : [], { defenderBonus: bonus });
            fights.set(key, result);
        }
        return result;
    };
    // In overtime the first capture ends play. No counterattack can follow it.
    if (decisiveOnly) {
        for (const source of red) {
            if (!strength(source))
                continue;
            for (const target of blue) {
                if (!rivalCanLaunch(source.kind, target.kind, target.origin) || state.protectedFromRuby?.includes(target.name) ||
                    !spatiallyReachable(source, target, state.blockedHexes))
                    continue;
                const amount = Math.min(strength(source), roomForMarch(source, target));
                if (!amount || !clash(amount, target, roster(target), true).captured)
                    continue;
                const reason = `Taking ${label(target)} wins the battle in overtime.`;
                const order = validateRubyBrainPlan(state, { action: "move_troops", from: source.name, to: target.name, amount, reason }, false);
                if (order)
                    return { order, intent: "capture", adapted: false, nextTarget: undefined };
            }
        }
        return;
    }
    // Capturing an enemy outpost also removes it as a possible reply source.
    const replies = new Map();
    for (const target of board) {
        const held = { ...target, owner: "ruby" };
        replies.set(target, blue.filter(s => s !== target && strength(s) && playerRouteOpen(s, held, state.nextTurnBlockedHexes))
            .sort((a, b) => strength(b) - strength(a)));
    }
    const risks = (target, guards, taken) => {
        if (turns === 1)
            return 0;
        const enemy = replies.get(target)?.find(s => s !== taken);
        if (!enemy)
            return 0;
        return clash(strength(enemy), target, guards, false).captured ? points(target) : 0;
    };
    // Re-evaluate the learned odds after each move. A new capture or an
    // emptied launch site wasn't available to the predictor in that form.
    const choice = !finalReply && forecast.choice;
    const price = (site, count, risk) => {
        if (!choice || !risk)
            return 0;
        const logOdds = (roles[site.name] ? choice[0] : 0) + (count ? 0 : choice[1])
            + (site.origin === "player" ? choice[2] : 0);
        // Difference from even odds, in the same units as a capture. Keep the
        // worst-case defense below even when this player avoids a type of site.
        return risk * 12 * calibration * (1 / (1 + Math.exp(-logOdds)) - .5);
    };
    // Protect the kind of site this player tends to raid, including one we
    // just captured. Count only reachable lanes and taper after missed reads.
    const preference = !finalReply && forecast.preferred;
    const priority = new Map();
    if (preference) {
        const weight = 5 * preference.confidence * calibration;
        for (const site of board) {
            if (site.kind === preference.kind && replies.get(site)?.length)
                priority.set(site, weight);
        }
    }
    // Keep the worst-case check. Also test the force this player usually sends.
    const raids = preference ? recent.filter(m => m.targetKind === preference.kind && m.commitment > 0) : [];
    const share = (preference && preference.force) ||
        (raids.length >= 2 ? raids.reduce((sum, m) => sum + m.commitment, 0) / raids.length : 0);
    const forces = attackSizes(history, forecast.commitment, preference ? preference.kind : undefined, share);
    const captureChance = (site, defenders, launch) => {
        let chance = 0;
        for (const [sent, weight] of forces(site, strength(launch))) {
            if (clash(sent, site, defenders, false).captured)
                chance += weight;
        }
        return chance;
    };
    // Only anticipate publicly visible Shrine refills. Learn where Fire lands
    // and how often the player's usual march would win after those two hits.
    // Estimate how often this player spends a refill. An unused Shrine
    // should not distract a ruler from another front.
    const uses = Number(state.liveContext?.shrineUses);
    const refills = Number(state.liveContext?.shrineRefills);
    const reuse = !closing && Number.isInteger(refills) && Number.isInteger(uses) &&
        uses > 0 && uses <= refills && refills <= 25 ? uses / (refills + 1) : 0;
    const fire = state.liveContext?.fireTargets;
    const shrine = !closing && state.liveContext?.fireRefill === true && Array.isArray(fire)
        ? blue.find(m => roles[m.name] === "shrine") : undefined;
    const fireRisk = new Map();
    if (shrine && Array.isArray(fire)) {
        const seen = fire.slice(-8).map(id => board.find(m => m.name === id)).filter(Boolean);
        for (const site of board) {
            let mass = 0, count = 2;
            for (const hit of seen) {
                mass = mass * .75 + (hit === site ? 1 : hit?.kind === site.kind ? .35 : 0);
                count = count * .75 + 1;
            }
            if (mass)
                fireRisk.set(site, mass / count);
        }
    }
    const fireLoss = (site, defenders, taken) => {
        const chance = fireRisk.get(site);
        if (!chance || !defenders.length || taken === shrine)
            return 0;
        const enemy = replies.get(site)?.find(m => m !== taken);
        if (!enemy)
            return 0;
        return points(site) * chance * (captureChance(site, defenders.slice(0, -2), enemy)
            - captureChance(site, defenders, enemy));
    };
    const likelyLoss = (site, defenders, taken) => {
        const weight = priority.get(site);
        if (!share || !weight)
            return 0;
        const launch = replies.get(site)?.find(m => m !== taken);
        if (!launch)
            return 0;
        // A newly occupied post can become the kind of fight the player seeks.
        // Recalculate resistance after the march, using the surviving garrison.
        const typical = preference && preference.resistance;
        const sent = Math.max(1, strength(launch) * share);
        const resistance = defenders.length / (sent + defenders.length);
        const fit = typeof typical === "number" ? Math.exp(-3 * Math.abs(typical - resistance)) : .5;
        return captureChance(site, defenders, launch) * points(site) * weight * (1 + 2 * fit);
    };
    // Estimate the points at risk across every reachable site, including
    // attacks from a weaker post after the strongest launch site falls.
    // Let live evidence replace the previous matches' prior as attacks accumulate.
    const prior = preference ? preference.confidence * .5 * calibration * (1 - live) : 0;
    const defensiveRisk = prior > trust
        ? new Map(forecast.targets.map(t => [t.name, t.probability * prior])) : likelihood;
    // Marigold can cover a likely attack even when the player changes which
    // kind of site they raid. Only borrow force estimates for the matching kind.
    const expectedLoss = (site, defenders, taken) => {
        const chance = defensiveRisk.get(site.name);
        if (!chance)
            return 0;
        const launch = replies.get(site)?.find(s => s !== taken);
        if (!launch)
            return 0;
        return captureChance(site, defenders, launch) * points(site) * chance * forecast.attackProbability;
    };
    const reserve = (count) => Math.min(count, 3) / 3;
    const cover = (site, before, after, delta) => (priority.get(site) ?? 0) * (.65 * Math.sign(delta) + .35 * (reserve(after) - reserve(before)));
    // A captured outpost can launch a second attack. Cache its possible targets
    // once per turn and check the survivors before giving Cinder credit.
    const followUps = new Map();
    const followPriority = (site) => (routes.get(site)?.weight ?? 0) +
        (roles[site.name] === "shrine" ? reuse : 0);
    if (turns > 2) {
        for (const post of board) {
            if ((post.kind !== "outpost" && post.kind !== "castle") || post.frozenMs)
                continue;
            followUps.set(post, blue.filter(site => site !== post && rivalCanLaunch(post.kind, site.kind, site.origin) && !state.protectedFromRuby?.includes(site.name)
                && spatiallyReachable(post, site, state.nextTurnBlockedHexes ?? state.blockedHexes))
                .sort((a, b) => followPriority(b) - followPriority(a)));
        }
    }
    // A warned player gets one move before the follow-up. Only count a
    // single legal reserve and exclude a site we just captured.
    const reserves = new Map();
    if (defense && defense.probability > .5) {
        for (const post of blue) {
            if (!acceptsPikemen(post) || !roomForMarch(post, post))
                continue;
            reserves.set(post, blue.filter(m => m !== post && strength(m) &&
                playerRouteOpen(m, post, state.nextTurnBlockedHexes)).sort((a, b) => strength(b) - strength(a)));
        }
    }
    const guards = new Map(board.map(m => [m, roster(m)]));
    // Ruby can threaten the post a player tends to empty. Project only the
    // strongest reachable launch for each forecast, divided across equal options.
    const departures = new Map();
    if (archetype === "scout" && trust && !finalReply) {
        for (const site of red) {
            const chance = (likelihood.get(site.name) ?? 0) * forecast.attackProbability;
            const sources = replies.get(site);
            if (!chance || !sources.length)
                continue;
            const force = strength(sources[0]);
            const tied = sources.filter(s => strength(s) === force);
            for (const launch of tied) {
                const openings = departures.get(launch) ?? [];
                for (const [sent, weight] of forces(site, force)) {
                    let removed = 0;
                    const remaining = guards.get(launch).filter(id => id !== "pikeman" || ++removed > sent);
                    openings.push({ guards: remaining, chance: weight * chance / tied.length });
                }
                departures.set(launch, openings);
            }
        }
    }
    // Cinder plans a reply to the player's likely capture. Only value a reserve
    // that can reach the lost site and beat the projected survivors.
    const counterSites = new Map();
    if (archetype === "raider" && trust && turns > 2) {
        for (const post of board) {
            if ((post.kind !== "outpost" && post.kind !== "castle") || post.frozenMs)
                continue;
            counterSites.set(post, red.filter(site => site !== post && likelihood.get(site.name)
                && rivalCanLaunch(post.kind, site.kind, site.origin) && !state.protectedFromRuby?.includes(site.name)
                && spatiallyReachable(post, site, state.nextTurnBlockedHexes ?? state.blockedHexes)));
        }
    }
    // A captured outpost or castle can become Blue's next launch site. Price the
    // strongest continuation, never several attacks on the same turn.
    const chains = new Map();
    const chainRead = follow && moves.at(-1)?.kind === "attack" ? follow.weight : 0;
    if (turns > 2) {
        for (const post of red) {
            if ((post.kind !== "outpost" && post.kind !== "castle") || !replies.get(post)?.length)
                continue;
            const origin = { ...post, owner: "player", troops: 1, roster: ["pikeman"], frozenMs: 0 };
            const reachable = red.filter(site => site !== post && playerRouteOpen(origin, site, state.nextTurnBlockedHexes));
            if (reachable.length)
                chains.set(post, reachable);
        }
    }
    const initial = new Map(red.map(site => [site, risks(site, guards.get(site))]));
    const likely = new Map(red.map(site => [site, likelyLoss(site, guards.get(site))]));
    const defending = !finalReply && archetype === "guardian" && (trust > 0 || prior > 0);
    const losses = new Map(defending ? red.map(site => [site, expectedLoss(site, guards.get(site))]) : []);
    const threatened = front ? red.filter(site => replies.get(site)?.includes(front) &&
        clash(strength(front), site, guards.get(site), false).captured) : [];
    const pressure = front && follow ? follow.weight * 12 : 0;
    let best, neutral;
    const finalists = [];
    let work = 0;
    for (const source of red) {
        const available = strength(source);
        if (!available)
            continue;
        // Find the largest force that still blocks the learned follow-up, including bridge and armory bonuses.
        let safe = available;
        if (front && replies.get(source)?.includes(front) && !threatened.includes(source)) {
            const guardsHere = guards.get(source);
            while (safe > 0) {
                let sent = 0;
                const remaining = guardsHere.filter(id => id !== "pikeman" || ++sent > safe);
                if (!clash(strength(front), source, remaining, false).captured)
                    break;
                safe--;
            }
        }
        for (const target of board) {
            const attack = target.owner === "player";
            if (target.owner === "neutral" || source === target || state.protectedFromRuby?.includes(target.name))
                continue;
            if (attack ? !rivalCanLaunch(source.kind, target.kind, target.origin) : !acceptsPikemen(target))
                continue;
            if (!spatiallyReachable(source, target, state.blockedHexes))
                continue;
            const limit = Math.min(available, roomForMarch(source, target));
            if (limit < 1)
                continue;
            const defenders = guards.get(target);
            const route = routes.get(target);
            const raider = replies.get(target)?.find(m => routes.has(m) && clash(strength(m), target, defenders, false).captured);
            const enemy = replies.get(target)?.[0];
            const guardCount = enemy ? strength(enemy) - target.troops : 0;
            const required = target.troops + 1 + Number(roles[target.name] === "bridge_head") - Number(state.liveContext?.rubyArmory === true);
            const choices = new Set([limit, limit - 1, attack ? Math.max(1, required) : guardCount,
                Math.ceil(limit / 2), source.name === original.from && target.name === original.to ? original.amount : 0]);
            if (safe < limit && target !== front)
                choices.add(safe);
            const warning = state.liveContext?.fieldWarning;
            const response = !attack && fieldMarch(warning, source.name, target.name, source.troops, target.troops);
            if (response && response > 0 && response <= limit)
                choices.add(response);
            // Bramble can keep reserves at a predicted target instead of sending half
            // its troops. Test the smallest winning raid against the actual garrison.
            if (!finalReply && !attack && archetype === "trader") {
                const posted = strength(target);
                for (const site of followUps.get(target) ?? []) {
                    const wins = (extra) => clash(posted + extra, site, guards.get(site), true).captured;
                    if (wins(0) || !wins(limit))
                        continue;
                    let extra = 1;
                    while (extra < limit && !wins(extra))
                        extra++;
                    choices.add(extra);
                }
            }
            if (defending && !attack && enemy && losses.get(target)) {
                // Test the actual fight. A bridge or armory changes the guard count.
                for (const force of forces(target, strength(enemy)).keys()) {
                    for (let extra = 1; extra <= limit; extra++) {
                        if (clash(force, target, defenders.concat(Array(extra).fill("pikeman")), false).captured)
                            continue;
                        choices.add(extra);
                        break;
                    }
                }
            }
            for (const amount of choices) {
                if (!amount || amount < 1 || amount > limit)
                    continue;
                if (++work > 256)
                    return;
                const fight = attack ? clash(amount, target, defenders, true) : undefined;
                if (fight && !fight.captured)
                    continue;
                const holding = fight?.roster ?? defenders.concat(Array(amount).fill("pikeman"));
                let removed = 0;
                const left = guards.get(source).filter(id => id !== "pikeman" || ++removed > amount);
                const taken = attack ? target : undefined;
                const exposed = risks(source, left, taken);
                const recapture = risks(target, holding, taken);
                const letterValue = !closing && !attack && target.name === letter?.target && !recapture && !exposed
                    ? initial.get(target) * letter.credibility * (archetype === "guardian" ? 21 : archetype === "raider" ? 12 : 17)
                    : 0;
                let worst = Math.max(exposed, recapture);
                let continuation = 0, predictedChain = 0, invasion = 0;
                let learned = 0, protectedValue = 0, volleyRisk = 0;
                if (batteries.length) {
                    const arrows = Math.max(0, ...batteries.map(m => m === taken ? 0 : readyArrows(m)));
                    if (!attack && volleyDamage(target, holding.length, arrows) === holding.length)
                        volleyRisk = exposure.get(target) ?? 0;
                    const spared = volleyLoss(source, source.troops, arrows) - volleyLoss(source, left.length, arrows)
                        + volleyLoss(target, attack ? 0 : target.troops, arrows) - volleyLoss(target, holding.length, arrows);
                    // A likely shot can break a tie, never outweigh a capture by itself.
                    learned += 4 * Math.tanh(spared);
                }
                if (fireRisk.size) {
                    const saved = fireLoss(source, guards.get(source)) - fireLoss(source, left, taken)
                        + (attack ? 0 : fireLoss(target, defenders)) - fireLoss(target, holding, taken);
                    learned += 12 * saved;
                }
                let defended;
                // Price a fragile capture against the player's actual response to a loss.
                // Avoid counting a blocked route, an expired opportunity or a truce.
                const contested = attack && replies.get(target)?.some(s => s !== taken);
                if (retake && contested && recapture)
                    learned -= (retake.probability - .5) * 24 * recapture;
                if (attack && recapture)
                    learned -= likelyLoss(target, holding, taken);
                if (attack && choice)
                    learned -= price(target, holding.length, recapture);
                for (const site of red) {
                    const old = initial.get(site);
                    const next = site === source ? exposed : site === target ? recapture
                        : taken && replies.get(site)?.[0] === taken ? risks(site, guards.get(site), taken) : old;
                    const onward = next && chains.get(site);
                    if (onward) {
                        const launch = replies.get(site).find(m => m !== taken);
                        const after = site === source ? left : site === target ? holding : guards.get(site);
                        const survivors = clash(strength(launch), site, after, false).roster.filter(id => id === "pikeman").length;
                        let openings = 0;
                        if (survivors)
                            for (const prize of onward) {
                                const defense = prize === source ? left : prize === target ? holding : guards.get(prize);
                                if (!clash(survivors, prize, defense, false).captured)
                                    continue;
                                continuation = Math.max(continuation, points(prize));
                                if (!old && !initial.get(prize))
                                    openings++;
                                const chance = (likelihood.get(site.name) ?? 0) * forecast.attackProbability;
                                predictedChain = Math.max(predictedChain, points(prize) * (chance + chainRead * (1 - chance)));
                            }
                        // A player who can reach several previously safe sites can
                        // switch targets after we reinforce one. Count one capture.
                        if (openings > 1)
                            invasion = 1;
                    }
                    worst = Math.max(worst, next);
                    if (choice && (old !== next || site === source || site === target)) {
                        const count = site === source ? left.length : site === target ? holding.length : site.troops;
                        learned += price(site, site.troops, old) - price(site, count, next);
                    }
                    if (defending && (site === source || site === target || (taken && taken === replies.get(site)?.[0]))) {
                        const guardsAfter = site === source ? left : site === target ? holding : guards.get(site);
                        const change = losses.get(site) - expectedLoss(site, guardsAfter, taken);
                        learned += 30 * change;
                        if (change > 0)
                            defended = site;
                    }
                    if (share && priority.has(site) && (site === source || site === target || (taken && replies.get(site)?.[0] === taken))) {
                        const after = site === source ? left : site === target ? holding : guards.get(site);
                        const change = likely.get(site) - (next ? likelyLoss(site, after, taken) : 0);
                        learned += change;
                        if (change > 0)
                            defended = site;
                    }
                    if (next < old && site !== source && site !== target)
                        protectedValue = Math.max(protectedValue, priority.get(site) ?? 0);
                    learned += (old - next) * (likelihood.get(site.name) ?? 0) * 15;
                }
                if (priority.size) {
                    // Prefer denying a raid or keeping a reserve over a thin occupation.
                    learned += protectedValue + cover(source, source.troops, left.length, initial.get(source) - exposed);
                    learned += cover(target, attack ? 0 : target.troops, holding.length, (attack ? 0 : initial.get(target)) - recapture);
                }
                if (raidBias) {
                    const gap = (exposed && !left.length ? exposed : 0) + (recapture && !holding.length ? recapture : 0);
                    const covered = !attack && !target.troops && !recapture ? initial.get(target) : 0;
                    learned += (covered - gap) * raidBias * (archetype === "guardian" ? 4 : 3);
                }
                const gain = attack ? points(target) : 0;
                const secureGain = Math.max(0, gain - recapture);
                learned += pace * secureGain * forecast.attackProbability * trust * 6;
                const saved = !attack && initial.get(target) > recapture;
                // A staging move needs a concrete, reachable follow-up.
                // Moving the same force between posts that already reach the same
                // target creates no threat. Saving a post still counts independently.
                const staging = !attack && followUps.get(target)?.find(site => (saved || available < strength(target) + amount || !followUps.get(source)?.includes(site))
                    && !clash(strength(target), site, guards.get(site), true).captured
                    && clash(strength(target) + amount, site, guards.get(site), true).captured);
                // A home can be two marches from the front. Only commit reserves if
                // the palace can pass them on and the outpost can then win a fight.
                let via, goal;
                if (!attack && turns >= 6 && source.kind === "home" && target.kind === "castle" &&
                    !target.frozenMs && !recapture && !exposed && !staging) {
                    for (const post of red) {
                        const targets = followUps.get(post);
                        if (post.kind !== "outpost" || !targets?.length || !acceptsPikemen(post) || (lead >= 0 && initial.get(post)) ||
                            spatiallyReachable(source, post, state.blockedHexes) ||
                            !spatiallyReachable(target, post, state.nextTurnBlockedHexes ?? state.blockedHexes))
                            continue;
                        const room = roomForMarch(target, post);
                        const before = strength(post) + Math.min(room, strength(target));
                        const after = strength(post) + Math.min(room, strength(target) + amount);
                        for (const site of targets) {
                            if (goal && points(goal) >= points(site))
                                continue;
                            if (clash(before, site, guards.get(site), true).captured ||
                                !clash(after, site, guards.get(site), true).captured)
                                continue;
                            via = post;
                            goal = site;
                        }
                    }
                }
                const needsRead = !attack && !saved && !staging && !goal;
                let ambush;
                if (departures.size && !recapture && !exposed && !staging) {
                    const force = holding.filter(id => id === "pikeman").length;
                    let value = 0;
                    for (const site of followUps.get(target) ?? []) {
                        let benefit = 0;
                        for (const opening of departures.get(site) ?? []) {
                            if (!force || !clash(force, site, opening.guards, true).captured ||
                                (!attack && clash(strength(target), site, opening.guards, true).captured))
                                continue;
                            benefit += opening.chance * points(site);
                        }
                        if (benefit > value) {
                            value = benefit;
                            ambush = site;
                        }
                    }
                    learned += value * 12;
                }
                if (needsRead && defended !== target && !ambush)
                    continue;
                const margin = lead + 2 * (gain - worst);
                const finish = turns <= 2 && turns > 0 ? Math.sign(margin) * 60 : 0;
                // Same combat and scoring rules. Ignore style when the result is within reach.
                const followUp = attack && !recapture && followUps.get(target)?.find(site => clash(holding.filter(id => id === "pikeman").length, site, guards.get(site), true).captured);
                let counter;
                let style = goal ? points(goal) * (archetype === "raider" ? 5 : 2) : 0;
                if (warning) {
                    style += relayValue(warning, board, source.name, target.name, left.length, holding.length) ??
                        fieldValue(warning, source.name, source.troops, left.length)
                            + fieldValue(warning, target.name, target.troops, holding.length, attack);
                }
                // In poor visibility keep a reserve against the player's likely counter. Combat rules stay fixed.
                if (weatherPressure && attack) {
                    const risk = retake?.probability ?? forecast.attackProbability;
                    style -= weatherPressure * (1 + risk * 3) * Math.min(1, recapture + exposed + Number(!left.length));
                }
                if (staging && staging.name === objective && !recapture)
                    style += 5;
                let secondPost;
                let bait, second, fork;
                // Evaluate the landing force, including bridge losses, before committing
                // reserves. An opponent who often retakes sites makes a thin raid risky.
                let landing;
                if (staging && !finalReply && !saved && !recapture && !exposed && archetype !== "scout") {
                    const force = strength(target) + amount;
                    const result = clash(force, staging, guards.get(staging), true);
                    const vulnerable = risks(staging, result.roster);
                    const survivors = result.roster.filter(id => id === "pikeman").length;
                    const lane = survivors && followUps.get(staging)?.find(site => clash(survivors, site, guards.get(site), true).captured);
                    if (vulnerable && retake)
                        learned -= retake.probability * vulnerable * 5;
                    if (archetype === "guardian") {
                        // Secure a valuable launch site and avoid a quick recapture.
                        style += points(target) * 2 + points(staging) - vulnerable * 3;
                    }
                    else if (archetype === "trader") {
                        style += points(staging) * 2 - (force - survivors) - vulnerable;
                    }
                    else if (lane && !vulnerable && turns > 4) {
                        landing = lane;
                        style += 2 * points(lane) + Math.min(3, survivors);
                    }
                }
                if (!finalReply) {
                    if (archetype === "guardian") {
                        // Prefer durable gains, especially when the player threatens two sites.
                        style += Number(saved) * 7 - exposed * 4 - recapture * 4 - Number(!left.length) * 2
                            + Math.min(left.length, 2) + Math.min(holding.length, 2);
                    }
                    else if (archetype === "trader") {
                        // A habitual retake can open another site for the reserve.
                        // Count only forces that both win the retake and leave that site open.
                        if (attack && recapture && !exposed && retake && retake.probability > .5 && enemy &&
                            points(enemy) >= gain) {
                            let reserve = 0;
                            for (const post of red) {
                                if (followUps.get(post)?.includes(enemy))
                                    reserve = Math.max(reserve, post === source ? available - amount : strength(post));
                            }
                            const defenders = guards.get(enemy);
                            if (reserve && !clash(reserve, enemy, defenders, true).captured) {
                                let chance = 0;
                                for (const [sent, weight] of forces(target, strength(enemy))) {
                                    if (!clash(sent, target, holding, false).captured)
                                        continue;
                                    let removed = 0;
                                    const remaining = defenders.filter(id => id !== "pikeman" || ++removed > sent);
                                    if (clash(reserve, enemy, remaining, true).captured)
                                        chance += weight;
                                }
                                if (chance) {
                                    bait = enemy;
                                    learned += 12 * points(enemy) * chance * (retake.probability - .5) * 2;
                                }
                            }
                        }
                        // Raid cheaply and keep reserves unless the new position needs them.
                        if (attack && !exposed && !bait && (!recapture || (retake && retake.probability > .5))) {
                            second = followUps.get(source)?.find(site => site !== target && (!recapture || points(site) >= gain) &&
                                clash(available - amount, site, guards.get(site), true).captured);
                            if (second) {
                                // Keeping two raids possible matters most if the player is likely to commit elsewhere.
                                if (recapture && retake)
                                    learned += 12 * retake.probability * points(second);
                                else {
                                    style += 4 * points(second);
                                    learned += 8 * forecast.attackProbability * (trust - (likelihood.get(source.name) ?? 0)) * points(second);
                                }
                            }
                        }
                        // Keep reserves where they can raid. A safe home can't launch a second attack.
                        if (staging && source.kind !== "outpost" && !exposed && !recapture) {
                            fork = followUps.get(target)?.find(site => site !== staging &&
                                clash(strength(target) + amount, site, guards.get(site), true).captured);
                        }
                        style += (attack ? 3 - Math.min(3, target.troops) : 0) + amount * (fork ? .8 : -.7) - recapture * 4;
                    }
                    else if (archetype === "raider") {
                        // A chain needs both a launch site and a secure route behind it.
                        // Only charge for risks this move creates.
                        const first = followUp || staging;
                        if (first && !recapture && !exposed) {
                            const force = holding.filter(id => id === "pikeman").length;
                            fork = followUps.get(target)?.find(site => site !== first && clash(force, site, guards.get(site), true).captured);
                            // Keep a second front open when the same force cannot reach both sites.
                            if (!fork && !worst) {
                                for (const post of red) {
                                    if (post === target)
                                        continue;
                                    const reserve = strength(post) - (post === source ? amount : 0);
                                    if (!reserve)
                                        continue;
                                    fork = followUps.get(post)?.find(site => site !== first && site !== target &&
                                        clash(reserve, site, guards.get(site), true).captured);
                                    if (fork) {
                                        secondPost = post;
                                        break;
                                    }
                                }
                            }
                            if (fork) {
                                // Even if the player reinforces one site, the other remains exposed.
                                style += 6 * Math.min(points(first), points(fork));
                                learned += 10 * trust * (1 - forecast.attackProbability);
                                // Value the alternative capture when Blue tends to reinforce the warned site.
                                if (defense)
                                    learned += 12 * Math.min(points(first), points(fork)) * Math.max(0, 2 * defense.probability - 1);
                            }
                        }
                        if (!recapture && counterSites.has(target)) {
                            const force = holding.filter(id => id === "pikeman").length;
                            let value = 0;
                            for (const site of counterSites.get(target)) {
                                const launch = replies.get(site)?.find(m => m !== taken);
                                if (!launch)
                                    continue;
                                let probability = 0;
                                for (const [sent, weight] of forces(site, strength(launch))) {
                                    const reply = clash(sent, site, site === source ? left : guards.get(site), false);
                                    if (!reply.captured || !force || !clash(force, site, reply.roster, true).captured)
                                        continue;
                                    if (!attack && strength(target) && clash(strength(target), site, reply.roster, true).captured)
                                        continue;
                                    probability += weight;
                                }
                                const chance = probability * likelihood.get(site.name) * forecast.attackProbability * points(site);
                                if (chance > value) {
                                    counter = site;
                                    value = chance;
                                }
                            }
                            learned += value * 12;
                        }
                        const breach = Math.max(0, exposed - initial.get(source));
                        style += (followUp ? 6 : 0) + (attack && !recapture && target.kind === "outpost" ? 4 : 0)
                            + (attack || staging ? Math.min(6, holding.length) * 1.5 : 0) - 5 * breach;
                    }
                }
                // Recheck capture, treaty and counterattack before pursuing last turn’s plan.
                const pursuing = !finalReply && attack && objective === target.name && !recapture;
                const interrupts = pressure > 0 && threatened.length > 0 && (taken === front || (!attack && threatened.includes(target)
                    && !clash(strength(front), target, holding, false).captured));
                if (interrupts)
                    learned += pressure;
                // Don't trade a secure new outpost for an equally vulnerable one.
                if (amount > safe && taken !== front) {
                    const trade = taken?.kind === "outpost" && replies.get(taken)?.includes(front) &&
                        clash(strength(front), taken, holding, false).captured ? points(taken) : 0;
                    learned -= pressure * Math.max(0, points(source) - trade);
                }
                // Never score a raid we lose immediately or a defense that still falls.
                const block = !attack && saved && !recapture && raider ? routes.get(raider) : undefined;
                const raid = attack && !recapture ? route : undefined;
                // Cinder can cut a route one turn ahead. Only count a second
                // attack if the actual survivors can take that site from here.
                const next = followUp || (!saved && staging);
                // Discount a fragile follow-up in proportion to observed responses.
                // A second winning route or enough extra troops defeats that defense.
                const reserve = next && !fork && !recapture && reserves.get(next)?.find(m => m !== taken);
                if (reserve && next && defense) {
                    const extra = Math.min(strength(reserve), roomForMarch(reserve, next));
                    const force = holding.filter(id => id === "pikeman").length;
                    const reinforced = guards.get(next).concat(Array(extra).fill("pikeman"));
                    if (!clash(force, next, reinforced, true).captured)
                        learned -= 8 * points(next) * (2 * defense.probability - 1);
                }
                const stage = next && !recapture ? routes.get(next) : undefined;
                const denyRefill = reuse && !recapture && attack && roles[target.name] === "shrine";
                const cutSupply = reuse && !recapture && next && roles[next.name] === "shrine";
                if (denyRefill || cutSupply)
                    learned += reuse * (denyRefill ? 10 : 5);
                const rapidFire = attack && !closing ? rapidFireThreat(state, target) : 0;
                if (adaptation && !recapture && !exposed) {
                    // Influence close decisions only after evaluating legal routes and losses.
                    const depth = Math.min(3, holding.length);
                    const cover = Math.min(2, left.length);
                    const resolve = Math.max(-1, Math.min(1, adaptation.counter - adaptation.diplomacy * .65));
                    style += attack ? 2 * adaptation.counter + resolve * depth + adaptation.reserve * cover
                        : adaptation.reserve * (saved ? 4 + depth * Math.min(1, Math.max(0, 1.5 * adaptation.risk)) : 1);
                }
                style += rapidFire;
                // Break close calls only after checking exposure, recapture and the endgame.
                if (!closing && !recapture && !exposed && left.length) {
                    const preference = opponent === "Queen Astrid" ? saved
                        : opponent === "Sultan Azran" ? attack && points(target) > 1 && amount <= 3
                            : opponent === "Lady Elowen" ? attack && target.troops === 1
                                : opponent === "King Rorik" ? attack && amount >= 3
                                    : opponent === "Empress Ren" ? !attack && staging
                                        : opponent === "Lord Vesper" ? attack && target.kind === "outpost"
                                            : opponent === "Duchess Aurelia" ? attack && target.kind === "home"
                                                : opponent === "King Magnus" ? attack && target.origin === "ruby"
                                                    : opponent === "Queen Nalia" ? attack && !target.troops
                                                        : opponent === "Admiral Drake" && attack && next;
                    if (preference)
                        style += 3 + weatherPressure * 2;
                }
                // Spend more to hold a retaliation, without sacrificing a castle or chasing a lost endgame.
                if (anger && attack && !closing && !exposed && !recapture && left.length)
                    style += anger * (Math.min(4, holding.length) + (target.origin === "ruby" ? 3 : 0));
                const read = block ?? raid ?? stage;
                if (read && !interrupts) {
                    const priority = block ? (archetype === "guardian" ? 15 : 10)
                        : raid ? (archetype === "trader" ? 13 : archetype === "raider" ? 12 : 9)
                            : (archetype === "raider" ? 10 : 6);
                    learned += read.weight * priority;
                }
                // When behind with two moves left, set up a reachable capture before the last reply.
                const push = closing && lead < 0 && turns > 2 && staging && !recapture ? staging : undefined;
                const comeback = push ? points(push) * 10 + Math.min(2, clash(strength(target) + amount, push, guards.get(push), true).roster.length) * 2 : 0;
                // Avoid opening a free route into a secure palace.
                const palaceRisk = source.kind === "castle" && !initial.get(source) && exposed && !left.length && turns > 2 ? 6 : 0;
                // Discount a second capture. We get a reply between the two moves.
                learned -= (predictedChain + invasion * chainRead) * 4;
                // With one more reply after this, use the ruler's plan to choose
                // between close finishes without trading away a clear scoring lead.
                if (closing && !finalReply) {
                    style = 3 * Math.tanh(style / 8);
                    learned = 4 * Math.tanh(learned / 10);
                }
                else if (learned < 0) {
                    // Multiple predictors can warn about the same counterattack.
                    // Bound extra risk beyond the worst reply already in the score.
                    learned = 12 * Math.tanh(learned / 12);
                }
                // A projected capture is worth less if the player can erase the
                // entire staging force with the same volley they keep using.
                const score = comeback * (1 - volleyRisk) - invasion * 8 - (closing ? continuation * 2 : 0) - palaceRisk + Number(pursuing) * 5 + style + finish + gain * 12 + pace * secureGain * 4 - worst * (closing ? 12 : 8) - exposed * 2 - recapture * 2
                    + Number(saved) * 6 + Number(Boolean(staging)) * 4 + Math.min(3, holding.length) * .35
                    - Number(!left.length) * 1.4 - amount * .08 + (attack ? Math.min(target.troops, 5) * .6 : 0);
                const name = label(target);
                const hits = history.filter(e => e.target === target.name).length;
                const first = followUp || staging;
                const responding = amount === response ? warning : undefined;
                const reason = responding?.kind === "Escort" ? `I’m sending guards to meet the caravan at ${name}.`
                    : responding?.kind === "Raiders" ? (responding.target === source.name
                        ? `I’m pulling back from ${label(source)} before the raiders arrive.`
                        : `Four guards at ${name} will turn the raiders back.`)
                        : responding?.kind === "Saboteurs"
                            ? `I’m putting guards at ${name}. Those spies won’t stop training.`
                            : rapidFire ? `Your archers reload faster now. I’m taking ${name} to stop them firing.`
                                : archetype === "guardian" && !closing && attack && target.origin === "ruby" &&
                                    moves.at(-1)?.kind === "attack" && moves.at(-1)?.target === target.name
                                    ? (hits > 1 ? `You’ve attacked ${name} ${hits} times. ` : "") +
                                        `I’m taking back ${name} from ${label(source)}.` +
                                        (holding.length ? ` I’ll leave ${holding.length} ${holding.length === 1 ? "guard" : "guards"} there.` : "")
                                    : goal && via ? `I’m sending troops to the palace so they can reach ${label(goal)} through ${label(via)}.`
                                        : bait ? `I’m taking ${name}. If you move troops out of ${label(bait)}, I can strike there.`
                                            : landing && staging && !fork ? `I’m moving to ${name}. Taking ${label(staging)} would put ${label(landing)} in reach.`
                                                : secondPost && fork && first ? `I can attack ${label(first)} from ${name} or ${label(fork)} from ${label(secondPost)}.`
                                                    : fork && first ? `From ${name}, I can attack either ${label(first)} or ${label(fork)} next.`
                                                        : second ? `I’m taking ${name}. I still have enough troops at ${label(source)} to take ${label(second)}.`
                                                            : push ? `I’m behind. From ${name}, I can attack ${label(push)} next turn.` : attack
                                                                ? closing && turns > 1 && gain > 1
                                                                    ? closingReason(name, lead + 2 * gain)
                                                                    : target.kind === "castle" ? (target.origin === "ruby" ? "I’m taking back my castle. It’s worth three points." : "Your castle is worth three points. I’m going for it.")
                                                                        : pursuing && roles[target.name] ? strongholdReason(roles[target.name], name)
                                                                            : followUp ? `From ${name}, I can attack ${label(followUp)} next.`
                                                                                : !closing && archetype === "trader" && !target.troops && left.length ? `I’m sending ${amount} to ${name} and keeping guards at ${label(source)}.`
                                                                                    : roles[target.name] ? strongholdReason(roles[target.name], name)
                                                                                        : target.origin === "ruby" ? hits > 1 ? `You’ve attacked ${name} ${hits} times. I’m taking it back with ${amount} ${amount === 1 ? "troop" : "troops"}.`
                                                                                            : `I’m taking back ${name}.`
                                                                                            : !target.troops ? `${name} has no guards. I'm moving in.`
                                                                                                : left.length ? `I'm attacking ${name} and leaving guards at ${label(source)}.`
                                                                                                    : `I'm sending everyone from ${label(source)} to attack ${name}.`
                                                                : saved ? hits >= 2 ? `You've attacked ${name} ${hits} times. I'm sending more guards.`
                                                                    : `You can reach ${name}. I'm moving troops there to defend it.`
                                                                    : staging && archetype === "guardian" && roles[target.name]
                                                                        ? `I’m guarding ${name}. It’s worth two points and I can attack ${label(staging)} from there.`
                                                                        : staging && archetype === "trader" && left.length
                                                                            ? `I’m sending ${amount} to ${name} to threaten ${label(staging)}. The rest stay at ${label(source)}.`
                                                                            : staging ? `I’m moving troops to ${name}. From there I can attack ${label(staging)}.`
                                                                                : `I’m reinforcing ${name}.`;
                const intent = !attack ? saved || defended === target ? "protect" : "stage"
                    : followUp ? "chain" : roles[target.name] ? "stronghold" : !target.troops ? "unguarded" : "capture";
                const nextTarget = goal?.name ?? (target.kind === "castle" && staging ? staging.name : undefined) ?? push?.name ?? bait?.name ?? second?.name ?? (followUp ? followUp.name : ambush?.name ?? (!saved && defended !== target && staging ? staging.name : undefined));
                // A partial defense may stop a small raid but lose to a larger one.
                const mixed = !attack && defended === target && enemy && forces(target, strength(enemy)).size > 1;
                const explanation = denyRefill ? `You used a potion the Shrine restored. I’m taking ${name} to stop more refills.`
                    : cutSupply && next ? `You’ve used the Shrine’s refills. From ${name}, I can take it next turn.`
                        : fork && defense && defense.probability > .5 && defense.attempts * 2 > defense.opportunities
                            ? `You reinforced my target ${defense.attempts} out of ${defense.opportunities} times. ${reason}`
                            : bait ? reason : mixed
                                ? `You can send up to ${strength(enemy)} from ${label(enemy)}. I’m adding ${amount} ${amount === 1 ? "guard" : "guards"} at ${name}.`
                                : ambush && !followUp
                                    ? `If you send troops away from ${label(ambush)}, I can strike from ${name}.`
                                    : counter
                                        ? `If you take ${label(counter)}, I’ll be ready to strike back from ${name}.`
                                        : retake && contested && !recapture && retake.probability > .65
                                            ? retake.opportunities < 2 || retake.attempts <= retake.opportunities / 2
                                                ? `You often fight to take sites back. I’m leaving guards at ${name}.`
                                                : `You tried to retake ${retake.attempts} of the last ${retake.opportunities} sites you could reach. I’m sending enough to hold ${name}.`
                                            : !interrupts && read ? read.evidence + (block
                                                ? ` I’m guarding ${name} against an attack from there.`
                                                : raid ? ` I’m taking it to cut off that route.`
                                                    : ` From ${name}, I can attack ${next && label(next)} next.`)
                                                : defended && preference && defended.kind === preference.kind && raids.length >= 2 ? `You attacked ${defended.kind === "castle" ? "castles" : defended.kind === "outpost" ? "outposts" : "homes"} ${raids.length} times recently. ${attack
                                                    ? `Taking ${name} stops you attacking ${label(defended)} from there.`
                                                    : `I’m sending guards to ${name} to stop your next attack.`}`
                                                    : defending && defended === target && enemy
                                                        ? `I think you’ll attack ${target.kind === "castle" ? "my palace" : name} from ${label(enemy)}. I’m sending guards.` : undefined;
                // A truce costs a whole turn. Prefer a secure gain, or keep pressure
                // on a tied or losing board when the second attack is already funded.
                const preferAttack = attack && !recapture && !exposed && (gain > worst ||
                    (lead <= 0 && gain === worst && !!(second || fork || (followUp && archetype === "raider"))));
                const option = { safe, margin, preferAttack, read: explanation, interrupts, nextTarget, from: source.name, to: target.name, amount, score, learned: learned + letterValue, letterValue, reason, intent };
                if (turns === 4 || (archetype === "guardian" && turns > 4))
                    finalists.push(option);
                if (turns === 2 && lead < 0 && attack && (!lastCapture || score > lastCapture.score))
                    lastCapture = option;
                if (!needsRead && (!neutral || score > neutral.score))
                    neutral = option;
                if (!best || score + option.learned > best.score + best.learned)
                    best = option;
            }
        }
    }
    // Marigold checks the strongest replies to each route, keeping the force
    // chosen for this player. At the finish every ruler also compares troop counts.
    // Project captures only. Keep the normal plan if the search exceeds its budget.
    // Keep a learned interception when the search assumes a different reply.
    if (best && finalists.length > 1 && (closing || !best.interrupts)) {
        const ranked = finalists.sort((a, b) => b.score + b.learned - a.score - a.learned);
        const routes = new Map();
        for (const source of board) {
            if (source.owner === "neutral" || (source.kind !== "outpost" && source.kind !== "castle"))
                continue;
            const mover = { ...source, owner: "player", troops: 1, roster: ["pikeman"], frozenMs: 0 };
            routes.set(source, board.filter(t => t.owner !== "neutral" && t !== source && playerRouteOpen(mover, { ...t, owner: "ruby" }, state.nextTurnBlockedHexes)));
        }
        // Reuse the roster and clash caches. No new path search inside the tree.
        const ours = new Set(red);
        let budget = 3200;
        const search = (remaining, margin, alpha, beta) => {
            const ruby = remaining === 2;
            let value = ruby ? -Infinity : Infinity;
            for (const [source, targets] of routes) {
                if (ours.has(source) !== ruby || (remaining === 3 && source.frozenMs))
                    continue;
                const army = guards.get(source);
                const force = army.filter(id => id === "pikeman").length;
                if (!force)
                    continue;
                for (const target of targets) {
                    if (ours.has(target) === ruby || (ruby && (!rivalCanLaunch(source.kind, target.kind, target.origin) || state.protectedFromRuby?.includes(target.name))))
                        continue;
                    if (--budget < 0)
                        return margin;
                    const defenders = guards.get(target);
                    const result = clash(force, target, defenders, ruby);
                    if (!result.captured)
                        continue;
                    const after = margin + (ruby ? 2 : -2) * points(target);
                    if (remaining === 1) {
                        value = Math.min(value, after);
                        if (value <= alpha)
                            return value;
                        continue;
                    }
                    const minimum = force - result.roster.length + 1;
                    for (const amount of minimum === force ? [force] : [minimum, force]) {
                        let sent = 0;
                        guards.set(source, army.filter(id => id !== "pikeman" || ++sent > amount));
                        guards.set(target, amount === force ? result.roster : ["pikeman"]);
                        if (ruby)
                            ours.add(target);
                        else
                            ours.delete(target);
                        const outcome = search(remaining - 1, after, alpha, beta);
                        if (ruby)
                            ours.delete(target);
                        else
                            ours.add(target);
                        guards.set(source, army);
                        guards.set(target, defenders);
                        if (budget < 0)
                            return margin;
                        value = ruby ? Math.max(value, outcome) : Math.min(value, outcome);
                        if (ruby)
                            alpha = Math.max(alpha, value);
                        else
                            beta = Math.min(beta, value);
                        if (alpha >= beta)
                            return value;
                    }
                }
            }
            return Number.isFinite(value) ? value : remaining === 1 ? margin : search(remaining - 1, margin, alpha, beta);
        };
        let finish = -Infinity;
        let pick = best;
        const candidates = [];
        for (const move of ranked) {
            if (!closing && candidates.some(other => other.from === move.from && other.to === move.to))
                continue;
            candidates.push(move);
            if (candidates.length === 6)
                break;
        }
        // Against a cautious player, trust learned scores more than a forced exchange.
        const exchangeWeight = 1 - trust * (1 - forecast.attackProbability);
        for (const option of candidates) {
            const source = red.find(m => m.name === option.from);
            const target = board.find(m => m.name === option.to);
            const attack = !ours.has(target);
            const army = guards.get(source), defenders = guards.get(target);
            let sent = 0;
            guards.set(source, army.filter(id => id !== "pikeman" || ++sent > option.amount));
            guards.set(target, attack ? clash(option.amount, target, defenders, true).roster : defenders.concat(Array(option.amount).fill("pikeman")));
            ours.add(target);
            const outcome = search(3, lead + (attack ? points(target) * 2 : 0), -Infinity, Infinity);
            if (attack)
                ours.delete(target);
            guards.set(source, army);
            guards.set(target, defenders);
            if (budget < 0)
                break;
            // A capture swings the margin by two and earns 12 per point in the planner.
            const utility = closing ? Math.sign(outcome) : (outcome - lead) * 6 * exchangeWeight + option.score + option.learned;
            if (utility > finish) {
                finish = utility;
                pick = option;
            }
            if (closing && finish > 0)
                break;
        }
        if (budget >= 0 && pick !== best)
            best = neutral = pick;
    }
    // A partial volley can stop a capture even when the launch site survives.
    const finalDefense = turns === 0 || (turns === 2 && lead >= 0);
    const post = red.find(m => m.name === best?.to);
    const posted = post && best ? post.troops + best.amount : 0;
    const exposedDefense = post && initial.get(post) && !finalReply && shots.includes(post) &&
        batteries.some(m => volleyDamage(post, posted, readyArrows(m)) === posted) ? post : undefined;
    if (exposedDefense || finalDefense || !best || (!closing && !objective && best?.intent !== "stronghold" && best?.intent !== "chain")) {
        const battery = red.filter(canFireArrows).sort((a, b) => readyArrows(b) - readyArrows(a))[0];
        if (battery) {
            const shots = readyArrows(battery);
            const taking = blue.find(m => m.name === best?.to);
            const gain = taking ? points(taking) : 0;
            const recovery = lead < 0 && best?.nextTarget ? blue.find(m => m.name === best?.nextTarget) : undefined;
            const planValue = (recovery ? points(recovery) * (1 + pace) : 0) + gain + Math.max(0, best?.learned ?? 0) / 12 +
                Number(!!best?.preferAttack || !!(gain && best?.nextTarget)) * .5;
            const threats = red.filter(m => initial.get(m));
            let shot;
            for (const source of new Set(threats.map(m => replies.get(m)[0]))) {
                if (source.kind !== "outpost" || state.protectedFromRuby?.includes(source.name) ||
                    (!finalDefense && best?.to === source.name))
                    continue;
                const damage = volleyHits(source.troops, shots, false, roles[source.name] === "bridge_head");
                const left = guards.get(source).slice(damage).filter(id => id === "pikeman").length;
                let worst = 0, learned = 0, saved;
                for (const site of threats) {
                    const defenders = guards.get(site);
                    if (risks(site, defenders, source) || (left && replies.get(site)?.includes(source) && clash(left, site, defenders, false).captured)) {
                        worst = Math.max(worst, points(site));
                        continue;
                    }
                    learned += expectedLoss(site, defenders);
                    if (!saved || points(site) > points(saved))
                        saved = site;
                }
                if (!saved)
                    continue;
                learned += routes.get(source)?.weight ?? 0;
                // Compare two ways of saving the same post. Both cover the
                // predicted attack, but shooting keeps our reserve off the exposed route.
                const covers = exposedDefense && !left && replies.get(exposedDefense)?.includes(source)
                    && !risks(exposedDefense, guards.get(exposedDefense), source);
                const defense = points(saved) + learned;
                const value = finalDefense ? lead - 2 * worst : covers
                    ? Math.max(planValue, defense) + posted * exposure.get(exposedDefense) : defense;
                // On the last reply only replace a march if the resulting score improves.
                const threshold = finalDefense ? best?.margin ?? lead - 2 * Math.max(...initial.values()) : planValue;
                if (value > threshold && (!shot || value > shot.value))
                    shot = { site: saved, source, value, learned };
            }
            if (shot) {
                const { site, source, learned } = shot;
                const reason = site === exposedDefense
                    ? `Your archers hit ${label(site)}. I’m firing at ${label(source)} to stop your attack without risking more guards.`
                    : `Your troops at ${label(source)} can take ${label(site)}. I’m using archers to stop them.`;
                return { order: { action: "arrow_attack", from: battery.name, to: source.name, amount: shots, reason },
                    nextTarget: source.name, intent: "protect", adapted: !finalDefense && learned > 0 && points(site) <= planValue };
            }
        }
    }
    // A defensive move cannot recover a deficit after our final turn.
    if (lastCapture)
        best = neutral = lastCapture;
    if (!best)
        return;
    const adapted = !neutral || (best !== neutral && best.learned > neutral.learned);
    const raidRead = raidBias ? `You chose an empty site on ${empty} of your last ${recent.length} attacks.` : "";
    const launchRead = follow && follow.weight > 0 && follow.hits >= 2 && follow.hits > follow.samples / 2
        ? follow.summary
        : front ? `You can attack from ${label(front)}.` : "";
    // Only report a spoiled attack when the worker preview identified a launch
    // site and the current board proves that the original route cannot win.
    const planned = blue.find(m => m.name === state.liveContext?.plannedAttack);
    const launch = board.find(m => m.name === state.liveContext?.plannedLaunch);
    const pivot = planned && launch && best.to !== planned.name && !state.protectedFromRuby?.includes(planned.name)
        ? launch.owner === "player" ? `You took ${label(launch)} before I could attack ${label(planned)}.`
            : launch.owner === "ruby" && strength(launch) && !clash(strength(launch), planned, guards.get(planned), true).captured
                ? `I can’t take ${label(planned)} from ${label(launch)} anymore.` : undefined
        : undefined;
    const last = moves.at(-1);
    const abandoned = last?.kind === "reinforce" && last.target === last.warned && last.source === best.to
        ? blue.find(m => m.name === last.source && !m.troops) : undefined;
    const reinforced = abandoned && blue.find(m => m.name === last?.target);
    const reason = abandoned && reinforced
        ? `You left ${label(abandoned)} empty to defend ${label(reinforced)}. I’m taking ${label(abandoned)}.`
        : best.letterValue > 0 && post
            ? `Your message warned of an attack on ${label(post)}. I’m sending enough troops to hold it.`
            : turns === 2 && lead < 0 && (best.intent === "stage" || best.intent === "protect")
                ? `I’m behind and can’t take a site with this move. I’m defending ${label(red.find(site => site.name === best.to))}.`
                : pivot && !adapted ? `${pivot} I’m ${blue.some(m => m.name === best.to) ? "attacking" : "reinforcing"} ${label(board.find(m => m.name === best.to))} instead.`
                    : adapted && best.interrupts && front && follow
                        ? `${launchRead} ${best.to === front.name ? "I’m taking " + label(front) : "I’m guarding " + label(red.find(s => s.name === best.to))}.`
                        : adapted && front && neutral && best.from === neutral.from && best.to === neutral.to &&
                            best.to !== front.name && best.amount <= best.safe && neutral.amount > best.safe
                            ? `${launchRead} I’m leaving guards at ${label(red.find(site => site.name === best.from))} to stop an attack from ${label(front)}.`
                            : adapted && neutral?.to === best.to && neutral.amount < best.amount && Array.isArray(fire) && fire.includes(best.to)
                                && post && fireRisk.has(post) && fireLoss(post, guards.get(post).concat(Array(neutral.amount).fill("pikeman"))) >
                                fireLoss(post, guards.get(post).concat(Array(best.amount).fill("pikeman")))
                                ? `You used Fire at ${label(post)}. I’m sending extra guards in case you use it again.`
                                : adapted && best.read ? best.read
                                    : adapted && raidRead && best.intent === "protect" && red.some(site => site.name === best.to && !site.troops && initial.get(site))
                                        ? `${raidRead} ${best.reason}`
                                        : adapted && raidRead && neutral && neutral.from !== best.from && red.some(m => m.name === neutral.from && neutral.amount === m.troops && replies.get(m)?.length)
                                            ? `${raidRead} I’m leaving guards at ${label(red.find(m => m.name === neutral.from))}.`
                                            : best.reason;
    const order = validateRubyBrainPlan(state, { action: "move_troops", ...best, reason }, false);
    if (!order)
        return;
    return { order, nextTarget: best.nextTarget, intent: best.intent, adapted, preferAttack: best.preferAttack };
}
//# sourceMappingURL=ruby-tactics.js.map