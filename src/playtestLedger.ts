import type { DecisionSample } from "./localRuby";
import type { PlaytestFeedbackReceipt } from "./playtestFeedback";
import { startVisit, visitId, visitMatch, frameReport } from "./playtestSession";
/**
 * Playtest ledger — shared campaign link (?t=playtest) mints a stable per-browser
 * player id, match events in memory, flush to Supabase when configured.
 *
 * Also records session-level onboarding and lobby feature use (Adeetya metrics).
 *
 * Escape hatch for a known person: ?t=playtest&p=adeetya
 */

export type PlaytestCommand = {
  t: number;
  name: string;
  detail?: Record<string, unknown>;
  /** ms since previous command in this match (0 for first). */
  gapMs: number;
};

export type PlaytestMatchRecord = {
  opponentRuntime?: {
    turn: number; chat: number; retried: number; recovered: number;
    failed: number; totalMs: number; maxMs: number;
  };
  matchId: string;
  sessionId?: string;
  testerId: string;
  /** Shared ?t= wave / cohort code. */
  campaign?: string;
  opponent: string;
  practice: boolean;
  exhibition?: boolean;
  startedAt: number;
  endedAt?: number;
  timePlayedMs?: number;
  result?: "victory" | "defeat" | "draw" | "retreat" | "unknown";
  commands: PlaytestCommand[];
  uniqueCommands: string[];
  avgGapMs?: number;
  /** Player turns completed (end-turn presses). */
  turnsPlayed?: number;
  /** Turns left on the clock when the match ended. */
  turnsLeftWhenEnded?: number;
  /** Legacy elapsed times, including a final partial turn when present. */
  turnDurationsMs?: number[];
  boardClicks?: number;
  chatSends?: number;
  featuresUsed?: string[];
  /** 1-based turn index when they retreated (incl. mid-turn). */
  leaveAtTurn?: number;
};

type PlaytestBag = {
  testerId: string;
  campaign: string | null;
  matches: PlaytestMatchRecord[];
  /** Open match being written. */
  current: PlaytestMatchRecord | null;
  /** Lobby / onboarding events for the whole visit. */
  sessionEvents: PlaytestCommand[];
};

type MatchScratch = {
  turnStartedAt?: number;
  boardClicks: number;
  chatSends: number;
  features: Set<string>;
};

const STORAGE_KEY = "skirmish-playtest-bag-v1";
/** One finished match per minted player id — persists across reloads. */
const quotaKey = (testerId: string) => `skirmish-playtest-quota-v1:${testerId}`;
/** Stable player slug for a campaign on this browser. */
const playerKey = (campaign: string) =>
  `skirmish-playtest-player-v1:${campaign}`;
/** True only when this page was opened with a campaign link. The bare site is unlimited. */
let quotaLinked = false;

let bag: PlaytestBag = {
  testerId: "anon",
  campaign: null,
  matches: [],
  current: null,
  sessionEvents: [],
};

let scratch: MatchScratch = {
  boardClicks: 0,
  chatSends: 0,
  features: new Set(),
};

const newId = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

const sanitizeCode = (raw: string, max = 48) =>
  raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, max) || null;

const readQueryParam = (name: string): string | null => {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const raw = params.get(name);
  if (!raw) return null;
  return sanitizeCode(raw);
};

const readQueryCampaign = (): string | null =>
  readQueryParam("t") || readQueryParam("tester");

const readForcedPlayer = (): string | null =>
  readQueryParam("p") || readQueryParam("player");

const mintOrReusePlayer = (campaign: string, forced: string | null): string => {
  if (forced) return forced;
  try {
    const existing = localStorage.getItem(playerKey(campaign));
    if (existing && sanitizeCode(existing)) return sanitizeCode(existing)!;
    const minted = newId();
    localStorage.setItem(playerKey(campaign), minted);
    return minted;
  } catch {
    return newId();
  }
};

const persistBag = () => {
  try {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        testerId: bag.testerId,
        campaign: bag.campaign,
        matches: bag.matches,
        sessionEvents: bag.sessionEvents,
      }),
    );
  } catch {
    // quota / private mode
  }
};

