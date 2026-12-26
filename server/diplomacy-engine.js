import { sitePoints, CASTLE_POINTS, STRONGHOLD_SCORE_BONUS } from "./stronghold-roles.js";
import { letterWords } from "./letter-words.js";
import { opponentProfile, rivalVoice } from "./rival-profiles.js";
import { transferableTroops } from "./troop-rules.js";
import { briefSpeech, battleSiteName } from "./sovereign-engine.js";
import { nearestMonument } from "./ruby-grounding.js";
import { placesMentioned } from "./place-names.js";
import { RIVER_BRIDGES } from "./hex-board.js";
import { applyRubyEvent, readRubyCognition, updateRubyBattleAssessment, } from "./ruby-cognition.js";
import { canDemandPlayerSurrender, canOpenSurrender, endgameFromBattle, endgameRefuseSurrenderCopy, } from "./session-endgame.js";
export { clauseTiming } from "./diplomacy-types.js";
// Normalize only explicit units. A payment source is never land for sale.
export function tributeWords(message) {
    const counts = { one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10" };
    return message.toLowerCase().replace(/\b(?:pikem[ae]n|pikes?)\b/g, "troops")
        .replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten) (?=troops?\b|soldiers?\b|units?\b)/g, (_, n) => counts[n] + " ");
}
export const droppedHalf = (message, intent, battle) => {
    const text = tributeWords(message);
    const asksPeace = /\b(truce|cease[ -]?fire|ceasefire|peace|stop (?:the )?(?:fighting|attacking|attacks))\b/.test(text);
    const namesTroops = /\b(\d{1,3})\s*(?:troops?|soldiers?|units?)\b/.test(text);
    const movesGround = /\b(give|gives|hand|handing|cede|trade|swap|exchange|offer|offering)\b/.test(text);
    const named = (owner) => (battle?.monuments ?? []).find(monument => monument.owner === owner &&
        monument.kind !== "castle" &&
        [monument.name, monument.id ?? ""].some(label => label && new RegExp(`\\b${label.toLowerCase()}\\b`).test(text)));
    if (intent.type === "truce") {
        // Collateral is a truce with troops in it, and already handled.
        if (intent.collateral)
            return undefined;
        const ground = movesGround && (named("ruby") ?? named("player"));
        if (ground)
            return ground.name;
        if (namesTroops)
            return "the troops you named";
    }
    if ((intent.type === "territory" || intent.type === "tribute" || intent.type === "tribute_clarify") && asksPeace)
        return "a truce";
    return undefined;
};
const placeLabel = (battle, name) => {
    if (!name)
        return "that place";
    const monument = (battle?.monuments ?? []).find((item) => item.name === name || item.id === name);
    return monument?.displayName || name;
};
const durationWords = {
    one: 1,
    two: 2,
    three: 3,
};
/**
 * Read a deal length from player wording.
 * Accepts digits or words, with or without "turn(s)" / "round(s)".
 * Clamps named lengths to 1–3. Uses fallback only when no length was named.
 */
export const readDealDuration = (text, fallback) => {
    const digitWithUnit = text.match(/\b([1-9]\d*)\s*(?:turns?|rounds?)\b/i);
    if (digitWithUnit) {
        return Math.max(1, Math.min(3, Number(digitWithUnit[1])));
    }
    const wordWithUnit = text.match(/\b(one|two|three)\s+(?:turns?|rounds?)\b/i);
    if (wordWithUnit) {
        return durationWords[wordWithUnit[1].toLowerCase()];
    }
    // "truce for 3" / "peace for three" — length named without the unit word.
    const forDigit = text.match(/\bfor\s+([1-9]\d*)\b/i);
    if (forDigit) {
        return Math.max(1, Math.min(3, Number(forDigit[1])));
    }
    const forWord = text.match(/\bfor\s+(one|two|three)\b/i);
    if (forWord) {
        return durationWords[forWord[1].toLowerCase()];
    }
    return fallback;
};
export const canonicalDiplomacyMessage = (message, reading) => {
    if (message.trim() === "__confirm_truce__" || message.trim() === "__confirm_surrender__" || /^__deal:[^:]{1,64}:(?:accept|reject)(?::[^:]{1,64})?$/.test(message.trim()))
        return message;
    // Guard the Queen's structured reading against a category slip: exchange and
    // receiving language names ownership, not a promise of protection.
    if (reading?.kind === "territory" && !reading.requested && reading.protectedMonument && /\b(exchange|receiv|receive|get|take|obtain)\b/i.test(message) && !/\b(protect|spare|defend|leave alone)\b/i.test(message))
        reading = { ...reading, requested: reading.protectedMonument, protectedMonument: undefined };
    if (!reading?.kind || reading.kind === "unknown")
        return message;
    if (reading.kind === "accept")
        return "I accept the terms.";
    if (reading.kind === "withdraw")
        return "I withdraw the terms.";
    const durationText = reading.duration ? ` for ${reading.duration} turns` : "";
    if (reading.kind === "truce" && reading.troops && reading.source) {
        const span = reading.duration ? ` ${reading.duration} turn` : "";
        return `I offer ${reading.troops} troops from ${reading.source} as collateral for a${span} truce.`;
    }
    if (reading.kind === "truce")
        return `I request a truce${durationText}.`;
    if (reading.kind === "surrender")
        return "I surrender.";
    if (reading.kind === "tribute" && reading.perTurn && reading.troops && reading.source && reading.protectedMonument)
        return `I offer ${reading.troops} troops a turn from ${reading.source}${durationText} if you protect ${reading.protectedMonument}.`;
    if (reading.kind === "tribute" && reading.troops && reading.source && reading.protectedMonument)
        return `I offer ${reading.troops} troops from ${reading.source} if you protect ${reading.protectedMonument}${durationText}.`;
    // A pledge carries no verb of giving, so its canonical form must not read like
    // one — "I offer" here would send it down the exchange branch instead.
    if (reading.kind === "pledge" && reading.promised && reading.requested)
        return `I will not attack ${reading.promised}${durationText} if you give me ${reading.requested}.`;
    if (reading.kind === "pledge" && reading.promised)
        return `I will not attack ${reading.promised}${durationText}.`;
    if (reading.kind === "territory" && reading.offered && reading.requested)
        return `I offer ${reading.offered} in exchange for ${reading.requested}.`;
    if (reading.kind === "territory" && reading.offered && reading.protectedMonument)
        return `I offer ${reading.offered} in exchange for protecting ${reading.protectedMonument}${durationText}.`;
    return message;
};
// History is persisted to browser storage, so it cannot grow without bound.
const historyLimit = 60;
const clauseKinds = [
    "ceasefire",
    "tribute",
    "cede",
    "spare",
    "surrender",
    "hostage",
];
const dealStatuses = [
    "proposed",
    "countered",
    "rejected",
    "active",
    "honored",
    "breached",
    "expired",
];
const eventTypes = [
    "proposed",
    "accepted",
    "rejected",
    "countered",
    "delayed",
    "expired",
    "honored",
    "breached",
];
const truceDurations = [1, 2, 3];
const totalTroops = (state, owner) => (state.monuments ?? [])
    .filter((monument) => monument.owner === owner)
    .reduce((sum, monument) => sum + monument.troops, 0);
const wholeNumber = (value, fallback = 0) => Number.isFinite(Number(value)) ? Math.floor(Number(value)) : fallback;
const party = (value) => (value === "ruby" ? "ruby" : "player");
const cognitionDelta = (before, after) => {
    const delta = {};
    for (const key of Object.keys(after))
        if (after[key] !== before[key])
            delta[key] = Number((after[key] - before[key]).toFixed(3));
    return delta;
};
const readBridgePledge = (raw, turn) => {
    const pledge = (raw && typeof raw === "object" ? raw : {});
    const id = typeof pledge.id === "string" && pledge.id.trim()
        ? pledge.id.trim().slice(0, 64)
        : undefined;
    const bridgeIndex = wholeNumber(pledge.bridgeIndex, -1);
    const proposedOnTurn = wholeNumber(pledge.proposedOnTurn, turn);
    const endsAfterTurn = Number.isFinite(Number(pledge.endsAfterTurn))
        ? wholeNumber(pledge.endsAfterTurn)
        : undefined;
    const status = pledge.status === "honored" || pledge.status === "breached" || pledge.status === "active"
        ? pledge.status
        : "active";
    if (!id || bridgeIndex < 0 || endsAfterTurn === undefined)
        return undefined;
    return {
        id,
        by: pledge.by === "ruby" ? "ruby" : "player",
        bridgeIndex: Math.min(9, bridgeIndex),
        proposedOnTurn: Math.max(1, proposedOnTurn),
        endsAfterTurn: Math.max(1, endsAfterTurn),
        status,
    };
};
const readRumor = (raw, turn) => {
    const rumor = (raw && typeof raw === "object" ? raw : {});
    const id = typeof rumor.id === "string" && rumor.id.trim() ? rumor.id.trim().slice(0, 64) : undefined;
    const target = typeof rumor.target === "string" && rumor.target.trim() ? rumor.target.trim().slice(0, 96) : undefined;
    const proposedOnTurn = wholeNumber(rumor.proposedOnTurn, turn);
    const endsAfterTurn = Number.isFinite(Number(rumor.endsAfterTurn))
        ? wholeNumber(rumor.endsAfterTurn)
        : undefined;
    const kind = rumor.kind === "attack" || rumor.kind === "defend" ? rumor.kind : undefined;
    const status = rumor.status === "true" || rumor.status === "false" || rumor.status === "open" ? rumor.status : "open";
    if (!id || !target || !kind || endsAfterTurn === undefined)
        return undefined;
    return {
        id,
        by: rumor.by === "ruby" ? "ruby" : "player",
        kind,
        target,
        proposedOnTurn: Math.max(1, proposedOnTurn),
        endsAfterTurn: Math.max(1, endsAfterTurn),
        status,
    };
};
const readThreat = (raw, turn) => {
    const threat = (raw && typeof raw === "object" ? raw : {});
    const id = typeof threat.id === "string" && threat.id.trim() ? threat.id.trim().slice(0, 64) : undefined;
    const protect = typeof threat.protect === "string" && threat.protect.trim() ? threat.protect.trim().slice(0, 96) : undefined;
    const strike = typeof threat.strike === "string" && threat.strike.trim() ? threat.strike.trim().slice(0, 96) : undefined;
    const proposedOnTurn = wholeNumber(threat.proposedOnTurn, turn);
    const endsAfterTurn = Number.isFinite(Number(threat.endsAfterTurn))
        ? wholeNumber(threat.endsAfterTurn)
        : undefined;
    if (!id || !protect || !strike || endsAfterTurn === undefined)
        return undefined;
    return {
        id,
        by: threat.by === "ruby" ? "ruby" : "player",
        protect,
        strike,
        proposedOnTurn: Math.max(1, proposedOnTurn),
        endsAfterTurn: Math.max(1, endsAfterTurn),
    };
};
const readClause = (raw) => {
    const clause = (raw && typeof raw === "object" ? raw : undefined);
    if (!clause || !clause.kind || !clauseKinds.includes(clause.kind))
        return undefined;
    if (clause.kind === "ceasefire")
        return { kind: "ceasefire" };
    if (clause.kind === "surrender")
        return { kind: "surrender", from: party(clause.from) };
    if (clause.kind === "hostage") {
        const source = typeof clause.source === "string" ? clause.source.slice(0, 96) : undefined;
        const to = typeof clause.to === "string" ? clause.to.slice(0, 96) : undefined;
        return {
            kind: "hostage",
            from: party(clause.from),
            troops: Math.max(0, wholeNumber(clause.troops)),
            ...(source ? { source } : {}),
            ...(to ? { to } : {}),
        };
    }
    if (clause.kind === "tribute") {
        const source = typeof clause.source === "string"
            ? clause.source.slice(0, 96)
            : undefined;
        const to = typeof clause.to === "string" ? clause.to.slice(0, 96) : undefined;
        return {
            kind: "tribute",
            from: party(clause.from),
            troops: Math.max(0, wholeNumber(clause.troops)),
            source,
            ...(clause.perTurn ? { perTurn: true } : {}),
            ...(to ? { to } : {}),
        };
    }
    const monument = String(clause.monument ?? "").slice(0, 96);
    return monument
        ? { kind: clause.kind, from: party(clause.from), monument }
        : undefined;
};
const readDeal = (raw, turn) => {
    const deal = (raw && typeof raw === "object" ? raw : undefined);
    if (!deal || typeof deal.id !== "string" || !deal.id)
        return undefined;
    const clauses = (Array.isArray(deal.clauses) ? deal.clauses : []).flatMap((clause) => {
        const read = readClause(clause);
        return read ? [read] : [];
    });
    if (!clauses.length)
        return undefined;
    const status = deal.status && dealStatuses.includes(deal.status)
        ? deal.status
        : "proposed";
    const proposedOnTurn = Math.min(Math.max(1, wholeNumber(deal.proposedOnTurn, 1) || 1), turn);
    // A deal can never outlast the turn it was struck plus the agreed three-turn
    // maximum, so that bound also caps any hand-edited expiry arriving from storage.
    const rawExpiry = deal.expiry && Number.isFinite(Number(deal.expiry.endsAfterTurn))
        ? wholeNumber(deal.expiry.endsAfterTurn)
        : undefined;
    const expiry = rawExpiry === undefined
        ? undefined
        : { endsAfterTurn: Math.min(rawExpiry, proposedOnTurn + 2) };
    return {
        id: deal.id.slice(0, 64),
        proposedBy: party(deal.proposedBy),
        ...(deal.openedBy === "player" || deal.openedBy === "ruby"
            ? { openedBy: deal.openedBy }
            : {}),
        clauses,
        ...(clauses.every(c => c.kind === "ceasefire") && typeof deal.liftBlockade?.target === "string" &&
            deal.liftBlockade.target.length > 0 && deal.liftBlockade.target.length <= 128 && Number.isSafeInteger(deal.liftBlockade.until)
            ? { liftBlockade: { target: deal.liftBlockade.target, until: deal.liftBlockade.until } } : {}),
        expiry,
        status,
        proposedOnTurn,
    };
};
const readEvent = (raw) => {
    const event = (raw && typeof raw === "object" ? raw : undefined);
    if (!event ||
        typeof event.summary !== "string" ||
        !event.type ||
        !eventTypes.includes(event.type))
        return undefined;
    return {
        turn: Math.max(1, wholeNumber(event.turn, 1) || 1),
        dealId: typeof event.dealId === "string" ? event.dealId.slice(0, 64) : undefined,
        type: event.type,
        summary: event.summary.slice(0, 160),
        cognitionDelta: event.cognitionDelta,
    };
};
// A state saved before the deal schema carries a bare `truce`. Rebuild it as a
// ceasefire deal so an in-flight truce survives the upgrade rather than vanishing.
const migrateLegacyTruce = (truce, turn) => {
    if (!truce || !Number.isFinite(Number(truce.endsAfterTurn)))
        return [];
    const duration = Math.max(1, Math.min(3, wholeNumber(truce.duration, 1)));
    const endsAfterTurn = wholeNumber(truce.endsAfterTurn);
    const proposedOnTurn = Math.max(1, Math.min(turn, endsAfterTurn - duration + 1));
    return [
        {
            id: `deal-${proposedOnTurn}-1`,
            proposedBy: party(truce.proposedBy),
            openedBy: party(truce.proposedBy),
            clauses: [{ kind: "ceasefire" }],
            expiry: { endsAfterTurn },
            status: endsAfterTurn >= turn ? "active" : "honored",
            proposedOnTurn,
        },
    ];
};
// Diplomacy state round-trips through both the network and browser storage, so
// every field is re-derived here rather than trusted as parsed.
export const readDiplomacyState = (raw) => {
    const state = (raw && typeof raw === "object" ? raw : {});
    const turn = Math.max(1, wholeNumber(state.turn, 1) || 1);
    const lastProposalTurn = Number.isFinite(Number(state.lastProposalTurn))
        ? wholeNumber(state.lastProposalTurn)
        : undefined;
    const lastOfferTurn = Number.isFinite(Number(state.lastOfferTurn))
        ? wholeNumber(state.lastOfferTurn)
        : undefined;
    const spiteTarget = typeof state.spiteTarget === "string" && state.spiteTarget.trim()
        ? state.spiteTarget.trim().slice(0, 96)
        : undefined;
    const parsed = (Array.isArray(state.deals) ? state.deals : []).flatMap((deal) => {
        const read = readDeal(deal, turn);
        return read ? [read] : [];
    });
    const deals = parsed.length ? parsed : migrateLegacyTruce(state.truce, turn);
    const history = (Array.isArray(state.history) ? state.history : [])
        .flatMap((event) => {
        const read = readEvent(event);
        return read ? [read] : [];
    })
        .slice(-historyLimit);
    // Re-derived like everything else here, and dropped rather than repaired when
    // it does not read: a ward with no ground or no troops would take nothing
    // away from nowhere, which is worse than never having existed.
    const wards = (Array.isArray(state.wards) ? state.wards : []).flatMap((raw) => {
        const ward = (raw && typeof raw === "object" ? raw : {});
        const at = typeof ward.at === "string" && ward.at.trim() ? ward.at.trim().slice(0, 96) : undefined;
        const troops = Math.max(0, wholeNumber(ward.troops));
        // Checked on the raw value, not the coerced one: `wholeNumber` turns a
        // missing expiry into 0, which is a ward that lapses immediately rather
        // than a ward that was never readable. The second is the truth.
        const endsAfterTurn = Number.isFinite(Number(ward.endsAfterTurn))
            ? wholeNumber(ward.endsAfterTurn)
            : undefined;
        if (!at || troops < 1 || endsAfterTurn === undefined)
            return [];
        return [{ at, troops, endsAfterTurn, by: ward.by === "ruby" ? "ruby" : "player" }];
    });
    const effects = (Array.isArray(state.effects) ? state.effects : []).flatMap((raw) => {
        const effect = (raw && typeof raw === "object" ? raw : {});
        const at = typeof effect.at === "string" && effect.at.trim() ? effect.at.trim().slice(0, 96) : undefined;
        const amount = Math.max(0, wholeNumber(effect.amount));
        const endsAfterTurn = Number.isFinite(Number(effect.endsAfterTurn)) ? wholeNumber(effect.endsAfterTurn) : undefined;
        if (effect.kind !== "burn" || !at || amount < 1 || endsAfterTurn === undefined)
            return [];
        return [{ kind: "burn", at, amount: Math.min(8, amount), endsAfterTurn, by: effect.by === "ruby" ? "ruby" : "player" }];
    });
    const bridgePledges = (Array.isArray(state.bridgePledges)
        ? state.bridgePledges
        : [])
        .flatMap((pledge) => {
        const read = readBridgePledge(pledge, turn);
        return read ? [read] : [];
    })
        .slice(-12);
    const rumors = (Array.isArray(state.rumors)
        ? state.rumors
        : [])
        .flatMap((rumor) => {
        const read = readRumor(rumor, turn);
        return read ? [read] : [];
    })
        .slice(-24);
    const threats = (Array.isArray(state.threats)
        ? state.threats
        : [])
        .flatMap((threat) => {
        const read = readThreat(threat, turn);
        return read ? [read] : [];
    })
        .slice(-12);
    return {
        turn,
        deals,
        history,
        lastProposalTurn,
        lastOfferTurn,
        ...(spiteTarget ? { spiteTarget } : {}),
        ...(wards.length ? { wards } : {}),
        ...(effects.length ? { effects } : {}),
        ...(bridgePledges.length ? { bridgePledges } : {}),
        ...(rumors.length ? { rumors } : {}),
        ...(threats.length ? { threats } : {}),
        memory: {
            playerHonoredDeals: Math.max(0, wholeNumber(state.memory?.playerHonoredDeals)),
            playerBrokeDeals: Math.max(0, wholeNumber(state.memory?.playerBrokeDeals)),
            ...(Number.isFinite(Number(state.memory?.playerTruthfulRumors))
                ? { playerTruthfulRumors: Math.max(0, wholeNumber(state.memory?.playerTruthfulRumors)) }
                : {}),
            ...(Number.isFinite(Number(state.memory?.playerLiedRumors))
                ? { playerLiedRumors: Math.max(0, wholeNumber(state.memory?.playerLiedRumors)) }
                : {}),
        },
    };
};
const record = (state, events) => ({
    ...state,
    history: [...state.history, ...events].slice(-historyLimit),
});
/** Drop a spent spite mark — accepting terms or answering on the board clears it. */
const withoutSpite = (state) => {
    const { spiteTarget: _drop, ...rest } = state;
    return rest;
};
const holdsClause = (deal, kind) => deal.clauses.some((clause) => clause.kind === kind);
export const activeDeals = (state) => state.deals.filter((deal) => deal.status === "active" &&
    (!deal.expiry || deal.expiry.endsAfterTurn >= state.turn));
