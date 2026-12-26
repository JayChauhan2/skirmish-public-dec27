// L0. The cheap checks that run before anything expensive. A chat message costs
// two upstream calls — interpretation and verdict — so junk that reaches them is
// paid for twice. Everything here is pure, synchronous and deterministic.
//
// Nothing here decides what Ruby thinks. It decides only whether a message is
// worth her attention at all.

export type GateVerdict =
  | { status: "pass"; normalized: string }
  | { status: "reject"; normalized: string; reason: "empty" | "too long" | "gibberish" | "too many" };

// The rate limit. The reference design uses a wall-clock token bucket, which
// would make a replayed battle diverge from the one it replays — the same input
// log would spend different budget depending on how fast it was fed. This game
// is turn-based, so the budget is per turn: deterministic, and a better fit than
// seconds for a game where nothing happens between turns anyway.
export type ChatBudget = { turn: number; used: number };
/**
 * How many messages a player may send in one turn.
 *
 * Exported because it is half of the worst-case cost of a turn, and
 * `tests/spend-budget.test.ts` holds that ceiling. A test that wrote the number
 * down itself would not notice this one changing, which is the only way the
 * ceiling ever actually moves.
 */
export const messagesPerTurn = 5;

export const readChatBudget = (raw: unknown): ChatBudget => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<ChatBudget>;
  return { turn: Math.max(1, Math.floor(Number(value.turn) || 1)), used: Math.max(0, Math.floor(Number(value.used) || 0)) };
};

// A new turn is a fresh allowance. Within one turn the count only rises.
export const spendChatBudget = (raw: unknown, turn: number): { allowed: boolean; budget: ChatBudget } => {
  const budget = readChatBudget(raw);
  const used = budget.turn === turn ? budget.used : 0;
  return used >= messagesPerTurn
    ? { allowed: false, budget: { turn, used } }
    : { allowed: true, budget: { turn, used: used + 1 } };
};

// The other direction. She used to comment on every single turn, and a queen who
// narrates each troop movement reads as chatter rather than as a sovereign — the
// lines stop landing because there is no turn on which one is unexpected.
//
// This caps only her unprompted turn commentary. Answering something the player
// actually said is not commentary, and neither is naming terms, so neither spends
// from here; the per-turn chat budget above is what limits the player's side.
//
// A count of lines spent, not a rate: the same reason the chat budget is per turn
// rather than per second, which is that a wall clock anywhere on this path would
// make a replayed battle diverge from the one it replays.
export type VoiceBudget = { spent: number };
// One line a turn across a 25-turn match. The old cap of 8 went quiet
// halfway through, which read as her ignoring the player.
export const linesPerMatch = 25;

export const readVoiceBudget = (raw: unknown): VoiceBudget => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<VoiceBudget>;
  return { spent: Math.max(0, Math.floor(Number(value.spent) || 0)) };
};

export const spendVoice = (raw: unknown): { allowed: boolean; budget: VoiceBudget } => {
  const budget = readVoiceBudget(raw);
  return budget.spent >= linesPerMatch
    ? { allowed: false, budget }
    : { allowed: true, budget: { spent: budget.spent + 1 } };
};

export const linesLeft = (raw: unknown) => Math.max(0, linesPerMatch - readVoiceBudget(raw).spent);

// Must be identical everywhere, or the cache and the reader disagree about what
// counts as the same message.
export const normalizeMessage = (raw: unknown) =>
  String(raw ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}\s']/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const maxLength = 280;

