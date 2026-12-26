import { initialRubyCognition, readRubyCognition, type RubyCognition } from "./ruby-cognition.js";
import { readMind, type MindEpisode } from "./ruby-mind.js";
import { readPlayerModel, type PlayerTurn } from "./player-model.js";

// What Ruby carries out of one match and into the next.
//
// A battle is self-contained and most of her state belongs to it: the board, the
// ledger, her standing goal, and every reading taken off a field that no longer
// exists. What she knows about *you* does not belong to it. A player who broke a
// truce last match should meet a colder queen this match, and that is the whole
// of the intent here — she remembers the person across from her, not the last
// battle's board.
//
// So: her reading of the player, the record of deals kept and broken, and a few
// episodes worth carrying. Confidence, desperation, territorial pressure and
// momentum are all descriptions of a position, and there is no position yet, so
// they start where they always did.
//
// This lives under its own storage key. A mid-match refresh and a new match have
// to restore different things — the battlefield is not persisted, so anything
// that restored a match in progress would drop last match's deals onto a fresh
// board, which is the bug the unconditional clear was there to avoid.

export type Rivalry = {
  trust: number;
  grievance: number;
  perceivedPlayerTreachery: number;
  trustCeiling: number;
  playerHonoredDeals: number;
  playerBrokeDeals: number;
  episodes: MindEpisode[];
  // How they play, not just what they did. Style is the most durable thing about
  // an opponent — a player who ambushed her the moment a truce lapsed last match
  // is the same player this match, and she should not have to relearn it from
  // scratch every time.
  playedTurns: PlayerTurn[];
};

// Enough for her to have a history with you, few enough that a long feud does not
// crowd out the match actually being played.
const carriedEpisodes = 6;
const carriedTurns = 6;

// A monument changing hands is a fact about a board that no longer exists. A
// broken promise is a fact about a person, and it is still true next match.
const salience = (episode: MindEpisode) => (episode.kind === "betrayal" ? 0 : episode.kind === "deal" ? 1 : 2);

// Marked so she cannot mistake a grudge for something that happened this match —
// the turn numbers on a carried episode belong to a match that is over.
const lastMatch = "Last match: ";
const fromLastMatch = (episode: MindEpisode): MindEpisode =>
  episode.summary.startsWith(lastMatch)
    ? episode
    : { ...episode, summary: `${lastMatch}${episode.summary}`.slice(0, 140) };

export const emptyRivalry = (base: RubyCognition = initialRubyCognition()): Rivalry => ({
  trust: base.trust,
  grievance: base.grievance,
  perceivedPlayerTreachery: base.perceivedPlayerTreachery,
  trustCeiling: base.trustCeiling,
  playerHonoredDeals: 0,
  playerBrokeDeals: 0,
  episodes: [],
  playedTurns: [],
});

export const readRivalry = (
  raw: unknown,
  base: RubyCognition = initialRubyCognition(),
): Rivalry => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<Rivalry>;
  const empty = emptyRivalry(base);
  const reading = (key: "trust" | "grievance" | "perceivedPlayerTreachery" | "trustCeiling") =>
    Number.isFinite(Number(value[key])) ? Math.max(-1, Math.min(1, Number(value[key]))) : empty[key];
  const count = (key: "playerHonoredDeals" | "playerBrokeDeals") => Math.max(0, Math.floor(Number(value[key]) || 0));
  return {
    trust: reading("trust"),
    grievance: reading("grievance"),
    perceivedPlayerTreachery: reading("perceivedPlayerTreachery"),
    trustCeiling: reading("trustCeiling"),
    playerHonoredDeals: count("playerHonoredDeals"),
    playerBrokeDeals: count("playerBrokeDeals"),
    // Reuse the mind's own episode reader rather than writing a second one, so a
    // carried episode is held to exactly the same shape as a remembered one.
    episodes: readMind({ memory: { episodes: value.episodes } }).memory.episodes.slice(-carriedEpisodes),
    // Held to the same shape as a live record, and cut to the most recent few:
    // enough to recognise a habit, not enough to drown out how they play now.
    playedTurns: readPlayerModel({ turns: value.playedTurns }).turns.slice(-carriedTurns),
  };
};

