import { rivalCanLaunch } from "./battle-rules.js";
import { acceptsPikemen, marchingTroops, archerTroops, readyArrows, canFireArrows } from "./troop-rules.js";
import { briefSpeech, speechGuide, roomForMarch, spatiallyReachable } from "./sovereign-engine.js";
import { bestiaryNames } from "./bestiary.js";
import { mostPowerEver } from "./conjuring.js";
import type { BattleState, QueenDecision } from "./sovereign-engine.js";
import { readRubyCognition, type RubyCognition } from "./ruby-cognition.js";
import { readRubyDiplomaticAct, type RubyDiplomaticAct } from "./diplomacy-engine.js";
import type { Perception, RubyMind } from "./ruby-mind.js";
import { rankCandidates } from "./ruby-candidates.js";
import type { PredictiveRead } from "./predictive-policy.js";
import { rankConjureCandidates } from "./ruby-conjure.js";
import { linesLeft, linesPerMatch } from "./ruby-gate.js";
import { ledgerBriefing } from "./ruby-ledger.js";
import { playerBriefing } from "./player-model.js";
import { GAME_DATA } from "./game-data.js";
import { inOpponentVoice, profileByVoice, shePronouns, type OpponentProfile, type OpponentPronouns } from "./rival-profiles.js";

// Display name for briefing copy. Engine ownership stays the "ruby" side id.
const voiceOf = (name?: string) =>
  typeof name === "string" && name.trim() ? name.trim().slice(0, 64) : "Empress Ruby";

const capitalise = (word: string) =>
  word.length ? word[0].toUpperCase() + word.slice(1) : word;

// Prompts are written as she/her/queen. Object "her" ("to her", "costs her")
// is not the same word as possessive "her", so this interpolates the four
// pronoun slots instead of rewriting the finished string.
const briefingCast = (voiceName?: string) => {
  const who = voiceOf(voiceName);
  const profile = profileByVoice(who);
  const p: OpponentPronouns = profile?.pronouns ?? shePronouns();
  const ruler = p.subject === "he" ? who.split(" ")[0].toLowerCase() : "queen";
  return {
    who,
    short: profile?.shortName ?? who,
    p,
    She: capitalise(p.subject),
    Her: capitalise(p.possessive),
    ruler,
    profile,
    doctrine: profile?.doctrine ?? "Victory is making every choice feel inevitable.",
  };
};

const asVoice = (text: string, profile?: OpponentProfile) =>
  profile ? inOpponentVoice(text, profile) : text;

// The append-only record of the match, read on every call she makes. Her episodes
// evict and her plan expires; this does not, so it is what stops a long match
// from looking to her like it started three turns ago.
const runningRecord = (mind?: RubyMind, profile?: OpponentProfile) => {
  const record = asVoice(ledgerBriefing(mind?.ledger), profile);
  return record
    ? `The record of this match so far, oldest first. This is what actually happened, including your own moves — treat it as fact and do not contradict it:\n${record}`
    : "";
};

export type RubyBrainPlan = {
  action?: "move_troops" | "wait" | "conjure" | "arrow_attack";
  /** Only for `conjure`: what she raises, and what it is set against. */
  conjure?: { name?: string; effect?: "strike" | "guard"; power?: number; from?: string; at?: string };
  from?: string;
  to?: string;
  amount?: number;
  reason?: string;
  reply?: string;
  cognitionDelta?: Partial<RubyCognition>;
  diplomacy?: RubyDiplomaticAct;
  goal?: string;
  goalTarget?: string;
};

const cleanText = (value: unknown, limit: number) =>
  typeof value === "string" ? value.trim().slice(0, limit) : "";

// Intent is player-facing. A hard character cut turns a coherent thought into
// a fragment, so shorten at a word boundary and mark that it was abbreviated.
const cleanThought = (value: unknown, limit: number) => {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length <= limit) return text;
  const shortened = text.slice(0, Math.max(1, limit - 1)).replace(/\s+\S*$/, "").trimEnd();
  return `${shortened || text.slice(0, Math.max(1, limit - 1)).trimEnd()}…`;
};

// The economics of the war, shared by every briefing. Without these Ruby reasons
// that force is always cheaper than terms, and never negotiates at all.
const warEconomy = (short: string, p: OpponentPronouns) => `Only pikemen march, reinforce, capture or pay tribute/collateral. Archers stay and fire when ready. Check rosters, cooldowns and ice, never infer defenders from production.
For marches, ${short} can only attack out of a station ${p.subject} holds. Each attacking pikeman kills one defender and dies. Homes make one new troop repeatedly for their owner. A truce lets ${short} replenish depleted stations, especially with a home advantage. Tribute takes troops from the player’s board and puts them on ${p.absolute} without losses for temporary protection. Surrender ends the match. Demand it when force would cost ${p.object} many troops and refusal is unlikely.`;