// Words a player actually uses at this table, plus ordinary English glue. Kept
// small on purpose: the test below is "does this look like speech at all", not
// "is every word known".
const known = new Set([
  "i", "you", "we", "me", "my", "your", "it", "is", "are", "am", "be", "will", "would", "can", "do", "does", "did",
  "a", "an", "the", "and", "or", "but", "if", "for", "from", "to", "of", "in", "on", "at", "with", "no", "not", "yes",
  "give", "take", "want", "need", "have", "has", "let", "make", "keep", "send", "move", "hold", "stop", "leave",
  "truce", "peace", "ceasefire", "tribute", "troops", "troop", "surrender", "deal", "terms", "offer", "accept",
  "reject", "refuse", "agree", "agreed", "spare", "protect", "protection", "attack", "defend", "castle", "home",
  "station", "outpost", "turn", "turns", "round", "rounds", "ruby", "empress", "queen", "kingdom", "war", "battle",
  "please", "now", "then", "why", "what", "how", "when", "who", "where", "more", "less", "back", "again", "never",
]);

// Whether a token is shaped like a word of any language, rather than a fistful
// of keys. English almost never runs five consonants together and never repeats
// a letter three times, and a word with no vowel at all is not being spoken.
const plausibleWord = (token: string) =>
  /^[a-z']{1,15}$/.test(token) &&
  /[aeiouy]/.test(token) &&
  !/[bcdfghjklmnpqrstvwxz]{5,}/.test(token) &&
  !/(.)\1\1/.test(token);

// This gate exists to keep junk out of a paid model call, and nothing more. It
// used to decide that with the dictionary below alone, at a 30% hit rate — which
// made a hundred game words the price of being heard at all. "Hand over that
// outpost" scored 0.25 and was answered with "Speak plainly, or do not speak.";
// so was "lets work something out". Both are plain English and both are exactly
// the kind of thing the classifier downstream now understands.
//
// So the dictionary stays as a fast yes, and anything that simply looks like
// language is let through to be read. What is still turned away is what was
// always meant to be: keyboard mash, which does not survive `plausibleWord`.
export const looksLikeSpeech = (normalized: string) => {
  const tokens = normalized.split(" ").filter(Boolean);
  if (!tokens.length) return false;
  // A single word is too little evidence to judge, so let it through and let the
  // reader decide it is unknown.
  if (tokens.length < 3) return true;
  const scored = tokens.filter((token) => known.has(token) || /^\d+$/.test(token) || /^[hs]\d+$/.test(token));
  if (scored.length / tokens.length >= 0.3) return true;
  const wordLike = tokens.filter(plausibleWord).length;
  return wordLike / tokens.length >= 0.7;
};

// `recognised` is whether the deterministic reader already found an intent. If it
// did, the message is speech whatever it looks like — that reader is exact when
// it matches, and it knows monument names this list does not.
export const gateMessage = (raw: unknown, recognised = false): GateVerdict => {
  const normalized = normalizeMessage(raw);
  if (!normalized) return { status: "reject", normalized, reason: "empty" };
  if (normalized.length > maxLength) return { status: "reject", normalized, reason: "too long" };
  if (!recognised && !looksLikeSpeech(normalized)) return { status: "reject", normalized, reason: "gibberish" };
  return { status: "pass", normalized };
};

// A rejection is never a UI error. Ruby says something in character and the turn
// carries on as though the player had said nothing worth answering.
export const deflection = (reason: Extract<GateVerdict, { status: "reject" }>["reason"]) =>
  reason === "too long" ? "Say it shorter. I have a war to run."
  : reason === "too many" ? "You have said enough this turn. Move, and we will speak again."
  : "Speak plainly, or do not speak.";

// L0 cache. Players repeat themselves constantly, and a repeat of an already
// resolved phrasing should never pay for interpretation again.
const cacheLimit = 64;
const readings = new Map<string, string>();

export const cachedReading = (normalized: string) => {
  const hit = readings.get(normalized);
  if (hit === undefined) return undefined;
  // Refresh recency: delete and reinsert moves it to the end of the Map order.
  readings.delete(normalized);
  readings.set(normalized, hit);
  return hit;
};

export const rememberReading = (normalized: string, interpreted: string) => {
  readings.delete(normalized);
  readings.set(normalized, interpreted);
  if (readings.size > cacheLimit) readings.delete(readings.keys().next().value as string);
};

export const forgetReadings = () => readings.clear();
