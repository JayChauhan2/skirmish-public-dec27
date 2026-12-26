import type { BattleState, Monument } from "./sovereign-engine.js";
import type { DiplomaticEvent } from "./diplomacy-engine.js";
import type { RubyCognition } from "./ruby-cognition.js";
import { readLedger, type Ledger } from "./ruby-ledger.js";
import { readChatBudget, readVoiceBudget, type ChatBudget, type VoiceBudget } from "./ruby-gate.js";
import { readPlayerModel, type PlayerModel } from "./player-model.js";

// Ruby's mind runs as an ordered pipeline. Each stage is a pure function over the
// stage before it, so any of them can be exercised without a model or a network.
//
//   1 perceive      — what she sees, and what changed since she last looked
//   2 mindContext   — the assembled picture she reasons over        (ruby-brain)
//   3 remember      — the episodes of this match worth carrying
//   4 BCM state     — her personality and feeling                (ruby-cognition)
//   5 reasoning     — the model interprets the picture               (ruby-brain)
//   6 carryPlan     — a goal that outlives the turn that set it
//   7 diplomacy     — the terms she chooses to put on the table (diplomacy-engine)
//   8 validation    — legality of move and terms      (ruby-brain, diplomacy-engine)
//   9 observability — what she says and what the player can see of her
//
// This file owns 1, 3 and 6: the stages that give her continuity. Without them
// every turn began from nothing, which is why she could repeat a failed attack
// and never form an intention that spanned two turns.

export type MindSnapshot = { turn: number; holdings: Record<string, Monument["owner"]>; rubyTroops: number; playerTroops: number };

export type Perception = {
  turn: number;
  rubyTroops: number;
  playerTroops: number;
  troopBalance: number;
  territoryBalance: number;
  lost: string[];
  taken: string[];
  troopSwing: number;
  playerMessage?: string;
  newEvents: DiplomaticEvent[];
  first: boolean;
};

export type MindEpisode = { turn: number; kind: "loss" | "gain" | "deal" | "betrayal"; summary: string };
export type MindMemory = { episodes: MindEpisode[]; snapshot?: MindSnapshot };
export type MindPlan = { goal: string; target?: string; setOnTurn: number; untilTurn: number };
export type ChatLine = { spoken?:string; tone?: string; from: "player" | "ruby"; text: string };
// The kinds of move she has lately made. Read by the candidate shortlist so a
// queen who has become predictable widens her own spread.
export type RubyMind = { memory: MindMemory; plan?: MindPlan; recentActions?: string[]; ledger?: Ledger; budget?: ChatBudget; seenEvents?: number; voice?: VoiceBudget; player?: PlayerModel; offerDraft?: { turn: number; text: string }; chat?: ChatLine[] };
const actionWindow = 8;
export const rememberAction = (mind: RubyMind, action: string | undefined) =>
  action ? [...(mind.recentActions ?? []), action.slice(0, 24)].slice(-actionWindow) : mind.recentActions ?? [];

const episodeLimit = 24;
const planLength = 3;

const owner = (monument: Monument) => monument.owner;
const troopsOf = (monuments: Monument[], side: "ruby" | "player") =>
  monuments.filter((monument) => owner(monument) === side).reduce((sum, monument) => sum + (Number(monument.troops) || 0), 0);

