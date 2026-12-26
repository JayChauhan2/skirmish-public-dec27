import type { DiplomaticEvent } from "./diplomacy-engine.js";
import { readMarchEvents, type MarchEvent } from "./player-trajectory.js";

// What Ruby has learned about how *this player* fights and deals.
//
// Her reading of the board is grounded — `updateRubyBattleAssessment` pulls
// confidence, desperation, territorial pressure and perceived strength toward
// what the monuments actually say. Her reading of the *person* was not grounded
// by anything: `perceivedPlayerBoldness`, `perceivedPlayerTreachery` and
// `perceivedPlayerDesperation` moved only on discrete events and on whatever her
// model asserted, so they drifted on impression rather than evidence.
//
// This is the missing half. It watches what the player does, turn by turn, and
// derives readings from the record — so those three parameters become something
// observed rather than something felt, and the briefings can tell her about
// patterns she would otherwise have to notice unaided.
//
// Deliberately pure and clock-free, like everything else on the turn path, so a
// replayed match derives exactly the same readings.

// One turn as Ruby saw it happen to her. Small on purpose: it is persisted and
// round-trips through the network on every request.
export type PlayerTurn = {
  turn: number;
  /** Monuments of hers the player took this turn. */
  took: number;
  /** They said something to her. */
  spoke: boolean;
  /** A truce was standing over this turn. */
  underTruce: boolean;
  /** A truce ended on this turn — the moment a patient opponent waits for. */
  truceEnded: boolean;
  /**
   * Carried in from an earlier match. Style is style, so these count toward the
   * readings exactly as this match's turns do — but they are kept distinct so
   * this match's turn 3 does not overwrite last match's turn 3 and quietly erase
   * everything she remembered about how they play.
   */
  past?: boolean;
};

export type PlayerModel = { turns: PlayerTurn[] };

// Enough to see a habit, few enough that the record cannot dominate the payload.
const window = 16;

export const emptyPlayerModel = (): PlayerModel => ({ turns: [] });

export const readPlayerModel = (raw: unknown): PlayerModel => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<PlayerModel>;
  const turns = (Array.isArray(value.turns) ? value.turns : []).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const row = entry as Partial<PlayerTurn>;
    return [{
      turn: Math.max(1, Math.floor(Number(row.turn) || 1)),
      took: Math.max(0, Math.floor(Number(row.took) || 0)),
      spoke: Boolean(row.spoke),
      underTruce: Boolean(row.underTruce),
      truceEnded: Boolean(row.truceEnded),
      ...(row.past ? { past: true as const } : {}),
    }];
  });
  return { turns: turns.slice(-window) };
};

// One turn's observation, appended. A turn already recorded is replaced rather
// than duplicated, because the chat path and the turn path both run on the same
// turn number and only the turn path commits.
export const observePlayer = (
  raw: unknown,
  observation: PlayerTurn,
): PlayerModel => {
  const model = readPlayerModel(raw);
  // Only this match's record is replaced by turn number. A carried turn shares
  // its numbering with this match and must survive being played past.
  const turns = [...model.turns.filter((entry) => entry.past || entry.turn !== observation.turn), observation];
  return { turns: turns.slice(-window) };
};

/**
 * What the record says about them. Every reading is derived on demand rather
 * than stored, so a stale or forged field cannot claim something the turns do
 * not support.
 *
 * `-1..1` throughout, to sit in the same range as her cognition.
 */
export type PlayerReading = {
  /** How relentlessly they take ground. */
  pressure: number;
  /** How much of their fighting is saved for the turn a truce ends. */
  opportunism: number;
  /** Whether they use the table at all. */
  engagement: number;
  /** Whether their rhythm is regular enough to anticipate. */
  predictability: number;
  /** Turns of record behind these readings. Below a few, they mean little. */
  observed: number;
};

export type PlayerExperienceTag =
  | "unknown"
  | "bored"
  | "dominating"
  | "struggling"
  | "experimenting"
  | "aggressive"
  | "turtling"
  | "repeating"
  | "predictable";

export type PlayerExperienceState = {
  tag: PlayerExperienceTag;
  confidence: number;
};

export type PlayerReadingV2 = PlayerReading & {
  aggressionRatio: number;
  defenceRatio: number;
  actionDiversity: number;
  repetitionIndex: number;
  risk: number;
  captureEfficiency: number;
  experience: PlayerExperienceState;
};

const share = (count: number, total: number) => (total > 0 ? count / total : 0);
const scale = (value: number) => Math.max(-1, Math.min(1, value * 2 - 1));