// Taken from the state of a match rather than at any particular moment in it, so
// it can be written continuously. A player who breaks a truce and then abandons
// the match should still be met by a queen who remembers it.
export const recordRivalry = (rawCognition: unknown, rawDiplomacy: unknown, rawMind: unknown): Rivalry => {
  const cognition = readRubyCognition(rawCognition);
  const memory = (rawDiplomacy && typeof rawDiplomacy === "object" ? (rawDiplomacy as { memory?: unknown }).memory : undefined) as
    | { playerHonoredDeals?: unknown; playerBrokeDeals?: unknown }
    | undefined;
  const episodes = readMind(rawMind).memory.episodes;
  return readRivalry({
    trust: cognition.trust,
    grievance: cognition.grievance,
    perceivedPlayerTreachery: cognition.perceivedPlayerTreachery,
    trustCeiling: cognition.trustCeiling,
    playerHonoredDeals: Math.max(0, Math.floor(Number(memory?.playerHonoredDeals) || 0)),
    playerBrokeDeals: Math.max(0, Math.floor(Number(memory?.playerBrokeDeals) || 0)),
    // Stable sort by salience keeps the most recent of equally salient episodes,
    // because `episodes` is already in the order they happened.
    episodes: [...episodes].sort((left, right) => salience(left) - salience(right)).slice(0, carriedEpisodes).map(fromLastMatch),
    playedTurns: readPlayerModel(readMind(rawMind).player).turns.filter(turn => !turn.past),
  });
};

// The state a new match opens from. Everything absent here is deliberately reset:
// the ledger, her standing goal, both budgets, and every reading the board owns.
// `base` carries the opponent's fixed traits so Marigold does not open as Ruby.
export const resumeRivalry = (
  raw: unknown,
  base: RubyCognition = initialRubyCognition(),
) => {
  const rivalry = readRivalry(raw, base);
  return {
    // Through readRubyCognition, so a carried trust above a carried ceiling is
    // corrected here exactly as it would be anywhere else. Fixed traits come from
    // `base` so a rival profile survives the open.
    cognition: readRubyCognition({
      ...base,
      trust: rivalry.trust,
      grievance: rivalry.grievance,
      perceivedPlayerTreachery: rivalry.perceivedPlayerTreachery,
      trustCeiling: rivalry.trustCeiling,
    }) as RubyCognition,    dealRecord: { playerHonoredDeals: rivalry.playerHonoredDeals, playerBrokeDeals: rivalry.playerBrokeDeals },
    episodes: rivalry.episodes,
    playedTurns: rivalry.playedTurns.map((entry) => ({ ...entry, past: true as const })),
  };
};

export type RivalryStance = {
  kind: "fresh" | "betrayed" | "honored" | "wary";
  /** Map banner — readable with chat closed. */
  banner?: string;
  /** First line she speaks this match. */
  openingLine: string;
  /** HER MIND posture before she locks a new aim. */
  posture: string;
};

const defaultOpening = "Leave a site undefended and I may take it. You can offer troops for protection in Diplomacy.";

/**
 * What a rematch should *show* about the carried feud — banner + opening line,
 * derived from the same rivalry resume uses, so the panel and the field cannot
 * disagree about whether she remembers you.
 */
export const rivalryStance = (
  raw: unknown,
  voiceSubject = "She",
): RivalryStance => {
  const rivalry = readRivalry(raw);
  const hasHistory =
    rivalry.playerBrokeDeals > 0 ||
    rivalry.playerHonoredDeals > 0 ||
    rivalry.episodes.length > 0 ||
    rivalry.grievance > 0.05 ||
    rivalry.trust < -0.05 ||
    rivalry.perceivedPlayerTreachery > 0.05;
  if (!hasHistory) {
    return {
      kind: "fresh",
      openingLine: defaultOpening,
      posture: `${voiceSubject} has not declared a multi-turn aim yet.`,
    };
  }
  // Losing territory can raise grievance even when every deal was honored.
  if (rivalry.playerBrokeDeals > 0) {
    return {
      kind: "betrayed",
      banner: "SHE REMEMBERS · BROKEN FAITH",
      openingLine: "You broke our deal last time. I don’t trust you yet.",
      posture: `${voiceSubject} opens colder — last match still weighs on her.`,
    };
  }
  if (rivalry.playerHonoredDeals > 0) {
    return {
      kind: "honored",
      banner: "SHE REMEMBERS · TERMS KEPT",
      openingLine: "You kept your word last time. Prove you still can.",
      posture: `${voiceSubject} remembers you honored terms — and is watching for a repeat.`,
    };
  }
  return {
    kind: "wary",
    banner: "SHE REMEMBERS · LAST MATCH",
    openingLine: "We have fought before. I have not forgotten.",
    posture: `${voiceSubject} carries the last match into this one.`,
  };
};

export const hasRivalryHistory = (raw: unknown) =>
  rivalryStance(raw).kind !== "fresh";

// A named tester's first match has no history, even when this browser still
// holds a feud from someone else or from a match that never finished.
export const rivalryAtMatchOpen = (
  stored: unknown,
  freshTester: boolean,
  base: RubyCognition = initialRubyCognition(),
) => (freshTester ? emptyRivalry(base) : readRivalry(stored, base));