export const readMind = (raw: unknown): RubyMind => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<RubyMind>;
  const episodes = (Array.isArray(value.memory?.episodes) ? value.memory.episodes : [])
    .flatMap((episode) => {
      const kinds: MindEpisode["kind"][] = ["loss", "gain", "deal", "betrayal"];
      if (!episode || typeof episode !== "object") return [];
      const entry = episode as Partial<MindEpisode>;
      if (typeof entry.summary !== "string" || !entry.kind || !kinds.includes(entry.kind)) return [];
      return [{ turn: Math.max(1, Math.floor(Number(entry.turn) || 1)), kind: entry.kind, summary: entry.summary.slice(0, 140) }];
    })
    .slice(-episodeLimit);
  const rawSnapshot = value.memory?.snapshot;
  const snapshot = rawSnapshot && typeof rawSnapshot === "object" && rawSnapshot.holdings && typeof rawSnapshot.holdings === "object"
    ? { turn: Math.max(1, Math.floor(Number(rawSnapshot.turn) || 1)), holdings: rawSnapshot.holdings, rubyTroops: Number(rawSnapshot.rubyTroops) || 0, playerTroops: Number(rawSnapshot.playerTroops) || 0 }
    : undefined;
  const plan = value.plan && typeof value.plan === "object" && typeof value.plan.goal === "string" && value.plan.goal.trim()
    ? { goal: value.plan.goal.trim().slice(0, 160), target: typeof value.plan.target === "string" ? value.plan.target.slice(0, 96) : undefined, setOnTurn: Math.max(1, Math.floor(Number(value.plan.setOnTurn) || 1)), untilTurn: Math.max(1, Math.floor(Number(value.plan.untilTurn) || 1)) }
    : undefined;
  const recentActions = (Array.isArray(value.recentActions) ? value.recentActions : [])
    .filter((action): action is string => typeof action === "string" && Boolean(action))
    .map((action) => action.slice(0, 24))
    .slice(-actionWindow);
  const chat = (Array.isArray(value.chat) ? value.chat : [])
    .flatMap((line) => line && typeof line === "object" && ((line as Partial<ChatLine>).from === "player" || (line as Partial<ChatLine>).from === "ruby") && typeof (line as Partial<ChatLine>).text === "string"
      ? [{ from: (line as ChatLine).from, text: (line as ChatLine).text.trim() }]
      : [])
    .filter((line) => Boolean(line.text));
  const draft = value.offerDraft;
  const offerDraft = draft && Number.isSafeInteger(draft.turn) && typeof draft.text === "string" && draft.text.length <= 400
    ? { turn: draft.turn, text: draft.text } : undefined;
  return { memory: { episodes, snapshot }, ...(offerDraft ? { offerDraft } : {}), plan, recentActions, ledger: readLedger(value.ledger), budget: readChatBudget(value.budget), seenEvents: Math.max(0, Math.floor(Number(value.seenEvents) || 0)), voice: readVoiceBudget(value.voice), player: readPlayerModel(value.player), ...(chat.length ? { chat } : {}) };
};

export const rememberConversation = (mind: RubyMind, player: string, ruby: string): ChatLine[] => [
  ...(mind.chat ?? []),
  { from: "player" as const, text: player.trim() },
  { from: "ruby" as const, text: ruby.trim() },
].filter((line) => line.text);

// Nothing that happens at the negotiating table happens on her turn. A truce is
// sealed in chat, a breach is reported by the map, an expiry falls on the turn
// boundary — and all of it lands in the diplomatic history she is sent anyway.
// So the events she has not taken in yet are simply the tail of that history past
// the watermark she carries, which needs no new field on the wire.
//
// The watermark is a count, so it saturates if a match ever produces more than
// the history limit. That loses late events rather than remembering old ones
// twice, which is the right way round for a memory.
export const unseenDiplomacy = (mind: RubyMind, rawDiplomacy: unknown): { events: DiplomaticEvent[]; seen: number } => {
  const history = rawDiplomacy && typeof rawDiplomacy === "object" ? (rawDiplomacy as { history?: unknown }).history : undefined;
  const entries = (Array.isArray(history) ? history : []) as DiplomaticEvent[];
  return { events: entries.slice(Math.min(mind.seenEvents ?? 0, entries.length)), seen: entries.length };
};

// Stage 1. A turn is not a fresh board but a changed one, so this reports the
// difference as well as the state: what she lost, what she took, how the count
// swung. Those differences are what she has to react to.
export const perceive = (battle: BattleState, turn: number, mind: RubyMind, playerMessage?: string, newEvents: DiplomaticEvent[] = []): Perception => {
  const monuments = battle.monuments ?? [];
  const rubyTroops = troopsOf(monuments, "ruby"), playerTroops = troopsOf(monuments, "player");
  const previous = mind.memory.snapshot;
  const lost: string[] = [], taken: string[] = [];
  for (const monument of monuments) {
    const before = previous?.holdings[monument.name];
    if (!before || before === monument.owner) continue;
    (monument.owner === "player" ? lost : taken).push(monument.name);
  }
  return {
    turn,
    rubyTroops,
    playerTroops,
    troopBalance: rubyTroops - playerTroops,
    territoryBalance: monuments.filter((monument) => owner(monument) === "ruby").length - monuments.filter((monument) => owner(monument) === "player").length,
    lost,
    taken,
    troopSwing: previous ? rubyTroops - previous.rubyTroops : 0,
    playerMessage,
    newEvents,
    first: !previous,
  };
};

// Stage 3. Not every turn is worth remembering. Losing ground, taking it, and
// anything that happened at the negotiating table are; a quiet turn is not.
export const remember = (mind: RubyMind, perception: Perception, holdings: Monument[]): MindMemory => {
  const episodes = [...mind.memory.episodes];
  for (const name of perception.lost) episodes.push({ turn: perception.turn, kind: "loss", summary: `Lost ${name} to the player.` });
  for (const name of perception.taken) episodes.push({ turn: perception.turn, kind: "gain", summary: `Took ${name}.` });
  for (const event of perception.newEvents)
    episodes.push({ turn: perception.turn, kind: event.type === "breached" ? "betrayal" : "deal", summary: event.summary });
  return {
    episodes: episodes.slice(-episodeLimit),
    snapshot: {
      turn: perception.turn,
      holdings: Object.fromEntries(holdings.map((monument) => [monument.name, monument.owner])),
      rubyTroops: perception.rubyTroops,
      playerTroops: perception.playerTroops,
    },
  };
};

