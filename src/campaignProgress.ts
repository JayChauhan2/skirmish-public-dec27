import { frontierIds } from "../server/frontiers"
import type { OpponentId } from "../server/rival-profiles";
import { sessionOutcomeMeta, type SessionOutcome } from "../server/session-outcome";
import { opponentProfile } from "../server/rival-profiles";

/**
 * Campaign state between matches.
 *
 * Storage holds a match ledger + season clock. `standing` and `doctrineDrift`
 * are derived on every read — never trusted as free-typed strings from disk
 * (same discipline as rivalry grounding).
 */
const STORAGE_KEY_V1 = "skirmish-campaign-v1";
const STORAGE_KEY = "skirmish-campaign-v2";

/** 21-day season window (stub for the fuller season clock later). */
export const SEASON_MS = 21 * 24 * 60 * 60 * 1000;

export const SOVEREIGN_CHAIN: OpponentId[] = [
  "Empress Ruby",
  "Queen Marigold",
  "Duke Bramble",
  "Lord Cinder", ...frontierIds,
];

export type CampaignMatchRecord = {
  opponent: OpponentId;
  outcome: SessionOutcome;
  // Older surrenders already unlocked rivals. Preserve those saves.
  forfeit?: true;
  oath?: "kept" | "broken";
  conduct?: "provocative" | "conciliatory" | "bluffing";
  at: number;
  seasonId: string;
};

export type SeasonHallEntry = {
  seasonId: string;
  matches: number;
  /** Light progress track earned that season (0–5). */
  stars: number;
  startedAt: number;
  endedAt: number;
};

/** What the UI reads — standing / doctrine always recomputed. */
export type CampaignProgress = {
  faced: OpponentId[];
  standing: Partial<Record<OpponentId, number>>;
  doctrineDrift: Partial<Record<OpponentId, string>>;
  seasonId: string;
  seasonProgress: {
    matches: number;
    startedAt: number;
    /** 0 early → 1 season end. */
    fraction: number;
    phase: SeasonPhase;
    stars: number;
    daysLeft: number;
    daysElapsed: number;
  };
  hall: SeasonHallEntry[];
};

export type SeasonPhase = "early" | "mid" | "late";

/** Matches needed to climb the light season star track (0–5). */
export const SEASON_STAR_THRESHOLDS = [0, 1, 2, 4, 7, 12] as const;

/** Raw disk shape — ledger + season, not derived fields. */
type StoredCampaign = {
  version: 2;
  matches: CampaignMatchRecord[];
  /** Migrated v1 standing numbers, folded into derived standing once. */
  baselineStanding: Partial<Record<OpponentId, number>>;
  seasonId: string;
  seasonStartedAt: number;
  hall: SeasonHallEntry[];
};

/** The one campaign beat the end card should show. */
export type CampaignDelta = {
  kind: "unlock" | "standing" | "feud";
  /** Small label above the headline. */
  label: string;
  headline: string;
  detail?: string;
  standing: string;
};

const OUTCOMES: SessionOutcome[] = [
  "total_conquest",
  "sued_for_peace",
  "terms_sealed",
  "overrun",
  "yielded",
  "territory_victory",
  "territory_defeat",
  "stalemate",
];

const isOutcome = (value: unknown): value is SessionOutcome =>
  typeof value === "string" && OUTCOMES.includes(value as SessionOutcome);

let seasonSeq = 0;
const newSeasonId = (at = Date.now()) => `season-${at}-${++seasonSeq}`;

const emptyStored = (at = Date.now()): StoredCampaign => ({
  version: 2,
  matches: [],
  baselineStanding: {},
  seasonId: newSeasonId(at),
  seasonStartedAt: at,
  hall: [],
});

/** In-memory copy so vitest / private mode still unlock within the session. */
let memory: StoredCampaign = emptyStored();

const clampStanding = (value: number) =>
  Math.max(-1, Math.min(1, Number.isFinite(value) ? value : 0));