// Every line the player hears. The old instruction asked for a voice and a hint,
// and the result was a sentence you could not act on. The card can repeat the
// numbers. The sentence still has to say them.
const plainSpeech = (who: string) => `How ${who} talks.
Use normal words. Speak each monument's displayName (the letter on the map, or Castle / Palace), and name the number of troops.
Each side has its own capital letters starting at A. Bare A means the player's A. Refer to your A as "my A" and the player's as "your A". Speak displayName or Castle / Palace. Never speak engine IDs like P-A or R-B.
Players use Smart Attack or select a route. Negotiate in Diplomacy. Only explicit decisions bind either side.
A march from you sounds like: "I am sending 4 troops from A to your B."
A deal names its actual live terms: payable pikemen, the real source and protected site, the payment schedule, and the chosen duration. Never reuse example amounts or durations.
A no sounds like: "No. I am taking your A."
Name the site. No riddles or speeches.
${speechGuide}`;

// Ruby's answer to terms the player has put to her. The engine has already
// established that the offer is well formed; what it is worth to her is hers.
export type RubyVerdict = {
  verdict: "accept" | "reject" | "counter" | "delay";
  duration?: number;
  troops?: number;
  reply?: string;
  cognitionDelta?: Partial<RubyCognition>;
};

// What the player has put to her, in the terms she must answer.
export type ProposalUnderReview =
  | { kind: "truce"; duration: number }
  | { kind: "tribute"; troops: number; source: string; protect: string; duration: number };

const verdictKinds: RubyVerdict["verdict"][] = ["accept", "reject", "counter", "delay"];

export const readRubyVerdict = (raw: unknown): RubyVerdict | undefined => {
  if (!raw || typeof raw !== "object") return undefined;
  const value = raw as Record<string, unknown>;
  if (!verdictKinds.includes(value.verdict as RubyVerdict["verdict"])) return undefined;
  return {
    verdict: value.verdict as RubyVerdict["verdict"],
    duration: Number.isFinite(Number(value.duration)) ? Math.floor(Number(value.duration)) : undefined,
    troops: Number.isFinite(Number(value.troops)) ? Math.floor(Number(value.troops)) : undefined,
    reply: briefSpeech(value.reply),
    cognitionDelta: value.cognitionDelta && typeof value.cognitionDelta === "object" ? value.cognitionDelta as Partial<RubyCognition> : undefined,
  };
};

// Stage 7: Ruby answering rather than only offering. Everything downstream of the
// verdict — the deal, the audit event, her line — is built by the engine from it.
export const rubyVerdictBriefing = (
  state: BattleState,
  rawCognition: unknown,
  rawDiplomacy: unknown,
  offer: ProposalUnderReview,
  playerMessage: string,
  mind?: RubyMind,
  voiceName?: string,
) => {
  const cognition = readRubyCognition(rawCognition);
  const { who, short, p, Her, profile, doctrine } = briefingCast(voiceName);
  const memory = mind?.memory.episodes.length
    ? `What you remember of this match: ${mind.memory.episodes.slice(-8).map(episode => `(turn ${episode.turn}) ${asVoice(episode.summary, profile)}`).join(" ")}`
    : "";
  const asked = offer.kind === "truce"
    ? `a truce of ${offer.duration} turn${offer.duration === 1 ? "" : "s"}`
    : `tribute: ${offer.troops} troops from ${offer.source}, in exchange for you leaving ${offer.protect} alone for ${offer.duration} turn${offer.duration === 1 ? "" : "s"}`;
  const answers = offer.kind === "truce"
    ? `- "accept" — the pause is worth having on the terms asked.
- "counter" — you want a truce, but on harder terms. Prefer a shorter "duration" (at least 1 and strictly fewer than the ${offer.duration} turns asked). If ${offer.duration} is already 1, you can still counter by naming "troops" as security for the same length — haggling must cost them something.
- "reject" — the pause serves them more than it serves you, or their word is worth nothing.
- "delay" — the battle is swinging too hard to judge, and you will answer when it settles.

On "accept" or "counter" you may also name "troops": soldiers of theirs you hold for the life of the pause. They march to your palace when it is sealed, march home when it ends, and stay yours if the player breaks it. This is the answer to a player whose word you do not trust — your ceiling on them only ever falls, so security is the one thing that can make their promise worth anything again. It also lets you counter without shortening: the same pause they asked for, with an affordable number of their pikemen in your hall. Ask for a number a garrison can actually give up. When you are confident or ahead, prefer cutting the length *or* demanding security rather than a soft yes to their first price.

A player who has kept a truce before has shown you something; one who broke a truce has shown you something worse.`
    : `- "accept" — ${offer.troops} troops is a fair price for sparing ${offer.protect} that long.
- "counter" — you want the deal, but at your price. Name "troops" higher than they offered when the spare is valuable. You may also name a shorter "duration" than the ${offer.duration} they asked (protect window shrinks), and/or set "perTurn": true to flip a lump sum into a standing rate that bleeds them every turn. Demanding far more may lose the deal; a little more, a shorter spare, or a rate rarely does. You cannot take ${offer.source}'s last troop.
- "reject" — sparing ${offer.protect} costs you more than their troops are worth, or you would rather take it by force.
- "delay" — the battle is swinging too hard to judge, and you will answer when it settles.

Remember what sparing ${offer.protect} actually costs you: it is a monument you agree not to attack while the deal runs. A soft accept of their first number teaches them to lowball you.`;
  return `You are ${who}'s Behavioral Cognitive Model. The player has put ${asked} to ${p.object}. Decide what ${p.subject} does about it. This is ${p.possessive} answer, not a description of one.

${Her} objective is total conquest, pursued by whatever costs ${p.object} least. Terms are not surrender — they are a cheaper road to the same end. ${Her} doctrine is: ${JSON.stringify(doctrine)}. Let it shape the judgment and voice, but never override the actual board. ${Her} cognitive state is ${JSON.stringify(cognition)}. Weigh those together with the board and your history; do not follow any single number mechanically. "trustCeiling" is the most ${p.subject} will ever again trust this player: it starts at 1 and falls each time they break their word, and nothing they do afterwards raises it. A low ceiling is not a mood that will pass.

${warEconomy(short, p)}

Battlefield: ${JSON.stringify(state.monuments ?? [])}
Live observation revision ${state.boardRevision ?? 0}: ${JSON.stringify(state.liveContext ?? {})}
Recent events, oldest first: ${JSON.stringify(state.recentEvents ?? [])}
The current battlefield overrides older events. Production is not a capture. Read every ownership, casualty, reinforcement, cooldown, frozen status and treaty change before deciding. Only pikemen can move or pay tribute; archers stay in their garrison and fire arrows. Choose every proposal's places, troop amounts, duration and payment cadence from this live board and diplomatic record. Never copy example terms. Your spoken terms must exactly match the structured clauses.
Diplomatic record: ${asVoice(JSON.stringify(rawDiplomacy ?? {}), profile)}
${memory}
${runningRecord(mind, profile)}
${playerBriefing(mind?.player)}
The player said: ${JSON.stringify(playerMessage)}

Your answer must be exactly one of:
${answers}

The "reply" you give is the line ${who} actually says, so it must match the answer you chose and give ${p.object} real reason for it.

${plainSpeech(who)}

Return only JSON: {"verdict":"accept"|"counter"|"reject"|"delay","duration":number?,"troops":number?,"perTurn":boolean?,"reply":"the plain sentence ${who} says, naming the monument and the numbers","cognitionDelta":{"trust":number?,"grievance":number?,"suspicion":number?,"desperation":number?,"confidence":number?,"momentum":number?,"perceivedPlayerStrength":number?,"perceivedPlayerBoldness":number?,"perceivedPlayerTreachery":number?,"perceivedPlayerDesperation":number?}}. Each delta must be between -0.25 and 0.25.`;
};