const restoreBag = () => {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as {
      testerId?: string;
      campaign?: string | null;
      matches?: PlaytestMatchRecord[];
      sessionEvents?: PlaytestCommand[];
    };
    if (parsed.testerId) bag.testerId = parsed.testerId;
    if (parsed.campaign !== undefined) bag.campaign = parsed.campaign;
    if (Array.isArray(parsed.matches)) bag.matches = parsed.matches;
    if (Array.isArray(parsed.sessionEvents)) bag.sessionEvents = parsed.sessionEvents;
  } catch {
    // ignore
  }
};

const pushEvent = (
  list: PlaytestCommand[],
  name: string,
  detail?: Record<string, unknown>,
) => {
  const now = Date.now();
  const prev = list[list.length - 1];
  const gapMs = prev ? Math.max(0, now - prev.t) : 0;
  list.push({ t: now, name, detail, gapMs });
};

/** Call once on boot. */
export const initPlaytestLedger = (): string => {
  bag = {
    testerId: "anon",
    campaign: null,
    matches: [],
    current: null,
    sessionEvents: [],
  };
  scratch = { boardClicks: 0, chatSends: 0, features: new Set() };
  restoreBag();
  const priorTester = bag.testerId;
  const campaign = readQueryCampaign();
  const forced = readForcedPlayer();
  quotaLinked = Boolean(campaign);
  if (campaign) {
    bag.campaign = campaign;
    const player = mintOrReusePlayer(campaign, forced);
    bag.testerId = `${campaign}-${player}`;
  } else if (bag.campaign || !bag.testerId || bag.testerId === "anon") {
    let stored: string | null = null;
    try { stored = sessionStorage.getItem("skirmish-playtest-tester"); }
    catch { /* Storage denied. Keep this visit in memory. */ }
    bag.testerId = (!bag.campaign && stored) || `anon-${newId()}`;
  }
  try { sessionStorage.setItem("skirmish-playtest-tester", bag.testerId); }
  catch { /* Storage denied or full. */ }
  bag.campaign = campaign;
  if (priorTester !== bag.testerId) { bag.matches = []; bag.sessionEvents = []; }
  startVisit(bag.testerId, campaign, () => ({
    matches: bag.matches.filter(m => m.sessionId === visitId()).slice(-30)
      .map(m => ({ id: m.matchId, result: m.result })),
    steps: bag.sessionEvents.slice(-40).map(e => [e.name, e.t, e.detail?.step, e.detail?.action]),
    turns: bag.current?.turnsPlayed ?? null,
    lastActions: bag.current?.commands.slice(-20).map(e => [e.name, e.t]),
    performance: frameReport(),
  }), supabaseConfig, () => { bag.matches = []; bag.sessionEvents = []; });
  persistBag();
  return bag.testerId;
};

export const playtestTesterId = () => bag.testerId;

/** Shared ?t= cohort, or null on the bare site. */
export const playtestCampaign = () => bag.campaign;

/** Campaign links (?t= / ?tester=) get one match per minted player. Bare site does not. */
export const playtestQuotaApplies = () => quotaLinked;

/** True when this minted player already used their one match. */
export const playtestQuotaExhausted = (): boolean => {
  if (!quotaLinked) return false;
  try {
    return localStorage.getItem(quotaKey(bag.testerId)) === "1";
  } catch {
    return false;
  }
};

const markPlaytestQuotaUsed = () => {
  if (!quotaLinked) return;
  try {
    localStorage.setItem(quotaKey(bag.testerId), "1");
  } catch {
    // private mode
  }
};

export const beginPlaytestMatch = (input: {
  opponent: string;
  practice?: boolean;
  exhibition?: boolean;
}): string | null => {
  if (playtestQuotaExhausted()) return null;
  if (bag.current) return bag.current.matchId;
  const matchId = newId();
  bag.current = {
    matchId,
    sessionId: visitId(),
    testerId: bag.testerId,
    campaign: bag.campaign ?? undefined,
    opponent: input.opponent,
    practice: Boolean(input.practice),
    exhibition: Boolean(input.exhibition),
    startedAt: Date.now(),
    commands: [],
    uniqueCommands: [],
    turnsPlayed: 0,
    turnDurationsMs: [],
    boardClicks: 0,
    chatSends: 0,
    featuresUsed: [],
  };
  scratch = {
    boardClicks: 0,
    chatSends: 0,
    features: new Set(),
  };
  visitMatch(matchId);
  return matchId;
};

