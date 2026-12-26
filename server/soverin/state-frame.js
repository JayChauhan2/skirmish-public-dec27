import { hexDistance, marchRoute } from "../hex-board.js";
import { sitePoints, isStrongholdRole, } from "../stronghold-roles.js";
import { ceasefireTurnsRemaining, standingRubyOffer, } from "../diplomacy-engine.js";
const clampInt = (value, min, max) => Math.max(min, Math.min(max, Math.floor(value)));
export const readStateFrame = (raw) => {
    if (!raw || typeof raw !== "object")
        return undefined;
    const input = raw;
    if (!Number.isFinite(Number(input.turn)))
        return undefined;
    if (!Number.isFinite(Number(input.turnsLeft)))
        return undefined;
    if (!Number.isFinite(Number(input.playerScore)))
        return undefined;
    if (!Number.isFinite(Number(input.rubyScore)))
        return undefined;
    return {
        turn: clampInt(Number(input.turn), 1, 99),
        turnsLeft: clampInt(Number(input.turnsLeft), 0, 99),
        suddenDeath: Boolean(input.suddenDeath),
        playerScore: clampInt(Number(input.playerScore), 0, 999),
        rubyScore: clampInt(Number(input.rubyScore), 0, 999),
        lead: clampInt(Number(input.lead), -999, 999),
        leadMomentum1: clampInt(Number(input.leadMomentum1), -99, 99),
        leadMomentum3: clampInt(Number(input.leadMomentum3), -99, 99),
        turnsSinceCapture: clampInt(Number(input.turnsSinceCapture), 0, 99),
        turnsSinceLeadChange: clampInt(Number(input.turnsSinceLeadChange), 0, 99),
        playerTroops: clampInt(Number(input.playerTroops), 0, 999),
        rubyTroops: clampInt(Number(input.rubyTroops), 0, 999),
        troopRatio: Number.isFinite(Number(input.troopRatio))
            ? Math.max(0, Math.min(99, Number(input.troopRatio)))
            : 0,
        playerStrongholds: clampInt(Number(input.playerStrongholds), 0, 99),
        rubyStrongholds: clampInt(Number(input.rubyStrongholds), 0, 99),
        playerHolds: input.playerHolds && typeof input.playerHolds === "object"
            ? Object.fromEntries(Object.entries(input.playerHolds).flatMap(([key, value]) => (isStrongholdRole(key) && value === 1 ? [[key, 1]] : [])))
            : {},
        rubyHolds: input.rubyHolds && typeof input.rubyHolds === "object"
            ? Object.fromEntries(Object.entries(input.rubyHolds).flatMap(([key, value]) => (isStrongholdRole(key) && value === 1 ? [[key, 1]] : [])))
            : {},
        playerCastleThreatDist: clampInt(Number(input.playerCastleThreatDist), 0, 99),
        rubyCastleThreatDist: clampInt(Number(input.rubyCastleThreatDist), 0, 99),
        frontContacts: clampInt(Number(input.frontContacts), 0, 99),
        ...(Number.isFinite(Number(input.playerPotionsReady))
            ? { playerPotionsReady: clampInt(Number(input.playerPotionsReady), 0, 99) }
            : {}),
        ...(Number.isFinite(Number(input.rubyPotionsReady))
            ? { rubyPotionsReady: clampInt(Number(input.rubyPotionsReady), 0, 99) }
            : {}),
        ...(input.termsOnTable === 0 || input.termsOnTable === 1
            ? { termsOnTable: input.termsOnTable }
            : {}),
        ...(Number.isFinite(Number(input.ceasefireTurnsLeft))
            ? { ceasefireTurnsLeft: clampInt(Number(input.ceasefireTurnsLeft), 0, 99) }
            : {}),
        ...(Number.isFinite(Number(input.activeDeals))
            ? { activeDeals: clampInt(Number(input.activeDeals), 0, 99) }
            : {}),
        ...(input.cognition && typeof input.cognition === "object"
            ? {
                cognition: {
                    trust: Number(input.cognition.trust) || 0,
                    grievance: Number(input.cognition.grievance) || 0,
                    suspicion: Number(input.cognition.suspicion) || 0,
                    desperation: Number(input.cognition.desperation) || 0,
                    confidence: Number(input.cognition.confidence) || 0,
                    territorialPressure: Number(input.cognition.territorialPressure) || 0,
                    momentum: Number(input.cognition.momentum) || 0,
                },
            }
            : {}),
    };
};
export const readStateFrameWindow = (raw) => {
    if (!Array.isArray(raw))
        return [];
    const kept = [];
    for (const row of raw.slice(-6)) {
        const parsed = readStateFrame(row);
        if (parsed)
            kept.push(parsed);
    }
    return kept.slice(-6);
};
export const readStrongholdRoleMap = (raw) => {
    if (!raw || typeof raw !== "object")
        return {};
    const input = raw;
    const out = {};
    for (const [key, value] of Object.entries(input)) {
        if (typeof key !== "string" || !key.trim())
            continue;
        if (!isStrongholdRole(value))
            continue;
        out[key] = value;
    }
    return out;
};
const asPoint = (monument) => {
    const position = monument.position;
    if (!position)
        return undefined;
    if (![position.x, position.z].every(Number.isFinite))
        return undefined;
    return { x: position.x, z: position.z };
};
const distanceSteps = (from, to, blocked = new Set()) => {
    const a = asPoint(from);
    const b = asPoint(to);
    if (a && b) {
        const routed = marchRoute(a, b, 100, blocked);
        if (routed)
            return routed.steps;
    }
    if (from.hex && to.hex)
        return hexDistance(from.hex, to.hex);
    return 99;
};
const strongholdFlags = (monuments, roles) => {
    const playerHolds = {};
    const rubyHolds = {};
    // Both bridge heads score even when one ruler holds the pair.
    let playerStrongholds = 0, rubyStrongholds = 0;
    for (const monument of monuments) {
        const role = roles[monument.name];
        if (!role)
            continue;
        if (monument.owner === "player") {
            playerHolds[role] = 1;
            playerStrongholds++;
        }
        else if (monument.owner === "ruby") {
            rubyHolds[role] = 1;
            rubyStrongholds++;
        }
    }
    return { playerHolds, rubyHolds, playerStrongholds, rubyStrongholds };
};
const scoreSide = (monuments, owner, roles) => {
    let score = 0;
    for (const monument of monuments) {
        if (monument.owner !== owner)
            continue;
        if (monument.kind !== "home" && monument.kind !== "outpost" && monument.kind !== "castle")
            continue;
        score += sitePoints(monument.kind, roles[monument.name]);
    }
    return score;
};
const turnsSinceCapture = (turn, events) => {
    let last = -1;
    for (const event of events) {
        if (event.kind !== "owner")
            continue;
        if (typeof event.before !== "string")
            continue;
        if (event.before === event.after)
            continue;
        last = Math.max(last, event.turn);
    }
    if (last < 0)
        return clampInt(turn - 1, 0, 99);
    return clampInt(turn - last, 0, 99);
};
const turnsSinceLeadChange = (lead, previous = []) => {
    if (!previous.length)
        return 0;
    let lastDifferent = -1;
    for (let i = previous.length - 1; i >= 0; i--) {
        if (previous[i].lead !== lead) {
            lastDifferent = previous[i].turn;
            break;
        }
    }
    if (lastDifferent < 0)
        return 0;
    return clampInt(previous[previous.length - 1].turn - lastDifferent, 0, 99);
};
const leadMomentum = (lead, previous = [], back) => {
    if (!previous.length)
        return 0;
    const latest = previous[previous.length - 1].lead;
    if (back <= 1)
        return clampInt(lead - latest, -99, 99);
    const targetTurn = Math.max(1, previous[previous.length - 1].turn - back);
    const past = [...previous].reverse().find((frame) => frame.turn <= targetTurn);
    if (!past)
        return clampInt(lead - latest, -99, 99);
    return clampInt(lead - past.lead, -99, 99);
};
const frontContacts = (monuments) => {
    const player = monuments.filter((m) => m.owner === "player" && m.hex);
    const ruby = monuments.filter((m) => m.owner === "ruby" && m.hex);
    if (!player.length || !ruby.length)
        return 0;
    let contacts = 0;
    for (const p of player) {
        if (!p.hex)
            continue;
        if (ruby.some((r) => r.hex && hexDistance(p.hex, r.hex) <= 2))
            contacts++;
    }
    for (const r of ruby) {
        if (!r.hex)
            continue;
        if (player.some((p) => p.hex && hexDistance(r.hex, p.hex) <= 2))
            contacts++;
    }
    return clampInt(contacts, 0, 99);
};
const castleThreatDistance = (monuments, attacker, blocked) => {
    const castle = monuments.find((m) => m.kind === "castle" && m.owner !== attacker);
    if (!castle)
        return 99;
    const sources = monuments.filter((m) => m.owner === attacker && m.kind === "outpost" && m.troops > 0);
    let best = 99;
    for (const source of sources) {
        best = Math.min(best, distanceSteps(source, castle, blocked));
    }
    return clampInt(best, 0, 99);
};
export const buildStateFrame = (input) => {
    const monuments = input.battle.monuments ?? [];
    const turn = clampInt(input.diplomacy?.turn ?? 1, 1, 99);
    const turnsLeft = clampInt(input.battle.playerTurnsLeft ?? 0, 0, 99);
    const roles = input.strongholdRoles ?? {};
    const events = input.recentEvents ?? input.battle.recentEvents ?? [];
    const previous = input.previous ?? [];
    const blocked = input.blocked ?? new Set();
    const playerScore = scoreSide(monuments, "player", roles);
    const rubyScore = scoreSide(monuments, "ruby", roles);
    const lead = clampInt(playerScore - rubyScore, -999, 999);
    const playerTroops = clampInt(monuments
        .filter((m) => m.owner === "player")
        .reduce((sum, m) => sum + Math.max(0, m.troops), 0), 0, 999);
    const rubyTroops = clampInt(monuments
        .filter((m) => m.owner === "ruby")
        .reduce((sum, m) => sum + Math.max(0, m.troops), 0), 0, 999);
    const strongholds = strongholdFlags(monuments, roles);
    const frame = {
        turn,
        turnsLeft,
        suddenDeath: input.suddenDeath === true,
        playerScore,
        rubyScore,
        lead,
        leadMomentum1: leadMomentum(lead, previous, 1),
        leadMomentum3: leadMomentum(lead, previous, 3),
        turnsSinceCapture: turnsSinceCapture(turn, events),
        turnsSinceLeadChange: turnsSinceLeadChange(lead, previous),
        playerTroops,
        rubyTroops,
        troopRatio: Number((playerTroops / Math.max(1, rubyTroops)).toFixed(3)),
        playerStrongholds: strongholds.playerStrongholds,
        rubyStrongholds: strongholds.rubyStrongholds,
        playerHolds: strongholds.playerHolds,
        rubyHolds: strongholds.rubyHolds,
        playerCastleThreatDist: castleThreatDistance(monuments, "ruby", blocked),
        rubyCastleThreatDist: castleThreatDistance(monuments, "player", blocked),
        frontContacts: frontContacts(monuments),
        ...(typeof input.playerPotionsReady === "number"
            ? { playerPotionsReady: clampInt(input.playerPotionsReady, 0, 99) }
            : {}),
        ...(typeof input.rubyPotionsReady === "number"
            ? { rubyPotionsReady: clampInt(input.rubyPotionsReady, 0, 99) }
            : {}),
        ...(input.diplomacy
            ? {
                ceasefireTurnsLeft: clampInt(ceasefireTurnsRemaining(input.diplomacy), 0, 99),
                termsOnTable: standingRubyOffer(input.diplomacy) ? 1 : 0,
                activeDeals: clampInt(input.diplomacy.deals.length, 0, 99),
            }
            : {}),
        ...(input.cognition
            ? {
                cognition: {
                    trust: input.cognition.trust,
                    grievance: input.cognition.grievance,
                    suspicion: input.cognition.suspicion,
                    desperation: input.cognition.desperation,
                    confidence: input.cognition.confidence,
                    territorialPressure: input.cognition.territorialPressure,
                    momentum: input.cognition.momentum,
                },
            }
            : {}),
    };
    return frame;
};
//# sourceMappingURL=state-frame.js.map