const migrateV1 = (): StoredCampaign | undefined => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_V1);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as {
      faced?: unknown;
      standing?: unknown;
    };
    const baselineStanding: Partial<Record<OpponentId, number>> = {};
    if (parsed.standing && typeof parsed.standing === "object") {
      for (const id of SOVEREIGN_CHAIN) {
        const value = Number(
          (parsed.standing as Record<string, unknown>)[id],
        );
        if (Number.isFinite(value)) baselineStanding[id] = clampStanding(value);
      }
    }
    // Faced-only Sovereigns with no standing still need a baseline zero so
    // unlock chain keeps working after migrate.
    if (Array.isArray(parsed.faced)) {
      for (const id of parsed.faced) {
        if (
          SOVEREIGN_CHAIN.includes(id as OpponentId) &&
          baselineStanding[id as OpponentId] === undefined
        ) {
          baselineStanding[id as OpponentId] = 0;
        }
      }
    }
    return { ...emptyStored(), baselineStanding };
  } catch {
    return undefined;
  }
};

const sanitizeStored = (raw: unknown): StoredCampaign => {
  const base = emptyStored();
  if (!raw || typeof raw !== "object") return base;
  const value = raw as Partial<StoredCampaign>;
  const matches: CampaignMatchRecord[] = [];
  if (Array.isArray(value.matches)) {
    for (const entry of value.matches) {
      if (!entry || typeof entry !== "object") continue;
      const opponent = (entry as CampaignMatchRecord).opponent;
      const outcome = (entry as CampaignMatchRecord).outcome;
      if (!SOVEREIGN_CHAIN.includes(opponent) || !isOutcome(outcome)) continue;
      const at = Number((entry as CampaignMatchRecord).at);
      const seasonId =
        typeof (entry as CampaignMatchRecord).seasonId === "string"
          ? (entry as CampaignMatchRecord).seasonId.slice(0, 48)
          : base.seasonId;
      matches.push({
        opponent,
        outcome,
        ...(outcome === "yielded" && entry.forfeit === true ? {forfeit:true as const} : {}),
        ...(entry.conduct==="provocative" || entry.conduct==="conciliatory" || entry.conduct==="bluffing" ? {conduct:entry.conduct} : {}),
        ...(entry.oath==="kept" || entry.oath==="broken" ? {oath:entry.oath} : {}),
        at: Number.isFinite(at) ? at : Date.now(),
        seasonId,
      });
    }
  }
  const baselineStanding: Partial<Record<OpponentId, number>> = {};
  if (value.baselineStanding && typeof value.baselineStanding === "object") {
    for (const id of SOVEREIGN_CHAIN) {
      const n = Number(
        (value.baselineStanding as Record<string, unknown>)[id],
      );
      if (Number.isFinite(n)) baselineStanding[id] = clampStanding(n);
    }
  }
  const hall: SeasonHallEntry[] = [];
  if (Array.isArray(value.hall)) {
    for (const entry of value.hall) {
      if (!entry || typeof entry !== "object") continue;
      const seasonId =
        typeof entry.seasonId === "string" ? entry.seasonId.slice(0, 48) : "";
      if (!seasonId) continue;
      const matches = Math.max(0, Math.floor(Number(entry.matches) || 0));
      const starsRaw = Number((entry as SeasonHallEntry).stars);
      hall.push({
        seasonId,
        matches,
        stars: Number.isFinite(starsRaw)
          ? Math.max(0, Math.min(5, Math.floor(starsRaw)))
          : seasonStars(matches),
        startedAt: Number(entry.startedAt) || 0,
        endedAt: Number(entry.endedAt) || 0,
      });
    }
  }
  return {
    version: 2,
    matches,
    baselineStanding,
    seasonId:
      typeof value.seasonId === "string" && value.seasonId.trim()
        ? value.seasonId.trim().slice(0, 48)
        : base.seasonId,
    seasonStartedAt: Number(value.seasonStartedAt) || base.seasonStartedAt,
    hall,
  };
};

const DAY_MS = 24 * 60 * 60 * 1000;

