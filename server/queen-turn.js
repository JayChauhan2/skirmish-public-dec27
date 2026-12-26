import { offerQuestion } from "./offer-questions.js";
import { unfinishedLetter } from "./letter-integrity.js";
import { rulerReply } from "./rival-dialogue.js";
import { resolveMarch } from "./battle-army.js";
import { planMarch } from "./ruby-tactics.js";
import { battleSiteName, decideRubyMove, roomForMarch, queenBriefing, readBattleState, readSpokenReply, } from "./sovereign-engine.js";
import { readDiplomacyState, truceWindow, monumentNamed, standingRubyOffer, activeProtectedMonuments, treatyStatus, attacksBlockedByTruce, ceasefireTurnsRemaining, canOpenNegotiation, readRubyDiplomaticAct, canonicalDiplomacyMessage, interpretDiplomacy, tributeWords, negotiateDiplomacy, chooseRubyTruceDuration, proposeRubyDeal, proposeRubyDealFromBrain, proposeShortTruce, } from "./diplomacy-engine.js";
import { readRubyBrainPlan, readRubyVerdict, rubyBrainBriefing, rubyDiplomacyBriefing, rubyVerdictBriefing, smallTalkBriefing, validateRubyBrainPlan, checkSpokenLine, speakMonumentIds, } from "./ruby-brain.js";
import { applyRubyCognitionDelta, groundPlayerReading, groundRubyCognition, readRubyCognition } from "./ruby-cognition.js";
import { inOpponentVoice, isOpponentId, opponentProfile } from "./rival-profiles.js";
import { carryPlan, mindReport, perceive, readMind, remember, rememberAction, rememberConversation, unseenDiplomacy } from "./ruby-mind.js";
import { cachedReading, deflection, gateMessage, normalizeMessage, readVoiceBudget, rememberReading, spendChatBudget, spendVoice } from "./ruby-gate.js";
import { recordTurn } from "./ruby-ledger.js";
import { campaignTempo, enoughObserved, observePlayer, readPlayerV2 } from "./player-model.js";
import { actOnIntent, clarifyIntent, intentBriefing, isSmallTalk, normalizeIntentReading, readIntentReading } from "./ruby-intent.js";
import { asksForRules, asksWhy, whyAnswer, conversationRecall, isLikelyConversation, keylessReply, miscountsTheBoard, readsAsQuestion, rulesTopic, rulesAnswer } from "./ruby-conversation.js";
import { explainReduction, priceConjuring, readsAsConjuring } from "./conjuring.js";
import { creatureFor } from "./creature-forge.js";
import { describeConjuredAbilities, effectBriefing, readConjuredAbilities } from "./conjured-effects.js";
import { chatMarchReply, explainChatMarchFailure, looksLikeMarch, parseChatMarch, } from "./chat-march.js";
import { predictiveCandidates } from "./predictive-policy.js";
import { choosePatternIntervention, patternActionTag, } from "./pattern-intervention.js";
import { buildStateFrame, readStateFrameWindow, readStrongholdRoleMap, } from "./soverin/state-frame.js";
import { computeTension } from "./soverin/tension.js";
import { readSupplyEvents } from "./soverin/supply-events.js";
import { HOME_TROOP_CAP, OUTPOST_TROOP_CAP } from "./battle-production.js";
import { playerRouteOpen } from "./battle-rules.js";
import { marchingTroops } from "./troop-rules.js";
import { sitePoints } from "./stronghold-roles.js";
import { RIVER_BRIDGES, MOVE_RANGE, bridgePoint, hexKey, pointHex, marchRoute, } from "./hex-board.js";
const providerFor = (apiKeyOrProvider) => typeof apiKeyOrProvider === "string"
    ? { apiKey: apiKeyOrProvider, endpoint: "https://api.deepseek.com/chat/completions", model: "deepseek-chat" }
    : apiKeyOrProvider;
/**
 * How long she is allowed to think before the game stops waiting.
 *
 * There was no limit at all, so an upstream that hung hung the turn with it and
 * the player simply sat there. Everything below already tolerates a failed
 * call — the deterministic move chooser and the engine's own wording stand in —
 * so a budget turns an unbounded wait into an ordinary fallback.
 *
 * Two seconds is the ceiling from the plan. `QUEEN_BUDGET_MS` overrides it, so
 * a test can use a tiny budget and a slow provider can be given more without a
 * rebuild.
 */
export const modelBudgetMs = () => {
    const named = Number(process.env.QUEEN_BUDGET_MS);
    return Number.isFinite(named) && named > 0 ? named : 2000;
};
// Conversation is allowed to be a little slower than a troop turn. A late move
// blocks the game; a late sentence merely feels like a person thinking. The
// broad budget remains an override for tests and hosts that need a hard cap.
export const chatBudgetMs = () => {
    const named = Number(process.env.QUEEN_CHAT_BUDGET_MS);
    if (Number.isFinite(named) && named > 0)
        return named;
    return process.env.QUEEN_BUDGET_MS ? modelBudgetMs() : 7000;
};
/**
 * Whether the provider has told us the key is no good.
 *
 * The whole game plays without a key, which is the right property and has one
 * bad consequence nobody had hit yet: **a key that is configured and rejected
 * looks exactly like no key at all.** Every path degrades on purpose, `ask`
 * swallows the failure on purpose, and the result is a game that runs entirely
 * on its deterministic fallbacks while everyone believes the model is driving.
 *
 * That is exactly what was happening — the key in `.env.local` returns 401 and
 * the only symptom was Ruby sounding slightly flat.
 *
 * A rejected key is not a transient failure like a timeout. It is a
 * misconfiguration, it will not fix itself, and somebody has to be told. So it
 * is remembered and said out loud once, on the server, where whoever ran the
 * dev server can see it. The player is told nothing and the fallbacks are
 * untouched: a broken key must never become a broken game.
 */
let credentialsRefused;
export const modelCredentialsRefused = () => credentialsRefused;
let answeredEmpty;
export const modelAnsweredEmpty = () => answeredEmpty;
export const forgetCredentialsVerdict = () => { credentialsRefused = undefined; answeredEmpty = undefined; };
/**
 * Which failures mean "somebody configured this wrong" rather than "the
 * provider is having a bad minute".
 *
 * 401 and 403 are the key. 400 and 404 are the request itself, and the one that
 * will bite next is the model name: `deepseek-v4-flash` is the default in
 * `vite.config.ts` and has never been reached, because authentication fails
 * first. A wrong model id fails exactly like a wrong key — silently, into the
 * fallbacks — so it belongs in the same net.
 *
 * 429 and every 5xx are deliberately left out. They pass, they are not anyone's
 * mistake, and warning about them would make the warning worth ignoring.
 */
const misconfiguration = (status) => status === 401 || status === 403 ? "key"
    : status === 400 || status === 404 ? "request"
        : undefined;
const noteRefusal = (status, endpoint) => {
    const kind = misconfiguration(status);
    if (!kind)
        return;
    if (credentialsRefused)
        return;
    credentialsRefused = kind === "key"
        ? `${endpoint} rejected the API key (http ${status})`
        : `${endpoint} rejected the request, most likely the model name (http ${status})`;
    // Once, and only once: this fires on every call otherwise, and a warning
    // repeated on every turn is a warning nobody reads.
    console.warn(`\n  Ruby is running WITHOUT a model.\n` +
        `  ${credentialsRefused}.\n` +
        `  The game still plays — every path falls back to its deterministic\n` +
        `  answer — but nothing she says or decides is coming from a model.\n` +
        `  Check the key and the model name in .env.local.\n`);
};
const ask = async (apiKeyOrProvider, system, temperature, budgetMs = modelBudgetMs(), model) => {
    const provider = providerFor(apiKeyOrProvider);
    const controller = new AbortController();
    const expired = setTimeout(() => controller.abort(), budgetMs);
    try {
        const upstream = await fetch(provider.endpoint, {
            method: "POST",
            headers: { Authorization: `Bearer ${provider.apiKey}`, "Content-Type": "application/json", ...provider.headers },
            body: JSON.stringify({ model: model ?? provider.model, temperature, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }], ...(provider.thinking ? { thinking: provider.thinking } : {}) }),
            signal: controller.signal,
        });
        const result = await upstream.json();
        if (process.env.SKIRMISH_COST_LOG === "1" && result.usage) {
            try {
                const fs = await import("node:fs");
                const path = await import("node:path");
                const line = JSON.stringify({
                    t: Date.now(),
                    model: model ?? provider.model,
                    prompt_tokens: result.usage.prompt_tokens ?? 0,
                    completion_tokens: result.usage.completion_tokens ?? 0,
                    total_tokens: result.usage.total_tokens ?? 0,
                    prompt_cache_hit_tokens: result.usage.prompt_cache_hit_tokens ?? 0,
                    prompt_cache_miss_tokens: result.usage.prompt_cache_miss_tokens ?? 0,
                });
                fs.appendFileSync(path.join(process.cwd(), ".tmp-api-cost.jsonl"), `${line}\n`);
            }
            catch {
                /* cost log is best-effort */
            }
        }
        if (!upstream.ok)
            noteRefusal(upstream.status, provider.endpoint);
        const choice = result.choices?.[0];
        if (choice?.finish_reason && choice.finish_reason !== "stop")
            return { ok: false, status: upstream.status, content: "{}", reason: "incomplete answer" };
        const content = choice?.message?.content;
        if (upstream.ok && !answeredEmpty && !content?.trim()) {
            answeredEmpty = true;
            console.warn("Queen model returned an empty answer. Using fallback.");
        }
        return { ok: upstream.ok, status: upstream.status, result, content: content || "{}", reason: upstream.ok ? undefined : `http ${upstream.status}` };
    }
    catch {
        // A timeout, an abort or a dead network is not an answer, and it must never
        // reach the player as one. Reported the same way a refused call is, so every
        // caller falls back down the path it already had.
        return { ok: false, status: 0, result: {}, content: "{}", reason: "timeout or network failure" };
    }
    finally {
        clearTimeout(expired);
    }
};
// How a creature the bestiary does not know gets invented. Undefined with no
// key, which is what makes the whole mechanic degrade to the nameless thing
// rather than to an error. A model that answers with something unparseable is
// treated exactly as one that did not answer.
const inventorWith = (apiKey) => apiKey
    ? async (system) => {
        const { ok, content } = await ask(apiKey, system, 0.7);
        if (!ok)
            return undefined;
        try {
            return JSON.parse(content);
        }
        catch {
            return undefined;
        }
    }
    : undefined;
