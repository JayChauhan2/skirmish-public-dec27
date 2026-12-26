// L1: reading what the player meant, and knowing when she does not know.
//
// The deterministic parser in `diplomacy-engine.ts` is exact when it matches, so
// the model is only asked about what that parser could not place. But it was
// asked for a category and nothing else, so it always produced one — a shrug, a
// half-thought or a joke came back as a definite truce or a definite tribute,
// and `rememberReading` then cached that guess so the same misreading was reused
// for free for the rest of the process.
//
// Guessing is worse than asking here. A misread message becomes terms on the
// table that the player never offered, and the wrong deal is harder to undo than
// one more question. So the model reports how sure it is, and below the floor
// Ruby asks rather than acts — and nothing is cached, because a guess is not a
// reading worth keeping.

// The catalog is the actual boundary of what the player can say and have happen.
// It has to name everything the engine can do and nothing it cannot: when it
// listed fewer kinds than the game supported, those features were unreachable
// unless the player hit the deterministic parser's exact phrasing, and the
// classifier was under orders to call them impossible.
//
// The last two are not deals and never touch the board. They exist so that
// talking to Ruby about anything else — a question, a taunt, a joke — has a
// lawful home instead of falling into "unknown" and being met with a shrug.
export type IntentKind =
  | "tribute"
  | "truce"
  | "surrender"
  | "accept"
  | "withdraw"
  | "territory"
  | "pledge"
  | "question"
  | "banter"
  | "conjure"
  | "unknown";

export type IntentReading = {
  kind: IntentKind;
  /** 0..1, the model's own report of how sure it is. */
  confidence: number;
  troops?: number;
  source?: string;
  protectedMonument?: string;
  duration?: number;
  /** Territory: the player's ground they are giving, and the ground they want. */
  offered?: string;
  requested?: string;
  /** Pledge: the monument of hers the player swears to leave alone. */
  promised?: string;
  /** Tribute paid every turn of `duration` rather than once. */
  perTurn?: boolean;
  /**
   * Conjuring: what the player wants raised, and whether it defends.
   *
   * `source` is the ground that pays for it and `requested` is what it is set
   * against, reusing the fields the other kinds already use rather than adding
   * two more that mean the same thing.
   */
  raised?: string;
  guards?: boolean;
};

const kinds: IntentKind[] = ["tribute", "truce", "surrender", "accept", "withdraw", "territory", "pledge", "question", "banter", "conjure", "unknown"];

/**
 * Kinds that change nothing on the board.
 *
 * They are answered in her voice and cost the player nothing, which is what
 * lets the vocabulary feel open: you can say anything, something sensible comes
 * back, and the game state stays exactly where it was.
 */
export const isSmallTalk = (kind: IntentKind) => kind === "question" || kind === "banter";

/**
 * Below this she asks instead of acting.
 *
 * Self-reported confidence is coarse and not well calibrated, so this is not a
 * probability — it is a line between "sure enough to put terms on the table" and
 * "sure enough only to ask". It sits high because the cost is asymmetric: a
 * needless question costs a turn of chat, a wrong reading costs a deal the player
 * never agreed to.
 */
export const confidenceFloor = 0.6;

export const readIntentReading = (raw: unknown): IntentReading => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const kind = kinds.includes(value.kind as IntentKind) ? (value.kind as IntentKind) : "unknown";
  const reported = Number(value.confidence);
  // An absent or unreadable confidence is treated as no confidence rather than
  // full confidence: a model that did not answer the question has not earned a
  // binding reading.
  const confidence = Number.isFinite(reported) ? Math.max(0, Math.min(1, reported)) : 0;
  const whole = (input: unknown) => (Number.isFinite(Number(input)) ? Math.floor(Number(input)) : undefined);
  const text = (input: unknown) => (typeof input === "string" && input.trim() ? input.trim().slice(0, 96) : undefined);
  return {
    kind,
    confidence,
    troops: whole(value.troops),
    source: text(value.source),
    protectedMonument: text(value.protectedMonument),
    duration: whole(value.duration),
    offered: text(value.offered),
    requested: text(value.requested),
    promised: text(value.promised),
    ...(value.perTurn === true ? { perTurn: true } : {}),
    raised: text(value.raised),
    ...(value.guards === true ? { guards: true } : {}),
  };
};

/**
 * Whether the reading carries enough to become terms.
 *
 * Confidence says the model knew what the player meant; this says the message
 * actually named the parts a deal needs. They come apart: "give me S7" is an
 * unmistakable request for ground and still cannot be sealed, because nothing
 * was offered for it. Acting on it anyway rewrote the message into a form the
 * engine could not parse, and the player got "speak plainly" — a refusal that
 * named nothing. Sent back as a question instead, it names exactly what is
 * missing.
 */
/**
 * Bribe-for-peace often comes back labeled "tribute" because troops move.
 * Without a site to spare, and with truce/bribe wording, that is a collateral
 * truce — rewrite before well-formedness so she does not ask for a spare site.
 */
export const normalizeIntentReading = (
  reading: IntentReading,
  message: string,
): IntentReading => {
  if (
    reading.kind === "tribute" &&
    reading.troops &&
    reading.source &&
    !reading.protectedMonument &&
    /\b(?:truce|peace|cease[ -]?fire|ceasefire|collateral|bribe|hostage|surety)\b/i.test(
      message,
    )
  ) {
    return { ...reading, kind: "truce" };
  }
  return reading;
};