export const seasonStars = (matches: number): number => {
  const n = Math.max(0, Math.floor(Number(matches) || 0));
  let stars = 0;
  for (let i = 1; i < SEASON_STAR_THRESHOLDS.length; i++) {
    if (n >= SEASON_STAR_THRESHOLDS[i]!) stars = i;
  }
  return stars;
};

export const seasonPhaseAt = (
  startedAt: number,
  now = Date.now(),
): SeasonPhase => {
  const fraction = Math.min(
    1,
    Math.max(0, (now - startedAt) / SEASON_MS),
  );
  if (fraction < 1 / 3) return "early";
  if (fraction < 2 / 3) return "mid";
  return "late";
};

export const readSeasonClock = (
  input: { matches: number; startedAt: number },
  now = Date.now(),
) => {
  const startedAt = input.startedAt;
  const matches = input.matches;
  const elapsed = Math.max(0, now - startedAt);
  const left = Math.max(0, SEASON_MS - elapsed);
  return {
    fraction: Math.min(1, elapsed / SEASON_MS),
    phase: seasonPhaseAt(startedAt, now),
    stars: seasonStars(matches),
    daysLeft: Math.max(0, Math.ceil(left / DAY_MS)),
    daysElapsed: Math.max(0, Math.floor(elapsed / DAY_MS)),
    matches,
  };
};

const rollSeasonIfNeeded = (
  stored: StoredCampaign,
  now = Date.now(),
): StoredCampaign => {
  if (now - stored.seasonStartedAt < SEASON_MS) return stored;
  const seasonMatches = stored.matches.filter(
    (match) => match.seasonId === stored.seasonId,
  ).length;
  const hall = [
    ...stored.hall,
    {
      seasonId: stored.seasonId,
      matches: seasonMatches,
      stars: seasonStars(seasonMatches),
      startedAt: stored.seasonStartedAt,
      endedAt: now,
    },
  ].slice(-12);
  return {
    ...stored,
    seasonId: newSeasonId(now),
    seasonStartedAt: now,
    hall,
  };
};

const writeStored = (stored: StoredCampaign) => {
  memory = stored;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
    localStorage.removeItem(STORAGE_KEY_V1);
  } catch {
    // private mode / quota — memory still works this session
  }
};

const commitIfRolled = (before: StoredCampaign, after: StoredCampaign) => {
  memory = after;
  if (before.seasonId !== after.seasonId) writeStored(after);
  return after;
};

const readStored = (): StoredCampaign => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const before = sanitizeStored(JSON.parse(raw));
      return commitIfRolled(before, rollSeasonIfNeeded(before));
    }
    const migrated = migrateV1();
    if (migrated) {
      const rolled = rollSeasonIfNeeded(migrated);
      writeStored(rolled);
      return rolled;
    }
    return commitIfRolled(memory, rollSeasonIfNeeded(memory));
  } catch {
    return commitIfRolled(memory, rollSeasonIfNeeded(memory));
  }
};

const STANDING_TICK: Record<SessionOutcome, number> = {
  territory_victory: 0.28,
  territory_defeat: -0.28,
  stalemate: 0,
  total_conquest: 0.28,
  sued_for_peace: 0.18,
  terms_sealed: 0.12,
  overrun: -0.28,
  yielded: -0.38,
};

/** Standing = baseline (legacy) + sum of outcome ticks from the ledger. */
export const deriveStanding = (
  stored: Pick<StoredCampaign, "matches" | "baselineStanding">,
  opponent: OpponentId,
): number => {
  let total = stored.baselineStanding[opponent] ?? 0;
  for (const match of stored.matches) {
    if (match.opponent === opponent) total += STANDING_TICK[match.outcome];
  }
  return clampStanding(total);
};

export const standingBand = (value: number): string => {
  if (value >= 0.45) return "respect";
  if (value >= 0.15) return "wary respect";
  if (value <= -0.45) return "open hostility";
  if (value <= -0.15) return "cold war";
  return "unsettled";
};

/**
 * Closed catalog — never free text from storage. Standing band + season phase
 * age the authored doctrine for session-open / map sheet.
 */