export const readPlayer = (raw: unknown): PlayerReading => {
  const { turns } = readPlayerModel(raw);
  const observed = turns.length;
  if (!observed)
    return { pressure: 0, opportunism: 0, engagement: 0, predictability: 0, observed: 0 };

  const attacking = turns.filter((entry) => entry.took > 0);
  // Truces suppress attacking by rule, so counting them against a player's
  // appetite for a fight would read a peace they agreed to as timidity.
  const fightable = turns.filter((entry) => !entry.underTruce);
  const pressure = scale(share(attacking.filter((entry) => !entry.underTruce).length, fightable.length));

  // The pattern worth naming: fighting concentrated on the turn a truce lapses.
  // Only meaningful once a truce has actually ended at least once.
  const endings = turns.filter((entry) => entry.truceEnded);
  const struckOnEnding = endings.filter((entry) => entry.took > 0).length;
  const opportunism = endings.length ? scale(share(struckOnEnding, endings.length)) : 0;

  const engagement = scale(share(turns.filter((entry) => entry.spoke).length, observed));

  // A run of identical turns is a habit; alternation is not. Measured as how
  // rarely their behaviour changes from one turn to the next.
  const changes = turns
    .slice(1)
    .filter((entry, index) => (entry.took > 0) !== (turns[index].took > 0)).length;
  const predictability = observed > 1 ? scale(1 - share(changes, observed - 1)) : 0;

  return { pressure, opportunism, engagement, predictability, observed };
};

const clampUnit = (value: number) => Math.max(0, Math.min(1, value));

const entropyUnit = (counts: Map<string, number>, total: number) => {
  if (total <= 0) return 0;
  const parts = [...counts.values()].filter((n) => n > 0);
  if (parts.length <= 1) return 0;
  const h = parts.reduce((sum, count) => {
    const p = count / total;
    return sum - p * Math.log(p);
  }, 0);
  return clampUnit(h / Math.log(parts.length));
};

const repetitionIndexFrom = (events: MarchEvent[]) => {
  let bestRun = 1;
  let run = 1;
  for (let i = 1; i < events.length; i++) {
    if (events[i]!.target === events[i - 1]!.target) {
      run++;
      bestRun = Math.max(bestRun, run);
    } else {
      run = 1;
    }
  }
  return clampUnit((bestRun - 1) / 3);
};

const captureEfficiencyFrom = (turns: PlayerTurn[]) => {
  const fightable = turns.filter((t) => !t.underTruce);
  const took = fightable.reduce((sum, t) => sum + Math.max(0, t.took), 0);
  const perTurn = took / Math.max(1, fightable.length);
  return clampUnit(perTurn / 2);
};

const experienceFrom = (reading: {
  observed: number;
  engagement: number;
  pressure: number;
  predictability: number;
  actionDiversity: number;
  repetitionIndex: number;
  aggressionRatio: number;
  captureEfficiency: number;
}): PlayerExperienceState => {
  if (reading.observed < enoughObserved)
    return { tag: "unknown", confidence: 0 };

  if (reading.repetitionIndex >= 0.66)
    return { tag: "repeating", confidence: clampUnit(reading.repetitionIndex) };

  if (reading.predictability >= 0.66)
    return { tag: "predictable", confidence: clampUnit(reading.predictability) };

  if (reading.actionDiversity >= 0.72)
    return { tag: "experimenting", confidence: clampUnit(reading.actionDiversity) };

  if (reading.aggressionRatio >= 0.65 && reading.pressure > 0)
    return {
      tag: "aggressive",
      confidence: clampUnit((reading.aggressionRatio + reading.pressure) / 2),
    };

  if (reading.aggressionRatio <= 0.35 && reading.pressure < 0)
    return {
      tag: "turtling",
      confidence: clampUnit((1 - reading.aggressionRatio + -reading.pressure) / 2),
    };

  if (reading.captureEfficiency >= 0.7 && reading.pressure > 0.4)
    return {
      tag: "dominating",
      confidence: clampUnit((reading.captureEfficiency + reading.pressure) / 2),
    };

  if (reading.captureEfficiency <= 0.25 && reading.pressure < -0.4)
    return {
      tag: "struggling",
      confidence: clampUnit((1 - reading.captureEfficiency + -reading.pressure) / 2),
    };

  if (reading.engagement < -0.6 && reading.pressure < -0.4)
    return { tag: "bored", confidence: clampUnit((-reading.engagement + -reading.pressure) / 2) };

  return { tag: "unknown", confidence: 0 };
};