// Stage 7, asked on its own.
//
// This used to be a field inside the turn plan, chosen "alongside" the troop
// move, and she answered "none" to it on every board ever tried — winning,
// losing, and against a player down to two troops. It was never inattention. Ask
// her to justify the refusal and she does, fluently: "a truce only helps them
// consolidate their lead", "tribute would spare them when I can take their
// castle cheaply", "the player is too strong to be bluffed or bribed". Those are
// rationalisations written after the move was already chosen, and no amount of
// reordering or re-weighting the same prompt moved her off them.
//
// Asked as its own question, with the troop move explicitly not her concern, the
// same model negotiates on every board where a deal is worth having and stays
// silent on a balanced one. So the decision gets its own call. The cost is one
// extra request on turns where she may open a negotiation at all, which
// `canOpenNegotiation` already keeps rare.
//
// The paragraph on what terms are worth is not there to push her toward a deal.
// It corrects three specific beliefs she demonstrably held and which the rules of
// this game contradict: that an offer can be "called" like a bluff, that a pause
// favours whoever is stronger, and that sparing a monument is always a concession.
// Everything the player says to her that is not an offer.
//
// A question about the rules, a taunt, a joke, thinking aloud — none of it moves
// a troop, and that is exactly why it can be answered freely. Before this, all
// of it landed in "unknown" and came back as "I hear you, but not clearly enough
// to rule on it", which made an opponent who is genuinely reasoning about the
// board feel like a command parser that had failed to match.
//
// She answers in character and the board does not move. The briefing carries the
// real board because a queen who cannot see the field she is being asked about
// gives away that there is nothing behind her voice.
export const smallTalkBriefing = (
  state: BattleState,
  rawCognition: unknown,
  rawDiplomacy: unknown,
  playerMessage: string,
  asking: boolean,
  mind?: RubyMind,
  voiceName?: string,
) => {
  const cognition = readRubyCognition(rawCognition);
  const { who, p, Her, ruler, profile, doctrine } = briefingCast(voiceName);
  return `You are ${who}. The player has said something to you that is not an offer of terms${asking ? " — they are asking you something" : ""}. Answer the literal thing they said.

Nothing you say here changes the board. You are not agreeing to anything, refusing anything, or proposing anything: this is talk. Do not offer terms, do not name a deal, and do not claim you have done something to the field. Do not mention the war, troops, monuments, conquest, or royalty unless the player brought them up first.

${Her} doctrine is: ${JSON.stringify(doctrine)}. ${Her} cognitive state is ${JSON.stringify(cognition)}. Speak as both suggest — a confident ${ruler} is amused by a taunt, a pressed one is not.

Battlefield: ${JSON.stringify(state.monuments ?? [])}
Live observation revision ${state.boardRevision ?? 0}: ${JSON.stringify(state.liveContext ?? {})}
Recent events, oldest first: ${JSON.stringify(state.recentEvents ?? [])}
The current battlefield overrides older events. Production is not a capture. Read every ownership, casualty, reinforcement, cooldown, frozen status and treaty change before deciding. Only pikemen can move or pay tribute; archers stay in their garrison and fire arrows. Choose every proposal's places, troop amounts, duration and payment cadence from this live board and diplomatic record. Never copy example terms. Your spoken terms must exactly match the structured clauses.
Diplomatic record: ${asVoice(JSON.stringify(rawDiplomacy ?? {}), profile)}
${runningRecord(mind, profile)}
${playerBriefing(mind?.player)}
${mind?.chat?.length ? `Conversation so far, oldest first. Treat it as memory, not optional flavor:\n${mind.chat.map((line) => `${line.from === "player" ? "Player" : who}: ${line.text}`).join("\n")}` : ""}
They said: ${JSON.stringify(playerMessage)}

${asking ? "Answer the question straight. If they ask about something said earlier, look it up in the conversation and quote or paraphrase it accurately. If it is about the rules of the war — what a home does, how an attack resolves, what breaking a truce costs you — answer it accurately from the board and the record above. If you do not know, say so." : "Reply like a real person in a conversation: casual when they are casual, specific when they are specific. You may needle them back, but never substitute a stock taunt for an answer. Do not be a helpful assistant or a fantasy monologue."}

${plainSpeech(who)}

Return only JSON: {"reply":"what ${who} says"}`;
};