export const deriveDoctrineDrift = (
  opponent: OpponentId,
  standing: number,
  phase: SeasonPhase = "early",
): string => {
  const profile = opponentProfile(opponent);
  const subject = profile.pronouns.subject === "she" ? "She" : "He";
  const band = standingBand(standing);
  let line = profile.doctrine;
  if (band === "open hostility") {
    line = `${profile.doctrine} ${subject} answers you with steel first.`;
  } else if (band === "cold war") {
    line = `${profile.doctrine} Every offer is weighed twice.`;
  } else if (band === "wary respect") {
    line = `${profile.doctrine} ${subject} grants you a narrower path to terms.`;
  } else if (band === "respect") {
    line = `${profile.doctrine} ${subject} treats you as a peer worth keeping.`;
  }
  if (phase === "mid") {
    return `${line} Mid-season hardens the field.`;
  }
  if (phase === "late") {
    return `${line} Late season — ${subject.toLowerCase()} spends little on soft wars.`;
  }
  return line;
};

const deriveProgress = (
  stored: StoredCampaign,
  now = Date.now(),
): CampaignProgress => {
  const standing: Partial<Record<OpponentId, number>> = {};
  const doctrineDrift: Partial<Record<OpponentId, string>> = {};
  const facedSet = new Set<OpponentId>();
  for (const id of SOVEREIGN_CHAIN) {
    if (
      stored.baselineStanding[id] !== undefined ||
      stored.matches.some((match) => match.opponent === id && !match.forfeit)
    ) {
      facedSet.add(id);
    }
  }
  const phase = seasonPhaseAt(stored.seasonStartedAt, now);
  for (const id of SOVEREIGN_CHAIN) {
    if (!facedSet.has(id) && !stored.matches.some(match => match.opponent === id)) continue;
    const value = deriveStanding(stored, id);
    standing[id] = value;
    doctrineDrift[id] = deriveDoctrineDrift(id, value, phase);
  }
  const seasonMatches = stored.matches.filter(
    (match) => match.seasonId === stored.seasonId,
  ).length;
  const clock = readSeasonClock(
    {
      matches: seasonMatches,
      startedAt: stored.seasonStartedAt,
    },
    now,
  );
  return {
    faced: SOVEREIGN_CHAIN.filter((id) => facedSet.has(id)),
    standing,
    doctrineDrift,
    seasonId: stored.seasonId,
    seasonProgress: {
      matches: seasonMatches,
      startedAt: stored.seasonStartedAt,
      fraction: clock.fraction,
      phase: clock.phase,
      stars: clock.stars,
      daysLeft: clock.daysLeft,
      daysElapsed: clock.daysElapsed,
    },
    hall: stored.hall,
  };
};

export const campaignResults = (): readonly CampaignMatchRecord[] => readStored().matches;

// Each match contributes one impression. No player text crosses courts.
export function visitingReputation(opponent:OpponentId) {
  const stored=readStored();
  const recent=stored.matches.filter(m=>m.seasonId===stored.seasonId && m.opponent!==opponent).slice(-4);
  const conduct=recent.findLast(m=>m.conduct)?.conduct;
  if (!conduct) return;
  const strength=recent.filter(m=>m.conduct===conduct).length / 4;
  return {conduct,strength};
}

export const courtReputation = (opponent: OpponentId) => {
  const stored = readStored();
  const last = stored.matches.findLast(m => m.seasonId === stored.seasonId && m.oath);
  if (!last || last.opponent === opponent) return;
  return {source: last.opponent, kept: last.oath === "kept"};
};

export const loadCampaignProgress = (): CampaignProgress =>
  deriveProgress(readStored());

/** Alias matching the masterplan name. */
export const loadCampaignState = (): CampaignProgress => loadCampaignProgress();

export const recordFacedSovereign = (opponent: OpponentId): CampaignProgress => {
  const stored = readStored();
  const already =
    stored.baselineStanding[opponent] !== undefined ||
    stored.matches.some((match) => match.opponent === opponent && !match.forfeit);
  if (!already) {
    stored.baselineStanding = {
      ...stored.baselineStanding,
      [opponent]: stored.baselineStanding[opponent] ?? 0,
    };
    writeStored(stored);
  }
  return deriveProgress(stored);
};