export const readPlayerV2 = (
  modelRaw: unknown,
  marchEventsRaw: unknown,
): PlayerReadingV2 => {
  const base = readPlayer(modelRaw);
  const { turns } = readPlayerModel(modelRaw);
  const events = readMarchEvents(marchEventsRaw);

  const total = events.length || 0;
  const attacks = events.filter((e) => e.kind === "attack").length;
  const reinforces = total - attacks;

  const actionCounts = new Map<string, number>();
  for (const event of events) {
    const key = `${event.kind}:${event.target}`;
    actionCounts.set(key, (actionCounts.get(key) ?? 0) + 1);
  }

  const aggressionRatio = total ? attacks / total : 0;
  const defenceRatio = total ? reinforces / total : 0;
  const actionDiversity = entropyUnit(actionCounts, total);
  const repetitionIndex = repetitionIndexFrom(events);
  const risk = clampUnit(
    total
      ? events.reduce(
          (sum, event) => sum + Math.max(0, event.resistance - event.commitment),
          0,
        ) / total
      : 0,
  );
  const captureEfficiency = captureEfficiencyFrom(turns);

  const experience = experienceFrom({
    observed: base.observed,
    engagement: base.engagement,
    pressure: base.pressure,
    predictability: base.predictability,
    actionDiversity,
    repetitionIndex,
    aggressionRatio,
    captureEfficiency,
  });

  return {
    ...base,
    aggressionRatio,
    defenceRatio,
    actionDiversity,
    repetitionIndex,
    risk,
    captureEfficiency,
    experience,
  };
};

// Below this the record is too short to say anything, and a confident-sounding
// reading off two turns is worse than no reading.
export const enoughObserved = 4;

/**
 * What the record says, in sentences. One source for both the briefing Ruby
 * reads and the panel the player reads, so the game can never show them a
 * different account of her than the one she is actually working from.
 *
 * Empty until there is enough record, so neither asserts a pattern off one turn.
 */
export const playerNotes = (raw: unknown): string[] => {
  const reading = readPlayer(raw);
  if (reading.observed < enoughObserved) return [];
  const notes: string[] = [
    reading.pressure > .3 ? "They come at you almost every turn they are allowed to."
    : reading.pressure < -.3 ? "They rarely attack. They are building, or waiting for something."
    : "They attack about half the turns they can.",
  ];
  if (reading.opportunism > .3)
    notes.push("Watch the turn a truce lapses: that is when they have struck before. A pause you grant them is a pause they are using.");
  if (reading.engagement < -.3) notes.push("They almost never speak. Terms may be wasted on them.");
  else if (reading.engagement > .3) notes.push("They talk constantly. They will engage with terms.");
  if (reading.predictability > .4) notes.push("Their rhythm barely changes from turn to turn, so you can expect the next one.");
  else if (reading.predictability < -.4) notes.push("They change their pattern constantly and are hard to anticipate.");
  return notes;
};

/** The same observations, addressed to Ruby, for her briefings. */
export const playerBriefing = (raw: unknown): string => {
  const notes = playerNotes(raw);
  if (!notes.length) return "";
  return `What you have learned about how this one plays, over ${readPlayer(raw).observed} turns: ${notes.join(" ")}`;
};

/** The same observations, addressed to the player, for the panel. */
export const playerNotesForPlayer = (raw: unknown): string[] =>
  playerNotes(raw).map((note) =>
    note
      .replace(/\bThey come at you\b/g, "You come at her")
      .replace(/\bThey rarely attack\b/g, "You rarely attack")
      .replace(/\bThey attack\b/g, "You attack")
      .replace(/\bthey have struck before\b/g, "you have struck before")
      .replace(/\bThey almost never speak\b/g, "You almost never speak")
      .replace(/\bThey talk constantly\b/g, "You talk constantly")
      .replace(/\bThey change their pattern\b/g, "You change your pattern")
      .replace(/\bTheir rhythm\b/g, "Your rhythm")
      .replace(/\bthey are allowed to\b/g, "you are allowed to")
      .replace(/\bthey can\b/g, "you can")
      .replace(/\bThey are building\b/g, "You are building")
      .replace(/\bA pause you grant them is a pause they are using\.\b/g, "A pause she grants you is a pause you are using.")
      .replace(/\byou can expect the next one\b/g, "she can expect your next one")
      .replace(/\bTerms may be wasted on them\b/g, "Terms may be wasted on you")
      .replace(/\bThey will engage with terms\b/g, "You will engage with terms"),
  );

// Require a sustained score gap. A single capture or a new match resets the adjustment.
export function campaignTempo(turns: PlayerModel, scores: readonly { lead: number }[]) {
  if (scores.length < 3 || turns.turns.filter(t => !t.past && !t.underTruce).length < enoughObserved) return 0;
  const leads = scores.slice(-3).map(frame => frame.lead);
  if (leads.every(n => n >= 2)) return Math.min(1, Math.min(...leads) / 4);
  if (leads.every(n => n <= -2)) return Math.max(-1, Math.max(...leads) / 4);
  return 0;
}