// Stage 6. A goal she set two turns ago should still be steering her, but it must
// not outlive its usefulness: a plan is dropped once its target changes hands or
// its window closes, so she cannot keep marching at something already taken.
export const carryPlan = (mind: RubyMind, perception: Perception, battle: BattleState, proposed?: { goal?: string; target?: string }): MindPlan | undefined => {
  const named = proposed?.goal?.trim();
  if (named) {
    const target = proposed?.target?.trim();
    const known = target && (battle.monuments ?? []).some((monument) => monument.name === target || monument.id === target);
    return { goal: named.slice(0, 160), target: known ? target : undefined, setOnTurn: perception.turn, untilTurn: perception.turn + planLength - 1 };
  }
  const standing = mind.plan;
  if (!standing || perception.turn > standing.untilTurn) return undefined;
  const target = standing.target && (battle.monuments ?? []).find((monument) => monument.name === standing.target || monument.id === standing.target);
  if (standing.target && (!target || target.owner === "ruby")) return undefined;
  return standing;
};

// Stage 9, for the diplomatic record. Every event at the table carries the
// cognition delta it caused, which is exactly what a player wants to know after a
// betrayal — but `CONTEXT.md` treats showing them her raw parameters as an open
// design question rather than a given, and a magnitude means nothing without the
// scale it sits on. So this names the feelings that moved and drops the numbers.
//
// `trustCeiling` has no rising phrase because it never rises. That is the whole
// point of it, and it is first here because it is the line worth reading: every
// other entry describes a mood, and that one describes something permanent.
const feelingsMoved: [keyof RubyCognition, string, string][] = [
  ["trustCeiling", "", "she will never again trust you as far"],
  ["trust", "she trusts you more", "she trusts you less"],
  ["grievance", "she holds it against you", "she lets a grudge go"],
  ["perceivedPlayerTreachery", "she doubts your word", "she doubts your word less"],
  ["suspicion", "she watches you closer", "she watches you less closely"],
  ["perceivedPlayerBoldness", "she reads you as bolder", "she reads you as more careful"],
  ["perceivedPlayerDesperation", "she reads you as desperate", "she reads you as steadier"],
];
// A breach moves six of these at once, and six clauses in a row reads as a list
// rather than as a consequence. The order above is the order they matter in.
const costsShown = 3;
export const whatItCost = (delta: unknown): string[] => {
  const moved = (delta && typeof delta === "object" ? delta : {}) as Partial<RubyCognition>;
  return feelingsMoved
    .flatMap(([key, rose, fell]) => {
      const change = Number(moved[key]);
      if (!Number.isFinite(change) || change === 0) return [];
      const phrase = change > 0 ? rose : fell;
      return phrase ? [phrase] : [];
    })
    .slice(0, costsShown);
};

// Stage 9. The part of her state fit to show a player: what she is trying to do,
// what in the board just changed, and what she has not forgotten. The observation
// is deliberately assembled from perception rather than the model's explanation:
// it lets a player inspect the factual trigger for a changed plan without making
// the displayed text another authority over the game.
const observabilityNotes = (perception: Perception): string[] => {
  const notes = [
    ...perception.lost.map((name) => `You took ${name}.`),
    ...perception.taken.map((name) => `Ruby took ${name}.`),
    ...perception.newEvents.map((event) => event.summary),
  ];
  if (!notes.length && perception.first) {
    // The balance alone cannot recover both counts, so do not invent one. A
    // first-turn brief can honestly say only that no event has changed it yet.
    notes.push("The field is fresh; no ground or promise has changed hands yet.");
  }
  if (!notes.length && perception.troopSwing)
    notes.push(`Ruby's field strength ${perception.troopSwing > 0 ? "rose" : "fell"} by ${Math.abs(perception.troopSwing)} since her last assessment.`);
  return notes.slice(0, 3);
};

export const mindReport = (mind: RubyMind, perception: Perception) => ({
  goal: mind.plan?.goal,
  goalTarget: mind.plan?.target,
  observations: observabilityNotes(perception),
  remembers: mind.memory.episodes.slice(-4).map((episode) => episode.summary),
  swing: perception.troopSwing,
});