// Terms of Ruby's that are on the table awaiting the player's word — whether she
// countered an offer of theirs or opened with one of her own.
export const standingRubyOffer = (state) => state.deals.find((deal) => deal.proposedBy === "ruby" &&
    (deal.status === "countered" || deal.status === "proposed"));
export const activeCeasefire = (state) => activeDeals(state).find((deal) => holdsClause(deal, "ceasefire"));
export const attacksBlockedByTruce = (raw) => Boolean(activeCeasefire(readDiplomacyState(raw)));
// Turns left on the standing ceasefire, counting the current turn. Zero when none holds.
export const ceasefireTurnsRemaining = (state) => {
    const deal = activeCeasefire(state);
    return deal?.expiry ? deal.expiry.endsAfterTurn - state.turn + 1 : 0;
};
function checkingAgreement(message) {
    const words = letterWords(message);
    if (/\b(?:does (?:that|this|it) mean|are you saying|did you mean|is it true|so) (?:that )?we (?:already |still |now )?(?:have|signed|made|agreed to) (?:a |the |our )?(?:deal|truce|cease ?fire|treaty|agreement|peace)\b/.test(words))
        return true;
    if (/^(?:when|how long) (?:til|till|until|before|can) (?:we |i |you )?(?:can )?(?:fight|attack)(?: again)?$/.test(words))
        return true;
    if (/\b(?:truce|peace|cease ?fire|treaty|agreement|deal|protection)\b/.test(words) &&
        (/^(?:when (?:does|will|is|do|can)|how (?:long|many (?:rounds|turns))|what (?:turn|round))\b/.test(words) ||
            /^(?:(?:our|my|this|that|the) )?(?:truce|peace|deal|treaty|protection|cease ?fire) (?:ends?|expir(?:e|es)|runs? out|is over|still active|still on)\b|\bwhile the truce lasts\b/.test(words)))
        return true;
    const text = message.toLowerCase().trim().replace(/[’']/g, "");
    return /\b(?:truce|peace|cease[ -]?fire|deal|treaty|agreement)\b/.test(text) &&
        /^(?:(?:wait|so|hey|bro)[ ,]+)*(?:did (?:we|you|i) (?:have|sign|agree|make)|(?:is|was|has|did) (?:our|the|that|my) |are we (?:still )?(?:at|under|in|on) |we(?:re| are) (?:not |still )?at peace|do we (?:still )?have|have we (?:signed|made|agreed))\b/.test(text);
}
// Keep the action reader and the spoken answer in agreement.
function nonOffer(message) {
    const s = tributeWords(message).replace(/[’']/g, "").trim().replace(/\s+/g, " ");
    if (/\b(?:truce|peace|cease[ -]?fire|offer|pay|give|trade|surrender|yield|concede)\b/.test(s) &&
        /\b(?:actually no|never mind|nevermind|scratch that|forget it|wait no|just kidding|jk)[.!? ]*$/.test(s))
        return "No terms changed. Send a fresh offer when you’re ready.";
    // Refusal can be several words away from the proposal. Keep "no attacks"
    // as an explicit ceasefire request, and leave any signed deal intact.
    const peace = s.search(/\b(?:truce|peace|cease[ -]?fire)\b/);
    if (peace >= 0 && (/\b(?:no(?! attacks?\b)|not|never|dont|didnt|wont|wouldnt|cant|cannot|refuse|reject|forget|cancel|avoid|decline)\b/.test(s.slice(0, peace))
        || /\b(?:nah|nope|no thanks|not interested|no way)[.!? ]*$/.test(s)))
        return "No terms changed. Any existing agreement still runs to its end.";
    if (/^(?:if (?:i|we|you)|suppose|assuming|say we)\b/.test(s) && /\b(?:truce|cease[ -]?fire|peace)\b/.test(s))
        return "A truce blocks attacks. You can still reinforce your own sites. No terms changed.";
    if (/^(?:if|what if|what happens if|suppose|why would|would|should|can|could) (?:i|we) (?:were to |just )?(?:surrender|give up|yield|concede)\b/.test(s))
        return "Surrender ends the battle in defeat. No terms changed.";
    if (/\b(?:i|we) (?:surrender|yield|concede|give up)\b/.test(s) &&
        (/\?|\b(?:if|unless|suppose|assuming|imagine|might|what happens|should|could|would|when|why|said|say)\b/.test(s)))
        return "Surrender ends the battle in defeat. No terms changed.";
    if (/\b(?:offer|pay|give|trade|tribute|demand|pledge|collateral)\b/.test(s) &&
        /(?:[-−+] *\d+|\d+[.,/]\d+|\b0\d*|\d{4,})\s*(?:troops?|soldiers?|units?|turns?|rounds?)\b/.test(s))
        return "Use a positive whole number of pikemen and 1 to 3 turns. No terms changed.";
}
/** Report the same live restrictions the move referee enforces. */
export function treatyStatus(message, battle, state) {
    const status = checkingAgreement(message);
    const caution = !status && nonOffer(message);
    if (caution)
        return caution;
    let question = message.trim().toLowerCase().replace(/[’']/g, "");
    const asksPeace = /\b(?:peace|cease[ -]?fire|truce)\b/.test(question);
    if (status || /^(?:(?:but|wait|hey|bro|so)[ ,]+)*(?:you said you (?:would|wouldnt|will|wont) (?:spare|protect|attack)|what (?:did|do|have) (?:we|i|you) (?:agree|promise|pledge|promised|agreed)|did you (?:break|betray)|you (?:backstabbed|betrayed|double crossed) me|you broke (?:your word|our deal|the truce))\b/.test(question))
        question = "what deals are active";
    if (/^(?:(?:but|wait|hey|bro|so)[ ,]+)*(?:did i (?:ever )?(?:break|keep|betray)|i (?:never|didnt|have never) (?:break|broke|betray|betrayed)|how many .* (?:did i|have i) (?:broken|kept))\b/.test(question)
        && /\b(?:deals?|promises?|oaths?|word|treaty|truces?)\b/.test(question))
        return "Our record shows " + state.memory.playerHonoredDeals + " kept and " + state.memory.playerBrokeDeals + " broken. An unsigned offer doesn’t count.";
    if (/^(?:(?:but|wait|hey|bro|so|remember)[ ,]+)*(?:(?:we|you|i) (?:already )?(?:agreed|promised|had a deal|signed)|didnt (?:we|you) (?:agree|promise)|what was our (?:deal|agreement|truce)|remind me (?:of|about) our)\b/.test(question))
        question = "what deals are active";
    if (/\b(?:offer|pay|give|trade|send)\b/.test(question) && /\barchers?\b/.test(question) && /\b(?:spare|protect|truce|tribute|offer)\b/.test(question))
        return "Archers can’t march as payment. Offer pikemen from a site that can keep one defender.";
    const waiting = standingRubyOffer(state);
    const check = letterWords(question).replace(/^but /, "");
    if (/^(?:(?:what (?:happens |would happen )?if|if|should|can|could|suppose) (?:i|we) (?:accept(?:ed)?|agreed?|sign(?:ed)?|confirm)|can i still attack|accept (?:the )?truce$)/.test(check) &&
        (waiting || /\b(?:accepted|agreed|signed)\b/.test(check))) {
        if (!waiting)
            return "There’s no offer to accept. Nothing changed.";
        const truce = truceTerms(waiting);
        if (truce) {
            const n = truce.duration;
            return "If you accept, neither of us can attack for " + n + (n === 1 ? " round." : " rounds.") +
                (waiting.clauses.length > 1 ? " Check the other terms before you sign." : " You can still reinforce.");
        }
        const spare = spareClause(waiting);
        if (spare)
            return "The offer protects " + placeLabel(battle, spare.monument) + " only. Check the price before you accept.";
        return "Read the terms before you decide. Nothing has changed.";
    }
    if (!waiting && /^(?:dont|do not|never|i wont|i dont|im not|what if i|what happens if i|should i|if i) (?:accept|agree|sign|confirm|reject|decline|withdraw|surrender)\b/.test(question))
        return question.includes("surrender") ? "Surrender ends the battle in defeat. Review the gem cost before confirming."
            : "No terms changed. There’s no offer waiting for your answer.";
    // A question about a trade is not consent. Check both sides of the deal
    // before falling back to an explanation of the rival's previous move.
    if (/^(?:why|how|what|should)\b/.test(question) &&
        /\b(?:spare|sparing|leave|protect|protection|promise|trade|pledge|avoid)\b/.test(question)) {
        const names = mentionedPlaces(message.replace(/\bI (?=spare|leave|protect|avoid|promise|trade|get|give|agree|trust|do|have|can|should|would)/gi, "i "), battle);
        const sites = battle.monuments?.filter(site => names.includes(site.name)) ?? [];
        const mine = sites.find(site => site.owner === "ruby");
        const yours = sites.find(site => site.owner === "player");
        if (sites.length === 2 && mine && yours) {
            const label = (site) => {
                const name = placeLabel(battle, site.name);
                return /^[A-Z]$/.test(name) ? (site.kind === "home" ? "Home " : "Outpost ") + name : name;
            };
            const a = label(mine), b = label(yours);
            if (attacksBlockedByTruce(state))
                return `Our truce already protects both ${a} and ${b} until it ends.`;
            const pledged = playerPromisedMonuments(state).includes(mine.name);
            const protectedSite = activeProtectedMonuments(state).includes(yours.name);
            if (pledged && protectedSite)
                return `We both agreed. You must spare ${a} and I must spare ${b}.`;
            if (protectedSite)
                return `I already promised to spare ${b}. You haven’t promised to spare ${a}.`;
            const threat = battle.liveContext?.nextTarget === yours.name ? `I’m aiming for ${b}.` : `${b} is still open to attack.`;
            return pledged ? `You promised to spare ${a}, but I made no promise about ${b}. ${threat}`
                : `Sparing ${a} alone won’t protect ${b}. ${threat}`;
        }
    }
    if (/^(?:why|how|what)\b/.test(question) && /\bprotection\b/.test(question)
        && /\b(?:pay|buy|worth|help|benefit|get|work|works|cost|use|need|does protection do)\b/.test(question))
        return "You give me troops to keep one site safe from me. We can still fight elsewhere. Choose Protect to see the price and how long it lasts before you agree.";
    const topic = /\b(?:truce|peace|cease[ -]?fire|protected|protection|deals?|treaties|treaty|agreements?|oaths?|promises?|pledges?|tribute|spared)\b/;
    const asksDuration = /^(?:how (?:long|many turns)|when (?:does|will|is))\b/;
    const asksStatus = /^(?:which|what (?:sites|deals|promises|agreements|treaties)|do we (?:still )?have|are we (?:still )?(?:under|at|in)|is there|show (?:me )?(?:our|active))\b/;
    const asksProtection = /^(?:is|are) .+ (?:protected|spared|still active|in effect)\b/;
    if (!topic.test(question) || ![asksDuration, asksStatus, asksProtection].some(pattern => pattern.test(question)))
        return;
    const lines = [];
    const duration = (end) => {
        const left = end - state.turn + 1;
        return left === 1 ? "this last turn" : `${left} more turns`;
    };
    for (const deal of activeDeals(state)) {
        if (!deal.expiry)
            continue;
        const span = duration(deal.expiry.endsAfterTurn);
        for (const clause of deal.clauses) {
            if (clause.kind === "ceasefire")
                lines.push(`Neither of us may attack for ${span}.`);
            if (clause.kind === "spare")
                lines.push(`${clause.from === "ruby" ? "I" : "You"} must spare ${placeLabel(battle, clause.monument)} for ${span}.`);
            if (clause.kind === "tribute" && clause.perTurn) {
                const payments = deal.expiry.endsAfterTurn - state.turn;
                lines.push(payments ? `${payments} more payment${payments === 1 ? "" : "s"} of ${clause.troops} from ${placeLabel(battle, clause.source)}.` : "The last payment is in.");
            }
        }
    }
    for (const pledge of state.bridgePledges ?? []) {
        if (pledge.status === "active" && pledge.endsAfterTurn >= state.turn)
            lines.push(`${pledge.by === "player" ? "You" : "I"} must avoid the ${pledge.bridgeIndex === 0 ? "north" : "south"} bridge for ${duration(pledge.endsAfterTurn)}.`);
    }
    if (asksPeace && lines.length && !attacksBlockedByTruce(state))
        return "We have no truce. " + lines.join(" ");
    return lines.join(" ") || "No active treaty binds us. An unsigned offer changes nothing.";
}
const mentionedPlaces = (text, battle) => {
    const fromPlaces = placesMentioned(text, battle?.monuments ?? []).map((hit) => hit.name);
    const fromCodes = [...text.matchAll(/\b((?:home|station)\s*\d+|[hs]\s*\d+)\b/g)]
        .map((match) => groundedReference(match[1], battle))
        .filter((name) => Boolean(name));
    return [...new Set([...fromPlaces, ...fromCodes])];
};
const monumentReference = (raw) => {
    const match = raw
        .trim()
        .toLowerCase()
        .match(/^(?:station\s*|s\s*)(\d*)$|^(?:home\s*|h\s*)(\d*)$/);
    if (!match)
        return undefined;
    if (match[1] !== undefined) {
        return `S${Number(match[1]) || 1}`;
    }
    return `H${Number(match[2]) || 1}`;
};
// Ground somebody has promised to leave alone, by whoever is bound by the
// promise. Splitting this by side matters the moment the player can promise
// anything: Ruby's validator must not refuse her an attack because the *player*
// swore off a monument, and the map must not stop the player attacking ground
// only Ruby agreed to spare.
export const protectedBy = (state, from) => activeDeals(state).flatMap((deal) => deal.clauses
    .filter((clause) => clause.kind === "spare" && clause.from === from)
    .map((clause) => clause.monument));
/** What Ruby has sworn off — the ground she may not attack. */
export const activeProtectedMonuments = (state) => protectedBy(state, "ruby");
/** What the player has sworn off, which is theirs to break and hers to remember. */
export const playerPromisedMonuments = (state) => protectedBy(state, "player");
// Volleys and hostile spells have no confirmation step for breaking a promise.
export const rangedAttackBlocked = (state, from, target) => attacksBlockedByTruce(state) || protectedBy(state, from).includes(target);
export const playerPromisedBridges = (state) => (state.bridgePledges ?? [])
    .filter((pledge) => pledge.by === "player" &&
    pledge.status === "active" &&
    pledge.endsAfterTurn >= state.turn)
    .map((pledge) => pledge.bridgeIndex);
/**
 * Conjured guards still on the clock — readable without opening chat.
 * Includes turns left so the map / record can say how long they hold.
 */
export const activeWards = (state) => (state.wards ?? [])
    .filter((ward) => ward.endsAfterTurn >= state.turn && ward.troops >= 1 && ward.at)
    .map((ward) => ({
    at: ward.at,
    troops: ward.troops,
    by: ward.by,
    turnsLeft: ward.endsAfterTurn - state.turn + 1,
}));
/**
 * Standing (per-turn) tribute still owed — the tax the player should feel each
 * turn without opening chat. Includes rate, source, spare, and turns left.
 */
export const activeStandingTributes = (state) => activeDeals(state).flatMap((deal) => {
    const tribute = tributeClause(deal);
    const spare = spareClause(deal);
    if (!tribute?.perTurn || !tribute.source || !deal.expiry)
        return [];
    return [
        {
            dealId: deal.id,
            source: tribute.source,
            to: tribute.to,
            troops: tribute.troops,
            protect: spare?.monument,
            turnsLeft: deal.expiry.endsAfterTurn - state.turn + 1,
        },
    ];
});
export const protectionTurnsRemaining = (state, monument) => {
    const deal = activeDeals(state).find((candidate) => candidate.clauses.some((clause) => clause.kind === "spare" && clause.monument === monument));
    return deal?.expiry ? deal.expiry.endsAfterTurn - state.turn + 1 : 0;
};
const tributeClause = (deal) => deal.clauses.find((clause) => clause.kind === "tribute");
const hostageClause = (deal) => deal.clauses.find((clause) => clause.kind === "hostage");
const spareClause = (deal) => deal.clauses.find((clause) => clause.kind === "spare");
const tributeTerms = (deal) => {
    const tribute = tributeClause(deal), spare = spareClause(deal);
    if (!tribute?.source || !spare || !deal.expiry)
        return undefined;
    return {
        dealId: deal.id,
        troops: tribute.troops,
        source: tribute.source,
        protectedMonument: spare.monument,
        duration: deal.expiry.endsAfterTurn - deal.proposedOnTurn + 1,
        countered: deal.status === "countered",
        openedBy: deal.openedBy ?? deal.proposedBy,
        ...(tribute.perTurn ? { perTurn: true } : {}),
    };
};
export const truceTerms = (deal) => {
    if (!holdsClause(deal, "ceasefire") || !deal.expiry)
        return undefined;
    const held = hostageClause(deal);
    return {
        ...(held?.troops ? { collateral: held.troops, collateralSource: held.source } : {}),
        dealId: deal.id,
        duration: deal.expiry.endsAfterTurn - deal.proposedOnTurn + 1,
        countered: deal.status === "countered",
        openedBy: deal.openedBy ?? deal.proposedBy,
    };
};
export function truceWindow(state) {
    // A truce or closure spends a move. Reserve enough replies to erase
    // the deficit even if every remaining capture is a stronghold.
    const deficit = (state.monuments ?? []).reduce((gap, site) => gap +
        (site.owner === "player" ? 1 : site.owner === "ruby" ? -1 : 0) *
            sitePoints(site.kind, state.strongholdRoles?.[site.name]), 0);
    const repliesLeft = Math.ceil((state.playerTurnsLeft ?? Infinity) / 2);
    const castles = (state.monuments ?? []).filter(m => m.owner === "player" && m.kind === "castle").length;
    const needed = Math.min(castles, Math.ceil(Math.max(0, deficit) / (2 * CASTLE_POINTS))) +
        Math.ceil(Math.max(0, deficit - 2 * castles * CASTLE_POINTS) / (2 * (1 + STRONGHOLD_SCORE_BONUS)));
    // During chat Blue still owns the current turn.
    const maxTruceRounds = state.liveContext?.tacticalSearch && deficit >= 0
        ? Math.max(0, Math.floor((state.playerTurnsLeft ?? Infinity) / 2) - Math.max(1, needed))
        : Infinity;
    return { deficit, repliesLeft, needed, maxTruceRounds };
}
// A counter revises the document only. The field commits withdrawal on explicit acceptance.
export function counterTruce(raw, state, battle, cognition, fleet, rival = opponentProfile()) {
    const deal = standingRubyOffer(state);
    if (!deal)
        return;
    const words = letterWords(raw).replace(/\b(?:instead of|in place of|rather than) (?:my |your |the )?(?:pikemen|hostages|troops|collateral)\b/, "").trim();
    const naval = /\b(?:blockade|ships|fleet|navy|boats)\b/.test(words);
    const offer = /\b(?:lift|remove|end|drop|cancel|withdraw|stop|recall|pull(?: back| out)?|call off|take down|give up|release|break off|take back|send back|move back|retract|abandon|pull away|calling off|lifting|removing|withdrawing) (?:my |our |the |this |that )?(?:naval |river )?(?:blockade|ships|fleet|navy|boats)\b/.test(words);
    const duration = /^(?:how about |can we |please )?(?:make it |give me |lets do )?(\d+|one|two|three|four|five) (?:rounds?|turns?)(?: instead)?$/.exec(words);
    if (!naval && !duration)
        return;
    const terms = truceTerms(deal);
    if (!terms && !naval)
        return;
    if (naval && (!offer || /^(?:what happens|what would happen|what does|why|when|how do|do i|will i|should i|does|would i|(?:can|could|will) you (?:lift|remove|withdraw|stop))\b/.test(words)))
        return { reply: deal.liftBlockade ? "Your ships leave only when you sign. Refuse and they stay." : "No withdrawal is written into these terms. Are you offering to lift your blockade?" };
    if (naval && (/\b(?:not|wont|never|dont|cant|your|yours|their|refuse|unless|wouldnt|didnt|said|promised|no|instead of me|without|did|already|was|couldnt|mustnt|shouldnt|pretend|joking)\b/.test(words)
        || /["“”]/.test(raw) || !/\b(?:i|ill|id|my|we|our|well)\b/.test(words)))
        return { reply: "I’ve left the terms alone. Are you offering to withdraw your own fleet?" };
    if (!terms || deal.clauses.some(c => c.kind !== "ceasefire" && !(c.kind === "hostage" && c.from === "player")))
        return { reply: "Open a truce proposal to negotiate a withdrawal. These terms haven’t changed." };
    if (naval && /\b(?:and (?!we (?:have|make)|you (?:give|grant|agree|stop)|i get|a truce)|gems?|gold|food|give me (?!a truce|peace|\d|one|two|three)|outposts?|castles?|homes?|troops?|pikemen|territory|bridges?|surrender|then attack|forever|permanent|siege|tribute|protect|protection|later|after|next|tomorrow|maybe|might)\b/.test(words))
        return { reply: "I can trade an immediate withdrawal for a truce. Can you offer that alone?" };
    const pledged = deal.liftBlockade;
    if ((naval || pledged) && (!fleet || (pledged && (fleet.target !== pledged.target || fleet.until !== pledged.until))))
        return { reply: "You have no matching blockade to lift. No terms changed." };
    const counts = [...words.matchAll(/\b(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b/g)];
    const count = counts[0]?.[1];
    const requested = count ? durationWords[count] ?? Number(count) : undefined;
    if (counts.length > 1 || (requested !== undefined && (!Number.isInteger(requested) || requested < 1 || requested > 3)))
        return { reply: "Name one length, from one to three rounds. I haven’t changed the offer." };
    const fresh = naval && !pledged;
    const context = offerContextFromBattle(battle, state, cognition);
    const bonus = fresh && !terms.collateral ? 1 : 0;
    const max = Math.min(3, truceWindow(battle).maxTruceRounds, Math.floor((battle.playerTurnsLeft ?? Infinity) / 2));
    const canExtend = (n) => n <= max &&
        priceTruce(n, context).margin + bonus * 1.5 >= 0 && Math.abs(cognition.momentum) <= 0.5;
    const span = requested ?? (bonus && canExtend(terms.duration + 1) ? terms.duration + 1 : terms.duration);
    if (span > max || (span > terms.duration && !canExtend(span)))
        return { reply: "I won’t stand down that long. The existing terms still stand." };
    if (span > terms.duration && !fresh && !terms.collateral &&
        (cognition.sealedWord === -1 || cognition.perceivedPlayerTreachery >= 0.35))
        return { reply: "I need more than your word to extend this truce." };
    if (!fresh && span === terms.duration)
        return { reply: pledged ? "Your withdrawal is already in the terms. Sign to recall your ships." : "That’s already the length on the table." };
    if (fresh && terms.collateral && (cognition.sealedWord === -1 || cognition.perceivedPlayerTreachery >= 0.35))
        return { reply: "I don’t trust a withdrawal alone. I still need the pikemen." };
    const revision = Number(deal.id.match(/-r(\d+)$/)?.[1] ?? 0) + 1;
    const revised = { ...deal, id: deal.id.replace(/-r\d+$/, "") + "-r" + revision, status: "countered",
        proposedOnTurn: state.turn, expiry: { endsAfterTurn: state.turn + span - 1 },
        ...(fresh && fleet ? { clauses: [{ kind: "ceasefire" }], liftBlockade: { target: fleet.target, until: fleet.until } } : {}) };
    if (revised.id.length > 64 || !validateDeal(revised, battle, state).ok)
        return { reply: "The field has changed. Send fresh terms." };
    const time = span + (span === 1 ? " round" : " rounds");
    const reply = revised.liftBlockade ? {
        scout: "I’ll have scouts watch the river. Pull your ships back and you get " + time + " of peace.",
        guardian: "Give my people the river back and you have " + time + " of peace.",
        trader: "An open river for " + time + " of peace. I’ll take that bargain.",
        raider: "Pull those ships back. I’ll stay my hand for " + time + ".",
    }[rival.archetype] : "I can give you " + time + ". Review the new terms.";
    return { reply, deal: revised, state: record({ ...state, deals: state.deals.map(d => d.id === deal.id ? revised : d) }, [{ type: "countered", dealId: revised.id, turn: state.turn, summary: (revised.liftBlockade ? "Withdrawal offered for " : "Truce revised to ") + time + "." }]) };
}
const surrenderTerms = (deal) => holdsClause(deal, "surrender")
    ? { dealId: deal.id, openedBy: deal.openedBy ?? deal.proposedBy }
    : undefined;
// The local planner already evaluated this attack. A payment to the palace
// can't replace a scoring opportunity on the rival's last move.
export const keepsLastAttack = (turns, behindOrTied, target, site) => turns !== undefined && turns <= 3 && behindOrTied && !!site && target === site;
export const protectionCost = (kind, duration, cognition, deals = [], site, turnsLeft) => {
    // One reply buys time to move elsewhere. Longer deals still cost the full rate.
    // A player can buy time, but repeatedly buying the same crossing costs
    // more, especially when the opponent has only one move to take it.
    const repeats = site ? deals.filter(d => d.status === "honored" &&
        d.clauses.some(c => c.kind === "spare" && c.monument === site) &&
        d.clauses.some(c => c.kind === "tribute")).length : 0;
    const premium = Math.min(2, repeats) + Number(turnsLeft !== undefined && turnsLeft <= 3) - (cognition.sealedWord ?? 0);
    if (duration === 1 && kind === "outpost")
        return 2 + premium;
    const base = kind === "castle" ? 6 : kind === "home" ? 4 : 3;
    return Math.max(1, premium + base + duration - 1 + Number(cognition.confidence >= .7) - Number(cognition.desperation >= .7));
};
const tributePrice = (battle, state, protectedMonument, duration, cognition) => {
    const monument = monumentNamed(battle, protectedMonument);
    // A pressured Ruby accepts a little less; a confident one demands one more.
    return protectionCost(monument?.kind, duration, cognition, state.deals, monument?.name, battle.playerTurnsLeft);
};
// Find a monument only when one was actually named.
//
// A plain `find(m => m.name === ref || m.id === ref)` with an undefined `ref`
// matches the first monument whose id is *also* undefined — and castles carry no
// id, because the map only assigns them to homes and stations. So every lookup
// of an optional field silently resolved to a castle: a tribute demanded from a
// castle nobody named, a price computed for the wrong monument, and worst of all
// a sealed transfer taking troops from somewhere the player never offered.
//
// Every monument lookup that can be handed an optional reference goes through
// here. Nothing named means nothing found.
export const monumentNamed = (battle, reference) => reference
    ? (battle?.monuments ?? []).find(monument => monument.name === reference || monument.id === reference)
    : undefined;
export const groundedReference = (raw, battle, preferredOwner) => {
    if (!raw)
        return undefined;
    const cleaned = raw.trim().toLowerCase().replace(/\s+/g, " ");
    const literal = battle?.monuments?.filter(site => site.name.toLowerCase() === cleaned || site.displayName?.toLowerCase() === cleaned);
    if (literal?.length === 1)
        return literal[0].name;
    const ownerInText = /^(?:my|our)\s+/.test(cleaned)
        ? "player"
        : /^(?:her|his|your|ruby'?s)\s+/.test(cleaned)
            ? "ruby"
            : preferredOwner;
    const bare = cleaned.replace(/^(?:my|our|her|his|your|the|ruby'?s|empress ruby'?s)\s+/, "").trim();
    const exact = bare.toLowerCase();
    const castleAlias = cleaned;
    const castleOwner = castleAlias &&
        /^(?:my|the player's?)\s+(?:home\s+)?(?:castle|keep)$/.test(castleAlias)
        ? "player"
        : castleAlias &&
            (/^(?:her|his|ruby'?s|empress ruby'?s)\s+(?:castle|palace|keep)$/.test(castleAlias) ||
                /^(?:your|the)\s+(?:palace|keep)$/.test(castleAlias))
            ? "ruby"
            : undefined;
    if (castleOwner)
        return battle?.monuments?.find((monument) => monument.kind === "castle" && monument.owner === castleOwner)?.name;
    const matches = (battle?.monuments ?? []).filter(monument => monument.name.toLowerCase() === exact ||
        monument.id?.toLowerCase() === exact ||
        monument.displayName?.toLowerCase() === exact ||
        monument.aliases?.some(alias => alias.toLowerCase() === exact));
    if (matches.length > 0) {
        if (ownerInText) {
            const match = matches.find(m => m.owner === ownerInText);
            if (match)
                return match.name;
        }
        return matches[0]?.name;
    }
    const reference = monumentReference(bare);
    if (reference && battle) {
        const refMatch = (battle.monuments ?? []).find((monument) => monument.name.toUpperCase() === reference ||
            monument.id?.toUpperCase() === reference);
        if (refMatch)
            return refMatch.name;
    }
    // Last resort: a name close enough to be a misspelling rather than a different
    // place. Returns nothing when two monuments are equally close, because an
    // ambiguous reference has to become a question and not a guess.
    return nearestMonument(bare, battle)?.name;
};
const referenceAfter = (text, expression) => text.match(expression)?.[1];
const sourceLocationPattern = "(?:(?:my|the player's?)\\s+(?:home\\s+)?(?:castle|keep|[a-z0-9-]+)|(?:your|ruby's|empress ruby's)\\s+(?:castle|palace|keep)|(?:station|home)\\s*\\d*|[sho]\\s*\\d*|[a-z]|castle|palace)";
// Deterministic intent classification, then extract and ground tribute terms.
// Naming a truce always reads as a fresh proposal, so an agreement word only
// closes a standing counteroffer when no peace keyword accompanies it.
export const interpretDiplomacy = (message, battle) => {
    if (nonOffer(message) || checkingAgreement(message))
        return { type: "unknown" };
    const text = tributeWords(message);
    const dealResponse = message.trim().match(/^__deal:([^:]{1,64}):(accept|reject)(?::([^:]{1,64}))?$/);
    if (dealResponse)
        return {
            type: dealResponse[2] === "accept" ? "accept" : "withdraw",
            confirmed: dealResponse[2] === "accept",
            dealId: dealResponse[1],
            ...(dealResponse[3] ? { payer: dealResponse[3] } : {}),
        };
    if (text.trim() === "__confirm_truce__" || text.trim() === "__confirm_surrender__")
        return { type: "accept", confirmed: true };
    // Naming troops makes a message tribute, whatever else is in it. Without this
    // "5 troops from H1 buys H2 two turns of peace" matched the word "peace" and
    // came back a plain truce with the five troops silently gone — the exact way
    // an offer can be answered with terms the player never made.
    const namesTroops = /\b(troops?|soldiers?|units?)\b/.test(text);
    // Conceding the battle ends it, so this asks for plainer words than the rest
    // and refuses anything with a negation in it: "I will never surrender" and
    // "I'm not giving up" must not end the match.
    const denied = /\b(never|not|n't|no way|refuse)\b/.test(text);
    // Conceding must be first-person and meant. Matching the bare word anywhere
    // read "surrender is for cowards" as a surrender, and a clause-final test is
    // what stops "you win nothing" from ending the match on the player.
    const concedes = /(?:^|\b)(?:i|we)\s+(?:hereby\s+)?(?:surrender|yield|concede|submit|capitulate|give up|give in)\b/.test(text) ||
        /^\s*(?:surrender|i surrender|yield|i yield)[.!]?\s*$/.test(text) ||
        /\b(?:you win|the battle is yours|the field is yours|it'?s yours)[.!]?\s*$/.test(text) ||
        /\blay down (?:my|our) arms\b/.test(text);
    if (/^(?:(?:wait|no|please|i|we|im|actually)[ ,]+)*(?:don['’]?t|not|never|won['’]?t|wouldn['’]?t|cant|cannot|do not|will not|refuse to) (?:offer|give|pay|send|trade|cede|accept|agree|confirm|surrender|sign|withdraw|reject|sell|hand over)\b/.test(text)
        || /\b(?:if i|should i|would i|can i|when i|did i|what if we) (?:accept|withdraw|offer|surrender|give up|yield|concede)\b/.test(text))
        return /\b(?:accept|agree|reject|confirm|withdraw|sign)\b/.test(text) ? { type: "review" } : { type: "unknown" };
    if (!denied && concedes)
        return { type: "surrender" };
    const nearestBridgeIndex = (point) => RIVER_BRIDGES.reduce((best, bridge, index) => Math.abs(bridge.z - point.z) < Math.abs(RIVER_BRIDGES[best].z - point.z)
        ? index
        : best, 0);
    const bridgeIndexFromText = () => {
        const named = mentionedPlaces(text, battle);
        const hit = named
            .map((name) => (battle?.monuments ?? []).find((monument) => monument.name === name))
            .find((monument) => monument?.position);
        if (hit?.position)
            return nearestBridgeIndex(hit.position);
        if (/\b(north|upper|top)\b/.test(text))
            return 0;
        if (/\b(south|lower|bottom)\b/.test(text))
            return 1;
        return undefined;
    };
    if (/\brumou?r\b/.test(text)) {
        const claim = /\b(attack|strike|take|march(?: on)?|defend|protect|hold)\s+(.+?)(?=\s+(?:within|in|for|next)\b|[.!?]|$)/i.exec(message);
        const kind = claim && (/^(?:defend|protect|hold)$/i.test(claim[1]) ? "defend" : "attack");
        const target = claim && (groundedReference(claim[2], battle, kind === "attack" ? "ruby" : "player") ?? mentionedPlaces(claim[2], battle)[0]);
        const duration = readDealDuration(text, 2);
        const missing = [!kind ? "attack or defend" : "", !target ? "a target" : ""].filter(Boolean);
        return missing.length
            ? { type: "rumor_clarify", missing }
            : { type: "rumor", kind: kind ?? undefined, target: target ?? undefined, duration };
    }
    if (/\bthreaten\b/.test(text)) {
        const named = mentionedPlaces(text, battle);
        const held = (name) => (battle?.monuments ?? []).find((monument) => monument.name === name);
        const mine = named.find((name) => held(name)?.owner === "player");
        const hers = named.find((name) => held(name)?.owner === "ruby");
        const protect = mine ?? named[0];
        const strike = hers ?? named.find((name) => name !== protect);
        const duration = readDealDuration(text, 2);
        const missing = [!protect ? "what you mean to protect" : "", !strike ? "what you threaten to strike" : ""].filter(Boolean);
        return missing.length
            ? { type: "threaten_clarify", missing }
            : { type: "threaten", protect, strike, duration };
    }
    const swearsOffBridge = /\b(?:i|we)\b[^.!?]*\b(?:won'?t|will not|shall not|promise not to|agree not to|vow not to)\b[^.!?]*\b(?:cross|use|take|pass)\b[^.!?]*\bbridge\b/.test(text);
    if (swearsOffBridge) {
        const bridgeIndex = bridgeIndexFromText();
        const duration = readDealDuration(text, 2);
        return bridgeIndex === undefined
            ? { type: "bridge_pledge_clarify", missing: ["north or south bridge"] }
            : { type: "bridge_pledge", bridgeIndex, duration };
    }
    if (/\b(?:spare|avoid|stay off|leave|don’t cross|don't cross|do not cross|protect) (?:the )?(?:(?:north|south|upper|lower|top|bottom) )?bridge\b/.test(text))
        return { type: "bridge_request" };
    // A pause in the fighting, said the many ways players say it.
    const asksForPeace = /\b(truce|cease[ -]?fire|ceasefire|peace|stop (?:the )?(?:fighting|attacking|attacks)|stop attacking|hold (?:your |the )?fire|cease hostilities|lay down arms|no attacks|leave me alone|back off)\b/.test(text);
    // A pause bought with something she can hold. This has to be read before both
    // the plain-truce branch below (which refuses any message naming troops) and
    // the tribute branch further down (which would read the troops as a payment
    // and quietly keep them).
    const offersCollateral = /\b(collateral|hostages?|surety|security|guarantee|guarantees|good faith|escrow|bribe)\b/.test(text) ||
        /\b(?:hold|keep|take)\b[^.!?]*\b(?:troops?|soldiers?|units?)\b[^.!?]*\b(?:until|while|for the|during)\b/.test(text) ||
        // "I offer 2 troops from H1 for a truce" — a bribe for peace, not a spare-site tribute.
        (/\b(?:offer|give|pay|send)\b/.test(text) &&
            !/\b(?:spare|protect|leave)\b/.test(text) &&
            /\b(?:for|toward|towards)\b[^.!?]*\b(?:truce|peace|cease[ -]?fire|ceasefire)\b/.test(text));
    const truceTurns = () => readDealDuration(text) ?? chooseRubyTruceDuration(battle ?? {});
    if (asksForPeace && offersCollateral && namesTroops) {
        const troops = Number(text.match(/\b(\d{1,3})\s*(?:troops?|soldiers?|units?)\b/)?.[1] || 0) || undefined;
        const held = groundedReference(referenceAfter(text, new RegExp(`\\bfrom\\s+(?:the\\s+)?(${sourceLocationPattern})\\b`)), battle, "player") ??
            placesMentioned(text, battle?.monuments ?? []).find((hit) => {
                const monument = (battle?.monuments ?? []).find((row) => row.name === hit.name || row.id === hit.name);
                return monument?.owner === "player";
            })?.name;
        if (troops)
            return {
                type: "truce",
                duration: truceTurns(),
                collateral: troops,
                ...(held ? { collateralSource: held } : {}),
            };
    }
    if (asksForPeace && !namesTroops) {
        return { type: "truce", duration: truceTurns() };
    }
    // A bare "no" is a refusal, but only a bare one: "no attacks for two turns" is
    // a truce and is already matched above.
    // Only a whole, unconditional answer can commit troops or dismiss terms.
    const answer = text.trim().replace(/[.!]+$/, "").replace(/\s+/g, " ");
    if (/^(?:no|nope|nah|no thanks|no deal|never mind|forget it|not a chance|(?:i |we )?(?:withdraw|refuse|reject|decline|cancel)(?: (?:the |your |this )?(?:offer|terms|deal|counteroffer))?)$/.test(answer))
        return { type: "withdraw" };
    if (/^(?:yes|agreed|deal|done|very well|(?:yes,? )?(?:i |we )?(?:accept|agree)(?: (?:to )?(?:the |your |these |this )?(?:tribute )?(?:offer|terms|deal|counteroffer))?)$/.test(answer))
        return { type: "accept" };
    if (/\b(?:yes|agreed?|accept|deal|done|very well|withdraw|cancel|refuse|reject|decline|terms|counteroffer)\b/.test(answer))
        return { type: "review" };
    // A promise the player makes, rather than one they ask for.
    //
    // Every `spare` clause in the engine was built `from: "ruby"` — she could agree
    // to leave their ground alone and they had no way to offer anything back. This
    // is the mirror: first-person, about a monument of hers, and binding on them.
    //
    // Checked before the land branch because the phrasing carries no land verb.
    // "I won't attack S7" has nothing in it that reads as offering or trading.
    const swearsOff = /\b(?:i|we)\b[^.!?]*\b(?:won'?t|will not|shall not|promise not to|agree not to|vow not to)\b[^.!?]*\b(?:attack|touch|take|strike|move on|go near|raid)\b/.test(text) ||
        /\b(?:i|we)(?:'ll| will)?\s+leave\b[^.!?]*\balone\b/.test(text);
    if (swearsOff) {
        const named = mentionedPlaces(text, battle);
        const owner = (name) => (battle?.monuments ?? []).find(monument => monument.name === name)?.owner;
        // Only ground that is not already theirs can be sworn off; promising to
        // leave your own monument alone is not a concession.
        const swornOff = named.find(name => owner(name) === "ruby");
        const askedFor = named.find(name => owner(name) === "ruby" && name !== swornOff);
        const duration = readDealDuration(text) ?? chooseRubyTruceDuration(battle ?? {});
        if (swornOff)
            return { type: "territory", promised: swornOff, requested: askedFor, duration };
    }
    // Land talk, read by ownership rather than by word order.
    //
    // This used to demand one exact shape — "offer X ... for Y" — so "swap H1 for
    // S7", "take H1 and give me S7" and "you can have H1 if I get S7" all fell
    // through to unknown. Word order is the wrong thing to lean on, because the
    // same deal is said in either direction. Ownership is not: whichever monument
    // is the player's is the one they are giving, and whichever is Ruby's is the
    // one they want, however the sentence is arranged.
    const landTalk = /\b(?:offer|give|cede|concede|swap|trade|exchange|hand over|yield|take|have|want)\b/.test(text);
    if (landTalk && /\b(?:archers?|guys?|men|guards?|army|defenders?)\b/.test(text))
        return { type: "unknown" };
    const troopTalk = namesTroops;
    if (landTalk && !troopTalk) {
        const referenced = mentionedPlaces(text, battle);
        const held = (name) => (battle?.monuments ?? []).find(monument => monument.name === name);
        const mine = referenced.filter(name => held(name)?.owner === "player");
        const hers = referenced.filter(name => held(name)?.owner === "ruby");
        const wantsProtection = /\b(spare|spar(?:e|ing)|protect(?:ion|ing)?|leave\s+alone|not attack)\b/.test(text);
        const duration = readDealDuration(text) ?? chooseRubyTruceDuration(battle ?? {});
        // Two of the player's own monuments named alongside a promise to spare is a
        // protection deal: one is handed over, the other is left alone.
        if (wantsProtection && mine.length >= 2)
            return { type: "territory", offered: mine[0], protectedMonument: mine[1], duration };
        if (wantsProtection && mine.length === 1 && !hers.length)
            return { type: "territory", offered: mine[0], duration };
        if (mine.length && hers.length)
            return { type: "territory", offered: mine[0], requested: hers[0] };
        // Named ground but not a workable pair — answered below rather than guessed.
        if (referenced.length >= 2 || (referenced.length === 1 && /\b(swap|trade|exchange|cede|concede)\b/.test(text)))
            return { type: "territory", offered: mine[0], requested: hers[0] };
    }
    // A question is not an offer. Widening the verbs to catch "here, have 3
    // soldiers from H1" also caught "how many troops do you have", which is a
    // question about the board and must not become terms.
    const asksAQuestion = /\?\s*$/.test(text.trim()) ||
        /^\s*(?:how|what|where|why|who|when|which|do|does|did|can|could|would|are|is)\b/.test(text.trim());
    const hasTributeVerb = !asksAQuestion &&
        (/\b(offer|give|pay|tribute|send|demand|have|take|buy|buys|hand|handing|trade)\b|\bgive me\b/.test(text));
    const hasTroopWord = namesTroops;
    if (!hasTributeVerb || !hasTroopWord)
        return { type: "unknown" };
    const direction = /\b(demand|give me)\b/.test(text)
        ? "demand"
        : "offer";
    const troops = Number(text.match(/\b(\d{1,3})\s*(?:troops?|soldiers?|units?)\b/)?.[1] || 0) || undefined;
    const sourceMention = referenceAfter(text.replace(/\bfrom\s+(?:(my|the|our)\s+)?(?:outpost|station|home)\s+([a-z]\d*)\b/i, "from $2"), new RegExp(`\\bfrom\\s+(?:the\\s+)?(${sourceLocationPattern})\\b`));
    const spareMention = referenceAfter(text, /\b(?:spare|protect|leave)\s+(?:(?:my|the|our|your|her)\s+)?(?:(?:outpost|station|home)\s+)?([A-Za-z][A-Za-z0-9-]*)\b/i);
    const placeHits = placesMentioned(text, battle?.monuments ?? []);
    const placeAfter = (pattern) => {
        const at = text.search(pattern);
        if (at < 0)
            return undefined;
        return placeHits.find((hit) => hit.index >= at)?.name;
    };
    const source = groundedReference(sourceMention, battle, "player") ?? placeAfter(/\bfrom\b/), requestedSpare = groundedReference(spareMention, battle, "player") ?? placeAfter(/\b(?:spare|protect|leave)\b/);
    const duration = readDealDuration(text);
    // "2 troops a turn" is a rate; "2 troops for 2 turns" is a sum with a term.
    // The difference is the article, so it has to be matched rather than inferred.
    const perTurn = /\b(?:per|each|every)\s+(?:turn|round)\b/.test(text) ||
        /(?<!\bfor\s)\b(?:a|an)\s+(?:turn|round)\b/.test(text) ||
        /\bturnly\b/.test(text) ||
        /\b(?:ongoing|standing|recurring|continuing)\s+(?:tribute|payment|troops)\b/.test(text) ||
        /\btribute\s+(?:of\s+)?\d+\s+troops?\s+(?:a|per|each|every)\b/.test(text);
    const missing = [
        !troops ? "a troop amount" : "",
        !source
            ? sourceMention
                ? "a valid source location"
                : "a source location"
            : "",
        !requestedSpare
            ? spareMention
                ? "a valid protected location"
                : "what you want Ruby to spare"
            : "",
        !duration ? "a duration of 1 to 3 turns" : "",
    ].filter(Boolean);
    return missing.length
        ? {
            type: "tribute_clarify",
            direction,
            troops,
            source,
            requestedSpare,
            duration,
            ...(perTurn ? { perTurn: true } : {}),
            missing,
        }
        : { type: "tribute", direction, troops, source, requestedSpare, duration, ...(perTurn ? { perTurn: true } : {}) };
};
export const priceTruce = (duration, context) => {
    const { balance, territoryEdge, cognition, memory } = context;
    const price = balance +
        territoryEdge * 1.2 +
        (duration - 1) * 1.5 +
        cognition.momentum * 3;
    const tolerance = 2 +
        Math.max(0, cognition.sealedWord ?? 0) * (1 + cognition.honor) +
        cognition.trust * 4 -
        cognition.grievance * 3 +
        cognition.desperation * 5 +
        cognition.territorialPressure * 3 -
        cognition.confidence * 3 +
        Math.min(memory.playerHonoredDeals, 3) * 1.2 -
        Math.min(memory.playerBrokeDeals, 3) * 2.5;
    return { price, tolerance, margin: tolerance - price };
};
const offerContextFromBattle = (battle, rawState, rawCognition) => {
    const state = readDiplomacyState(rawState);
    const rubyTroops = totalTroops(battle, "ruby");
    const playerTroops = totalTroops(battle, "player");
    const rubyTerritory = (battle.monuments ?? []).filter((monument) => monument.owner === "ruby").length;
    const playerTerritory = (battle.monuments ?? []).filter((monument) => monument.owner === "player").length;
    const cognition = updateRubyBattleAssessment(readRubyCognition(rawCognition), rubyTroops, playerTroops, rubyTerritory, playerTerritory);
    return {
        balance: rubyTroops - playerTroops,
        territoryEdge: rubyTerritory - playerTerritory,
        cognition,
        memory: state.memory,
    };
};
/**
 * Pick how long Ruby should offer to pause.
 * Uses the same pricing as her fallback deals — never a fixed "2".
 * Prefer a hinted length when she can afford it; otherwise shortest/longest by mood.
 */
export const chooseRubyTruceDuration = (battle, rawState = {}, rawCognition = {}, options) => {
    const context = offerContextFromBattle(battle, rawState, rawCognition);
    const affordable = truceDurations.filter((duration) => priceTruce(duration, context).margin >= 0);
    const rawPrefer = options?.prefer;
    const prefer = rawPrefer === undefined || rawPrefer === null
        ? undefined
        : Math.max(1, Math.min(3, Math.floor(Number(rawPrefer))));
    if (prefer !== undefined &&
        Number.isFinite(prefer) &&
        affordable.includes(prefer)) {
        return prefer;
    }
    if (!affordable.length)
        return [...truceDurations].sort((a, b) => priceTruce(b, context).margin - priceTruce(a, context).margin)[0];
    const favorLong = options?.favorLong === true
        ? true
        : options?.favorLong === false
            ? false
            : context.cognition.desperation >= 0.45 ||
                context.cognition.territorialPressure >= 0.5;
    return favorLong
        ? affordable[affordable.length - 1]
        : affordable[0];
};
// Ruby's own answer, expressed as an outcome the rest of the engine already knows
// how to commit. A counteroffer must still be shorter than what was asked, so a
// verdict naming something unrepresentable is discarded rather than reshaped into
// terms she did not choose — pricing then answers in her place.
// Ruby's answer as the engine reads it. Her own wording travels with it, so the
// line she gives matches the decision she made rather than a canned stand-in.
export const readVerdict = (raw) => {
    const answer = (raw && typeof raw === "object" ? raw : undefined);
    if (!answer || !["accept", "counter", "reject", "delay"].includes(answer.verdict ?? ""))
        return undefined;
    const reply = briefSpeech(answer.reply);
    return {
        verdict: answer.verdict,
        duration: answer.duration,
        troops: answer.troops,
        reply: reply || undefined,
        ...(answer.perTurn === true ? { perTurn: true } : {}),
    };
};
export const verdictOutcome = (raw, requested) => {
    const answer = readVerdict(raw);
    if (!answer)
        return undefined;
    // Troops on a truce verdict mean security, not payment: she is granting the
    // pause and naming what she will hold against it.
    const asked = Number.isFinite(Number(answer.troops)) ? Math.max(0, Math.floor(Number(answer.troops))) : 0;
    const security = asked > 0 ? { collateral: asked } : {};
    if (answer.verdict === "accept")
        return { kind: "accept", duration: requested, ...security };
    if (answer.verdict === "reject")
        return { kind: "reject" };
    if (answer.verdict === "delay")
        return { kind: "delay" };
    if (answer.verdict !== "counter")
        return undefined;
    const named = Number.isFinite(Number(answer.duration)) ? Math.floor(Number(answer.duration)) : NaN;
    const shorter = Math.min(named, requested - 1);
    // A counter may be the same length with security attached, rather than a
    // shorter pause: "you may have your two turns, but I hold three of yours."
    if (asked > 0 && (!Number.isFinite(named) || shorter < 1))
        return { kind: "counter", duration: requested, collateral: asked };
    return Number.isFinite(named) && shorter >= 1 ? { kind: "counter", duration: shorter, ...security } : undefined;
};
// Turn the price into exactly one legal outcome. Because a longer pause costs
// more, a duration she cannot afford can still leave a shorter one she can — which
// is what makes the counteroffer a distinct answer rather than a softer rejection.
export const evaluateTruceOffer = (requested, context) => {
    // Mid-swing the battle is deciding itself; she would rather see where it lands.
    if (Math.abs(context.cognition.momentum) > 0.5)
        return { kind: "delay" };
    // She will not take an oathbreaker's word. She will take their troops.
    //
    // This used to be a flat refusal, and it was right when a player who had
    // broken faith had nothing to offer but words she had already learned to
    // discount. Collateral is exactly the thing that was missing, and leaving the
    // refusal in place would have left it unreachable for the one player it was
    // built for. Her price goes from "no" to "security", which is a harder
    // bargain than the one an honest player gets, not a softer one.
    const security = context.cognition.sealedWord === -1 || context.cognition.perceivedPlayerTreachery >= 0.35
        ? { collateral: Math.max(2, Math.round(context.cognition.perceivedPlayerTreachery * 6)) }
        : {};
    const affordable = (duration) => priceTruce(duration, context).margin >= 0;
    if (affordable(requested)) {
        // Affordable is not the same as generous. A confident queen cuts a long
        // ask rather than sealing the player's first price — haggling has a cost.
        const stingy = requested >= 2 &&
            context.cognition.desperation < 0.4 &&
            context.cognition.confidence >= 0.35;
        if (stingy) {
            const cut = requested - 1;
            if (affordable(cut))
                return { kind: "counter", duration: cut, ...security };
        }
        return { kind: "accept", duration: requested, ...security };
    }
    const shorter = truceDurations.filter((duration) => duration < requested && affordable(duration));
    const longest = shorter[shorter.length - 1];
    return longest ? { kind: "counter", duration: longest, ...security } : { kind: "reject" };
};
export const validateDeal = (deal, battle, state) => {
    if (!deal.clauses.length)
        return { ok: false, reason: "a deal must carry at least one clause" };
    if (deal.expiry && deal.expiry.endsAfterTurn < deal.proposedOnTurn)
        return { ok: false, reason: "a deal cannot expire before it begins" };
    const monuments = battle.monuments ?? [];
    const holdings = (owner) => monuments.filter((monument) => monument.owner === owner);
    const claimed = new Set();
    for (const clause of deal.clauses) {
        if (clause.kind === "surrender") {
            if (deal.clauses.some((other) => other.kind === "ceasefire"))
                return {
                    ok: false,
                    reason: "a deal cannot both pause the war and end it",
                };
            if (!holdings(clause.from).length)
                return {
                    ok: false,
                    reason: `${clause.from} has nothing left to surrender`,
                };
        }
        if (clause.kind === "tribute" || clause.kind === "hostage") {
            if (!Number.isInteger(clause.troops) || clause.troops < 1)
                return { ok: false, reason: "payment must name a positive whole number of pikemen" };
            const source = clause.source ? monuments.find(site => site.name === clause.source) : undefined;
            const capacity = source?.owner === clause.from ? transferableTroops(source) : !clause.source ? Math.max(0, ...holdings(clause.from).map(transferableTroops)) : 0;
            const totalFromSource = deal.clauses.reduce((sum, other) => sum + ((other.kind === "tribute" || other.kind === "hostage") && other.from === clause.from && other.source === clause.source ? other.troops : 0), 0);
            if (capacity < totalFromSource)
                return { ok: false, reason: `${clause.source ?? clause.from} cannot send ${totalFromSource} pikemen and keep a defender` };
            if (clause.to && !monuments.some(site => site.name === clause.to && site.owner !== clause.from))
                return { ok: false, reason: "the other side no longer controls that site" };
        }
        if (clause.kind === "cede" || clause.kind === "spare") {
            const monument = monuments.find((candidate) => candidate.name === clause.monument);
            if (!monument)
                return { ok: false, reason: `there is no ${clause.monument}` };
            if (clause.kind === "spare" && monument.owner === clause.from)
                return { ok: false, reason: `${clause.monument} already belongs to the side promising not to attack it` };
            if (clause.kind === "cede" && monument.owner !== clause.from)
                return {
                    ok: false,
                    reason: `${clause.from === "player" ? "you don’t" : "I don’t"} control ${clause.monument}`,
                };
            if (claimed.has(clause.monument))
                return {
                    ok: false,
                    reason: `${clause.monument} appears twice in the offer`,
                };
            claimed.add(clause.monument);
        }
    }
    if (deal.clauses.some((clause) => clause.kind === "ceasefire") &&
        activeDeals(state).some((active) => active.clauses.some((clause) => clause.kind === "ceasefire")))
        return { ok: false, reason: "we already have a truce" };
    return { ok: true };
};
// Treaty assembly, price/evaluation, validation, then commit the resulting deal,
// memory, and audit history.
export const negotiateDiplomacy = (battle, message, rawState, rawCognition, rawVerdict, maxTruceRounds = Infinity, tied = false, rival = opponentProfile()) => {
    const state = readDiplomacyState(rawState);
    const rubyTroops = totalTroops(battle, "ruby"), playerTroops = totalTroops(battle, "player"), rubyTerritory = (battle.monuments ?? []).filter((monument) => monument.owner === "ruby").length, playerTerritory = (battle.monuments ?? []).filter((monument) => monument.owner === "player").length;
    const cognition = updateRubyBattleAssessment(readRubyCognition(rawCognition), rubyTroops, playerTroops, rubyTerritory, playerTerritory);
    const intent = interpretDiplomacy(message, battle);
    if (intent.type === "review") {
        const offer = standingRubyOffer(state);
        if (!offer)
            return { intent, state, cognition, reply: "No offer is waiting for your answer." };
        const terms = tributeTerms(offer);
        if (!terms)
            return { intent, state, cognition, reply: "The offer still stands. Review the terms before you decide." };
        const from = terms.openedBy === "ruby" ? "a site you choose" : placeLabel(battle, terms.source);
        const span = terms.duration === 1 ? "1 turn" : `${terms.duration} turns`;
        return {
            intent, state, cognition,
            reply: `Nothing has changed. You would pay ${terms.troops} ${terms.troops === 1 ? "pikeman" : "pikemen"} ${terms.perTurn ? "each turn" : "once"} from ${from} to my palace. I would spare ${placeLabel(battle, terms.protectedMonument)} for ${span}. Review the offer to decide.`,
        };
    }
    if (intent.type === "unknown")
        return {
            intent,
            state,
            cognition,
            reply: "I’m listening. What would you like to do?",
        };
    // Two asks in one message, and only one of them survived the reading. Better
    // to hand it back than to commit to the half that happened to win: sealing a
    // truce for a player who also asked for ground gives them terms they never
    // agreed to, and says nothing about the part that was lost.
    const dropped = droppedHalf(message, intent, battle);
    if (dropped)
        return {
            intent,
            state,
            cognition,
            reply: `One at a time. ${dropped === "a truce" ? "You want a truce as well" : `You are also asking about ${dropped}`} — put one of them to me and we will see about the other.`,
        };
    if (intent.type === "bridge_request")
        return { intent, state, cognition,
            reply: "I won’t promise to avoid a bridge. Ask for a truce to pause attacks on both sides." };
    if (intent.type === "bridge_pledge_clarify")
        return {
            intent,
            state,
            cognition,
            reply: `Name ${intent.missing?.join(", ") || "which bridge"} so I know which bridge you’ll avoid.`,
        };
    if (intent.type === "rumor_clarify")
        return {
            intent,
            state,
            cognition,
            reply: `Name ${intent.missing?.join(", ") || "what you claim"} so I can check what you heard.`,
        };
    if (intent.type === "threaten_clarify")
        return {
            intent,
            state,
            cognition,
            reply: `Name ${intent.missing?.join(", ") || "your threat"} so I know what you plan to do.`,
        };
    if (intent.type === "bridge_pledge") {
        const bridgeIndex = Math.max(0, Math.min(RIVER_BRIDGES.length - 1, wholeNumber(intent.bridgeIndex, 0)));
        const duration = Math.max(1, Math.min(3, wholeNumber(intent.duration, 2)));
        const name = bridgeIndex === 0 ? "NORTH BRIDGE" : "SOUTH BRIDGE";
        const standing = (state.bridgePledges ?? []).find((pledge) => pledge.by === "player" &&
            pledge.status === "active" &&
            pledge.bridgeIndex === bridgeIndex &&
            pledge.endsAfterTurn >= state.turn);
        if (standing)
            return {
                intent,
                state,
                cognition,
                reply: `You already agreed to avoid the ${name}. Keep your word.`,
            };
        const pledge = {
            id: `bridge-pledge-${state.turn}-${(state.bridgePledges?.length ?? 0) + 1}`,
            by: "player",
            bridgeIndex,
            proposedOnTurn: state.turn,
            endsAfterTurn: state.turn + duration - 1,
            status: "active",
        };
        const next = {
            ...state,
            bridgePledges: [...(state.bridgePledges ?? []), pledge],
            lastProposalTurn: state.turn,
        };
        return {
            intent,
            state: record(next, [
                {
                    turn: state.turn,
                    type: "proposed",
                    summary: `Player pledged not to cross the ${name} for ${duration} turn${duration === 1 ? "" : "s"}.`,
                },
            ]),
            cognition,
            reply: `Stay off the ${name} for ${duration} turn${duration === 1 ? "" : "s"}. I’ll see if you keep your promise.`,
        };
    }
    if (intent.type === "rumor") {
        const duration = Math.max(1, Math.min(3, wholeNumber(intent.duration, 2)));
        const kind = intent.kind === "attack" || intent.kind === "defend" ? intent.kind : undefined;
        const target = typeof intent.target === "string" ? intent.target : undefined;
        if (!kind || !target)
            return {
                intent: { type: "rumor_clarify", missing: [!kind ? "attack or defend" : "", !target ? "a target" : ""].filter(Boolean) },
                state,
                cognition,
                reply: "What did you hear?",
            };
        const site = monumentNamed(battle, target);
        const name = site ? battleSiteName(site) : target;
        const rumor = {
            id: `rumor-${state.turn}-${(state.rumors?.length ?? 0) + 1}`,
            by: "player",
            kind,
            target,
            proposedOnTurn: state.turn,
            endsAfterTurn: state.turn + duration - 1,
            status: "open",
        };
        const next = {
            ...state,
            rumors: [...(state.rumors ?? []), rumor],
            lastProposalTurn: state.turn,
        };
        return {
            intent,
            state: record(next, [
                {
                    turn: state.turn,
                    type: "proposed",
                    summary: `You told your rival you would ${kind} ${name} within ${duration} ${duration === 1 ? "round" : "rounds"}.`,
                },
            ]),
            cognition,
            reply: `I’ll watch ${name} and see if you follow through.`,
        };
    }
    if (intent.type === "threaten") {
        const duration = Math.max(1, Math.min(3, wholeNumber(intent.duration, 2)));
        const protect = typeof intent.protect === "string" ? intent.protect : undefined;
        const strike = typeof intent.strike === "string" ? intent.strike : undefined;
        if (!protect || !strike)
            return {
                intent: { type: "threaten_clarify", missing: [!protect ? "what you mean to protect" : "", !strike ? "what you threaten to strike" : ""].filter(Boolean) },
                state,
                cognition,
                reply: "What are you threatening to do?",
            };
        const before = cognition;
        const evaluated = applyRubyEvent(cognition, "player_threatened");
        const delta = cognitionDelta(before, evaluated);
        const threat = {
            id: `threat-${state.turn}-${(state.threats?.length ?? 0) + 1}`,
            by: "player",
            protect,
            strike,
            proposedOnTurn: state.turn,
            endsAfterTurn: state.turn + duration - 1,
        };
        const next = {
            ...state,
            threats: [...(state.threats ?? []), threat],
            lastProposalTurn: state.turn,
        };
        return {
            intent,
            state: record(next, [
                {
                    turn: state.turn,
                    type: "proposed",
                    summary: `THREAT — player warns: if Ruby strikes ${protect}, they will strike ${strike}.`,
                    cognitionDelta: delta,
                },
            ]),
            cognition: evaluated,
            reply: `I heard your threat. I haven’t agreed to anything.`,
        };
    }
    if (intent.type === "withdraw") {
        const standing = standingRubyOffer(state);
        if (intent.dealId && standing?.id !== intent.dealId)
            return { intent, state, cognition, reply: "That offer is no longer available." };
        if (!standing)
            return {
                intent,
                state,
                cognition,
                reply: "You have no offer to withdraw.",
            };
        // Refusing *her* opened terms is a snub: mind cools, and she marks the
        // ground she named so the next legal march can press it. Withdrawing your
        // own proposal costs nothing — you never put her terms on the table.
        const herOffer = standing.openedBy !== "player" && standing.proposedBy === "ruby";
        const spare = standing.clauses.find((clause) => clause.kind === "spare" && clause.from === "ruby");
        const cede = standing.clauses.find((clause) => clause.kind === "cede" && clause.from === "player");
        const spiteTarget = herOffer
            ? (spare?.monument ?? cede?.monument)
            : undefined;
        const nextCognition = herOffer
            ? applyRubyEvent(cognition, "player_refused_terms")
            : cognition;
        const next = {
            ...state,
            ...(spiteTarget ? { spiteTarget } : {}),
            deals: state.deals.map((deal) => deal.id === standing.id
                ? { ...deal, status: "rejected" }
                : deal),
        };
        const target = spiteTarget && battle.monuments?.find(site => site.name === spiteTarget || site.id === spiteTarget);
        const label = placeLabel(battle, spiteTarget);
        const kind = target && /^[A-Z]\d*$/i.test(label) ? target.kind : undefined;
        const site = kind === "home" ? `Home ${label}` : kind === "outpost" ? `Outpost ${label}` : label;
        const pressed = spiteTarget ? ` I may attack ${site} next.` : " I’ll keep fighting.";
        return {
            intent,
            state: record(next, [
                {
                    turn: state.turn,
                    dealId: standing.id,
                    type: "rejected",
                    summary: standing.openedBy === "player"
                        ? "Player withdrew their proposal."
                        : "Player refused Ruby’s terms.",
                    ...(herOffer
                        ? { cognitionDelta: cognitionDelta(cognition, nextCognition) }
                        : {}),
                },
            ]),
            cognition: nextCognition,
            reply: herOffer
                ? `The offer is canceled.${pressed}`
                : "The offer is canceled.",
        };
    }
    if (intent.type === "surrender") {
        const playerCastle = (battle.monuments ?? []).find((monument) => monument.kind === "castle" && monument.owner === "player");
        if (!playerCastle)
            return {
                intent,
                state,
                cognition,
                reply: "You already lost this battle.",
            };
        // Mid-match endgame: only the losing side may open surrender-with-terms.
        const endgame = endgameFromBattle(battle, state);
        if (!canOpenSurrender("player", endgame)) {
            return {
                intent,
                state,
                cognition,
                reply: endgameRefuseSurrenderCopy("player", endgame) ||
                    "Surrender is not open on this field.",
            };
        }
        const deal = {
            id: `deal-${state.turn}-${state.deals.length + 1}`,
            proposedBy: "ruby",
            openedBy: "player",
            clauses: [{ kind: "surrender", from: "player" }],
            status: "proposed",
            proposedOnTurn: state.turn,
        };
        const valid = validateDeal(deal, battle, state);
        if (!valid.ok)
            return {
                intent,
                state,
                cognition,
                reply: `That surrender cannot stand: ${valid.reason}.`,
            };
        const next = record({ ...state, deals: [...state.deals, deal], lastProposalTurn: state.turn }, [{ turn: state.turn, dealId: deal.id, type: "proposed", summary: "The player offered surrender to Empress Ruby." }]);
        return {
            intent,
            state: next,
            cognition,
            surrenderTerms: surrenderTerms(deal),
            reply: "I accept. Review the offer and confirm your surrender to end the battle.",
        };
    }
    if (intent.type === "tribute_clarify") {
        const voice = rivalVoice(rival);
        return {
            intent,
            state,
            cognition,
            reply: [
                intent.troops && intent.direction === "offer" && [
                    "You offer " + intent.troops + (intent.troops === 1 ? " pikeman" : " pikemen"),
                    intent.source && " from " + placeLabel(battle, intent.source),
                    intent.requestedSpare && " to spare " + placeLabel(battle, intent.requestedSpare),
                    intent.duration && " for " + intent.duration + (intent.duration === 1 ? " turn" : " turns"),
                    ".",
                ].filter(Boolean).join(""),
                !intent.troops && "How many troops are you offering?",
                !intent.requestedSpare && voice.askSite,
                !intent.source && !intent.duration ? "Where will the troops come from, and how long should I stay away? Choose 1 to 3 turns."
                    : !intent.source ? "Where will the troops come from?"
                        : !intent.duration && intent.requestedSpare && voice.askDuration,
            ].filter(Boolean).join(" "),
        };
    }
    // The deferral that used to sit here sent every territory reading straight to
    // "unknown", which made the complete handler below unreachable: the clause,
    // the validation, the sealing and the transfers were all built, tested and
    // dead. It was deferred waiting on a parser that did not need exact phrasing,
    // and that parser is now above.
    if (intent.type === "territory") {
        // Look a monument up only when one was actually named. A plain `find` on
        // `m.id === intent.protectedMonument` matches the first monument whose id is
        // *also* undefined when nothing was named — and castles carry no id, because
        // the map only assigns ids to homes and stations. So every land offer that
        // asked for no protection silently resolved `protectedMonument` to a castle
        // and was refused with "name one of your homes or stations for Ruby to
        // protect". This is why the feature looked broken in the real game while
        // passing every test: the fixtures all gave their castles an id.
        const offered = monumentNamed(battle, intent.offered);
        const requested = monumentNamed(battle, intent.requested);
        const protectedMonument = monumentNamed(battle, intent.protectedMonument);
        const promised = monumentNamed(battle, intent.promised);
        // The player binding themselves: a `spare` clause with `from: "player"`,
        // which until now the engine could represent and never produced.
        if (promised) {
            if (promised.owner !== "ruby" || promised.kind === "castle")
                return { intent, state, cognition, reply: "Choose one of my homes or outposts to promise you won’t attack." };
            if (requested && (requested.owner !== "ruby" || requested.kind === "castle"))
                return { intent, state, cognition, reply: `${requested.name} is not mine to give.` };
            const span = Math.max(1, Math.min(3, intent.duration ?? chooseRubyTruceDuration(battle, state, cognition)));
            const pledge = [{ kind: "spare", from: "player", monument: promised.name }];
            if (requested)
                pledge.push({ kind: "cede", from: "ruby", monument: requested.name });
            const deal = {
                // She holds the terms awaiting the player's seal, but the player is the
                // one who opened them — `openedBy` is what keeps the record honest.
                id: `deal-${state.turn}-${state.deals.length + 1}`, proposedBy: "ruby", openedBy: "player",
                clauses: pledge, expiry: { endsAfterTurn: state.turn + span - 1 },
                status: "proposed", proposedOnTurn: state.turn,
            };
            const valid = validateDeal(deal, battle, state);
            if (!valid.ok)
                return { intent, state, cognition, reply: `We can’t make that deal because ${valid.reason}.` };
            const terms = { dealId: deal.id, youSpare: promised.name, rubyGives: requested?.name, duration: span, openedBy: "player" };
            const next = record({ ...state, deals: [...state.deals, deal], lastProposalTurn: state.turn }, [
                { turn: state.turn, dealId: deal.id, type: "proposed", summary: `Player swore off ${promised.name} for ${span} turn${span === 1 ? "" : "s"}${requested ? ` in exchange for ${requested.name}` : ""}.` },
            ]);
            return { intent, state: next, cognition, territoryTerms: terms, reply: requested ? `Check the sites in the offer before you agree.` : `I’ll expect you to keep that promise.` };
        }
        if (!offered || offered.kind === "castle" || offered.owner !== "player") {
            const named = offered ?? requested;
            const reason = named?.owner === "ruby"
                ? `I control ${placeLabel(battle, named.name)}. `
                : offered?.kind === "castle" ? "You can’t trade your castle. " : "";
            return { intent, state, cognition, reply: `${reason}Offer a home or outpost you control.` };
        }
        if (requested && (requested.kind === "castle" || requested.owner !== "ruby"))
            return { intent, state, cognition, reply: `I can’t trade ${placeLabel(battle, requested.name)}. Choose one of my homes or outposts.` };
        if (protectedMonument && (protectedMonument.kind === "castle" || protectedMonument.owner !== "player"))
            return { intent, state, cognition, reply: "Which of your homes or outposts should I leave alone?" };
        if (!requested && !protectedMonument)
            return { intent, state, cognition, reply: "What do you want in return? Pick a home, an outpost, or protection." };
        const duration = Math.max(1, Math.min(3, intent.duration ?? chooseRubyTruceDuration(battle, state, cognition)));
        const clauses = [{ kind: "cede", from: "player", monument: offered.name }];
        if (requested)
            clauses.push({ kind: "cede", from: "ruby", monument: requested.name });
        if (protectedMonument)
            clauses.push({ kind: "spare", from: "ruby", monument: protectedMonument.name });
        const deal = { id: `deal-${state.turn}-${state.deals.length + 1}`, proposedBy: "ruby", clauses, expiry: protectedMonument ? { endsAfterTurn: state.turn + duration - 1 } : undefined, status: "proposed", proposedOnTurn: state.turn };
        const valid = validateDeal(deal, battle, state);
        if (!valid.ok)
            return { intent, state, cognition, reply: `We can’t make that deal because ${valid.reason}.` };
        const terms = { dealId: deal.id, youGive: offered.name, rubyGives: requested?.name, protectedMonument: protectedMonument?.name, duration: protectedMonument ? duration : undefined };
        const next = record({ ...state, deals: [...state.deals, deal], lastProposalTurn: state.turn }, [{ turn: state.turn, dealId: deal.id, type: "proposed", summary: `Territorial terms: ${offered.name} in exchange for ${requested?.name ?? `${duration}-turn protection of ${protectedMonument?.name}`}.` }]);
        return { intent, state: next, cognition, territoryTerms: terms, reply: `Check the offer before you agree.` };
    }
    if (intent.type === "tribute") {
        const tributeDraft = {
            direction: intent.direction,
            troops: intent.troops,
            source: intent.source,
            requestedSpare: intent.requestedSpare,
            duration: intent.duration,
        };
        if (tributeDraft.direction === "demand")
            return {
                intent,
                tributeDraft,
                state,
                cognition,
                reply: "I won’t give you troops.",
            };
        const source = monumentNamed(battle, tributeDraft.source);
        const protectedMonument = monumentNamed(battle, tributeDraft.requestedSpare);
        if (!source || source.owner !== "player")
            return {
                intent,
                tributeDraft,
                state,
                cognition,
                reply: "You can only offer your own troops.",
            };
        if (!protectedMonument || protectedMonument.owner !== "player")
            return {
                intent,
                tributeDraft,
                state,
                cognition,
                reply: "Choose a site you control for protection.",
            };
        if (keepsLastAttack(battle.playerTurnsLeft, maxTruceRounds === 0, battle.liveContext?.plannedAttack, protectedMonument.name))
            return { intent, tributeDraft, state, cognition,
                reply: `I need the points from ${placeLabel(battle, protectedMonument.name)}. I won’t give up that attack for troops.` };
        if (transferableTroops(source) < tributeDraft.troops)
            return {
                intent,
                tributeDraft,
                state,
                cognition,
                reply: `${tributeDraft.source} needs enough pikemen to pay while retaining at least one defender. Archers cannot move.`,
            };
        // Stage 7 for tribute. Her model may take their number, name its own, refuse
        // the trade, or hold off; pricing answers only when it has said nothing.
        const tributeAnswer = readVerdict(rawVerdict);
        if (tributeAnswer?.verdict === "reject")
            return {
                intent,
                tributeDraft,
                state: record({ ...state, lastProposalTurn: state.turn }, [
                    { turn: state.turn, type: "rejected", summary: `Ruby refused tribute for ${tributeDraft.requestedSpare}.` },
                ]),
                cognition,
                reply: tributeAnswer.reply || `${tributeDraft.requestedSpare} is not for sale. I will take it when I choose.`,
            };
        if (tributeAnswer?.verdict === "delay")
            return {
                intent,
                tributeDraft,
                state: record({ ...state, lastProposalTurn: state.turn }, [
                    { turn: state.turn, type: "delayed", summary: "Ruby withheld her answer on tribute." },
                ]),
                cognition,
                reply: tributeAnswer.reply || "Troops are still moving. Ask again when they stop.",
            };
        const namedTroops = tributeAnswer?.verdict === "counter" && Number.isFinite(Number(tributeAnswer.troops))
            ? Math.max(1, Math.floor(Number(tributeAnswer.troops)))
            : undefined;
        // Counter may also shorten the protect window or flip a lump sum into a
        // standing rate — worse rates, not only a higher headcount.
        const askedDuration = tributeDraft.duration;
        let spareDuration = askedDuration;
        if (tributeAnswer?.verdict === "counter" &&
            Number.isFinite(Number(tributeAnswer.duration))) {
            const named = Math.floor(Number(tributeAnswer.duration));
            if (named >= 1 && named < askedDuration)
                spareDuration = named;
        }
        const pricedTroops = tributeAnswer?.verdict === "accept"
            ? tributeDraft.troops
            : namedTroops ?? tributePrice(battle, state, tributeDraft.requestedSpare, spareDuration, cognition);
        // A payment plan owes the same total, spread out: she prices the whole term
        // and then divides, so choosing to pay by the turn is not a discount and not
        // a penalty — it is the same bargain with a different rhythm.
        //
        // It is also the whole reason a garrison can bear it. What a source must
        // survive is one installment, not the term in a single night, so the
        // garrison is checked against what actually leaves each turn — pricing the
        // plan against the lump sum refuses every payment plan a small home could
        // have made, which is precisely the player it exists for.
        const askedPerTurn = "perTurn" in intent ? !!intent.perTurn : false;
        const rubyCastle = (battle.monuments ?? []).find(monument => monument.kind === "castle" && monument.owner === "ruby");
        // She can answer a one-shot offer with a standing rate — the tax that keeps
        // bleeding them while the spare holds.
        const forceStanding = tributeAnswer?.verdict === "counter" &&
            tributeAnswer.perTurn === true &&
            !!rubyCastle &&
            !askedPerTurn;
        const perTurn = askedPerTurn || forceStanding;
        const installment = perTurn
            ? Math.max(1, Math.ceil(pricedTroops / spareDuration))
            : pricedTroops;
        if (perTurn && !rubyCastle)
            return { intent, tributeDraft, state, cognition, reply: "I have no base that can receive those troops." };
        if (transferableTroops(source) < installment)
            return {
                intent,
                tributeDraft,
                state,
                cognition,
                reply: perTurn
                    ? `${tributeDraft.source} cannot send ${installment} a turn and still hold itself.`
                    : `I need ${installment} troops. You can spare only ${transferableTroops(source)} from ${placeLabel(battle, tributeDraft.source)}. Ask for a truce instead.`,
            };
        const countered = tributeDraft.troops !== installment ||
            askedDuration !== spareDuration ||
            forceStanding ||
            (askedPerTurn && tributeDraft.troops !== installment);
        const deal = {
            id: `deal-${state.turn}-${state.deals.length + 1}`,
            proposedBy: "ruby",
            openedBy: "player",
            clauses: [
                {
                    kind: "tribute",
                    from: "player",
                    troops: installment,
                    source: tributeDraft.source,
                    ...(perTurn ? { perTurn: true, to: rubyCastle.name } : {}),
                },
                { kind: "spare", from: "ruby", monument: tributeDraft.requestedSpare },
            ],
            expiry: { endsAfterTurn: state.turn + spareDuration - 1 },
            status: countered ? "countered" : "proposed",
            proposedOnTurn: state.turn,
        };
        const next = record({ ...state, deals: [...state.deals, deal], lastProposalTurn: state.turn }, [
            {
                turn: state.turn,
                dealId: deal.id,
                type: countered ? "countered" : "proposed",
                summary: `Ruby ${countered ? "countered with a request for" : "asked for"} ${paymentCost(perTurn ? installment : pricedTroops, spareDuration, perTurn)} from ${placeLabel(battle, tributeDraft.source)}. In return, she won’t attack ${placeLabel(battle, tributeDraft.requestedSpare)} for ${spareDuration} turn${spareDuration === 1 ? "" : "s"}.`,
            },
        ]);
        const terms = tributeTerms(deal);
        const haggle = {
            askedTroops: tributeDraft.troops,
            askedDuration,
            ...(askedPerTurn ? { askedPerTurn: true } : {}),
        };
        const payFrom = placeLabel(battle, tributeDraft.source);
        const spared = placeLabel(battle, tributeDraft.requestedSpare);
        const wording = forceStanding
            ? `${tributeDraft.troops} troops once isn’t enough. You pay ${installment} from ${payFrom} every turn for ${spareDuration}. Those troops join my palace defenders. I will not attack ${spared} while you pay.`
            : perTurn
                ? countered
                    ? `${tributeDraft.troops} a turn is not enough. You pay ${installment} from ${payFrom} every turn for ${spareDuration}. I will not attack ${spared} while you pay.`
                    : `Here’s my offer. You pay ${installment} troops from ${payFrom} every turn for ${spareDuration}. Those troops join my palace defenders. I will not attack ${spared} while you pay.`
                : countered
                    ? askedDuration !== spareDuration
                        ? `${tributeDraft.troops} for ${askedDuration} turns isn’t enough. You pay ${pricedTroops} from ${payFrom} for ${spareDuration} turn${spareDuration === 1 ? "" : "s"}. I will not attack ${spared} while you pay.`
                        : `${tributeDraft.troops} is not enough. You pay ${pricedTroops} troops from ${payFrom}. I will not attack ${spared} for ${spareDuration} turn${spareDuration === 1 ? "" : "s"}.`
                    : `I agree to that price. You pay ${pricedTroops} troops from ${payFrom}. Those troops join my palace defenders. I will not attack ${spared} for ${spareDuration} turn${spareDuration === 1 ? "" : "s"}.`;
        return {
            intent,
            tributeDraft,
            tributeTerms: { ...terms, ...(countered ? haggle : {}) },
            state: next,
            cognition,
            reply: tributeAnswer?.reply ? `${tributeAnswer.reply}` : `${wording}`,
        };
    }
    if (activeCeasefire(state)) {
        const remaining = ceasefireTurnsRemaining(state);
        return {
            intent,
            state,
            cognition,
            reply: `Our truce stands for ${remaining} more round${remaining === 1 ? "" : "s"}.`,
        };
    }
    // Closing her own counteroffer is not a new proposal, so the rate gate below
    // must not block it on the turn the counter was made.
    if (intent.type === "accept") {
        const standing = standingRubyOffer(state);
        if (intent.dealId && standing?.id !== intent.dealId)
            return { intent, state, cognition, reply: "That offer is no longer available." };
        if (!standing)
            return {
                intent,
                state,
                cognition,
                reply: "I haven’t made an offer yet.",
            };
        if (standing.liftBlockade && (!intent.confirmed || intent.dealId !== standing.id))
            return { intent, state, cognition, reply: "Review the withdrawal and use Accept Truce to recall your fleet." };
        // Legacy confirmations name a kind of agreement instead of a deal ID.
        if (intent.confirmed && !intent.dealId) {
            const expected = message.trim().toLowerCase() === "__confirm_truce__" ? "ceasefire" : "surrender";
            if (!holdsClause(standing, expected))
                return { intent, state, cognition, reply: "Those terms have changed. Review the current offer before you decide." };
        }
        if (!intent.confirmed && tributeTerms(standing)?.openedBy === "ruby")
            return { intent, state, cognition, reply: "Choose which site pays, then accept the offer. No troops have moved yet." };
        const liveDeal = intent.payer ? { ...standing, clauses: standing.clauses.map(clause => clause.kind === "tribute" ? { ...clause, source: monumentNamed(battle, intent.payer)?.name ?? intent.payer } : clause) } : standing;
        const validity = validateDeal(liveDeal, battle, state);
        if (!validity.ok)
            return { intent, state, cognition, reply: `That deal no longer works because ${validity.reason}.` };
        const span = standing.expiry
            ? standing.expiry.endsAfterTurn - standing.proposedOnTurn + 1
            : 0;
        const activated = { ...standing, status: "active", proposedOnTurn: state.turn, ...(standing.expiry ? { expiry: { endsAfterTurn: state.turn + span - 1 } } : {}) };
        const tribute = tributeClause(standing), spare = spareClause(standing);
        if (holdsClause(standing, "surrender") && !intent.confirmed)
            return {
                intent,
                state,
                cognition,
                reply: "Use the Seal Surrender button if you mean to end this battle.",
            };
        if (holdsClause(standing, "surrender")) {
            const sealed = activated;
            const surrender = standing.clauses.find((clause) => clause.kind === "surrender");
            const rivalYields = surrender?.from === "ruby";
            const next = record({ ...withoutSpite(state), deals: state.deals.map((deal) => deal.id === sealed.id ? sealed : deal) }, [{
                    turn: state.turn,
                    dealId: sealed.id,
                    type: "accepted",
                    summary: rivalYields
                        ? "Ruby surrendered the field to the player."
                        : "The player surrendered to Empress Ruby.",
                }]);
            return {
                intent,
                state: next,
                cognition,
                dealAccepted: sealed,
                battleOutcome: rivalYields ? "victory" : "defeat",
                sessionOutcome: rivalYields ? "sued_for_peace" : "yielded",
                reply: rivalYields
                    ? "I surrender. You win."
                    : "You surrendered. I win.",
            };
        }
        const cedes = standing.clauses.filter((clause) => clause.kind === "cede");
        if (cedes.length) {
            const transfers = cedes.map(clause => ({ monument: clause.monument, to: clause.from === "player" ? "ruby" : "player" }));
            const sealed = activated;
            const next = { ...withoutSpite(state), deals: state.deals.map(deal => deal.id === standing.id ? sealed : deal) };
            // Territory redraw plus a sealed ceasefire ends the war in ink — not by wiping the board.
            const endsInTerms = holdsClause(standing, "ceasefire") && intent.confirmed;
            return {
                intent,
                state: record(next, [{
                        turn: state.turn,
                        dealId: sealed.id,
                        type: "accepted",
                        summary: endsInTerms
                            ? "We agreed to peace. The sites have changed hands and the battle is over."
                            : "We traded sites.",
                    }]),
                cognition,
                dealAccepted: sealed,
                territoryTransfer: transfers,
                ...(endsInTerms
                    ? {
                        battleOutcome: "victory",
                        sessionOutcome: "terms_sealed",
                    }
                    : {}),
                reply: endsInTerms
                    ? "Then the borders are redrawn, and the war is ended."
                    : "Then the borders are redrawn.",
            };
        }
        if (holdsClause(standing, "ceasefire") && !intent.confirmed)
            return {
                intent,
                state,
                cognition,
                reply: "Review the truce terms and use the seal button when you are ready.",
            };
        if (tribute) {
            const chosenPayer = intent.type === "accept" ? intent.payer : undefined;
            const payingName = chosenPayer
                ? monumentNamed(battle, chosenPayer)?.name
                : tribute.source;
            const source = monumentNamed(battle, payingName);
            const destination = (battle.monuments ?? []).find((monument) => monument.kind === "castle" && monument.owner === "ruby");
            if (!source ||
                source.owner !== "player" ||
                transferableTroops(source) < tribute.troops)
                return {
                    intent,
                    state,
                    cognition,
                    reply: "Those troops no longer stand ready to pay the agreed tribute.",
                };
            if (!destination)
                return {
                    intent,
                    state,
                    cognition,
                    reply: "I can’t receive those troops here.",
                };
            const sealed = {
                ...activated,
                clauses: standing.clauses.map((clause) => clause.kind === "tribute" ? { ...clause, source: source.name } : clause),
            };
            const next = {
                ...withoutSpite(state),
                deals: state.deals.map((deal) => deal.id === standing.id ? sealed : deal),
            };
            const transfer = {
                from: source.name,
                to: destination.name,
                troops: tribute.troops,
            };
            return {
                intent,
                outcome: { kind: "accept", duration: span },
                state: record(next, [
                    {
                        turn: state.turn,
                        dealId: sealed.id,
                        type: "accepted",
                        summary: tribute.perTurn
                            ? `Standing tribute begun: you pay ${tribute.troops} troops a turn from ${placeLabel(battle, source.name)} to ${placeLabel(battle, destination.name)} for ${span} turn${span === 1 ? "" : "s"}. She will not attack ${placeLabel(battle, spare?.monument)} while you pay.`
                            : `Tribute paid: ${tribute.troops} troops leave ${placeLabel(battle, source.name)} and march to ${placeLabel(battle, destination.name)}. She will not attack ${placeLabel(battle, spare?.monument)} for ${span} turn${span === 1 ? "" : "s"}.`,
                    },
                ]),
                cognition,
                dealAccepted: sealed,
                tributeTransfer: transfer,
                reply: tribute.perTurn
                    ? `Deal accepted. You pay ${tribute.troops} troops from ${placeLabel(battle, source.name)}. They go to ${placeLabel(battle, destination.name)} once per turn for ${span} turn${span === 1 ? "" : "s"}, starting now. I will not attack ${placeLabel(battle, spare?.monument)} while you pay.`
                    : `Deal accepted. You pay ${tribute.troops} troops from ${placeLabel(battle, source.name)}. They march to ${placeLabel(battle, destination.name)}. I will not attack ${placeLabel(battle, spare?.monument)} on my next ${span === 1 ? "turn" : span + " turns"}.`,
            };
        }
        const sealed = activated;
        const next = {
            ...withoutSpite(state),
            deals: state.deals.map((deal) => deal.id === standing.id ? sealed : deal),
        };
        // Whose offer it was: the player can open terms too, and calling their own
        // pledge "Ruby's offer" made the record misstate who conceded what.
        const offered = standing.status === "countered" ? "counteroffer" : "offer";
        const whose = (standing.openedBy ?? standing.proposedBy) === "player" ? "their own" : "Ruby's";
        // Collateral moves on sealing, exactly like tribute. The difference is only
        // in where it ends up: this is held against the terms rather than spent, and
        // marches home when they run out.
        const held = hostageClause(standing);
        const holding = held?.source && held.to && held.troops > 0
            ? { from: held.source, to: held.to, troops: held.troops, dealId: sealed.id }
            : undefined;
        return {
            intent,
            outcome: { kind: "accept", duration: span },
            state: record(next, [
                {
                    turn: state.turn,
                    dealId: sealed.id,
                    type: "accepted",
                    summary: sealed.liftBlockade ? "Player lifted the blockade for a " + span + "-round truce." : holding
                        ? `Player accepted ${whose} ${span}-turn ${offered}, with ${holding.troops} troops from ${holding.from} held against it.`
                        : `Player accepted ${whose} ${span}-turn ${offered}.`,
                },
            ]),
            cognition,
            dealAccepted: sealed,
            ...(holding ? { tributeTransfer: holding } : {}),
            reply: sealed.liftBlockade ? "Your ships have withdrawn. We hold fire for " + span + (span === 1 ? " round." : " rounds.") : holding
                ? `Agreed. I’ll hold ${holding.troops} of your troops from ${placeLabel(battle, holding.from)} for ${span} round${span === 1 ? "" : "s"}. If you break the truce, I keep them.`
                : `Agreed. Neither of us can attack for ${span} round${span === 1 ? "" : "s"}.`,
        };
    }
    if (state.lastProposalTurn === state.turn)
        return {
            intent,
            state,
            cognition,
            reply: "You can make one offer per turn. Try again next turn.",
        };
    const duration = intent.duration ?? chooseRubyTruceDuration(battle, state, cognition);
    const advantage = rubyTroops - playerTroops;
    const evaluated = applyRubyEvent(cognition, "player_peace_offer");
    // Stage 7. When Ruby's model has answered, its verdict is the outcome; pricing
    // stands in only when it has not, or when it named something it cannot have.
    const outcome = verdictOutcome(rawVerdict, duration) ?? evaluateTruceOffer(duration, {
        balance: advantage,
        territoryEdge: rubyTerritory - playerTerritory,
        cognition: evaluated,
        memory: state.memory,
    });
    const delta = cognitionDelta(cognition, evaluated);
    // Stage 9: if she gave her own line with the verdict, that is what she says.
    const spokenByRuby = readVerdict(rawVerdict)?.reply;
    const voiced = (approved) => spokenByRuby || approved;
    const proposedEvent = {
        turn: state.turn,
        type: "proposed",
        summary: `Player proposed a ${duration}-turn truce.`,
    };
    const gated = { ...state, lastProposalTurn: state.turn };
    // Every reply below is derived from the outcome above, never chosen freely.
    if (outcome.kind === "delay")
        return {
            intent,
            outcome,
            state: record(gated, [
                proposedEvent,
                {
                    turn: state.turn,
                    type: "delayed",
                    summary: "Ruby withheld her answer.",
                    cognitionDelta: delta,
                },
            ]),
            cognition: evaluated,
            reply: voiced("Troops are still moving. Ask again when they stop."),
        };
    const offered = outcome.kind === "reject" ? duration : outcome.duration;
    if (offered > maxTruceRounds) {
        return {
            intent,
            outcome: { kind: "reject" },
            state: record(state, [proposedEvent, { turn: state.turn, type: "rejected",
                    summary: "The truce would leave too few turns to respond.", cognitionDelta: delta }]),
            cognition: evaluated,
            reply: tied ? "We’re tied. That would give you the last attack without giving me a chance to respond." : maxTruceRounds
                ? `I’m behind. I can only spare ${maxTruceRounds === 1 ? "one round" : maxTruceRounds + " rounds"} if I want to catch up.`
                : "I’m behind. If we stop fighting now, I can’t catch up.",
        };
    }
    // Ruby's willingness is not activation: the player seals a truce from its
    // dedicated terms card before any ceasefire affects the battlefield.
    //
    // Accept + demanded collateral is still a counter in spirit — she did not
    // take their first price clean. Mark it countered so the card shows the tax.
    const demandedPreview = outcome.kind === "accept" || outcome.kind === "counter"
        ? outcome.collateral
        : undefined;
    const status = outcome.kind === "counter" ||
        (outcome.kind === "accept" && !!demandedPreview)
        ? "countered"
        : outcome.kind === "accept"
            ? "proposed"
            : "rejected";
    // Collateral she can actually hold: named ground the player still owns, which
    // can spare the troops and keep a garrison. Refused by name rather than
    // quietly downgraded to a truce without it — the player offered something and
    // is owed an answer about the thing they offered.
    //
    // She may also demand it herself, in which case she names the number and the
    // code grounds it against a garrison that can actually meet it — which side
    // of the line that falls on matters: she decides whether she wants security
    // and how much, the code only resolves where it can come from.
    const demanded = outcome.kind === "accept" || outcome.kind === "counter" ? outcome.collateral : undefined;
    const collateral = (intent.type === "truce" ? intent.collateral : undefined) ?? demanded;
    const offeredSource = intent.type === "truce" && intent.collateralSource
        ? monumentNamed(battle, intent.collateralSource)
        : undefined;
    const grounded = !offeredSource && demanded
        ? (battle.monuments ?? [])
            .filter(monument => monument.owner === "player" && monument.kind === "home" && transferableTroops(monument) >= demanded)
            .sort((a, b) => b.troops - a.troops)[0]
        : undefined;
    const pledgedSource = offeredSource ?? grounded;
    // A demand no garrison can meet is dropped rather than refused. Nothing was
    // promised to the player, so the pause simply stands without security — the
    // rule against silent nothings is about the player's words, not hers.
    const askedButUngrounded = !!demanded && !offeredSource && !grounded;
    const rubySeat = (battle.monuments ?? []).find(monument => monument.kind === "castle" && monument.owner === "ruby");
    if (collateral && !askedButUngrounded && (!pledgedSource || pledgedSource.owner !== "player"))
        return { intent, state, cognition, reply: pledgedSource ? `I control ${placeLabel(battle, pledgedSource.name)}. Choose one of your sites to send troops.` : "Which of your sites will send the troops?" };
    if (collateral && !askedButUngrounded && pledgedSource && transferableTroops(pledgedSource) < collateral)
        return { intent, state, cognition, reply: `${placeLabel(battle, pledgedSource.name)} can’t send ${collateral} and keep a defender.` };
    const held = collateral && !askedButUngrounded && pledgedSource && rubySeat
        ? [{ kind: "hostage", from: "player", troops: collateral, source: pledgedSource.name, to: rubySeat.name }]
        : [];
    const deal = {
        id: `deal-${state.turn}-${state.deals.length + 1}`,
        proposedBy: "ruby",
        openedBy: "player",
        clauses: [{ kind: "ceasefire" }, ...held],
        expiry: { endsAfterTurn: state.turn + offered - 1 },
        status,
        proposedOnTurn: state.turn,
    };
    const next = { ...gated, deals: [...state.deals, deal] };
    const proposed = { ...proposedEvent, dealId: deal.id };
    // An unholdable deal is refused with its reason rather than committed, so no
    // impossible terms can ever reach the battlefield.
    const validity = validateDeal(deal, battle, state);
    if (!validity.ok)
        return {
            intent,
            outcome: { kind: "reject" },
            state: record(gated, [
                proposedEvent,
                {
                    turn: state.turn,
                    type: "rejected",
                    summary: `Terms refused: ${validity.reason}.`,
                },
            ]),
            cognition: evaluated,
            reply: "That deal won’t work. Try a different offer.",
        };
    if (outcome.kind === "reject") {
        const reply = voiced(advantage > 2
            ? "I have more troops. I won’t agree to a truce while you rebuild."
            : "I don’t trust you enough to agree.");
        return {
            intent,
            outcome,
            state: record(next, [
                proposed,
                {
                    turn: state.turn,
                    dealId: deal.id,
                    type: "rejected",
                    summary: "Ruby refused the truce.",
                    cognitionDelta: delta,
                },
            ]),
            cognition: evaluated,
            reply,
        };
    }
    if (outcome.kind === "counter")
        return {
            intent,
            outcome,
            truceTerms: {
                ...truceTerms(deal),
                askedDuration: duration,
            },
            state: record(next, [
                proposed,
                {
                    turn: state.turn,
                    dealId: deal.id,
                    type: "countered",
                    summary: held.length
                        ? `Ruby countered with ${offered} round${offered === 1 ? "" : "s"} and ${collateral} troops held from ${pledgedSource?.name}.`
                        : `Ruby countered with ${offered} round${offered === 1 ? "" : "s"}.`,
                    cognitionDelta: delta,
                },
            ]),
            cognition: evaluated,
            // Security she asked for is said out loud even when she wrote her own
            // line, because her line may not mention it and the troops leave either
            // way. The card states it too; this is so the sentence is not a lie.
            reply: demanded && held.length
                ? `${spokenByRuby ?? `${duration} rounds is too long. I suggest a truce for ${offered} round${offered === 1 ? "" : "s"}.`} I’ll hold ${collateral} of your troops from ${pledgedSource?.name} until the truce ends.`
                : spokenByRuby ? `${spokenByRuby}` : `${duration} rounds is too long. I suggest a truce for ${offered} round${offered === 1 ? "" : "s"}.`,
        };
    return {
        intent,
        outcome,
        truceTerms: {
            ...truceTerms(deal),
            ...(held.length ? { askedDuration: duration } : {}),
        },
        state: record(next, [
            proposed,
            {
                turn: state.turn,
                dealId: deal.id,
                type: held.length ? "countered" : "proposed",
                summary: held.length
                    ? `Ruby accepted a ${offered}-turn truce only with ${collateral} troops held from ${pledgedSource?.name}.`
                    : `Ruby named terms for a ${offered}-turn truce.`,
                cognitionDelta: delta,
            },
        ]),
        cognition: evaluated,
        reply: demanded && held.length
            ? `${spokenByRuby ?? `I’ll agree to a truce for ${offered} round${offered === 1 ? "" : "s"}.`} I’ll hold ${collateral} of your troops from ${pledgedSource?.name} until the truce ends.`
            : spokenByRuby
                ? `${spokenByRuby}`
                : `I’ll agree to a truce for ${offered} round${offered === 1 ? "" : "s"}.`,
    };
};
const paymentCost = (troops, duration, perTurn) => `${troops} troop${troops === 1 ? "" : "s"} ${perTurn && duration > 1 ? `every turn for ${duration} turns` : "once"}`;
const paymentSummary = (troops, duration, perTurn, site) => `Ruby asked for ${paymentCost(troops, duration, perTurn)} in exchange for leaving ${site} alone for ${duration} turn${duration === 1 ? "" : "s"}.`;
const paymentOffer = (troops, duration, perTurn, palace, site) => `Send ${paymentCost(troops, duration, perTurn)}. You choose which site sends them to ${palace}. I will not attack ${site} for ${duration} turn${duration === 1 ? "" : "s"}.`;
const actKinds = ["none", "propose_truce", "demand_tribute", "demand_surrender", "demand_territory"];
const thought = (input, limit) => {
    const text = typeof input === "string" ? input.trim() : "";
    if (!text)
        return undefined;
    if (text.length <= limit)
        return text;
    const shortened = text.slice(0, Math.max(1, limit - 1)).replace(/\s+\S*$/, "").trimEnd();
    return `${shortened || text.slice(0, Math.max(1, limit - 1)).trimEnd()}…`;
};
// Decorum, not judgement: she does not talk over terms already on the table, and
// she does not ask again the moment she was refused. Whether the moment is right
// is hers to weigh. The briefing is told this so it never offers what it cannot.
export const canOpenNegotiation = (rawState) => {
    const state = readDiplomacyState(rawState);
    if (activeCeasefire(state) || standingRubyOffer(state))
        return false;
    const cooldown = state.deals.at(-1)?.status === "rejected" ? 6 : 3;
    return state.lastOfferTurn === undefined || state.turn - state.lastOfferTurn >= cooldown;
};
export const readRubyDiplomaticAct = (raw) => {
    const value = (raw && typeof raw === "object" ? raw : {});
    const act = actKinds.includes(value.act) ? value.act : "none";
    const whole = (input) => Number.isFinite(Number(input)) ? Math.floor(Number(input)) : undefined;
    const text = (input) => typeof input === "string" ? input.trim().slice(0, 96) : undefined;
    const line = briefSpeech(value.line);
    const why = thought(value.why, 220);
    const goal = thought(value.goal, 160);
    const goalTarget = text(value.goalTarget);
    return { act, duration: whole(value.duration), troops: whole(value.troops), source: text(value.source), protect: text(value.protect), ...(value.perTurn === true ? { perTurn: true } : {}), line, why, goal, goalTarget };
};
// Ruby's model decides whether to open a negotiation and on what terms. This
// builds exactly the deal it named and refuses it if it cannot hold — it never
// substitutes different terms, and it never proposes when she chose silence.
//
// The gates kept here are decorum, not judgement: she does not talk over terms
// already on the table, and she does not ask again the moment she was refused.
// Whether the moment is right for a truce is hers to weigh, not arithmetic's.
export const proposeRubyDealFromBrain = (battle, rawState, rawCognition, rawAct) => {
    const chosen = readRubyDiplomaticAct(rawAct);
    if (chosen.act === "none" || !canOpenNegotiation(rawState))
        return undefined;
    const state = readDiplomacyState(rawState);
    const cognition = readRubyCognition(rawCognition);
    const id = `deal-${state.turn}-${state.deals.length + 1}`;
    const observability = chosen.why ? { offerWhy: chosen.why } : {};
    const seal = (deal, summary, result) => {
        if (!validateDeal(deal, battle, state).ok)
            return undefined;
        const next = { ...state, lastOfferTurn: state.turn, deals: [...state.deals, deal] };
        return { ...result, state: record(next, [{ turn: state.turn, dealId: deal.id, type: "proposed", summary }]), cognition };
    };
    // She can ask for ground now, not only for troops and pauses. The player could
    // already offer land; nothing let her want any, so half of the exchange
    // vocabulary was one-directional. The clauses, validation, sealing and
    // transfers are the same ones a player-offered exchange uses.
    if (chosen.act === "demand_territory") {
        const wanted = monumentNamed(battle, chosen.protect);
        const given = monumentNamed(battle, chosen.source);
        // She may take only ground the player holds, and only offer her own. A
        // castle is never on the table: losing one ends the match, and a deal is not
        // where that should happen.
        if (!wanted || wanted.owner !== "player" || wanted.kind === "castle")
            return undefined;
        if (given && (given.owner !== "ruby" || given.kind === "castle"))
            return undefined;
        const clauses = [{ kind: "cede", from: "player", monument: wanted.name }];
        if (given)
            clauses.push({ kind: "cede", from: "ruby", monument: given.name });
        const deal = { id, proposedBy: "ruby", clauses, status: "proposed", proposedOnTurn: state.turn };
        return seal(deal, `Ruby demanded ${wanted.name}${given ? ` in exchange for ${given.name}` : ""}.`, {
            ...observability,
            intent: { type: "territory", offered: wanted.name, requested: given?.name },
            territoryTerms: { dealId: deal.id, youGive: wanted.name, rubyGives: given?.name, openedBy: "ruby" },
            reply: chosen.line ?? `${wanted.name} is mine${given ? `, and you may have ${given.name} for it` : " — hand it over"}.`,
        });
    }
    if (chosen.act === "demand_surrender") {
        // She may demand the player's crown only while they are the side under
        // endgame pressure — not while they are sieging her.
        if (!canDemandPlayerSurrender(endgameFromBattle(battle, state)))
            return undefined;
        const deal = { id, proposedBy: "ruby", clauses: [{ kind: "surrender", from: "player" }], status: "proposed", proposedOnTurn: state.turn };
        return seal(deal, "Ruby demanded the player's surrender.", {
            ...observability,
            intent: { type: "surrender" },
            surrenderTerms: surrenderTerms(deal),
            reply: chosen.line ?? "I’m winning. Will you surrender?",
        });
    }
    if (chosen.act === "propose_truce") {
        const duration = chosen.duration ?? chooseRubyTruceDuration(battle, state, cognition);
        if (!Number.isInteger(duration) || duration < 1 || duration > 3)
            return undefined;
        // When she opens a pause while ahead or distrustful, hold collateral so
        // accepting is not free breathing room. Same hostage clause her counters use.
        const wantsCollateral = cognition.confidence >= 0.25 ||
            cognition.perceivedPlayerTreachery >= 0.2 ||
            cognition.momentum >= 0.2;
        const rubySeat = (battle.monuments ?? []).find((monument) => monument.kind === "castle" && monument.owner === "ruby");
        const hostageFrom = wantsCollateral && rubySeat
            ? (battle.monuments ?? [])
                .filter((monument) => monument.owner === "player" && transferableTroops(monument) >= 2)
                .sort((a, b) => b.troops - a.troops)[0]
            : undefined;
        const collateral = hostageFrom
            ? Math.min(transferableTroops(hostageFrom), Math.max(2, Math.round(Math.max(0.2, cognition.perceivedPlayerTreachery) * 6)))
            : 0;
        const clauses = [{ kind: "ceasefire" }];
        if (collateral >= 2 && hostageFrom && rubySeat)
            clauses.push({
                kind: "hostage",
                from: "player",
                troops: collateral,
                source: hostageFrom.name,
                to: rubySeat.name,
            });
        const deal = {
            id,
            proposedBy: "ruby",
            clauses,
            expiry: { endsAfterTurn: state.turn + duration - 1 },
            status: "proposed",
            proposedOnTurn: state.turn,
        };
        return seal(deal, collateral >= 2 && hostageFrom
            ? `Ruby offered a ${duration}-turn truce, holding ${collateral} troops from ${hostageFrom.name}.`
            : `Ruby offered a ${duration}-turn truce.`, {
            ...observability,
            intent: { type: "truce", duration, ...(collateral >= 2 ? { collateral } : {}) },
            truceTerms: truceTerms(deal),
            reply: (collateral >= 2 && hostageFrom
                ? `I propose a truce for ${duration} round${duration === 1 ? "" : "s"}. I’ll hold ${collateral} of your troops from ${hostageFrom.name} until it ends.`
                : `I propose a truce for ${duration} round${duration === 1 ? "" : "s"}.`),
        });
    }
    // Tribute names two real monuments and a payable number of troops. A demand
    // that would empty a garrison, or that names ground the player does not hold,
    // is refused rather than quietly rewritten into something she did not ask for.
    const owned = (name) => {
        const monument = monumentNamed(battle, name);
        return monument?.owner === "player" ? monument : undefined;
    };
    const source = owned(chosen.source), protect = owned(chosen.protect);
    if (!source || !protect || transferableTroops(source) < 1)
        return undefined;
    const duration = chosen.duration ?? chooseRubyTruceDuration(battle, state, cognition);
    if (!Number.isInteger(duration) || duration < 1 || duration > 3)
        return undefined;
    const troops = chosen.troops ?? Math.min(transferableTroops(source), tributePrice(battle, state, protect.name, duration, cognition));
    if (!Number.isInteger(troops) || troops < 1 || troops > transferableTroops(source))
        return undefined;
    // She can demand a rate as readily as a sum, and what she names is what she
    // meant: a demand for troops a turn is not silently collapsed into one
    // payment the source cannot make.
    const rubyCastle = (battle.monuments ?? []).find(monument => monument.kind === "castle" && monument.owner === "ruby");
    if (!rubyCastle)
        return undefined;
    const perTurn = !!chosen.perTurn;
    const deal = {
        id, proposedBy: "ruby",
        clauses: [
            { kind: "tribute", from: "player", troops, source: source.name, ...(perTurn ? { perTurn: true, to: rubyCastle.name } : {}) },
            { kind: "spare", from: "ruby", monument: protect.name },
        ],
        expiry: { endsAfterTurn: state.turn + duration - 1 }, status: "proposed", proposedOnTurn: state.turn,
    };
    return seal(deal, paymentSummary(troops, duration, perTurn, placeLabel(battle, protect.name)), {
        ...observability,
        intent: { type: "tribute", direction: "offer", troops, source: source.name, requestedSpare: protect.name, duration, ...(perTurn ? { perTurn: true } : {}) },
        tributeTerms: tributeTerms(deal),
        reply: paymentOffer(troops, duration, perTurn, placeLabel(battle, rubyCastle.name), placeLabel(battle, protect.name)),
    });
};
// The fallback used only when Ruby's model is unavailable or unreadable. These
// thresholds are a stand-in for judgement, not judgement itself.
export const proposeRubyDeal = (battle, rawState, rawCognition, threatenedSite) => {
    const state = readDiplomacyState(rawState);
    // She does not beg every turn. A refused offer costs her standing.
    if (!canOpenNegotiation(state))
        return undefined;
    const rubyTroops = totalTroops(battle, "ruby"), playerTroops = totalTroops(battle, "player");
    const rubyTerritory = (battle.monuments ?? []).filter((monument) => monument.owner === "ruby").length;
    const playerTerritory = (battle.monuments ?? []).filter((monument) => monument.owner === "player").length;
    const cognition = updateRubyBattleAssessment(readRubyCognition(rawCognition), rubyTroops, playerTroops, rubyTerritory, playerTerritory);
    const advantage = rubyTroops - playerTroops;
    const territoryEdge = rubyTerritory - playerTerritory;
    // A triumphant, aggressive Ruby may demand surrender, but only from a player
    // she has genuinely cornered. This is a demand awaiting the player's seal.
    // Endgame legality: she cannot demand while the player is the one pressing.
    if (cognition.aggression >= 0.7 &&
        cognition.confidence >= 0.45 &&
        cognition.momentum >= 0.25 &&
        advantage >= 6 &&
        territoryEdge >= 2 &&
        canDemandPlayerSurrender(endgameFromBattle(battle, state))) {
        const deal = { id: `deal-${state.turn}-${state.deals.length + 1}`, proposedBy: "ruby", clauses: [{ kind: "surrender", from: "player" }], status: "proposed", proposedOnTurn: state.turn };
        if (validateDeal(deal, battle, state).ok) {
            const next = { ...state, lastOfferTurn: state.turn, deals: [...state.deals, deal] };
            return { intent: { type: "surrender" }, state: record(next, [{ turn: state.turn, dealId: deal.id, type: "proposed", summary: "Ruby demanded the player's surrender." }]), cognition, surrenderTerms: surrenderTerms(deal), reply: "I have more troops and hold more sites. Will you surrender?" };
        }
    }
    // When Ruby holds an advantage but has not yet crushed the field, she may name
    // tribute herself: troops for a temporary guarantee over one player monument.
    // Protect must be contested — a thin home or station, not free ground she would
    // never touch. Prefer a standing rate when the lead is wide enough to bleed them.
    const payers = (battle.monuments ?? [])
        .filter((monument) => monument.owner === "player" && transferableTroops(monument) >= 1)
        .sort((a, b) => b.troops - a.troops);
    const tributeSource = payers[0];
    const last = state.deals.at(-1);
    const refusedSite = last?.proposedBy === "ruby" && last.status === "rejected" &&
        last.clauses.some(clause => clause.kind === "tribute")
        ? last.clauses.find(clause => clause.kind === "spare")?.monument
        : undefined;
    const contested = (battle.monuments ?? [])
        .filter((monument) => monument.owner === "player" &&
        monument.kind !== "castle" &&
        monument.name !== tributeSource?.name)
        .sort((a, b) => {
        // Homes first, then thinner garrisons — those are the ones under threat.
        const kindScore = (monument) => (monument.kind === "home" ? 0 : 1);
        return kindScore(a) - kindScore(b) || a.troops - b.troops ||
            Number(a.name === refusedSite) - Number(b.name === refusedSite);
    });
    const tributeTarget = threatenedSite ? contested.find(m => m.name === threatenedSite) : contested[0] ?? (battle.monuments ?? []).filter((monument) => monument.owner === "player" && monument.kind !== "castle").sort((a, b) => a.troops - b.troops)[0];
    const rubyCastle = (battle.monuments ?? []).find((monument) => monument.kind === "castle" && monument.owner === "ruby");
    if (tributeSource &&
        tributeTarget &&
        rubyCastle &&
        cognition.aggression >= 0.65 &&
        cognition.confidence >= 0.15 &&
        advantage >= 2 &&
        territoryEdge >= 0 &&
        cognition.perceivedPlayerTreachery < 0.35) {
        const duration = chooseRubyTruceDuration(battle, state, cognition);
        const floor = tributePrice(battle, state, tributeTarget.name, duration, cognition);
        const perTurn = Boolean(rubyCastle && advantage >= 4 && transferableTroops(tributeSource) >= 2);
        const troops = Math.min(transferableTroops(tributeSource), perTurn ? Math.max(2, Math.ceil(floor / Math.max(1, duration))) : Math.max(floor, Math.min(transferableTroops(tributeSource), floor + 1)));
        if (troops >= 1) {
            const deal = {
                id: `deal-${state.turn}-${state.deals.length + 1}`,
                proposedBy: "ruby",
                clauses: [
                    {
                        kind: "tribute",
                        from: "player",
                        troops,
                        source: tributeSource.name,
                        ...(perTurn && rubyCastle ? { perTurn: true, to: rubyCastle.name } : {}),
                    },
                    { kind: "spare", from: "ruby", monument: tributeTarget.name },
                ],
                expiry: { endsAfterTurn: state.turn + duration - 1 },
                status: "proposed",
                proposedOnTurn: state.turn,
            };
            if (validateDeal(deal, battle, state).ok) {
                const next = { ...state, lastOfferTurn: state.turn, deals: [...state.deals, deal] };
                return {
                    intent: {
                        type: "tribute",
                        direction: "offer",
                        troops,
                        source: tributeSource.name,
                        requestedSpare: tributeTarget.name,
                        duration,
                        ...(perTurn ? { perTurn: true } : {}),
                    },
                    state: record(next, [
                        {
                            turn: state.turn,
                            dealId: deal.id,
                            type: "proposed",
                            summary: paymentSummary(troops, duration, perTurn, placeLabel(battle, tributeTarget.name)),
                        },
                    ]),
                    cognition,
                    tributeTerms: tributeTerms(deal),
                    reply: paymentOffer(troops, duration, perTurn, placeLabel(battle, rubyCastle.name), placeLabel(battle, tributeTarget.name)),
                };
            }
        }
    }
    // Pride keeps her silent until the battle is genuinely going against her.
    if (cognition.desperation < 0.3 && cognition.territorialPressure < 0.4)
        return undefined;
    if (cognition.perceivedPlayerTreachery >= 0.35)
        return undefined;
    const context = {
        balance: rubyTroops - playerTroops,
        territoryEdge: rubyTerritory - playerTerritory,
        cognition,
        memory: state.memory,
    };
    const affordable = truceDurations.filter((duration) => priceTruce(duration, context).margin >= 0);
    const longest = affordable[affordable.length - 1];
    if (!longest)
        return undefined;
    const deal = {
        id: `deal-${state.turn}-${state.deals.length + 1}`,
        proposedBy: "ruby",
        clauses: [{ kind: "ceasefire" }],
        expiry: { endsAfterTurn: state.turn + longest - 1 },
        status: "proposed",
        proposedOnTurn: state.turn,
    };
    const validity = validateDeal(deal, battle, state);
    if (!validity.ok)
        return undefined;
    const next = {
        ...state,
        lastOfferTurn: state.turn,
        deals: [...state.deals, deal],
    };
    return {
        intent: { type: "truce", duration: longest },
        outcome: { kind: "counter", duration: longest },
        state: record(next, [
            {
                turn: state.turn,
                dealId: deal.id,
                type: "proposed",
                summary: `Ruby offered a ${longest}-turn truce.`,
            },
        ]),
        cognition,
        truceTerms: truceTerms(deal),
        reply: `I suggest a truce for ${longest} round${longest === 1 ? "" : "s"}.`,
    };
};
// A turn with no march and no priced offer used to end in silence. A short
// priced pause is something she can put on the table without waiting to be desperate.
export const proposeShortTruce = (battle, rawState, rawCognition) => {
    if (!canOpenNegotiation(rawState))
        return undefined;
    const state = readDiplomacyState(rawState);
    const duration = chooseRubyTruceDuration(battle, state, rawCognition, {
        favorLong: false,
    });
    const deal = {
        id: `deal-${state.turn}-${state.deals.length + 1}`,
        proposedBy: "ruby",
        clauses: [{ kind: "ceasefire" }],
        expiry: { endsAfterTurn: state.turn + duration - 1 },
        status: "proposed",
        proposedOnTurn: state.turn,
    };
    if (!validateDeal(deal, battle, state).ok)
        return undefined;
    const next = {
        ...state,
        lastOfferTurn: state.turn,
        deals: [...state.deals, deal],
    };
    return {
        intent: { type: "truce", duration },
        outcome: { kind: "counter", duration },
        state: record(next, [
            {
                turn: state.turn,
                dealId: deal.id,
                type: "proposed",
                summary: `Ruby offered a ${duration}-turn truce.`,
            },
        ]),
        cognition: readRubyCognition(rawCognition),
        truceTerms: truceTerms(deal),
        reply: `Will you agree to a truce for ${duration} round${duration === 1 ? "" : "s"}?`,
    };
};
// Ongoing deals that reach their final turn intact were kept by both sides, so the
// turn boundary is where an honoured truce is credited.
// What ended, in the words of the thing that ended. Every expiry used to be
// announced as a truce ending, which was wrong for a protection, a pledge and a
// standing tribute alike — the map papered over one of those cases at render
// time, and the record kept telling the player about a truce nobody struck.
const endOfTerms = (deal) => {
    if (deal.id.startsWith("border-"))
        return "Border deal over. Both sites can be attacked again.";
    if (holdsClause(deal, "ceasefire"))
        return "TRUCE OVER — HOSTILITIES RESUME";
    const tribute = tributeClause(deal);
    if (tribute?.perTurn)
        return "TRIBUTE PAID IN FULL — THE TERMS ARE DISCHARGED";
    const spare = spareClause(deal);
    if (spare?.from === "ruby")
        return `Protection over. Your opponent can attack ${spare.monument} again.`;
    if (spare?.from === "player")
        return `You kept your promise. You can attack ${spare.monument} again.`;
    return "THE TERMS HAVE ENDED";
};
export const advanceDiplomacyTurn = (rawState, rawCognition) => {
    const state = readDiplomacyState(rawState), turn = state.turn + 1;
    let cognition = readRubyCognition(rawCognition);
    const events = [];
    const returned = [];
    let honored = 0;
    let rumorHonored = 0;
    let rumorLied = 0;
    let bridgeHonored = 0;
    const deals = state.deals.map((deal) => {
        // Pending terms are a player decision gate. The map will not advance while
        // they are displayed, and the engine preserves them defensively too.
        if (deal.proposedBy === "ruby" &&
            (deal.status === "countered" || deal.status === "proposed")) {
            return deal;
        }
        if (deal.status !== "active" ||
            !deal.expiry ||
            deal.expiry.endsAfterTurn >= turn)
            return deal;
        const before = cognition;
        if (holdsClause(deal, "ceasefire") || holdsClause(deal, "spare")) {
            cognition = applyRubyEvent(cognition, "truce_honored");
            honored++;
        }
        // Kept terms give the hostage back. This is the half that makes collateral
        // a bargain rather than a second tribute: without a return, handing troops
        // over to be trusted would cost the same as simply losing them.
        const held = hostageClause(deal);
        if (held?.source && held.to && held.troops > 0)
            returned.push({ from: held.to, to: held.source, troops: held.troops, dealId: deal.id });
        events.push({
            turn,
            dealId: deal.id,
            type: "expired",
            summary: endOfTerms(deal),
            cognitionDelta: cognitionDelta(before, cognition),
        });
        return { ...deal, status: "honored" };
    });
    const bridgePledges = (state.bridgePledges ?? []).map((pledge) => {
        if (pledge.status !== "active" || pledge.endsAfterTurn >= turn)
            return pledge;
        const before = cognition;
        cognition = applyRubyEvent(cognition, "pledge_honored");
        bridgeHonored++;
        events.push({
            turn,
            type: "expired",
            summary: `YOUR WORD IS KEPT — The bridge oath is discharged.`,
            cognitionDelta: cognitionDelta(before, cognition),
        });
        return { ...pledge, status: "honored" };
    });
    const rumors = (state.rumors ?? []).map((rumor) => {
        if (rumor.endsAfterTurn !== state.turn)
            return rumor;
        const before = cognition;
        if (rumor.status === "true") {
            cognition = applyRubyEvent(cognition, "rumor_true");
            rumorHonored++;
            events.push({
                turn,
                type: "expired",
                summary: `You followed through on your message about ${rumor.target}.`,
                cognitionDelta: cognitionDelta(before, cognition),
            });
            return { ...rumor, status: "true" };
        }
        cognition = applyRubyEvent(cognition, "rumor_lie");
        rumorLied++;
        events.push({
            turn,
            type: "expired",
            summary: `Your rival learned that your message about ${rumor.target} was a decoy.`,
            cognitionDelta: cognitionDelta(before, cognition),
        });
        return { ...rumor, status: "false" };
    });
    const threats = (state.threats ?? []).filter((threat) => threat.endsAfterTurn >= turn);
    // Guards whose turns ran out. Same clock as a deal's expiry, read the same
    // way — `endsAfterTurn` is the last turn it stands, so it lapses when the new
    // turn is past it.
    const wardsLapsed = (state.wards ?? []).filter(ward => ward.endsAfterTurn < turn);
    const standing = (state.wards ?? []).filter(ward => ward.endsAfterTurn >= turn);
    const effectsDue = (state.effects ?? []).filter(effect => effect.endsAfterTurn >= turn);
    const advanced = {
        ...state,
        turn,
        deals,
        wards: standing,
        effects: effectsDue,
        ...(bridgePledges.length ? { bridgePledges } : {}),
        ...(rumors.length ? { rumors } : {}),
        ...(threats.length ? { threats } : {}),
        memory: {
            ...state.memory,
            playerHonoredDeals: state.memory.playerHonoredDeals + honored + bridgeHonored + rumorHonored,
            playerBrokeDeals: state.memory.playerBrokeDeals + rumorLied,
            ...(rumorHonored || state.memory.playerTruthfulRumors
                ? { playerTruthfulRumors: (state.memory.playerTruthfulRumors ?? 0) + rumorHonored }
                : {}),
            ...(rumorLied || state.memory.playerLiedRumors
                ? { playerLiedRumors: (state.memory.playerLiedRumors ?? 0) + rumorLied }
                : {}),
        },
    };
    // Only deals that survived the advance still owe: one that lapsed on this
    // turn was paid in full by the turn before it.
    const tributeDue = deals.flatMap(deal => {
        if (deal.status !== "active")
            return [];
        const tribute = tributeClause(deal);
        return tribute?.perTurn && tribute.source && tribute.to && tribute.troops > 0
            ? [{ from: tribute.source, to: tribute.to, troops: tribute.troops, dealId: deal.id }]
            : [];
    });
    return {
        state: record(advanced, events),
        cognition,
        events,
        ...(tributeDue.length ? { tributeDue } : {}),
        ...(returned.length ? { hostagesReturned: returned } : {}),
        ...(wardsLapsed.length ? { wardsLapsed } : {}),
        ...(effectsDue.length ? { effectsDue } : {}),
    };
};
// What happens when an installment does not arrive.
//
// She named terms and the terms were not met, so the deal ends either way —
// but why it failed decides what it costs. Ground the player still holds and
// did not pay from is a broken word, and costs the ceiling what any broken word
// costs. Ground they no longer hold was taken from them, and charging for that
// would mean charging them for her own conquest.
export const missedTribute = (rawState, dealId, stillHeld, rawCognition) => {
    const state = readDiplomacyState(rawState);
    const before = readRubyCognition(rawCognition);
    const owing = activeDeals(state).find(deal => deal.id === dealId);
    const tribute = owing && tributeClause(owing);
    if (!owing || !tribute?.perTurn)
        return { state, cognition: before, events: [] };
    const cognition = stillHeld ? applyRubyEvent(before, "truce_broken") : before;
    const events = [{
            turn: state.turn,
            dealId: owing.id,
            type: stillHeld ? "breached" : "expired",
            summary: stillHeld
                ? `DEFAULTED — player withheld tribute from ${tribute.source ?? "their own ground"}; the terms are broken.`
                : `TRIBUTE LOST — ${tribute.source ?? "the promised ground"} fell, and the standing debt with it.`,
            cognitionDelta: cognitionDelta(before, cognition),
        }];
    const ended = {
        ...state,
        deals: state.deals.map(deal => deal.id === owing.id
            ? { ...deal, status: (stillHeld ? "breached" : "expired") }
            : deal),
        memory: stillHeld
            ? { ...state.memory, playerBrokeDeals: state.memory.playerBrokeDeals + 1 }
            : state.memory,
    };
    return { state: record(ended, events), cognition, events };
};
// Breaking a promise the player made about one named monument.
//
// A truce is a blanket pause and `breachCeasefire` ends the whole thing. A
// pledge binds one piece of ground, so only the deal carrying it breaks — the
// rest of what stands between them survives. It costs the same as any other
// broken word: `truce_broken` is what moves trust, and the ceiling it lowers
// never comes back up.
export const breachPromise = (rawState, monument, rawCognition) => {
    const state = readDiplomacyState(rawState);
    const before = readRubyCognition(rawCognition);
    const broken = activeDeals(state).find(deal => deal.clauses.some(clause => clause.kind === "spare" && clause.from === "player" && clause.monument === monument));
    if (!broken)
        return { state, cognition: before, events: [] };
    const cognition = applyRubyEvent(before, "truce_broken");
    const events = [{
            turn: state.turn,
            dealId: broken.id,
            type: "breached",
            summary: `Player attacked ${monument} after swearing to leave it alone.`,
            cognitionDelta: cognitionDelta(before, cognition),
        }];
    const breached = {
        ...state,
        deals: state.deals.map(deal => deal.id === broken.id ? { ...deal, status: "breached" } : deal),
        memory: { ...state.memory, playerBrokeDeals: state.memory.playerBrokeDeals + 1 },
    };
    return { state: record(breached, events), cognition, events };
};
export const breachBridgePromise = (rawState, bridgeIndex, rawCognition) => {
    const state = readDiplomacyState(rawState);
    const before = readRubyCognition(rawCognition);
    const index = Math.max(0, wholeNumber(bridgeIndex, 0));
    const broken = (state.bridgePledges ?? []).find((pledge) => pledge.by === "player" &&
        pledge.status === "active" &&
        pledge.bridgeIndex === index &&
        pledge.endsAfterTurn >= state.turn);
    if (!broken)
        return { state, cognition: before, events: [] };
    const cognition = applyRubyEvent(before, "pledge_broken");
    const name = index === 0 ? "NORTH BRIDGE" : "SOUTH BRIDGE";
    const events = [{
            turn: state.turn,
            type: "breached",
            summary: `Player crossed the ${name} after swearing not to.`,
            cognitionDelta: cognitionDelta(before, cognition),
        }];
    const breached = {
        ...state,
        bridgePledges: (state.bridgePledges ?? []).map((pledge) => pledge.id === broken.id ? { ...pledge, status: "breached" } : pledge),
        memory: { ...state.memory, playerBrokeDeals: state.memory.playerBrokeDeals + 1 },
    };
    return { state: record(breached, events), cognition, events };
};
// The player may always break a ceasefire; doing so is a decision the engine
// records rather than one it refuses.
export const breachCeasefire = (rawState, rawCognition) => {
    const state = readDiplomacyState(rawState);
    const before = readRubyCognition(rawCognition);
    const broken = activeCeasefire(state);
    if (!broken)
        return { state, cognition: before, events: [] };
    const cognition = applyRubyEvent(before, "truce_broken");
    // Anything she was holding stays held. Nothing moves on the board for this —
    // the troops marched to her when the deal was sealed — but the record has to
    // say it, or the player loses them without ever being told why.
    const forfeit = hostageClause(broken);
    const events = [
        {
            turn: state.turn,
            dealId: broken.id,
            type: "breached",
            summary: forfeit?.troops
                ? `Player broke the truce. ${forfeit.troops} troops held against it are forfeit.`
                : "Player broke the truce.",
            cognitionDelta: cognitionDelta(before, cognition),
        },
    ];
    const deals = state.deals.map((deal) => deal.id === broken.id ? { ...deal, status: "breached" } : deal);
    const breached = {
        ...state,
        deals,
        memory: {
            ...state.memory,
            playerBrokeDeals: state.memory.playerBrokeDeals + 1,
        },
    };
    return { state: record(breached, events), cognition, events };
};
//# sourceMappingURL=diplomacy-engine.js.map