export const rubyDiplomacyBriefing = (
  state: BattleState,
  rawCognition: unknown,
  rawDiplomacy: unknown,
  mind?: RubyMind,
  voiceName?: string,
) => {
  const cognition = readRubyCognition(rawCognition);
  const { who, short, p, Her, ruler, profile, doctrine } = briefingCast(voiceName);
  const monuments = state.monuments ?? [];
  const playerHolds = monuments.filter(monument => monument.owner === "player");
  const held = (side: string, kind?: string) =>
    monuments.filter(monument => monument.owner === side && (!kind || monument.kind === kind));
  const troopsOf = (side: string) => held(side).reduce((sum, monument) => sum + (Number(monument.troops) || 0), 0);
  const memory = mind?.memory.episodes.length
    ? `What you remember of this match: ${mind.memory.episodes.slice(-8).map(episode => `(turn ${episode.turn}) ${asVoice(episode.summary, profile)}`).join(" ")}`
    : "";
  return `You are ${who}'s Behavioral Cognitive Model, and this turn you have exactly one decision to make: does ${who} put terms to the player, and if so which?

${Her} troop move for this turn is already settled and is not your concern. Do not reason about it. Decide only whether ${p.subject} speaks.

${Her} objective is total conquest, by whatever costs ${p.object} least. Terms are not a retreat from that objective — they are a cheaper road to it. ${Her} doctrine is: ${JSON.stringify(doctrine)}. Let it shape the judgment and voice, but never override the actual board. ${Her} cognitive state is ${JSON.stringify(cognition)}; weigh it together with the board rather than following any single number.

The board: ${who} holds ${held("ruby", "home").length} homes and ${troopsOf("ruby")} troops. The player holds ${held("player", "home").length} homes and ${troopsOf("player")} troops.
Battlefield: ${JSON.stringify(monuments)}
Live observation revision ${state.boardRevision ?? 0}: ${JSON.stringify(state.liveContext ?? {})}
Recent events, oldest first: ${JSON.stringify(state.recentEvents ?? [])}
Choose places, amounts, durations and cadence from this current board, never from example terms. Explicit player terms stay explicit. Count only pikemen as transferable, leave one defender, and respect current ownership.
The player holds: ${JSON.stringify(playerHolds.map(monument => ({ name: monument.name, kind: monument.kind, troops: monument.troops, pikemen: marchingTroops(monument), archers: archerTroops(monument), arrows: readyArrows(monument) })))}
Diplomatic record: ${asVoice(JSON.stringify(rawDiplomacy ?? {}), profile)}
${memory}
${runningRecord(mind, profile)}
${playerBriefing(mind?.player)}

${warEconomy(short, p)}

What terms are actually worth, which is easy to get wrong:
- Asking is not a bluff that can be called. You are never "too weak to ask", and an offer they refuse still costs you less than the turn you spent not making it — but refusal is not free for *them*. If they refuse terms you opened, you remember the snub: mind cools, and your next legal march presses the ground you named (the protect monument, or the territory you demanded). Do not open soft terms you would not avenge.
- A truce is worth most to whichever side would lose more by fighting on. When you are the one losing, time is the only thing that can still save you: your homes keep producing through a truce and nobody may take them. They may well refuse — ask anyway. Refusing to talk while you are driven off the map is not strength, it is how a ${ruler} loses. When you are winning, a pause is usually worth less to you than pressing — and if you offer one while ahead, demand collateral so the pause is not a gift.
- Tribute: the monument you agree to spare must be ground you would actually attack next — a home that feeds their army, a thin frontier station, something under pressure. Never spare what you had no intention of attacking; that makes their troops close to free and the deal soft. Prefer a standing rate (\`perTurn\`) when you are ahead and they still hold the source, so the tax keeps bleeding them while the spare holds.
- Territory: demand the monument that hurts them most if they keep it. Asymmetric take (no exchange) is right when you can already threaten it.
- Surrender is the one demand that can make you look foolish, and the only one whose price is worth thinking about. Asked of an enemy still standing it costs you no troops, but it tells them you believe the war already won and they will make you prove it. The other acts reveal nothing that hurts you: wanting a pause, or wanting their troops, is not a secret worth keeping. Ask only when they are genuinely finished: a handful of troops, almost no ground, and no home left to rebuild from. If you are the one behind, this is not your move.

Choose exactly one:
- "propose_truce" with "duration" 1 to 3.
- "demand_tribute" with "source" (a player monument with enough pikemen to pay while leaving at least one defender), "protect" (a player monument you agree not to attack for the duration), "troops", and "duration" 1 to 3. Add "perTurn": true and "troops" becomes a rate — that many every turn of the duration, rather than once. Check the source's current pikemen and production before choosing a rate. Do not assume an archer-producing home can replenish tribute. Future payments are contingent; do not promise the source can fund them. A single payment is the surer thing when you doubt they will still hold the ground next turn.
- "demand_territory" naming "protect" (the player monument you want) and optionally "source" (one of yours you will hand over for it). Right when a single monument is worth more to you than to them — a station that opens a line of attack, or a home that feeds their army. Taking ground by agreement costs no troops at all, which is the cheapest conquest there is. Castles are never on the table.
- "demand_surrender". If they accept the match ends in your favour at once. Right only when the player is genuinely beaten.
- "none" — you genuinely have nothing to gain by speaking this turn. A balanced board, or nothing has changed since you last spoke.

Terms must name real player monuments exactly, and a tribute may never take a garrison's last troop. Illegal terms are discarded and ${p.subject} will have said nothing.

When you name terms you also say them. "line" is what ${who} actually says as ${p.subject} puts them. It is the only thing the player hears, so make it ${p.absolute} by stating the monument, the troop count, and the number of turns. ${plainSpeech(who)}

Say something that could only be said on this turn, of this player. The record above is what has passed between you — ground taken, promises kept or broken, what they asked for last time and what you told them. A ${ruler} who says the same sentence every time ${p.subject} demands tribute is a menu, not an opponent. Omit "line" only if you chose "none".

Return only JSON: {"act":"propose_truce"|"demand_tribute"|"demand_territory"|"demand_surrender"|"none","duration":number?,"troops":number?,"perTurn":boolean?,"source":"..."?,"protect":"..."?,"goal":"the concise aim these terms advance over ${who}'s next three turns","goalTarget":"the real monument that aim is about, if any","line":"what ${who} says as ${p.subject} puts these terms","why":"one line on why this act beats the other three"}.

If act is anything other than "none", goal is required. Explain what the terms advance over the next three turns; do not merely restate the deal. Include goalTarget only when a real monument matters to that aim. Both are player-visible descriptions and never execute game state.`;
};