export const resetCampaignProgress = () => {
  memory = emptyStored();
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(STORAGE_KEY_V1);
  } catch {
    // ignore
  }
};

/** Test helper: expire the current season and roll it into the hall. */
export const __forceSeasonRollForTests = (now = Date.now()): CampaignProgress => {
  const stored = readStored();
  const rolled = rollSeasonIfNeeded(
    { ...stored, seasonStartedAt: now - SEASON_MS - 1 },
    now,
  );
  writeStored(rolled);
  return deriveProgress(rolled);
};

export const isSovereignUnlocked = (
  opponent: OpponentId,
  progress: CampaignProgress = loadCampaignProgress(),
): boolean => {
  const index = SOVEREIGN_CHAIN.indexOf(opponent);
  if (index <= 0) return true;
  const prior = SOVEREIGN_CHAIN[index - 1];
  return progress.faced.includes(prior);
};

export const unlockHint = (opponent: OpponentId): string => {
  const index = SOVEREIGN_CHAIN.indexOf(opponent);
  if (index <= 0) return "";
  const prior = SOVEREIGN_CHAIN[index - 1];
  return `Finish a battle against ${prior} without surrendering.`;
};

/** CSS tone class for map tinting — never trust a stored band string. */
export type StandingTone =
  | "unknown"
  | "hostile"
  | "cold"
  | "unsettled"
  | "wary"
  | "respect";

export const standingTone = (value: number | undefined): StandingTone => {
  if (value === undefined || !Number.isFinite(value)) return "unknown";
  if (value >= 0.45) return "respect";
  if (value >= 0.15) return "wary";
  if (value <= -0.45) return "hostile";
  if (value <= -0.15) return "cold";
  return "unsettled";
};

export const standingDescription = (tone: StandingTone): string => ({
  unknown: "You haven’t fought yet.",
  unsettled: "This ruler is undecided about you.",
  cold: "This ruler distrusts you.",
  hostile: "This ruler sees you as an enemy.",
  wary: "This ruler takes you seriously.",
  respect: "This ruler respects you.",
})[tone];

export const standingToneLabel = (tone: StandingTone): string => {
  if (tone === "hostile") return "OPEN HOSTILITY";
  if (tone === "cold") return "COLD WAR";
  if (tone === "wary") return "WARY RESPECT";
  if (tone === "respect") return "RESPECT";
  if (tone === "unsettled") return "UNSETTLED";
  return "UNFACED";
};

const nextFrontAfter = (
  opponent: OpponentId,
  progress: CampaignProgress,
): OpponentId | undefined => {
  const index = SOVEREIGN_CHAIN.indexOf(opponent);
  if (index < 0 || index >= SOVEREIGN_CHAIN.length - 1) return undefined;
  const next = SOVEREIGN_CHAIN[index + 1]!;
  // Newly opened only if this match was the first face of `opponent`.
  if (!progress.faced.includes(opponent)) return next;
  return undefined;
};

/**
 * Pure helper for tests: compose the one delta from before/after standing
 * and whether a front just unlocked.
 */