const turnOf = (payload) => Math.max(1, Math.floor(Number(payload.diplomacy?.turn) || 1));
const readBridgeClosures = (raw) => {
    if (!Array.isArray(raw)) {
        return RIVER_BRIDGES.map(() => ({ closedUntilTurn: -1, cooldownUntilTurn: -1 }));
    }
    const parsed = raw.map((entry) => {
        const closure = (entry ?? {});
        return {
            closedUntilTurn: Number.isFinite(Number(closure.closedUntilTurn))
                ? Math.floor(Number(closure.closedUntilTurn))
                : -1,
            cooldownUntilTurn: Number.isFinite(Number(closure.cooldownUntilTurn))
                ? Math.floor(Number(closure.cooldownUntilTurn))
                : -1,
            by: closure.by === "player" || closure.by === "ruby" ? closure.by : undefined,
        };
    });
    while (parsed.length < RIVER_BRIDGES.length) {
        parsed.push({ closedUntilTurn: -1, cooldownUntilTurn: -1 });
    }
    return parsed.slice(0, RIVER_BRIDGES.length);
};
const BRIDGE_DECK_KEYS = RIVER_BRIDGES.map((bridge) => {
    const deck = Array.from({ length: 9 }, (_, i) => bridgePoint(bridge, (i / 8 - 0.5) * bridge.span));
    const set = new Set();
    deck.forEach((point) => set.add(hexKey(pointHex(point))));
    set.add(hexKey(pointHex({ x: bridge.x, z: bridge.z })));
    return set;
});
export const runQueenTurn = async (raw, apiKey) => {
    const inventor = inventorWith(apiKey);
    const payload = (typeof raw === "string" ? JSON.parse(raw) : raw);
    const state = readBattleState(payload);
    const strongholdRoles = readStrongholdRoleMap(payload.strongholdRoles);
    state.strongholdRoles = strongholdRoles;
    const baseDiplomacy = readDiplomacyState(payload.diplomacy);
    state.protectedFromRuby = activeProtectedMonuments(baseDiplomacy);
    const bridgeClosures = readBridgeClosures(payload.bridgeClosures);
    const blocked = new Set();
    const nextBlocked = new Set();
    const currentTurn = turnOf(payload);
    bridgeClosures.forEach((closure, index) => {
        if (currentTurn >= closure.closedUntilTurn)
            return;
        for (const key of BRIDGE_DECK_KEYS[index]) {
            blocked.add(key);
            if (currentTurn + 1 < closure.closedUntilTurn)
                nextBlocked.add(key);
        }
    });
    // A bridge can reopen between the march and the projected reply.
    if (blocked.size)
        state.blockedHexes = blocked;
    if (nextBlocked.size)
        state.nextTurnBlockedHexes = nextBlocked;
    const priorMind = readMind(payload.mind);
    const rival = opponentProfile(isOpponentId(payload.opponent) ? payload.opponent : "Empress Ruby");
    const voiceName = rival.voiceName;
    if (state.mode === "chat" && typeof payload.message === "string") {
        const incomplete = unfinishedLetter(payload.message);
        if (incomplete)
            return { status: 200, body: { reply: incomplete, diplomacy: payload.diplomacy, mind: priorMind } };
        const reply = offerQuestion(payload.message, rival, standingRubyOffer(baseDiplomacy), ceasefireTurnsRemaining(baseDiplomacy), undefined, priorMind.chat?.at(-1)?.text);
        if (reply)
            return { status: 200, body: { reply, diplomacy: payload.diplomacy, cognition: payload.cognition,
                    mind: { ...priorMind, offerDraft: undefined, chat: rememberConversation(priorMind, payload.message, reply) } } };
    }
    if (!apiKey && state.mode === "chat" && state.message) {
        const reply = rulerReply(state.message, rival.id, priorMind, baseDiplomacy, payload.playerEvents, state, payload.preference, attacksBlockedByTruce(baseDiplomacy), Boolean(standingRubyOffer(baseDiplomacy)), payload.cognition);
        if (reply)
            return { status: 200, body: {
                    reply, diplomacy: payload.diplomacy, cognition: payload.cognition, chat: { source: "local" },
                    mind: { ...priorMind, offerDraft: undefined, chat: rememberConversation(priorMind, state.message, reply) },
                } };
    }
    // Stage 1: read the player's words into terms the engine can act on.
    //
    // The deterministic parser is exact when it matches, so the model is asked only
    // to resolve what that parser could not. Running it unconditionally let it
    // overrule a correct reading: "4 troops from S2 if you spare H3 for 3 turns"
    // came back as a plain three-turn truce, and the tribute silently vanished.
    let interpretedMessage = state.message || "";
    // Only the next answer can complete a protection quote. Never carry terms
    // across moves or fold a fresh order, question or acceptance into a draft.
    const draft = priorMind.offerDraft;
    delete priorMind.offerDraft;
    if (state.mode === "chat" && draft?.turn === turnOf(payload)) {
        const before = interpretDiplomacy(draft.text, state);
        if (before.type === "tribute_clarify") {
            let detail = interpretedMessage.trim().replace(/[.!]$/, "");
            const site = /^(?:(?:outpost|home) )?[a-z]\d*$|^castle$/i.test(detail);
            if (site && before.source && !before.requestedSpare)
                detail = "spare " + detail;
            else if (site && before.requestedSpare && !before.source)
                detail = "from " + detail;
            else if (!before.duration && before.missing?.length === 1 && /^(?:[123]|one|two|three)$/i.test(detail))
                detail = "for " + detail + " turns";
            // A correction must identify its unit when two numbers are on the table.
            const change = /^(?:(?:actually|no)[, ]+)?(?:make (?:that|it)|i meant|change it to) (\d{1,3}|one|two|three|four|five|six|seven|eight|nine|ten)(?: (troops?|units?|soldiers?|turns?|rounds?))?$/.exec(tributeWords(detail));
            if (change && before.troops && (change[2] || !before.duration)) {
                const span = /^(?:turn|round)/.test(change[2] ?? "");
                const revised = span
                    ? tributeWords(draft.text).replace(/\b(?:[123]|one|two|three) (turns?|rounds?)\b/, change[1] + " $1")
                    : tributeWords(draft.text).replace(/\b\d+ (troops?|units?|soldiers?)\b/, change[1] + " $1");
                const after = interpretDiplomacy(revised, state);
                if (after.type === "tribute_clarify" && (!span || /^(?:[123]|one|two|three)$/.test(change[1])))
                    interpretedMessage = revised;
            }
            else if (/^(?:\d{1,3} (?:troops?|soldiers?|units?)\b|from |spare |protect |(?:for )?(?:[123]|one|two|three) (?:turns?|rounds?)$)/i.test(tributeWords(detail)) &&
                !/[?;]|\b(?:accept|agree|withdraw|cancel|attack|march|send|move|reject|truce|no|not|instead)\b/i.test(detail)) {
                const combined = draft.text + " " + detail;
                const after = interpretDiplomacy(combined, state);
                if (after.type === "tribute" || (after.type === "tribute_clarify" &&
                    (after.missing?.length ?? 0) < (before.missing?.length ?? 0)))
                    interpretedMessage = combined;
            }
        }
    }
    const literalReading = interpretDiplomacy(interpretedMessage, state);
    const needsInterpreting = literalReading.type === "unknown" || literalReading.type === "tribute_clarify";
    // L0: junk never reaches the paid calls below, and a phrasing already resolved
    // never pays for interpretation twice.
    const spent = state.mode === "chat" ? spendChatBudget(priorMind.budget, turnOf(payload)) : undefined;
    // Field marches must win before the diplomacy gate / intent cache. Otherwise a
    // cached "not clear enough" rewrite or the deal classifier eats "move 6 from D
    // to G" and the troops never leave.
    const treaty = state.mode === "chat" ? treatyStatus(interpretedMessage, state, baseDiplomacy) : undefined;
    const ruleQuestion = state.mode === "chat" && asksForRules(interpretedMessage) && rulesTopic(interpretedMessage);
    if (state.mode === "chat" && !treaty && !ruleQuestion && !readsAsConjuring(interpretedMessage) && looksLikeMarch(interpretedMessage)) {
        const march = parseChatMarch(interpretedMessage, state, blocked);
        if (march) {
            return {
                status: 200,
                body: {
                    reply: chatMarchReply(march, state),
                    diplomacy: payload.diplomacy,
                    cognition: payload.cognition,
                    playerMove: march,
                    endsTurn: true,
                    intent: "march",
                    mind: {
                        ...priorMind,
                        budget: spent?.budget,
                        ledger: recordTurn(priorMind.ledger, turnOf(payload), {
                            spoke: `watched ${march.amount} march from ${march.from} to ${march.to}`,
                        }),
                    },
                },
            };
        }
        return {
            status: 200,
            body: {
                reply: explainChatMarchFailure(interpretedMessage, state, blocked, !standingRubyOffer(baseDiplomacy) && !attacksBlockedByTruce(baseDiplomacy) &&
                    !baseDiplomacy.deals.some(deal => deal.status === "active")),
                diplomacy: payload.diplomacy,
                cognition: payload.cognition,
                intent: "march",
                mind: {
                    ...priorMind,
                    budget: spent?.budget,
                    ledger: recordTurn(priorMind.ledger, turnOf(payload), { rejected: "a march the board would not allow" }),
                },
            },
        };
    }
    if (state.mode === "chat") {
        const conversation = literalReading.type === "unknown" && isLikelyConversation(interpretedMessage);
        // Only remote calls spend a provider budget. Local players can finish a negotiation.
        const gate = apiKey && spent && !spent.allowed
            ? { status: "reject", reason: "too many" }
            // A chat reaction such as "?" is still speech. The gate is for malformed
            // commands, not a bouncer deciding whether a player sounded articulate.
            : conversation
                ? { status: "pass" }
                : gateMessage(interpretedMessage, !needsInterpreting);
        if (gate.status === "reject")
            return { status: 200, body: {
                    reply: deflection(gate.reason),
                    diplomacy: payload.diplomacy,
                    cognition: payload.cognition,
                    mind: { ...priorMind, budget: spent?.budget, ledger: recordTurn(priorMind.ledger, turnOf(payload), { rejected: gate.reason }) },
                } };
        const remembered = needsInterpreting ? cachedReading(normalizeMessage(interpretedMessage)) : undefined;
        if (remembered !== undefined)
            interpretedMessage = remembered;
    }
    const uncached = interpretedMessage === (state.message || "");
    // Conjuring, and where it is read is the whole of it. "Raise a golem from S1
    // against S7" is not an offer, so the deal parser makes nothing of it — but
    // sitting below L1 meant that with a key configured the intent classifier saw
    // it first, returned `unknown`, and answered "not clearly enough to rule on"
    // before this ever ran. The feature worked in testing and was unreachable in
    // production, because testing had no key and production has one.
    //
    // So it is read twice, deliberately. The deterministic reader runs first: it
    // needs no model, it is exact when it matches, and a sentence that is not a
    // conjuring falls straight through to the interpreter it would have reached
    // anyway. Then L1 gets its turn on the wording the regex could not place —
    // "bury that outpost under a mountain of gumdrops" is a conjuring and looks
    // nothing like one.
    //
    // The price is the board's, never the player's. What comes back is either a
    // committed change or a refusal that names its reason — the same law every
    // other path obeys.
    const conjuringAnswer = async (asked) => {
        const terms = readDiplomacyState(payload.diplomacy);
        if (standingRubyOffer(terms))
            return { status: 200, body: {
                    reply: "Accept or reject my offer before summoning a creature.",
                    diplomacy: terms, cognition: payload.cognition, mind: priorMind,
                } };
        const verdict = priceConjuring(state, asked, "player");
        // Stage 2, and the only new model call this feature adds. The bestiary
        // answers almost everything, and only a name it does not know is worth
        // paying for — so this is skipped on every hit, on every name already
        // invented once, and entirely with no key. What comes back is cosmetic:
        // the price and the effect were settled above, from the board, before
        // anything was asked.
        const creature = verdict.ok
            ? await creatureFor(verdict.spec.name, verdict.spec.power, "player", inventor)
            : undefined;
        // The object may be anything; its verbs are still bought from the exact
        // troop budget the board granted. This call receives no authority over
        // targets, ownership, or numbers outside that budget.
        const abilities = verdict.ok && verdict.spec.effect !== "guard"
            ? readConjuredAbilities(inventor ? await inventor(effectBriefing(verdict.spec.name, verdict.spec.power, "hostile")) : undefined, verdict.spec.power, "hostile", verdict.spec.name)
            : [];
        const guardReceipt = (spec, cost) => {
            const source = monumentNamed(state, spec.from);
            const target = monumentNamed(state, spec.at);
            const from = source?.kind === "castle" ? "your castle" : source ? battleSiteName(source) : spec.from;
            const at = target?.kind === "castle" ? "your castle" : target ? battleSiteName(target) : spec.at;
            return `${from === "your castle" ? "Your castle" : from} spent ${cost} troops. ${at === "your castle" ? "Your castle" : at} gained ${spec.power} temporary ${spec.power === 1 ? "defender" : "defenders"}.`;
        };
        const spoken = verdict.ok
            ? [
                verdict.spec.effect === "guard" ? guardReceipt(verdict.spec, verdict.cost)
                    : `${verdict.spec.name} rises from ${verdict.spec.from}, and falls on ${verdict.spec.at}.`,
                abilities.length ? `It ${describeConjuredAbilities(abilities)}.` : undefined,
                explainReduction(verdict),
            ].filter(Boolean).join(" ")
            : verdict.reason;
        // A guard's troops are on a clock from the moment it is raised. Without
        // this the troops it adds never leave, and a guard is not a guard — it is
        // instant teleportation of troops with no march and nothing to intercept.
        // The ward is recorded here, on the server, because the diplomacy state is
        // authored here and the clock that lapses it already lives there.
        const warded = verdict.ok && verdict.spec.effect === "guard"
            ? {
                ...payload.diplomacy,
                wards: [
                    ...(payload.diplomacy?.wards ?? []),
                    {
                        at: verdict.spec.at,
                        troops: verdict.spec.power,
                        endsAfterTurn: turnOf(payload) + verdict.spec.endures,
                        by: "player",
                    },
                ],
            }
            : payload.diplomacy;
        const effected = verdict.ok && abilities.some(ability => ability.kind === "burn")
            ? {
                ...warded,
                effects: [
                    ...(warded?.effects ?? []),
                    ...abilities.filter(ability => ability.kind === "burn").map(ability => ({
                        kind: "burn",
                        at: verdict.spec.at,
                        amount: ability.amount,
                        endsAfterTurn: turnOf(payload) + (ability.turns ?? 1),
                        by: "player",
                    })),
                ],
            }
            : warded;
        return { status: 200, body: {
                reply: spoken,
                diplomacy: effected,
                cognition: payload.cognition,
                // A successful raise is the player's action for the turn — same cost as
                // marching — or conjuring stays free tempo on top of a move. A refusal
                // does not spend the turn: they still need to act.
                ...(verdict.ok ? {
                    conjuring: { ...verdict.spec, cost: verdict.cost, abilities, drawn: creature?.spec ?? verdict.drawn },
                    endsTurn: true,
                } : {}),
                mind: {
                    ...priorMind,
                    budget: spent?.budget,
                    ledger: recordTurn(priorMind.ledger, turnOf(payload), verdict.ok
                        ? { spoke: `watched ${verdict.spec.name} raised from ${verdict.spec.from} for ${verdict.cost} troops` }
                        : { rejected: "a conjuring the board could not pay for" }),
                },
            } };
    };
    if (state.mode === "chat") {
        const asked = readsAsConjuring(interpretedMessage);
        if (asked)
            return conjuringAnswer(asked);
    }
    // Casual conversation is already identifiable from the words on the page.
    // Send it straight to Ruby once. The former route first paid a model to label
    // a taunt as "banter", then paid again to answer it.
    if (state.mode === "chat" && (treaty || ruleQuestion || (literalReading.type === "unknown" && isLikelyConversation(interpretedMessage)))) {
        const recalled = treaty ?? (asksWhy(interpretedMessage) && !ruleQuestion ? whyAnswer(priorMind) : undefined) ?? conversationRecall(interpretedMessage, priorMind, state, payload.playerEvents, attacksBlockedByTruce(baseDiplomacy) ? undefined : payload.preference, rival.id);
        // A provider outage is not permission to substitute a stock queen taunt for
        // whatever the player actually said. Only explicit rules questions have a
        // truthful deterministic answer; everything else admits the interruption.
        let spoken = recalled ?? (!apiKey || asksForRules(interpretedMessage)
            ? keylessReply(interpretedMessage, state, payload.cognition, turnOf(payload), priorMind, rival.id, payload.playerEvents)
            : "I lost the thread. Say that again.") ?? "I lost the thread. Say that again.";
        let chatSource = treaty ? "rules" : recalled ? "memory" : apiKey ? "fallback" : "local";
        let chatReason = recalled ? "" : apiKey ? "model did not answer" : "no provider configured";
        if (apiKey && !recalled) {
            const talk = await ask(apiKey, smallTalkBriefing(state, payload.cognition, payload.diplomacy, interpretedMessage, readsAsQuestion(interpretedMessage), priorMind, voiceName), 0.7, chatBudgetMs(), typeof apiKey === "string" ? undefined : apiKey.chatModel);
            if (talk.ok) {
                try {
                    const checked = checkSpokenLine(JSON.parse(talk.content)?.reply, state);
                    if (checked.ok && miscountsTheBoard(checked.line, state)) {
                        const topic = asksForRules(interpretedMessage) ? rulesTopic(interpretedMessage) : undefined;
                        if (topic) {
                            spoken = rulesAnswer(topic, state);
                            chatSource = "rules fallback";
                        }
                        chatReason = "model miscounted the board";
                    }
                    else if (checked.ok) {
                        spoken = checked.line;
                        chatSource = "model";
                        chatReason = "";
                    }
                    else
                        chatReason = "model response failed safety checks";
                }
                catch {
                    chatReason = "model returned invalid JSON";
                }
            }
            else
                chatReason = talk.reason ?? "model request failed";
        }
        if (typeof process !== "undefined" && process.env.NODE_ENV !== "test")
            console.info(`[queen chat] ${chatSource}${chatReason ? `: ${chatReason}` : ""}`);
        return { status: 200, body: {
                reply: speakMonumentIds(spoken, state),
                diplomacy: payload.diplomacy,
                cognition: payload.cognition,
                chat: { source: chatSource, ...(chatReason ? { reason: chatReason } : {}) },
                mind: {
                    ...priorMind,
                    chat: rememberConversation(priorMind, interpretedMessage, spoken),
                    budget: spent?.budget,
                    ledger: recordTurn(priorMind.ledger, turnOf(payload), { spoke: treaty ? "explained current treaty obligations" : "answered the player without terms on the table" }),
                },
            } };
    }
    // L1. The model is asked how sure it is, and below the floor Ruby asks rather
    // than acts — and nothing is cached, because a guess is not a reading worth
    // keeping. A misread message becomes terms the player never offered, which is
    // harder to undo than one more question.
    if (state.mode === "chat" && apiKey && needsInterpreting && uncached) {
        const monuments = (state.monuments ?? []).map(monument => `${monument.name} (${monument.owner}, ${monument.kind})`).join(", ");
        try {
            const { ok, content } = await ask(apiKey, intentBriefing(monuments, state.message ?? ""), 0);
            if (ok) {
                const reading = normalizeIntentReading(readIntentReading(JSON.parse(content)), state.message ?? "");
                if (reading.kind === "conjure" && actOnIntent(reading)) {
                    // The wording the regex could not place. She read a conjuring out of
                    // it, and it goes through exactly the same pricing as a plainly
                    // worded one — the model chose what the player meant, the board still
                    // decides what it costs and whether it may happen at all.
                    //
                    // Not cached. A canonical rewrite of "bury it under gumdrops" stored
                    // against that phrasing would raise a creature the next time it was
                    // said as a joke.
                    return conjuringAnswer({
                        name: reading.raised,
                        effect: reading.guards ? "guard" : "strike",
                        power: reading.troops,
                        from: reading.source,
                        at: reading.requested,
                    });
                }
                if (reading.kind !== "conjure" && actOnIntent(reading)) {
                    interpretedMessage = canonicalDiplomacyMessage(interpretedMessage, { ...reading, kind: reading.kind });
                    rememberReading(normalizeMessage(state.message), interpretedMessage);
                }
                else if (isSmallTalk(reading.kind)) {
                    // Not an offer, so nothing to rule on — she just answers. The board,
                    // her cognition, the deals and the ledger all pass through untouched:
                    // this path must be incapable of changing the game, which is what
                    // makes it safe to let the player say anything at all.
                    //
                    // Not cached either. The same joke twice deserves a different answer,
                    // and a cached rewrite of one would become terms the next time it was
                    // said.
                    let spoken = clarifyIntent(reading);
                    try {
                        const talk = await ask(apiKey, smallTalkBriefing(state, payload.cognition, payload.diplomacy, state.message ?? "", reading.kind === "question", priorMind, voiceName), 0.7);
                        if (talk.ok) {
                            const said = String(JSON.parse(talk.content)?.reply ?? "").trim();
                            // Her own words are checked the same way her negotiating lines
                            // are; an unusable one falls back to the engine's wording rather
                            // than reaching the player raw.
                            const checked = checkSpokenLine(said, state);
                            // Her own words stand unless she has miscounted the field she is
                            // looking at. She is briefed to answer from the board and nothing
                            // checked that she had; a queen who tells the player they hold six
                            // homes when they hold two is worse than one who says nothing,
                            // because the player acts on it. The board's own answer stands in.
                            if (checked.ok && miscountsTheBoard(checked.line, state)) {
                                const topic = rulesTopic(state.message ?? "");
                                spoken = topic ? rulesAnswer(topic, state) : spoken;
                            }
                            else if (checked.ok)
                                spoken = checked.line;
                        }
                    }
                    catch { /* she keeps her own counsel */ }
                    return { status: 200, body: {
                            reply: spoken,
                            diplomacy: payload.diplomacy,
                            cognition: payload.cognition,
                            mind: {
                                ...priorMind,
                                budget: spent?.budget,
                                ledger: recordTurn(priorMind.ledger, turnOf(payload), { spoke: "answered the player without terms on the table" }),
                            },
                        } };
                }
                else {
                    // She half-followed them at most. Naming the guess is the point: "speak
                    // plainly" alone does not say where the misunderstanding is.
                    return { status: 200, body: {
                            reply: clarifyIntent(reading),
                            diplomacy: payload.diplomacy,
                            cognition: payload.cognition,
                            mind: {
                                ...priorMind,
                                budget: spent?.budget,
                                ledger: recordTurn(priorMind.ledger, turnOf(payload), { rejected: "too unclear to rule on, so she asked" }),
                            },
                        } };
                }
            }
        }
        catch { /* the literal reading stands in */ }
    }
    // With no key, or with a model call that failed, everything above is skipped
    // and the message goes to the deterministic parser — which does not know what
    // a taunt or a question is and answers both with "Speak plainly". The whole
    // game is meant to play without a key, and conversation is part of the game
    // now, so she answers from the rules and the board instead.
    //
    // Only reached when nothing else could place the message: a message the model
    // rewrote into terms parses, and a half-built offer is deliberately left to
    // the answer that names the missing part.
    if (state.mode === "chat" && interpretDiplomacy(interpretedMessage, state).type === "unknown") {
        const said = keylessReply(interpretedMessage, state, payload.cognition, turnOf(payload), priorMind, rival.id, payload.playerEvents);
        if (said)
            return { status: 200, body: {
                    reply: said,
                    diplomacy: payload.diplomacy,
                    cognition: payload.cognition,
                    mind: {
                        ...priorMind,
                        chat: rememberConversation(priorMind, interpretedMessage, said),
                        budget: spent?.budget,
                        ledger: recordTurn(priorMind.ledger, turnOf(payload), { spoke: "answered the player without terms on the table" }),
                    },
                } };
    }
    // Stage 7: when the player puts a truce to her, Ruby's model answers it. The
    // engine still checks the terms; only the judgement is hers.
    let verdict = undefined;
    if (state.mode === "chat" && apiKey) {
        const reading = interpretDiplomacy(interpretedMessage, state);
        const offer = reading.type === "truce" ? { kind: "truce", duration: reading.duration ?? chooseRubyTruceDuration(state, payload.diplomacy, payload.cognition) }
            : reading.type === "tribute" && reading.source && reading.requestedSpare
                ? { kind: "tribute", troops: reading.troops || 1, source: reading.source, protect: reading.requestedSpare, duration: reading.duration || 1 }
                : undefined;
        if (offer) {
            try {
                const { ok, content } = await ask(apiKey, rubyVerdictBriefing(state, payload.cognition, payload.diplomacy, offer, interpretedMessage, priorMind, voiceName), 0.35);
                if (ok)
                    verdict = readRubyVerdict(JSON.parse(content));
            }
            catch { /* pricing answers in her place */ }
        }
    }
    const attacksBlocked = attacksBlockedByTruce(payload.diplomacy);
    const { deficit, repliesLeft, needed, maxTruceRounds } = truceWindow(state);
    const diplomacy = state.mode === "chat"
        ? negotiateDiplomacy(state, interpretedMessage, payload.diplomacy, payload.cognition, verdict, maxTruceRounds, deficit === 0, rival)
        : undefined;
    const chase = state.liveContext?.tacticalSearch === true && deficit > 0 &&
        repliesLeft <= Math.max(3, needed + 1);
    const priorFrames = readStateFrameWindow(payload.priorFrames);
    const cognition = readRubyCognition(payload.cognition);
    const supplyMove = (() => {
        if (state.mode === "chat")
            return undefined;
        const event = readSupplyEvents([payload.supplyEvent])[0];
        if (!event || event.status !== "warning")
            return undefined;
        const target = state.monuments?.find(site => site.name === event.target && site.kind !== "castle");
        if (!target?.position || !strongholdRoles[target.name])
            return undefined;
        const sources = (state.monuments ?? [])
            .filter(site => site.owner === "ruby" && site.name !== target.name && site.position && marchingTroops(site) > 0)
            .sort((first, second) => marchingTroops(second) - marchingTroops(first) || first.name.localeCompare(second.name));
        for (const source of sources) {
            if (!marchRoute(source.position, target.position, MOVE_RANGE, blocked))
                continue;
            const cap = target.kind === "home" ? HOME_TROOP_CAP : OUTPOST_TROOP_CAP;
            const amount = target.owner === "ruby" ? Math.min(marchingTroops(source), cap - target.troops, roomForMarch(source, target)) : marchingTroops(source);
            if (amount < 1 || (target.owner !== "ruby" && amount <= target.troops))
                continue;
            const plan = validateRubyBrainPlan(state, {
                action: "move_troops", from: source.name, to: target.name, amount,
                reason: "I’m sending troops to get the supplies.",
            }, attacksBlocked);
            if (plan?.action === "move_troops")
                return plan;
        }
        return undefined;
    })();
    const warning = baseDiplomacy.rumors?.findLast(rumor => rumor.by === "player" &&
        rumor.kind === "attack" && rumor.status === "open" && rumor.endsAfterTurn >= baseDiplomacy.turn);
    const { playerHonoredDeals, playerBrokeDeals } = baseDiplomacy.memory;
    const letter = warning && {
        target: warning.target,
        // A broken seal removes the benefit of the doubt. Honored deals still count.
        credibility: Math.max(0, Math.min(1, ((cognition.sealedWord === -1 ? 0 : 2) + playerHonoredDeals) / (3 + playerHonoredDeals + 2 * playerBrokeDeals)
            + .25 * cognition.trust - .3 * cognition.suspicion)),
    };
    const nearestBridgeIndex = (point) => RIVER_BRIDGES.reduce((best, bridge, index) => Math.abs(bridge.z - point.z) < Math.abs(RIVER_BRIDGES[best].z - point.z)
        ? index
        : best, 0);
    const pickBridgeToClose = () => {
        if (state.mode === "chat")
            return undefined;
        const monuments = state.monuments ?? [];
        const turn = turnOf(payload);
        const rubyBridgeHeadsByBridge = new Map();
        monuments.forEach((monument) => {
            if (monument.owner !== "ruby")
                return;
            if (strongholdRoles[monument.name] !== "bridge_head")
                return;
            if (!monument.position)
                return;
            const index = nearestBridgeIndex(monument.position);
            const list = rubyBridgeHeadsByBridge.get(index) ?? [];
            list.push(monument.name);
            rubyBridgeHeadsByBridge.set(index, list);
        });
        if (rubyBridgeHeadsByBridge.size === 0)
            return undefined;
        const player = monuments.filter((monument) => monument.owner === "player" && (monument.troops ?? 0) > 0 && Boolean(monument.position));
        const rubyTargets = monuments.filter((monument) => monument.owner === "ruby" && Boolean(monument.position));
        if (player.length === 0 || rubyTargets.length === 0)
            return undefined;
        // Spending a turn on the bridge is only worthwhile if the closure
        // denies a real capture, including alternate paths and the armory.
        if (attacksBlocked)
            return;
        let chosen;
        for (const [index, heads] of rubyBridgeHeadsByBridge) {
            const closure = bridgeClosures[index];
            if (!closure || turn < closure.closedUntilTurn || turn < closure.cooldownUntilTurn)
                continue;
            const sealed = new Set([...nextBlocked, ...BRIDGE_DECK_KEYS[index]]);
            for (const target of rubyTargets) {
                const prediction = predictive.forecast.targets.find(t => t.name === target.name);
                if (!prediction || target.troops > 32)
                    continue;
                const guards = Array.from({ length: target.troops }, (_, i) => target.roster?.[i] ?? target.troopKind ?? "pikeman");
                let blockedSource, bypass = false;
                for (const source of player) {
                    const force = marchingTroops(source);
                    if (!force || force > 32 || !playerRouteOpen(source, target, nextBlocked))
                        continue;
                    if (!resolveMarch(Array(force).fill("pikeman"), guards, state.liveContext?.playerArmory ? ["pikeman"] : [], { defenderBonus: strongholdRoles[target.name] === "bridge_head" ? 1 : 0 }).captured)
                        continue;
                    if (playerRouteOpen(source, target, sealed)) {
                        bypass = true;
                        break;
                    }
                    blockedSource = source;
                }
                if (bypass || !blockedSource)
                    continue;
                const score = prediction.probability * sitePoints(target.kind, strongholdRoles[target.name]);
                if (!chosen || score > chosen.score)
                    chosen = {
                        at: heads[0], score,
                        reason: `I’m closing the bridge to stop you taking ${battleSiteName(target)} from ${battleSiteName(blockedSource)}.`,
                    };
            }
        }
        if (chosen)
            return { action: "close_bridge", at: chosen.at, reason: chosen.reason };
    };
    const safeBuildStateFrame = (overrideDiplomacy) => {
        try {
            return buildStateFrame({
                battle: state,
                diplomacy: overrideDiplomacy
                    ? readDiplomacyState(overrideDiplomacy)
                    : baseDiplomacy,
                cognition,
                strongholdRoles,
                previous: priorFrames,
                suddenDeath: payload.suddenDeath === true,
                playerPotionsReady: Number.isFinite(Number(payload.playerPotionsReady))
                    ? Math.floor(Number(payload.playerPotionsReady))
                    : undefined,
                rubyPotionsReady: Number.isFinite(Number(payload.rubyPotionsReady))
                    ? Math.floor(Number(payload.rubyPotionsReady))
                    : undefined,
            });
        }
        catch {
            return undefined;
        }
    };
    const baseStateFrame = safeBuildStateFrame();
    const pickPreferredStrongholdTarget = () => {
        const monuments = state.monuments ?? [];
        const rolePriority = [
            "armoury",
            "shrine",
            "watchtower",
            "granary",
            "bridge_head",
        ];
        const priorityOf = (role) => {
            const index = rolePriority.indexOf(role);
            return index < 0 ? 99 : index;
        };
        const candidates = monuments.flatMap((monument) => {
            if (monument.owner !== "player")
                return [];
            const role = strongholdRoles[monument.name];
            if (!role)
                return [];
            return [{ name: monument.name, role }];
        });
        if (!candidates.length)
            return undefined;
        candidates.sort((a, b) => {
            const role = priorityOf(a.role) - priorityOf(b.role);
            if (role)
                return role;
            if (a.name === b.name)
                return 0;
            return a.name < b.name ? -1 : 1;
        });
        return candidates[0]?.name;
    };
    // I1: One small, player-neutral behavior using the frame.
    // If the board has stalled (no captures recently) and the player is not losing,
    // Ruby biases her march toward any player-held stronghold to break the deadlock.
    const strongholdPreference = (() => {
        if (!baseStateFrame)
            return undefined;
        if (attacksBlocked)
            return undefined;
        if (baseStateFrame.ceasefireTurnsLeft && baseStateFrame.ceasefireTurnsLeft > 0)
            return undefined;
        if (baseStateFrame.turnsSinceCapture < 4)
            return undefined;
        if (baseStateFrame.lead < 0)
            return undefined;
        const preferred = pickPreferredStrongholdTarget();
        if (!preferred)
            return undefined;
        return { preferTarget: preferred };
    })();
    // Stages 1 and 3: what changed since she last looked, against what she has
    // carried from earlier turns. Both feed the briefing below.
    const turnNumber = Math.max(1, Math.floor(Number(payload.diplomacy?.turn) || 1));
    // What happened at the table since she last took stock. Her turn is the only
    // place memory is committed, so a truce sealed in chat or a truce the player
    // broke on the map reaches her here, on the turn after it happened.
    const unseen = unseenDiplomacy(priorMind, payload.diplomacy);
    const perception = perceive(state, turnNumber, priorMind, state.message, unseen.events);
    // What the player did this turn, added to the record she reads them from. Only
    // the turn path commits it: the chat path runs on the same turn number and
    // would otherwise log the turn twice with half the story.
    const watched = state.mode === "chat" ? priorMind.player : observePlayer(priorMind.player, {
        turn: turnNumber,
        took: perception.lost.length,
        spoke: Boolean(state.message?.trim()) || unseen.events.some(event => event.type === "proposed" || event.type === "accepted"),
        underTruce: attacksBlocked,
        truceEnded: unseen.events.some(event => event.type === "expired" || event.type === "breached"),
    });
    const playerReading = readPlayerV2(watched, payload.playerEvents);
    const framePressMoveOptions = {
        ...strongholdPreference,
        tempo: !attacksBlocked && !payload.suddenDeath && watched && baseStateFrame
            ? campaignTempo(watched, [...priorFrames, baseStateFrame]) : 0,
    };
    const predictive = predictiveCandidates(state, payload.cognition, payload.diplomacy, attacksBlocked, payload.playerEvents, priorMind.recentActions, payload.forecastRecord, payload.preference);
    const preferred = predictive.candidates[0];
    const destination = state.monuments?.find(site => site.name === preferred?.to);
    const label = destination?.displayName || destination?.name || "";
    const siteName = /^[a-z]\d*$/i.test(label) && destination?.kind === "home" ? `Home ${label}`
        : /^[a-z]\d*$/i.test(label) && destination?.kind === "outpost" ? `Outpost ${label}` : label;
    const predictedMove = predictive.forecast.readiness === "tracking" && predictive.candidates[0]
        ? validateRubyBrainPlan(state, {
            action: "move_troops",
            ...predictive.candidates[0],
            reason: preferred.kind === "reinforce"
                ? predictive.changedRanking && preferred.anticipation > 0
                    ? `I think you may attack ${siteName}, so I’m sending defenders.`
                    : `I’m reinforcing ${siteName}.`
                : `I’m attacking ${siteName}.`,
        }, attacksBlocked)
        : undefined;
    // A tracked attack pattern may spend a catalogue entry before the model does.
    // Fairness + legality still gate it; this only chooses among allowed options.
    const pattern = state.mode !== "chat"
        ? choosePatternIntervention(state, priorMind.recentActions ?? [])
        : undefined;
    const patternReinforce = pattern?.id === "reinforce_station"
        ? validateRubyBrainPlan(state, pattern.move, attacksBlocked)
        : undefined;
    // A learned defensive intervention may own a turn without waiting for text
    // generation. Its action space is still the native legal march shortlist.
    const anticipatoryTurn = state.mode !== "chat" &&
        !patternReinforce &&
        Boolean(predictedMove && predictive.candidates[0]?.anticipation > 1);
    const patternTurn = Boolean(patternReinforce);
    const patternBargainCue = pattern?.id === "territorial_bargain";
    let brainPlan = patternTurn
        ? {
            ...patternReinforce,
            goal: pattern?.reason,
            goalTarget: pattern?.monument,
        }
        : anticipatoryTurn
            ? {
                ...predictedMove,
                goal: `Cover the ground your marches keep threatening`,
                goalTarget: predictive.forecast.targets[0]?.name,
            }
            : {};
    // Whether Ruby's own mind answered this turn. It decides who owns her diplomacy
    // below: her silence must not be overruled by the fallback table.
    let brainAnswered = patternTurn || anticipatoryTurn || Boolean(patternBargainCue);
    if (state.mode !== "chat" &&
        apiKey &&
        !anticipatoryTurn &&
        !patternTurn &&
        !patternBargainCue) {
        try {
            const { ok, content } = await ask(apiKey, rubyBrainBriefing(state, payload.cognition, payload.diplomacy, attacksBlocked, perception, priorMind, voiceName, predictive), 0.35);
            if (ok) {
                brainPlan = readRubyBrainPlan(JSON.parse(content));
                brainAnswered = true;
            }
        }
        catch { /* the safe fallback below keeps a damaged model reply from blocking a turn */ }
    }
    const validatedPlan = state.mode === "chat" ? undefined : validateRubyBrainPlan(state, brainPlan, attacksBlocked);
    const decision = state.mode === "chat" ? undefined
        : validatedPlan ??
            predictedMove ??
            decideRubyMove(state, attacksBlocked, payload.cognition, framePressMoveOptions);
    // Fresh betrayal takes the turn. Mind already went cold in breachCeasefire;
    // this is the board answer in the same arc — not a deal, not a speech-only wait.
    const justBetrayed = unseen.events.some((event) => event.type === "breached");
    const spiteTarget = typeof payload.diplomacy?.spiteTarget === "string"
        ? String(payload.diplomacy.spiteTarget).trim().slice(0, 96)
        : "";
    const betrayalStrike = justBetrayed && !attacksBlocked && state.mode !== "chat"
        ? decideRubyMove(state, false, payload.cognition, { retaliate: true })
        : undefined;
    // Refused her opened terms: same board answer as betrayal, biased at the
    // monument she named (protect / demanded ground). Betrayal still outranks.
    const refuseStrike = !betrayalStrike && spiteTarget && !attacksBlocked && state.mode !== "chat"
        ? decideRubyMove(state, false, payload.cognition, {
            retaliate: true,
            preferTarget: spiteTarget,
        })
        : undefined;
    const punitiveStrike = betrayalStrike?.action === "move_troops"
        ? betrayalStrike
        : refuseStrike?.action === "move_troops" && refuseStrike.to === spiteTarget
            ? refuseStrike
            : undefined;
    // Only the player can raise creatures. The opponent spends its turn on the board or in talks.
    // Stage 7, opening rather than answering. This is a second call rather than a
    // field on the plan above because as a field she refused it on every board ever
    // tried — see `rubyDiplomacyBriefing`. Only made when she could legally open a
    // negotiation at all, which `canOpenNegotiation` already keeps rare.
    //
    // Runs before creature forge on purpose: forge may spend a model call, and that
    // used to eat the diplomacy reply so a deal she opened never reached the board.
    let diplomaticAct = undefined;
    let actAnswered = false;
    if (state.mode !== "chat" &&
        apiKey &&
        !anticipatoryTurn &&
        !patternTurn &&
        !patternBargainCue &&
        canOpenNegotiation(payload.diplomacy)) {
        try {
            const { ok, content } = await ask(apiKey, rubyDiplomacyBriefing(state, payload.cognition, payload.diplomacy, priorMind, voiceName), 0.35);
            if (ok) {
                const named = readRubyDiplomaticAct(JSON.parse(content));
                // Her opening words go through the same gates as anything else she says:
                // a line that breaks the setting or names ground that does not exist is
                // dropped, and the engine's wording stands in. The terms she chose are
                // untouched either way — only the sentence carrying them is at stake.
                const spokenTerms = checkSpokenLine(named.line, state);
                const spokenWhy = checkSpokenLine(named.why, state);
                diplomaticAct = {
                    ...named,
                    line: spokenTerms.ok ? spokenTerms.line : undefined,
                    why: spokenWhy.ok ? spokenWhy.line : undefined,
                };
                actAnswered = true;
            }
        }
        catch { /* the fallback table answers in her place */ }
    }
    // Ground her in the board first, then let her own reading sit on top of it.
    // Without this a turn never touches the battlefield, and a losing queen talks
    // herself into confidence because nothing contradicts her.
    const updatedTurnCognition = state.mode === "chat" ? undefined
        : applyRubyCognitionDelta(
        // Board first, then the person, then her own reading on top of both.
        groundPlayerReading(groundRubyCognition(payload.cognition, state.monuments), playerReading, enoughObserved), readRubyBrainPlan(brainPlan).cognitionDelta);
    // The player ended a turn without a word, or they marched onto her ground.
    // Either one is answered with troops, not with another offer.
    const ignored = payload.ignored === true;
    const struck = payload.struck === true;
    const pressed = state.mode !== "chat" &&
        !attacksBlocked &&
        !punitiveStrike &&
        (ignored || struck);
    const pressMove = pressed
        ? decideRubyMove(state, false, payload.cognition, {
            retaliate: true,
            press: struck ? "struck" : "ignored",
        })
        : undefined;
    // Ruby chooses her own terms when her mind is available. The threshold table
    // stands in only when it is not — never to second-guess a choice she made.
    // A fresh betrayal answer is not the moment to open a deal.
    const patternBargainDuration = patternBargainCue && pattern
        ? chooseRubyTruceDuration(state, payload.diplomacy, payload.cognition, {
            prefer: pattern.attackHits >= 4 ? 3 : 2,
            favorLong: pattern.attackHits >= 4,
        })
        : 2;
    const patternBargain = !punitiveStrike &&
        !patternTurn &&
        state.mode !== "chat" &&
        patternBargainCue &&
        pattern &&
        canOpenNegotiation(payload.diplomacy)
        ? proposeRubyDealFromBrain(state, payload.diplomacy, payload.cognition, {
            act: "propose_truce",
            duration: patternBargainDuration,
            line: `You’ve attacked ${pattern.monument} ${pattern.attackHits} times. How about a truce for ${patternBargainDuration} round${patternBargainDuration === 1 ? "" : "s"}?`,
            why: pattern.reason,
            goal: pattern.reason,
            goalTarget: pattern.monument,
        })
        : undefined;
    // This reply and the player's final move both spend the shared clock.
    const canOffer = !chase && (state.playerTurnsLeft ?? Infinity) > 2;
    let offer = !canOffer || punitiveStrike || state.mode === "chat" || pressMove?.action === "move_troops"
        ? undefined
        : patternBargain
            ? patternBargain
            : actAnswered
                ? proposeRubyDealFromBrain(state, payload.diplomacy, payload.cognition, diplomaticAct)
                : brainAnswered
                    // She reasoned this turn but was not asked to negotiate, because she
                    // could not legally open one. Silence is the only honest answer.
                    ? undefined
                    : proposeRubyDeal(state, payload.diplomacy, payload.cognition);
    const brainOffer = actAnswered && offer !== patternBargain ? offer : undefined;
    // A sub-threshold wait used to be the whole turn: she had troops and still
    // stood mute. If she could march and nobody has struck her, she puts two
    // quiet turns on the table. A board with nothing to march keeps the wait.
    if (canOffer && !offer &&
        !punitiveStrike &&
        pressMove?.action !== "move_troops" &&
        state.mode !== "chat" &&
        (decision?.action === "wait")) {
        const legal = decideRubyMove(state, attacksBlocked, payload.cognition, framePressMoveOptions);
        const could = decideRubyMove(state, false, payload.cognition, { retaliate: true });
        // A good march or ranged attack still happens. The truce is only for the turn where the
        // ordinary chooser would stand still even though troops can leave.
        if (legal.action !== "move_troops" && legal.action !== "arrow_attack" && could.action === "move_troops")
            offer = proposeShortTruce(state, payload.diplomacy, payload.cognition);
    }
    if (state.liveContext?.tacticalSearch && deficit >= 0 && offer?.truceTerms &&
        // A voluntary pause must leave time to stage an attack and take the lead
        // through ordinary sites, even if the player guards every stronghold.
        repliesLeft - 1 - offer.truceTerms.duration < (deficit ? 2 + Math.floor(deficit / 2) : 1))
        offer = undefined;
    const modelOffer = Boolean(offer && offer === brainOffer);
    // A proposal is a complete turn action. Ruby may decide how to move and, in a
    // separate call, whether to open negotiations, but the referee commits only
    // one of those choices to the board. Valid terms take the turn; malformed or
    // unavailable terms leave her normal legal move intact.
    //
    // Conjuring that priced is also a complete turn: without this, a failed
    // validate of action "conjure" fell through to decideRubyMove and the
    // response carried both a march and a raise — the map only ran the march.
    //
    // Speech-only wait is not a turn. If she could march or reinforce, the
    // engine move stands in; if she truly cannot (truce lines already set), wait
    // remains. Offer and conjure already change the board or the terms.
    //
    // Fresh betrayal / refused-terms spite outranks offers and empty waits.
    const bridgeClose = chase ? undefined : pickBridgeToClose();
    // Refine the march that actually wins priority. A lower-priority bridge
    // closure or supply response must not disable planning on a pressure turn.
    const ordinary = pressMove?.action === "move_troops" ? pressMove
        : supplyMove || bridgeClose || patternReinforce ? undefined : decision;
    const canPlan = !apiKey && state.mode === "turn" && state.liveContext?.tacticalSearch === true &&
        !attacksBlocked;
    // Compare a voluntary truce or payment demand with the learned board plan before
    // committing either one. A canceled proposal must leave no diplomacy event.
    const alternative = canPlan && decision && (offer?.truceTerms || offer?.tributeTerms) && !modelOffer && !punitiveStrike
        ? planMarch(state, strongholdRoles, predictive.forecast, payload.playerEvents, payload.forecastRecord, decision, rival.id, false, letter, cognition.grievance, cognition)
        : undefined;
    const pressurePlan = alternative?.preferAttack ? alternative : undefined;
    if (pressurePlan)
        offer = undefined;
    else if (canPlan && !modelOffer && offer?.tributeTerms) {
        // A protection demand must name a site the local planner would take.
        // Reprice the deal for that site, or carry out the defensive plan.
        const target = alternative?.order.action === "move_troops" && alternative.order.to;
        if (!target)
            offer = undefined;
        else if (offer.tributeTerms.protectedMonument !== target) {
            const revised = proposeRubyDeal(state, payload.diplomacy, payload.cognition, target);
            offer = revised?.tributeTerms ? revised : undefined;
        }
    }
    const decisive = canPlan && !offer && decision && payload.suddenDeath === true
        ? planMarch(state, strongholdRoles, predictive.forecast, payload.playerEvents, payload.forecastRecord, decision, rival.id, true)
        : undefined;
    const tactics = decisive ?? pressurePlan ?? (canPlan && !offer && !punitiveStrike &&
        (ordinary?.action === "move_troops" || ordinary?.action === "arrow_attack" || (letter && ordinary?.action === "wait"))
        ? planMarch(state, strongholdRoles, predictive.forecast, payload.playerEvents, payload.forecastRecord, ordinary, rival.id, false, letter, cognition.grievance, cognition)
        : undefined);
    const turnDecision = (() => {
        if (state.mode === "chat")
            return decision;
        if (tactics)
            return tactics.order;
        if (punitiveStrike)
            return punitiveStrike;
        if (pressMove?.action === "move_troops")
            return pressMove;
        if (offer)
            return { action: "wait", reason: "I’m using this turn to make an offer." };
        if (supplyMove)
            return supplyMove;
        if (bridgeClose)
            return bridgeClose;
        if (decision?.action === "wait") {
            const fallback = decideRubyMove(state, attacksBlocked, payload.cognition, framePressMoveOptions);
            if (fallback.action === "move_troops")
                return fallback;
            const outpostsWithTroops = (state.monuments ?? []).filter((m) => m.owner === "ruby" && m.kind === "outpost" && m.troops > 0);
            if (fallback.action === "arrow_attack" && outpostsWithTroops.length === 0) {
                const reinforce = decideRubyMove(state, true, payload.cognition);
                if (reinforce.action === "move_troops")
                    return reinforce;
            }
            if (fallback.action === "arrow_attack")
                return fallback;
            const reinforce = decideRubyMove(state, true, payload.cognition);
            if (reinforce.action === "move_troops")
                return reinforce;
        }
        return decision;
    })();
    // Credit the selected action only. Supplies, bridge closures or a reprisal
    // can supersede a valid plan, even when both moves share a destination.
    const usedPlan = Boolean(validatedPlan && turnDecision === validatedPlan);
    const usedPattern = (usedPlan && patternTurn) || Boolean(offer && offer === patternBargain);
    const controller = tactics ? (tactics.adapted ? "predictive" : "native") : usedPattern ? "pattern"
        : (usedPlan && anticipatoryTurn) || (predictedMove && turnDecision === predictedMove) ? "predictive"
            : (usedPlan && brainAnswered) || modelOffer ? "language-model"
                : "native";
    // Spite is spent once she answers on the board. Accept paths already clear it.
    const spiteClearedDiplomacy = refuseStrike?.action === "move_troops" && spiteTarget
        ? (() => {
            const raw = payload.diplomacy;
            if (!raw || typeof raw !== "object")
                return { turn: turnOf(payload), deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };
            const { spiteTarget: _drop, ...rest } = raw;
            return rest;
        })()
        : undefined;
    // Stage 9. The turn path is voiced by the brain itself; the chat path asks the
    // model to say the verdict the engine has already settled.
    let spoken = {};
    // Her allowance of unprompted lines, spent only by turn commentary. Answering
    // something the player said is not commentary and neither is naming terms, so
    // neither is capped here.
    let voice = { allowed: false, budget: readVoiceBudget(priorMind.voice) };
    if (state.mode !== "chat") {
        // Gates 2 and 3: a line that breaks the setting or cites ground that does not
        // exist is dropped. The action it came with is untouched.
        const checked = checkSpokenLine(readRubyBrainPlan(brainPlan).reply, state);
        // She chooses silence by returning no line. Where no model answered at all
        // there is nobody to make that choice, so the engine's own reason stands in
        // under the same cap — otherwise a keyless match is mute for its whole length.
        const peace = ceasefireTurnsRemaining(baseDiplomacy);
        const offered = peace && turnDecision?.action === "wait"
            ? peace === 1 ? "I’m holding position. You can attack again next turn."
                : `I’m holding position. After this round, our truce lasts ${peace - 1} more round${peace === 2 ? "" : "s"}.`
            : tactics ? tactics.order.reason : offer
                ? ""
                : checked.ok
                    ? checked.line
                    : brainAnswered
                        ? ""
                        // The engine's own reasons are written about Ruby. When no model
                        // answered, one stands in as the line the player actually reads, so
                        // it has to name whoever they are fighting — otherwise a Marigold
                        // match announces that Ruby is holding her forces. Every standalone
                        // "Ruby" goes, including mid-sentence ("so Ruby strengthens S7"),
                        // but not "Empress Ruby", which can be part of a monument's name.
                        : inOpponentVoice(turnDecision?.reason || "", rival);
        if (offered) {
            voice = spendVoice(priorMind.voice);
            if (voice.allowed)
                spoken.reply = offered;
        }
    }
    // Stages 3 and 6 committed: what this turn added to her memory, and the goal
    // she carries out of it.
    const turnEvents = offer ? unseenDiplomacy(priorMind, offer.state) : unseen;
    const turnPerception = offer
        ? perceive(state, turnNumber, priorMind, state.message, turnEvents.events)
        : perception;
    const remembered = remember(priorMind, turnPerception, state.monuments ?? []);
    // Deals are settled in the chat request, not on Ruby's next troop turn. Read
    // the resulting record here as well: otherwise the player can seal terms and
    // see Ruby's brief continue to describe the field from before the bargain.
    // This is perception only — the validator has already committed the deal;
    // carrying it into her mind cannot create, amend, or undo any terms.
    const chatUnseen = state.mode === "chat"
        ? unseenDiplomacy(priorMind, diplomacy?.state ?? payload.diplomacy)
        : unseen;
    const finalPerception = state.mode === "chat"
        ? perceive(state, turnNumber, priorMind, state.message, chatUnseen.events)
        : perception;
    const carriedMind = state.mode === "chat" ? {
        ...priorMind,
        budget: spent?.budget,
        ...(diplomacy?.intent.type === "tribute_clarify"
            ? { offerDraft: { turn: turnNumber, text: interpretedMessage } } : {}),
        memory: remember(priorMind, finalPerception, state.monuments ?? []),
        // Mark the chat event as taken in now. The next troop turn must react to
        // it, not rediscover the same sealed terms as though they just happened.
        seenEvents: chatUnseen.seen,
        // No chat reply gets to choose a new strategic aim. This only keeps or
        // retires the existing aim against the now-current board.
        plan: carryPlan(priorMind, finalPerception, state),
    } : {
        // Everything she carries that this turn does not change stays hers. Rebuilding
        // the mind from only the fields below silently dropped the rest of it.
        ...priorMind,
        // L8: the append-only record of what this turn actually did.
        ledger: recordTurn(priorMind.ledger, turnNumber, {
            move: turnDecision,
            ...(punitiveStrike && turnDecision === punitiveStrike
                ? { intent: punitiveStrike === betrayalStrike ? "breach" : "refusal" }
                : tactics && turnDecision === tactics.order ? { intent: tactics.intent, adapted: tactics.adapted } : {}),
            episodes: remembered.episodes.slice(priorMind.memory.episodes.length),
        }),
        memory: remembered,
        // Taken in now, so the next turn does not remember them a second time.
        seenEvents: turnEvents.seen,
        voice: voice.budget,
        player: watched,
        plan: (() => {
            const primaryPlan = readRubyBrainPlan(brainPlan);
            const diplomaticPlan = readRubyDiplomaticAct(diplomaticAct);
            // A deal is a strategic act too. When the primary turn plan omits its
            // aim, carry the model's stated diplomatic aim into the observable mind.
            // carryPlan still grounds any monument against the real board; neither
            // field has authority to mutate state.
            return carryPlan(priorMind, perception, state, primaryPlan.goal
                ? primaryPlan
                : { goal: diplomaticPlan.goal, target: diplomaticPlan.goalTarget });
        })(),
        // What kind of move this was, so a queen who has become predictable widens
        // her own spread on later turns. Pattern catalogue uses are tagged so the
        // fairness gate can count prior uses on that monument.
        recentActions: rememberAction({
            ...priorMind,
            recentActions: pattern && usedPattern
                ? [...(priorMind.recentActions ?? []), patternActionTag(pattern)]
                : priorMind.recentActions,
        }, turnDecision?.action === "close_bridge"
            ? "close_bridge"
            : turnDecision?.action === "move_troops"
                ? `${(state.monuments ?? []).find((monument) => monument.name === turnDecision.to)?.owner === "ruby" ? "reinforce" : "attack"}`
                : "wait"),
    };
    // When she gave her own line with the verdict, the engine has already built the
    // reply around it. Re-voicing here would throw away the reason she gave.
    //
    // Only the chat path re-voices at all now. The turn path used to make a second
    // call whenever the brain returned no line, which meant she could never actually
    // be silent — omitting a reply just bought her a differently worded one.
    const alreadyVoiced = Boolean(readRubyVerdict(verdict)?.reply);
    if (state.mode === "chat" && apiKey && !alreadyVoiced) {
        // An upstream failure must never become the player's reply.
        //
        // This used to return the raw provider body straight through, so an expired
        // key put `{"error":{"message":"Authentication Fails, Your api key ..."}}`
        // on screen where Ruby's line belongs, and the whole negotiation looked
        // broken. Every other call on this path already tolerates failure and lets
        // the engine speak; this one did not. The rule the project states — the game
        // must play with no key at all — has to hold when a key is present and bad,
        // which is the case nobody tests.
        try {
            const { ok, content } = await ask(apiKey, queenBriefing(state, decision, diplomacy && { outcome: diplomacy.outcome, reply: diplomacy.reply }, voiceName), 0.35);
            if (ok)
                spoken = JSON.parse(content);
        }
        catch { /* the engine's own wording stands in */ }
    }
    const stateFrame = safeBuildStateFrame(diplomacy?.state);
    const tension = stateFrame ? computeTension(stateFrame) : undefined;
    return {
        status: 200,
        body: state.mode === "chat"
            ? {
                reply: speakMonumentIds(readSpokenReply(spoken.reply, diplomacy?.reply || "I won’t accept that offer."), state),
                diplomacy: diplomacy?.state,
                cognition: diplomacy?.cognition,
                dealAccepted: diplomacy?.dealAccepted,
                tributeTerms: diplomacy?.tributeTerms,
                truceTerms: diplomacy?.truceTerms,
                surrenderTerms: diplomacy?.surrenderTerms,
                tributeTransfer: diplomacy?.tributeTransfer,
                // The last two of the five clause kinds to reach the wire. The engine
                // has produced these all along and the response never carried them.
                territoryTerms: diplomacy?.territoryTerms,
                territoryTransfer: diplomacy?.territoryTransfer,
                battleOutcome: diplomacy?.battleOutcome,
                sessionOutcome: diplomacy?.sessionOutcome,
                // The player-facing Thoughtfield needs to show how Ruby actually
                // placed a message. This is the engine's validated reading, never a
                // model guess rendered as fact, and it grants the client no authority
                // over the resulting terms.
                intent: diplomacy?.intent.type,
                // The chat path carries the mind too, or the budget it just spent and
                // anything this exchange added to her memory is lost on the next call.
                mind: carriedMind,
                // A bargain is a real event in her world, not text beside the game.
                // Send the exact same player-safe report that a troop turn receives
                // so the Sovereign Brief changes at the moment terms are sealed.
                mindReport: mindReport(carriedMind, finalPerception),
                ...(stateFrame ? { stateFrame } : {}),
                ...(tension ? { tension } : {}),
            }
            : {
                ...turnDecision,
                ...(tactics ? { tactical: true, nextTarget: tactics.nextTarget } : {}),
                anticipation: {
                    forecast: predictive.forecast,
                    changedRanking: tactics ? tactics.adapted : predictive.changedRanking,
                    controller,
                    ...(pattern
                        ? {
                            pattern: {
                                id: pattern.id,
                                monument: pattern.monument,
                                attackHits: pattern.attackHits,
                                reason: pattern.reason,
                            },
                        }
                        : {}),
                    // Whether the executed march is the policy recommendation, not a
                    // claim that the LLM followed it or that a counterfactual came true.
                    matchedRecommendation: tactics ? turnDecision === tactics.order :
                        turnDecision?.action === "move_troops" &&
                            turnDecision.from === predictive.candidates[0]?.from &&
                            turnDecision.to === predictive.candidates[0]?.to &&
                            turnDecision.amount === predictive.candidates[0]?.amount,
                },
                // Absent when she chose to stay quiet, or has nothing left to spend. The
                // map still posts what she DID, so a silent turn is not a blank one.
                // An offer carries its own sentence on offerReply.
                reply: spoken.reply ? speakMonumentIds(spoken.reply, state) : spoken.reply,
                diplomacy: offer?.state ?? spiteClearedDiplomacy,
                offerReply: offer?.reply ? speakMonumentIds(offer.reply, state) : offer?.reply,
                offerWhy: offer?.offerWhy,
                mind: carriedMind,
                mindReport: mindReport(carriedMind, perception),
                ...(stateFrame ? { stateFrame } : {}),
                ...(tension ? { tension } : {}),
                tributeTerms: offer?.tributeTerms,
                truceTerms: offer?.truceTerms,
                surrenderTerms: offer?.surrenderTerms,
                // Her own land demand has to reach the card the same way her others do.
                territoryTerms: offer?.territoryTerms,
                cognition: updatedTurnCognition,
            },
    };
};
//# sourceMappingURL=queen-turn.js.map