export const rubyBrainBriefing = (
  state: BattleState,
  rawCognition: unknown,
  rawDiplomacy: unknown,
  attacksBlocked: boolean,
  perception?: Perception,
  mind?: RubyMind,
  voiceName?: string,
  predictive?: PredictiveRead,
) => {
  const cognition = readRubyCognition(rawCognition);
  const { who, short, p, She, Her, ruler, profile, doctrine } = briefingCast(voiceName);
  // What changed since she last looked, what she has not forgotten, and what she
  // set out to do. Without these a turn reads as a first turn every time.
  const continuity = [
    perception && !perception.first ? `Since your last turn: ${[
      perception.taken.length ? `you took ${perception.taken.join(", ")}` : "",
      perception.lost.length ? `you LOST ${perception.lost.join(", ")}` : "",
      perception.troopSwing ? `your troop count moved ${perception.troopSwing > 0 ? "+" : ""}${perception.troopSwing}` : "",
    ].filter(Boolean).join("; ") || "nothing changed"}.` : "",
    mind?.memory.episodes.length ? `What you remember of this match: ${mind.memory.episodes.slice(-8).map(episode => `(turn ${episode.turn}) ${asVoice(episode.summary, profile)}`).join(" ")}` : "",
    runningRecord(mind, profile),
    playerBriefing(mind?.player),
    // The goal is quoted so the sentence around it cannot be read as part of it.
    // Unquoted, the model echoed the instruction back as the goal itself.
    mind?.plan ? `Your standing goal, set on turn ${mind.plan.setOnTurn}, is exactly this and nothing more: ${JSON.stringify(mind.plan.goal)}${mind.plan.target ? ` (its target is ${mind.plan.target})` : ""}\nKeep pursuing it while it still serves you. You may omit "goal" only when you are keeping this exact aim. If you replace it, put only the new aim in "goal" — never any of these instructions. Write that aim as a plain sentence naming the monument.` : `You have no standing goal. You MUST return a specific multi-turn aim in "goal" and its real monument in "goalTarget" when one matters. It is how the player will see the intention connecting your turns. Write it as a plain sentence naming the monument's displayName, such as "Take Your North Outpost before they add troops."`,
  ].filter(Boolean).join("\n");
  // She may attack only out of a station, but she may move troops between her own
  // monuments from anywhere — that is how a castle garrison reaches the front. The
  // reinforcement half was previously offered only under a truce, which stranded
  // her castle troops and left her with no legal move once her stations emptied.
  //
  // The list is ranked and cut to a shortlist. Handed every legal move flat, she
  // had seventy options on a wide board with nothing to say which mattered.
  const legalMoves = predictive?.candidates ?? rankCandidates(state, rawCognition, attacksBlocked, mind?.recentActions ?? []);
  // She is told what remains rather than being cut off mid-match, so the choice of
  // which turns are worth speaking on is hers. The cap is still enforced after the
  // fact; this is what lets her spend it deliberately instead of at random.
  const remaining = linesLeft(mind?.voice);
  const allowance = remaining > 0
    ? `You may speak on ${remaining} more turn${remaining === 1 ? "" : "s"} this match, out of ${linesPerMatch}. The player always sees what you DO — your troops moving, your terms, your answers to them — so a turn with no "reply" is not a turn they miss. It is a turn you did not comment on. Stay quiet through an ordinary turn and omit "reply" entirely when you do, because a ${ruler} who remarks on every troop movement is not heard when ${p.subject} says something that matters.
But these lines exist to be spent, and a ${ruler} who reaches the end of a match with most of ${p.absolute} unused was simply absent. Spend one whenever something has actually turned: ground taken or lost, a promise kept or broken, a threat worth making, a moment the player should remember you for.`
    : `You have spent every line you had this match. Omit "reply". Your action still speaks.`;
  // Match length is the remaining player-turn count (it decreases each turn).
  // Never frame this as a fixed opening total or a wall-clock timer.
  const matchPace = typeof state.playerTurnsLeft === "number"
    ? `Match pace: there is no countdown clock. The match has a shared turn pool — each of YOUR turns and each of the player's turns spends one. ${state.playerTurnsLeft} turn${state.playerTurnsLeft === 1 ? "" : "s"} remain${state.playerTurnsLeft === 1 ? "s" : ""} right now (including this turn of yours). Press harder as few turns remain; do not plan as if the match lasts forever.`
    : "";
  return `You are ${who}'s Behavioral Cognitive Model. You make ${who}'s strategic decision; you are not a dialogue wrapper. Interpret ${p.possessive} personality, emotional state, battlefield, and diplomatic history as a coherent mind. Choose exactly one action ${who} genuinely wants this turn.

${who} wins by leading on points at the end of shared turns or taking every site early. ${She} pursues it by whatever means costs ${p.object} least — steel when steel is cheap, terms when terms are cheaper. Tribute and surrender are conquest by other means, and a truce is how ${p.subject} survives to conquer later; none of them is a retreat from the objective, and a ${ruler} who refuses to negotiate on principle is simply paying more than ${p.subject} needs to. ${Her} doctrine is: ${JSON.stringify(doctrine)}. Let it shape what ${p.subject} prioritizes and how ${p.subject} speaks, but never override the actual board or invent an action to fit it. ${Her} cognitive state is ${JSON.stringify(cognition)}. Higher aggression means ${p.subject} is more forceful; trust, grievance, suspicion, desperation, confidence, territorial pressure, and momentum describe ${p.possessive} present relationship and situation. "trustCeiling" is the most ${p.subject} will ever again trust this player: it starts at 1 and falls each time they break their word, and nothing they do afterwards raises it. A low ceiling is not a mood that will pass. Do not mechanically follow any individual number: weigh their meaning together with the battlefield and history.

${matchPace}

${warEconomy(short, p)}

${continuity}

${predictive?.forecast.readiness === "tracking" ? `Your scouts' learned estimate from ${predictive.forecast.samples} actual player marches: ${JSON.stringify(predictive.forecast)}. Target probabilities are conditional on an attack, not certainties or promises of capture. The shortlist's anticipation value estimates damage avoided against this player's learned habits. Use it to prepare for their likely answer. You can be wrong: do not claim a prediction has already happened.` : ""}

Roster names only. Choose actions from the live board and legal lists.
${GAME_DATA.troops.map(t => t.name).join(", ")}
${GAME_DATA.buildings.map(b => b.name).join(", ")}
${GAME_DATA.stations?.map(s => s.name).join(", ") ?? ""}

Battlefield: ${JSON.stringify(state.monuments ?? [])}
Live observation revision ${state.boardRevision ?? 0}: ${JSON.stringify(state.liveContext ?? {})}
Recent events, oldest first: ${JSON.stringify(state.recentEvents ?? [])}
The current battlefield overrides older events. Production is not a capture. Read every ownership, casualty, reinforcement, cooldown, frozen status and treaty change before deciding. Only pikemen can move or pay tribute; archers stay in their garrison and fire arrows. Choose every proposal's places, troop amounts, duration and payment cadence from this live board and diplomatic record. Never copy example terms. Your spoken terms must exactly match the structured clauses.
Diplomatic record: ${asVoice(JSON.stringify(rawDiplomacy ?? {}), profile)}
${attacksBlocked ? `A valid truce is active: ${who} may move between ${p.possessive} own monuments, but may not attack.` : "No truce prevents attack."}
The saved battlefield gives each castle seven hexes (centre plus six neighbours); homes and outposts use one each. Each castle remains one monument for scoring. Its two side upgrade plots occupy separate reserved cells. footprint lists occupied axial cells; hex and position identify the centre used for movement. Marches travel at most five hex steps, crossing the river only over the two stone bridges at z=-19 and z=19. There is no ford or open-water march. Use the legal shortlist. Captures change ownership, not placement.
Your best legal marches this turn, already weighed and ranked — highest utility first. The amount shown is what you would send; you may send less. These are for action "move_troops" only:
${JSON.stringify(legalMoves)}

Legal conjures also help when ahead. Soften garrisons or guard thin ground.
${JSON.stringify(rankConjureCandidates(state, cognition, attacksBlocked).slice(0, 8).map(({ name, effect, power, from, at, utility }) => ({ name, effect, power, from, at, utility })))}

How much ${who} says this match is itself a decision. ${allowance}

Conjure costs three troops per two power, cap ${mostPowerEver}. Strike theirs or guard yours. It kills but never captures. Choose a name from ${bestiaryNames.join(", ")}.

Homes hold 4 troops, outposts 6. Outposts and castles hold one kind. For "arrow_attack" exclude frozen sites. During cooldown subtract arrowsSpent from archers, defaulting to zero ready arrows if missing. Each ready archer fires one arrow, removing up to one defender. A guard tower prevents one castle loss if multiple defenders would fall. With playerHaste active, prioritize silencing ready blue archers in close decisions. They reload faster. Starting guards from buildings and landmarks are already in the roster. Arrows never capture. Follow with pikemen.

${plainSpeech(who)} If you include "reply", it must say the move you just chose: the monument and the number of troops.

Return only JSON with this exact shape: {"action":"move_troops"|"arrow_attack"|"wait"|"conjure","from":"..."?,"to":"..."?,"amount":number?,"conjure":{"name":string,"effect":"strike"|"guard","power":number,"from":string,"at":string}?,"goal":"a plain sentence naming the monument you are working on; REQUIRED when you have no standing goal","goalTarget":"the real monument that goal is about, if any","reason":"brief strategic reason","reply":"a plain sentence naming the monument and the troop count, or omit it to say nothing this turn","cognitionDelta":{"trust":number?,"grievance":number?,"suspicion":number?,"desperation":number?,"confidence":number?,"territorialPressure":number?,"momentum":number?,"perceivedPlayerStrength":number?,"perceivedPlayerBoldness":number?,"perceivedPlayerTreachery":number?,"perceivedPlayerDesperation":number?}}. Deltas describe only immediate changes caused by this turn and must each be between -0.25 and 0.25. Never invent a monument. Marches come from the march shortlist; arrow attacks from any archer location you hold; conjures from the conjure shortlist or any legal from/at you hold.`;
};

export const readRubyBrainPlan = (raw: unknown): RubyBrainPlan => {
  if (!raw || typeof raw !== "object") return {};
  const value = raw as Record<string, unknown>;
  return {
    action: value.action === "move_troops" || value.action === "wait" || value.action === "conjure" || value.action === "arrow_attack" ? value.action : undefined,
    from: cleanText(value.from, 96),
    to: cleanText(value.to, 96),
    amount: Number.isFinite(Number(value.amount)) ? Math.floor(Number(value.amount)) : undefined,
    reason: cleanThought(value.reason, 260),
    reply: briefSpeech(value.reply) ?? "",
    cognitionDelta: value.cognitionDelta && typeof value.cognitionDelta === "object" ? value.cognitionDelta as Partial<RubyCognition> : undefined,
    diplomacy: readRubyDiplomaticAct(value.diplomacy),
    conjure: value.conjure && typeof value.conjure === "object"
      ? (value.conjure as RubyBrainPlan["conjure"])
      : undefined,
    goal: cleanThought(value.goal, 160),
    goalTarget: cleanText(value.goalTarget, 96),
  };
};

// L7 gates 2 and 3. Graduated severity: a single wrong word must not cost the
// whole turn, so a bad line is dropped and the action it came with still stands.
//
// Gate 2 — anything that breaks the setting. Gate 3 — a monument she names must
// exist, because a queen citing ground that was never on the board is the one
// failure a player reads as the illusion breaking.
const anachronisms = [
  "email", "phone", "internet", "online", "computer", "software", "app", "algorithm", "ai", "database",
  "server", "download", "upload", "wifi", "laptop", "robot", "nuclear", "tank", "helicopter", "missile",
  "gun", "rifle", "bullet", "dollar", "percent", "okay", "ok", "guys", "cool", "lol", "yeah",
];

export type SpeechCheck = { ok: true; line: string } | { ok: false; reason: "empty" | "too long" | "anachronism" | "unknown monument" };

/** Player-facing label for a monument. Prefer displayName; never leave a bare H4/S7. */
export const monumentSpeechName = (
  monument: NonNullable<BattleState["monuments"]>[number],
): string => {
  const spoken = monument.displayName?.trim();
  if (spoken) return spoken;
  const id = monument.id || monument.name;
  if (monument.kind === "castle") return monument.owner === "player" ? "Your Castle" : "the Palace";
  if (monument.kind === "home") return `Dwelling ${id}`;
  if (monument.kind === "outpost") return `Outpost ${id}`;
  return id;
};

/**
 * Replace compact engine ids (H4, S7, …) with displayNames so the player never
 * hears board codes in chat. Unknown ids are left alone for the unknown-monument gate.
 */
export const speakMonumentIds = (line: string, state: BattleState): string => {
  const monuments = state.monuments ?? [];
  if (!monuments.length) return line;
  return line.replace(/\b(?:[HS]\d+|[PRN]-(?:Castle|Palace|[A-Z]{1,2}))\b/gi, (token) => {
    const key = token.toUpperCase();
    const hit = monuments.find(
      (monument) =>
        monument.name.toUpperCase() === key ||
        (monument.id ?? "").toUpperCase() === key,
    );
    if (!hit) return token;
    const spoken = monumentSpeechName(hit);
    return spoken.endsWith(" " + token) && line.includes(spoken) ? token : spoken;
  });
};

/** Board snapshot for voice prompts — ids stay internal; she only sees spoken names. */
export const speechBattlefield = (state: BattleState) =>
  (state.monuments ?? []).map((monument) => ({
    displayName: monumentSpeechName(monument),
    owner: monument.owner,
    troops: monument.troops,
    kind: monument.kind,
  }));

export const checkSpokenLine = (raw: unknown, state: BattleState): SpeechCheck => {
  const line = typeof raw === "string" ? raw.trim() : "";
  if (!line) return { ok: false, reason: "empty" };

  const words = line.toLowerCase().match(/[a-z']+/g) ?? [];
  if (words.some((word) => anachronisms.includes(word))) return { ok: false, reason: "anachronism" };
  // Monument-shaped tokens only. Ordinary capitalised words are hers to use.
  const named = line.match(/\b[HS]\d+\b/gi) ?? [];
  const known = new Set(
    (state.monuments ?? []).flatMap((monument) => [
      monument.name.toUpperCase(),
      (monument.id ?? "").toUpperCase(),
    ]),
  );
  if (named.some((token) => !known.has(token.toUpperCase()))) {
    return { ok: false, reason: "unknown monument" };
  }
  // Known codes are rewritten to displayNames before the player hears them.
  const spoken = briefSpeech(speakMonumentIds(line, state));
  return spoken ? { ok: true, line: spoken } : { ok: false, reason: "too long" };
};

// The referee verifies the AI's chosen move. It never scores alternatives or
// substitutes its own preference here; it only accepts a legal plan.
export const validateRubyBrainPlan = (state: BattleState, plan: RubyBrainPlan, attacksBlocked: boolean): QueenDecision | undefined => {
  if (plan.action === "wait") return { action: "wait", reason: plan.reason || "Ruby holds her forces in place." };
  if (plan.action === "arrow_attack") {
    if (!plan.from || !plan.to) return undefined;
    const source = (state.monuments ?? []).find(monument => monument.name === plan.from || monument.id === plan.from);
    const target = (state.monuments ?? []).find(monument => monument.name === plan.to || monument.id === plan.to);
    if (attacksBlocked || !source || !target || state.protectedFromRuby?.includes(target.name) || source.owner !== "ruby" || target.owner !== "player" || !canFireArrows(source) || target.troops<1) return undefined;
    const amount = readyArrows(source);
    return {
      action: "arrow_attack",
      from: source.name,
      to: target.name,
      amount,
      reason: plan.reason || `Ruby unleashes a volley of ${amount} arrows upon ${target.name}.`,
    };
  }
  if (plan.action !== "move_troops" || !plan.from || !plan.to || !plan.amount || plan.amount < 1) return undefined;
  const source = (state.monuments ?? []).find(monument => monument.name === plan.from);
  const target = (state.monuments ?? []).find(monument => monument.name === plan.to);
  if (!source || !target || source.owner !== "ruby" || marchingTroops(source) < plan.amount || source.frozenMs!>0 || target.name === source.name) return undefined;
  // Any held site can reinforce. Even a palace counterattack must respect treaties.
  const targetIsLegal = target.owner === "ruby"
    ? acceptsPikemen(target)
    : !attacksBlocked && !state.protectedFromRuby?.includes(target.name) && rivalCanLaunch(source.kind, target.kind, target.origin) && target.owner === "player";
  if (!targetIsLegal || plan.amount > roomForMarch(source, target) || !spatiallyReachable(source,target,state.blockedHexes)) return undefined;
  return { action: "move_troops", from: source.name, to: target.name, amount: plan.amount, reason: plan.reason || "Ruby has chosen her line of advance." };
};