export const logPlaytestCommand = (
  name: string,
  detail?: Record<string, unknown>,
) => {
  const match = bag.current;
  if (!match) {
    pushEvent(bag.sessionEvents, name, detail);
    persistBag();
    return;
  }
  pushEvent(match.commands, name, detail);
  if (!match.uniqueCommands.includes(name)) match.uniqueCommands.push(name);
  if (name === "field_chat") {
    scratch.chatSends += 1;
    match.chatSends = scratch.chatSends;
  }
  scratch.features.add(name);
  match.featuresUsed = [...scratch.features];
};

/** Lobby / onboarding — always session-scoped. */
export const logPlaytestSession = (
  name: string,
  detail?: Record<string, unknown>,
) => {
  pushEvent(bag.sessionEvents, name, detail);
  persistBag();
};

export const logOnboardingStep = (
  step: number,
  action: "next" | "skip" | "complete" | "start",
  label?: string,
) => {
  logPlaytestSession("onboarding", { step, action, label });
};

export const logFeatureUsed = (feature: string) => {
  if (bag.current) {
    scratch.features.add(feature);
    bag.current.featuresUsed = [...scratch.features];
    logPlaytestCommand("feature_used", { feature });
    return;
  }
  logPlaytestSession("feature_used", { feature });
};

export const logBoardClick = (detail?: Record<string, unknown>) => {
  if (!bag.current) return;
  scratch.boardClicks += 1;
  bag.current.boardClicks = scratch.boardClicks;
  // Bound the event payload while keeping the exact total in match_summary.
  if (scratch.boardClicks > 100) return;
  logPlaytestCommand("board_click", {
    ...detail,
    total: scratch.boardClicks,
  });
};

export const notePlaytestTurnStart = () => {
  if (!bag.current || scratch.turnStartedAt !== undefined) return;
  scratch.turnStartedAt = Date.now();
  logPlaytestCommand("turn_start", {
    turn: (bag.current.turnsPlayed ?? 0) + 1,
  });
};

export const notePlaytestTurnEnd = (turnsLeft?: number) => {
  const match = bag.current;
  if (!match) return;
  const started = scratch.turnStartedAt;
  if (started === undefined) return;
  const durationMs = Math.max(0, Date.now() - started);
  match.turnsPlayed = (match.turnsPlayed ?? 0) + 1;
  match.turnDurationsMs = [...(match.turnDurationsMs ?? []), durationMs];
  scratch.turnStartedAt = undefined;
  logPlaytestCommand("turn_end", {
    turn: match.turnsPlayed,
    durationMs,
    turnsLeft,
  });
};

export const endPlaytestMatch = (
  result: PlaytestMatchRecord["result"] = "unknown",
  options?: { turnsLeft?: number },
) => {
  const match = bag.current;
  if (!match) return null;
  let abandonedTurn = false;
  // Mid-turn leave still counts the open turn's clock.
  if (scratch.turnStartedAt !== undefined) {
    abandonedTurn = true;
    const durationMs = Math.max(0, Date.now() - scratch.turnStartedAt);
    match.turnDurationsMs = [...(match.turnDurationsMs ?? []), durationMs];
    scratch.turnStartedAt = undefined;
    logPlaytestCommand(result === "retreat" ? "turn_abandoned" : "turn_interrupted", {
      turn: (match.turnsPlayed ?? 0) + 1,
      durationMs,
      turnsLeft: options?.turnsLeft,
    });
  }
  match.endedAt = Date.now();
  match.timePlayedMs = match.endedAt - match.startedAt;
  match.result = result;
  if (options?.turnsLeft !== undefined) {
    match.turnsLeftWhenEnded = options.turnsLeft;
  }
  match.boardClicks = scratch.boardClicks;
  match.chatSends = scratch.chatSends;
  match.featuresUsed = [...scratch.features];
  if (result === "retreat") {
    match.leaveAtTurn = (match.turnsPlayed ?? 0) + (abandonedTurn ? 1 : 0);
    logPlaytestCommand("leave_match", {
      leaveAtTurn: match.leaveAtTurn,
      turnsPlayed: match.turnsPlayed ?? 0,
      turnsLeft: match.turnsLeftWhenEnded,
    });
  }
  const gaps = match.commands.map((c) => c.gapMs).filter((g) => g > 0);
  match.avgGapMs = gaps.length
    ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length)
    : 0;
  // One rollup event so Supabase `commands` jsonb carries Adeetya metrics
  // without requiring new columns (unknown columns would 400 the insert).
  logPlaytestCommand("match_summary", {
    telemetryVersion: 2,
    sessionMetricsVersion: 1,
    sessionId: match.sessionId,
    performance: frameReport(),
    opponentRuntime: match.opponentRuntime,
    exhibition: match.exhibition,
    campaign: match.campaign ?? bag.campaign,
    turnsPlayed: match.turnsPlayed ?? 0,
    turnsLeftWhenEnded: match.turnsLeftWhenEnded ?? null,
    turnDurationsMs: match.turnDurationsMs ?? [],
    completedTurnDurationsMs: match.turnDurationsMs?.slice(0, match.turnsPlayed ?? 0) ?? [],
    boardClicks: match.boardClicks ?? 0,
    chatSends: match.chatSends ?? 0,
    featuresUsed: match.featuresUsed ?? [],
    leaveAtTurn: match.leaveAtTurn ?? null,
    sessionEventCount: bag.sessionEvents.length,
    sessionEvents: bag.sessionEvents,
  });
  bag.matches.push(match);
  bag.current = null;
  scratch = { boardClicks: 0, chatSends: 0, features: new Set() };
  // Any ended match (incl. retreat) counts — queen turns already burned API.
  markPlaytestQuotaUsed();
  persistBag();
  void flushMatchToSupabase(match);
  visitMatch(null);
  return match;
};

