const clamp = (value) => Math.max(-1, Math.min(1, value));
export const initialRubyCognition = () => ({ aggression: .97, caution: .42, honor: .66, pride: .72, opportunism: .61, vindictiveness: .64, trust: 0, grievance: 0, suspicion: 0, desperation: 0, confidence: 0, territorialPressure: 0, momentum: 0, perceivedPlayerStrength: 0, perceivedPlayerBoldness: 0, perceivedPlayerTreachery: 0, perceivedPlayerDesperation: 0, trustCeiling: 1, sealedWord: 0 });
const fixedTraits = ['aggression', 'caution', 'honor', 'pride', 'opportunism', 'vindictiveness'];
// The highest trust she will ever again extend. `trust` itself still recovers —
// a truce kept is worth something — but it can never climb back past what a
// betrayal took off the top. That is the difference between breaking your word
// being expensive and it being permanent.
//
// Enforced on every read rather than at the point of change, because cognition
// round-trips through both the network and localStorage: a payload claiming full
// trust under a floored ceiling is corrected before anything reads it.
const underCeiling = (state) => {
    const ceiling = clamp(state.trustCeiling);
    return { ...state, sealedWord: state.sealedWord === 1 || state.sealedWord === -1 ? state.sealedWord : 0, trustCeiling: ceiling, trust: Math.min(clamp(state.trust), ceiling) };
};
export const readRubyCognition = (raw) => underCeiling({ ...initialRubyCognition(), ...(raw && typeof raw === 'object' ? raw : {}) });
// Ruby's model may describe how an event changed her internal state, but it may
// not rewrite her archetype or swing a feeling from one extreme to the other in
// one sentence. This is a state-integrity boundary, not a decision formula.
//
// The ceiling sits with the fixed traits here for the same reason it is monotone
// at all: a queen who could talk herself back into trusting a traitor has not
// really remembered the betrayal. Only `applyRubyEvent` moves it, and only down.
const mutableKeys = Object.keys(initialRubyCognition()).filter(key => !fixedTraits.includes(key) && key !== 'trustCeiling' && key !== 'sealedWord');
export const applyRubyCognitionDelta = (raw, delta) => {
    const state = readRubyCognition(raw);
    if (!delta || typeof delta !== 'object')
        return state;
    const input = delta;
    const next = { ...state };
    for (const key of mutableKeys) {
        const change = Number(input[key]);
        if (Number.isFinite(change))
            next[key] = clamp(state[key] + Math.max(-.25, Math.min(.25, change)));
    }
    return underCeiling(next);
};
// The same pull, taken straight from a battlefield. Every turn passes through
// here before Ruby's own reading is applied on top, so she cannot narrate herself
// into confidence while she is being driven off the map.
export const groundRubyCognition = (raw, monuments) => {
    const held = (owner) => (monuments ?? []).filter(monument => monument.owner === owner);
    const troops = (owner) => held(owner).reduce((sum, monument) => sum + (Number(monument.troops) || 0), 0);
    return updateRubyBattleAssessment(raw, troops('ruby'), troops('player'), held('ruby').length, held('player').length);
};
export const applyRubyEvent = (raw, event) => {
    const state = readRubyCognition(raw), next = { ...state };
    if (event === 'truce_honored') {
        next.trust += .12 * state.honor;
        next.grievance -= .08;
        next.suspicion -= .06;
    }
    if (event === 'truce_broken') {
        next.trust -= .5 * state.honor;
        next.grievance += .6 * state.vindictiveness;
        next.suspicion += .35;
        next.perceivedPlayerTreachery += .7;
        next.perceivedPlayerBoldness += .15;
        // The one place the ceiling moves, and it only ever falls. A queen who holds
        // her word dearly loses more of it, because to her the breach means more.
        next.trustCeiling = Math.min(state.trustCeiling, state.trustCeiling - (.25 + .25 * state.honor));
    }
    if (event === 'player_attack') {
        next.grievance += .12;
        next.perceivedPlayerBoldness += .1;
    }
    if (event === 'ruby_capture') {
        next.confidence += .16;
        next.momentum += .18;
        next.desperation -= .12;
    }
    if (event === 'ruby_loss') {
        next.desperation += .18;
        next.territorialPressure += .2;
        next.momentum -= .2;
        next.confidence -= .15;
    }
    if (event === 'player_peace_offer') {
        next.perceivedPlayerDesperation += .08;
        next.suspicion += .03;
    }
    if (event === 'player_hostile_demand') {
        next.grievance += .12;
        next.perceivedPlayerBoldness += .08;
    }
    if (event === 'pledge_honored') {
        next.trust += .06 * state.honor;
        next.grievance -= .03;
        next.suspicion -= .03;
    }
    if (event === 'pledge_broken') {
        next.trust -= .22 * state.honor;
        next.grievance += .3 * state.vindictiveness;
        next.suspicion += .18;
        next.perceivedPlayerTreachery += .32;
        next.perceivedPlayerBoldness += .08;
        next.trustCeiling = Math.min(state.trustCeiling, state.trustCeiling - (.12 + .12 * state.honor));
    }
    if (event === 'rumor_true') {
        next.trust += .04 * state.honor;
        next.suspicion -= .03;
    }
    if (event === 'rumor_lie') {
        next.trust -= .14 * state.honor;
        next.suspicion += .12;
        next.perceivedPlayerTreachery += .14;
        next.trustCeiling = Math.min(state.trustCeiling, state.trustCeiling - (.06 + .06 * state.honor));
    }
    if (event === 'player_threatened') {
        next.grievance += .09;
        next.suspicion += .06;
        next.perceivedPlayerBoldness += .12;
    }
    // Refusing her opened terms is not free. Softer than a broken truce — they
    // never sealed anything — but she remembers the snub and presses harder.
    if (event === 'player_refused_terms') {
        next.grievance += .22 * state.vindictiveness;
        next.suspicion += .18;
        next.perceivedPlayerBoldness += .2;
        next.trust -= .08 * state.honor;
    }
    for (const key of Object.keys(next))
        if (typeof next[key] === 'number' && !fixedTraits.includes(key))
            next[key] = clamp(next[key]);
    return underCeiling(next);
};
// Her reading of the *player*, pulled toward what they have actually done.
//
// `updateRubyBattleAssessment` below grounds what she thinks of the board.
// Nothing grounded what she thought of the person: boldness, treachery and their
// desperation moved only on discrete events and on whatever her model asserted,
// so they drifted on impression. This applies the same gentle pull, from the
// observed record in `player-model.ts`.
//
// Same discipline as the board grounding: her judgement stays authoritative and
// this only leans on it, so she cannot decide a relentless attacker is timid and
// have nothing contradict her.
export const groundPlayerReading = (raw, reading, enough) => {
    const state = readRubyCognition(raw);
    // Too short a record says nothing, and a confident reading off two turns is
    // worse than none.
    if (reading.observed < enough)
        return state;
    return { ...state,
        perceivedPlayerBoldness: towards(state.perceivedPlayerBoldness, clamp(reading.pressure)),
        // Striking the moment a truce lapses is not treachery — it is legal — but it
        // is the same thing treachery tells her: their word buys her less than it
        // looks like it does.
        perceivedPlayerTreachery: towards(state.perceivedPlayerTreachery, clamp(state.perceivedPlayerTreachery + reading.opportunism * .5)),
    };
};
// Ruby's own reading of the battle is the authority. This is the pull of plain
// fact underneath it: it moves her slowly toward what the board actually says, so
// a queen whose model has gone quiet still notices she is being wiped out, without
// overwriting a judgement she has just made.
//
// The targets are unchanged from the original assessment formula; only the rate
// is. At the old rate an AI-set value lost roughly a third of itself to arithmetic
// on every player message and washed out within three exchanges.
const battlefieldDrift = .1;
const towards = (current, target) => clamp(current * (1 - battlefieldDrift) + target * battlefieldDrift);
export const updateRubyBattleAssessment = (raw, rubyTroops, playerTroops, rubyTerritory, playerTerritory) => {
    const state = readRubyCognition(raw), balance = clamp((rubyTroops - playerTroops) / 20), territory = clamp((playerTerritory - rubyTerritory) / 8);
    return { ...state,
        confidence: towards(state.confidence, balance),
        desperation: towards(state.desperation, clamp(territory * .571 - balance * .857)),
        territorialPressure: towards(state.territorialPressure, territory),
        perceivedPlayerStrength: towards(state.perceivedPlayerStrength, -balance),
    };
};
//# sourceMappingURL=ruby-cognition.js.map