export const wellFormed = (reading: IntentReading) => {
  if (reading.kind === "tribute")
    return !!(reading.troops && reading.source && reading.protectedMonument);
  if (reading.kind === "territory")
    return !!(reading.offered && (reading.requested || reading.protectedMonument));
  if (reading.kind === "pledge") return !!reading.promised;
  // A conjuring needs all three or it cannot be priced: what is raised, the
  // ground that pays, and what it is set against. Missing any of them, the
  // player is asked for it by name rather than given a creature they did not
  // describe from ground they did not choose.
  if (reading.kind === "conjure")
    return !!(reading.raised && reading.source && reading.requested);
  return true;
};

/**
 * Whether this reading may be acted on and cached.
 *
 * Small talk is excluded on purpose: it is answered rather than acted on, and
 * caching a canonical rewrite of a joke would make the joke a deal next time.
 */
export const actOnIntent = (reading: IntentReading) =>
  reading.kind !== "unknown" &&
  !isSmallTalk(reading.kind) &&
  wellFormed(reading) &&
  reading.confidence >= confidenceFloor;

export const intentBriefing = (monuments: string, message: string) =>
  `You are Queen Ruby interpreting a player's message. Return only JSON: {kind: tribute|truce|surrender|accept|withdraw|territory|pledge|question|banter|conjure|unknown, confidence: 0 to 1, troops?, source?, protectedMonument?, duration?, offered?, requested?, promised?, perTurn?, raised?, guards?}. Use only exact monument names.
"tribute" is any offer where troops change hands to buy protection for one named monument (spare/protect X). A duration attached to such an offer is how long that protection lasts. Set "perTurn" when the troops are a rate rather than a sum — "two a turn" is a rate, "two for two turns" is a sum with a term.
"truce" is a blanket pause in the fighting. It may include troops offered as collateral or a bribe for peace ("I offer 2 troops from H1 for a truce") with no single monument to spare — that is still "truce", not "tribute". A bare pause with no troops is also "truce".
"territory" is ground changing hands: "offered" is the player's monument they will give, "requested" is the monument of mine they want. Either may stand alone — they may ask for ground, or give ground for protection of one of their own. Castles are never traded.
"pledge" is the player swearing to leave one of MY monuments alone: "promised" is that monument. Swearing off their own ground is not a pledge and means nothing.
Return surrender only for an explicit unconditional surrender or yielding of the battle.

"conjure" is the player raising a creature or an engine onto the field — a golem, a swarm, a siege ram, anything at all. It does not have to use the word "raise": burying a monument under something, calling a beast down on it, or setting a guardian over their own ground are all conjurings. "raised" is what they called the thing, in their own words. "source" is the monument of THEIRS that pays for it. "requested" is what it is set on. Set "guards" true when it defends their own ground rather than striking hers. Troops are spent from "source", so it must be ground the player holds.

"question" is them asking about the rules, the board, or what something does. "banter" is anything else said to me that is not an offer at all — a taunt, a joke, small talk, thinking aloud. Both are answered and neither moves a single troop, so they cost the player nothing and you should use them freely rather than forcing a message into a deal it was not. A message that is only half an offer is "unknown", not "banter": banter is for what was never an offer.

"confidence" is how sure you are that this is what they meant, and it is the most important field. Terms get put on the table from your answer, so a confident guess at a message that was vague costs the player a deal they never offered. Be sure only when the message is actually clear:
- 0.9 and above: they said it plainly. "truce for 3 turns", "I surrender".
- 0.7: the wording is loose but the intent is not in doubt.
- 0.4 and below: they gestured at terms without naming them, or named terms you cannot represent. Say so rather than picking the nearest category. There is no cost to admitting this.
A joke or a question is not low confidence — it is confidently "banter" or "question". Reserve the low end for messages that were reaching for a deal and did not arrive at one.

Monuments: ${monuments}. Message: ${message}`;

/**
 * What she says when she half-followed them. Naming the guess is what makes this
 * useful — "speak plainly" alone tells the player nothing about where the
 * misunderstanding is.
 */
export const clarifyIntent = (reading: IntentReading): string => {
  if (reading.kind === "truce")
    return "A pause in the fighting — is that what you are asking for? Say it plainly and name the turns.";
  if (reading.kind === "tribute")
    return "Tribute buys protection of one site: name the troops, the source, what I spare, and for how many turns. A bribe for a blanket truce is different — say collateral for a truce and name the source.";
  if (reading.kind === "banter" || reading.kind === "question")
    return "Say what you want in plain terms if you want a ruling from me.";
  if (reading.kind === "surrender")
    return "If you mean to yield the field, say so outright. I will not take a hint for a surrender.";
  if (reading.kind === "accept" || reading.kind === "withdraw")
    return "Speak to the terms in front of you directly — accept them or withdraw them.";
  if (reading.kind === "territory")
    return reading.requested && !reading.offered
      ? `You want ${reading.requested}. Name what you give me for it — I do not hand over ground for the asking.`
      : "You are talking about ground. Name the monument you want and the one you will give for it.";
  if (reading.kind === "pledge")
    return "If you mean to swear off one of mine, name which. A promise about your own ground costs you nothing.";
  if (reading.kind === "conjure")
    return reading.raised
      ? `You want to raise ${reading.raised}. Name the ground of yours that pays for it, and what it is set against.`
      : "You mean to raise something. Name what, where it is raised from, and what it is set upon.";
  return "I hear you, but not clearly enough to rule on it. Say what you want in plain terms — a truce, a bribe of troops for peace, tribute to spare one site, a threat, or a pledge.";
};