export const readPlaytestBag = (): PlaytestBag => ({
  testerId: bag.testerId,
  campaign: bag.campaign,
  matches: [...bag.matches],
  current: bag.current
    ? { ...bag.current, commands: [...bag.current.commands] }
    : null,
  sessionEvents: [...bag.sessionEvents],
});

export const downloadPlaytestLedger = (feedback?: PlaytestFeedbackReceipt) => {
  const payload = {
    testerId: bag.testerId,
    campaign: bag.campaign,
    sessionId: visitId(),
    exportedAt: new Date().toISOString(),
    sessionEvents: bag.sessionEvents,
    matches: bag.matches,
    openMatch: bag.current,
    feedback,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `skirmish-playtest-${bag.testerId}.json`;
  a.click();
  URL.revokeObjectURL(url);
};

const supabaseConfig = () => {
  const url = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.replace(
    /\/$/,
    "",
  );
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (!url || !key) return null;
  return { url, key };
};

const flushMatchToSupabase = async (match: PlaytestMatchRecord) => {
  const cfg = supabaseConfig();
  if (!cfg) return;
  try {
    const body = JSON.stringify({
      match_id: match.matchId,
      tester_id: match.testerId,
      opponent: match.opponent,
      practice: match.practice,
      started_at: new Date(match.startedAt).toISOString(),
      ended_at: match.endedAt ? new Date(match.endedAt).toISOString() : null,
      time_played_ms: match.timePlayedMs ?? null,
      result: match.result ?? null,
      command_count: match.commands.length,
      unique_commands: match.uniqueCommands,
      avg_gap_ms: match.avgGapMs ?? null,
      commands: match.commands,
    });
    const response = await fetch(`${cfg.url}/rest/v1/playtest_matches`, {
      method: "POST",
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body,
      keepalive: new Blob([body]).size < 60 * 1024,
    });
    if (!response.ok) console.warn("Match analytics rejected", response.status);
  } catch {
    console.warn("Match analytics unavailable. Session copy retained when storage permits.");
  }
};

export const playtestSupabaseConfigured = () => Boolean(supabaseConfig());


// A retry belongs to the original request. Never count it as a player command.
export function noteOpponentDecision(sample: DecisionSample) {
  if (!bag.current) return;
  const counts = bag.current.opponentRuntime ??= {
    turn: 0, chat: 0, retried: 0, recovered: 0, failed: 0, totalMs: 0, maxMs: 0,
  };
  counts[sample.mode]++;
  if (sample.retried) counts.retried++;
  if (sample.failed) counts.failed++;
  else if (sample.retried) counts.recovered++;
  counts.totalMs += sample.elapsedMs;
  counts.maxMs = Math.max(counts.maxMs, sample.elapsedMs);
}