export const composeCampaignDelta = (input: {
  opponent: OpponentId;
  outcome: SessionOutcome;
  unlockedFront?: OpponentId;
  standingBefore: number;
  standingAfter: number;
  feudKind?: "fresh" | "betrayed" | "honored" | "wary";
}): CampaignDelta => {
  const profile = opponentProfile(input.opponent);
  const rival = profile.shortName;
  const change = input.standingAfter - input.standingBefore;
  const standing = `Your standing with ${rival} ${change > 0 ? "improved" : change < 0 ? "fell" : "held steady"}.`;

  if (input.unlockedFront) {
    const next = opponentProfile(input.unlockedFront);
    return {
      kind: "unlock",
      standing,
      label: "NEXT ON THE MAP",
      headline: `You unlocked ${next.displayName} in the campaign.`,
      detail: "Return to your kingdom and choose Battle to face a new opponent.",
    };
  }

  if (input.outcome === "yielded") {
    return {
      kind: "standing",
      standing,
      label: "How to progress",
      headline: "Your surrender counts as a loss.",
      detail: `To face new rulers, finish battles without surrendering. Even a loss counts.`,
    };
  }

  if (input.feudKind === "betrayed") {
    return {
      kind: "feud",
      standing,
      label: "Your last deal",
      headline: `${rival} remembers that you broke a deal.`,

    };
  }
  if (input.feudKind === "honored") {
    return {
      kind: "feud",
      standing,
      label: "Your last deal",
      headline: `${rival} remembers that you kept a deal.`,

    };
  }

  const result = sessionOutcomeMeta(input.outcome).side;
  return {
    kind: "standing",
    standing,
    label: "Your record",
    headline: result === "draw" ? `You drew against ${rival}.`
      : input.outcome === "terms_sealed" ? "Your peace agreement counts as a win."
      : result === "victory" ? `You beat ${rival}.` : `${rival} won this battle.`,
    detail: "Open Record in your kingdom to compare results against each rival.",
  };
};

/**
 * Apply this match to campaign storage and return the one beat for the end card.
 */
export const applyCampaignMatch = (
  opponent: OpponentId,
  outcome: SessionOutcome,
  feudKind?: "fresh" | "betrayed" | "honored" | "wary",
  oath?: CampaignMatchRecord["oath"],
  conduct?: CampaignMatchRecord["conduct"],
): { progress: CampaignProgress; delta: CampaignDelta; firstFinish: boolean } => {
  const stored = readStored();
  const before = deriveProgress(stored);
  const unlockedFront = outcome === "yielded" ? undefined : nextFrontAfter(opponent, before);
  const standingBefore = before.standing[opponent] ?? 0;

  stored.matches = [
    ...stored.matches,
    {
      opponent,
      outcome,
      ...(conduct ? {conduct} : {}),
      ...(oath ? {oath} : {}),
      ...(outcome === "yielded" ? { forfeit: true as const } : {}),
      at: Date.now(),
      seasonId: stored.seasonId,
    },
  ];
  writeStored(stored);

  const progress = deriveProgress(stored);
  const standingAfter = progress.standing[opponent] ?? 0;

  return {
    progress,
    firstFinish: !before.faced.includes(opponent) && progress.faced.includes(opponent),
    delta: composeCampaignDelta({
      opponent,
      outcome,
      unlockedFront,
      standingBefore,
      standingAfter,
      feudKind,
    }),
  };
};

export const readStanding = (
  opponent: OpponentId,
  progress: CampaignProgress = loadCampaignProgress(),
): number => progress.standing[opponent] ?? 0;

export const readDoctrineDrift = (
  opponent: OpponentId,
  progress: CampaignProgress = loadCampaignProgress(),
): string =>
  progress.doctrineDrift[opponent] ??
  deriveDoctrineDrift(
    opponent,
    0,
    progress.seasonProgress.phase ?? "early",
  );

export const seasonLabel = (
  progress: CampaignProgress = loadCampaignProgress(),
): string => {
  const n = progress.seasonProgress.matches;
  const days = progress.seasonProgress.daysLeft ?? 0;
  const phase = (progress.seasonProgress.phase ?? "early").toUpperCase();
  return `${phase} SEASON · ${n} MATCH${n === 1 ? "" : "ES"} · ${days}D LEFT`;
};

export const seasonStarsGlyph = (stars: number): string => {
  const filled = Math.max(0, Math.min(5, Math.floor(stars)));
  return `${"★".repeat(filled)}${"☆".repeat(5 - filled)}`;
};

export const hallEntryLabel = (entry: SeasonHallEntry): string => {
  const start = new Date(entry.startedAt);
  const end = new Date(entry.endedAt || entry.startedAt);
  const fmt = (date: Date) =>
    date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const stars = entry.stars ?? seasonStars(entry.matches);
  return `${fmt(start)}–${fmt(end)} · ${entry.matches} match${entry.matches === 1 ? "" : "es"} · ${seasonStarsGlyph(stars)}`;
};
