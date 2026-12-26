/**
 * In-site playtest feedback after a match starts.
 * Mirrors the Google Form questions; submits to Supabase when configured.
 */

import {
  downloadPlaytestLedger,
  playtestQuotaApplies,
  playtestQuotaExhausted,
  playtestTesterId,
  readPlaytestBag,
} from "./playtestLedger";

export type PlaytestFeedbackAnswers = {
  howMuchPlayed: string;
  enjoyment: number;
  clarity: number;
  stuckWhere: string;
  playAgain: number;
  interesting: string;
  responsesEngaging: string;
  recommend: number;
  mostBroken?: string;
  oneChange?: string;
  followUp: string;
};

export const HOW_MUCH_OPTIONS = [
  "Completed a full battle",
  "Played most of a battle",
  "Played briefly, but didn't finish",
  "Only tried onboarding or setup",
] as const;

export const STUCK_OPTIONS = [
  "Nowhere, it was clear",
  "Onboarding or kingdom setup",
  "Building and placing structures",
  "Troop movement and combat",
  "Turns, objectives, or winning",
  "Gems or other resources",
  "Chat, AI commands, or game actions",
  "Controls, icons, or interface",
] as const;

export const INTERESTING_OPTIONS = [
  "Building and developing my kingdom",
  "Making strategic decisions in battle",
  "Interacting through AI/chat",
  "Seeing the game respond to my decisions",
  "Creating or changing game elements",
  "Nothing felt particularly different yet",
] as const;

export const ENGAGING_OPTIONS = [
  "Yes, significantly",
  "Yes, somewhat",
  "No noticeable difference",
  "It made the experience more confusing or less enjoyable",
  "I didn't notice or understand this",
] as const;

export const FOLLOW_UP_OPTIONS = [
  "Yes, I'd be happy to help",
  "Maybe, depending on timing",
  "Not right now",
] as const;

const doneKey = (testerId: string) =>
  `skirmish-playtest-feedback-done-v1:${testerId}`;
const pendingKey = (testerId: string) =>
  `skirmish-playtest-feedback-pending-v1:${testerId}`;
const feedbackScope = () => playtestQuotaApplies() ? playtestTesterId() : "public";

const supabaseConfig = () => {
  const url = import.meta.env.VITE_FEEDBACK_SUPABASE_URL ?? import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_FEEDBACK_SUPABASE_ANON_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
};

export const canSendPlaytestFeedback = () => supabaseConfig() !== null;

export type PlaytestFeedbackReceipt = {
  testerId: string;
  matchId: string | null;
  submittedAt: string;
  answers: PlaytestFeedbackAnswers;
  synced: boolean;
};

export const playtestFeedbackDone = (): boolean => {
  try {
    return localStorage.getItem(doneKey(feedbackScope())) === "1";
  } catch {
    return false;
  }
};

/**
 * Ask only after THIS browser finished its match (or started one and left).
 * Shared ?t= links mint a per-browser player — other people on the same URL
 * do not inherit this browser's pending/done/quota flags.
 */
export const shouldAskPlaytestFeedback = (): boolean => {
  if (playtestFeedbackDone()) return false;
  if (playtestQuotaExhausted()) return true;
  try {
    return Boolean(localStorage.getItem(pendingKey(feedbackScope())));
  } catch {
    return false;
  }
};

export const markPlaytestFeedbackPending = (matchId: string) => {
  if (playtestFeedbackDone()) return;
  try {
    localStorage.setItem(pendingKey(feedbackScope()), JSON.stringify({ testerId: playtestTesterId(), matchId }));
  } catch {
    // private mode
  }
};

export const markPlaytestFeedbackDone = () => {
  try {
    localStorage.setItem(doneKey(feedbackScope()), "1");
    localStorage.removeItem(pendingKey(feedbackScope()));
  } catch {
    // private mode
  }
};

type FeedbackMatch = Pick<PlaytestFeedbackReceipt, "testerId" | "matchId">;

const feedbackMatch = (): FeedbackMatch => {
  try {
    const pending = localStorage.getItem(pendingKey(feedbackScope()));
    if (pending && pending !== "1") return JSON.parse(pending) as FeedbackMatch;
  } catch {
    // Fall back to the match in this tab's ledger.
  }
  const bag = readPlaytestBag();
  const last = bag.matches[bag.matches.length - 1];
  return { testerId: playtestTesterId(), matchId: bag.current?.matchId ?? last?.matchId ?? null };
};

const flushFeedback = async (answers: PlaytestFeedbackAnswers, match: FeedbackMatch) => {
  const cfg = supabaseConfig();
  if (!cfg) return false;
  try {
    const res = await fetch(`${cfg.url}/rest/v1/playtest_feedback`, {
      method: "POST",
      headers: {
        apikey: cfg.key,
        Authorization: `Bearer ${cfg.key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        tester_id: match.testerId,
        match_id: match.matchId,
        how_much_played: answers.howMuchPlayed,
        enjoyment: answers.enjoyment,
        clarity: answers.clarity,
        stuck_where: answers.stuckWhere,
        play_again: answers.playAgain,
        interesting: answers.interesting,
        responses_engaging: answers.responsesEngaging,
        recommend: answers.recommend,
        most_broken: (answers.mostBroken ?? "").slice(0, 2000),
        one_change: (answers.oneChange ?? "").slice(0, 2000),
        follow_up: answers.followUp,
      }),
      keepalive: true,
    });
    return res.ok || res.status === 201;
  } catch {
    return false;
  }
};

const recordFeedback = (answers: PlaytestFeedbackAnswers, synced: boolean, match: FeedbackMatch) => {
  const feedback: PlaytestFeedbackReceipt = {
    ...match,
    submittedAt: new Date().toISOString(),
    answers,
    synced,
  };
  try {
    sessionStorage.setItem(
      `skirmish-playtest-feedback-local:${feedback.testerId}`,
      JSON.stringify(feedback),
    );
  } catch {
    // ignore
  }
  return feedback;
};

export const downloadPlaytestFeedback = (answers: PlaytestFeedbackAnswers) => {
  downloadPlaytestLedger(recordFeedback(answers, false, feedbackMatch()));
  markPlaytestFeedbackDone();
};

export const submitPlaytestFeedback = async (
  answers: PlaytestFeedbackAnswers,
): Promise<{ ok: boolean }> => {
  const match = feedbackMatch();
  const ok = await flushFeedback(answers, match);
  if (ok) markPlaytestFeedbackDone();
  recordFeedback(answers, ok, match);
  return { ok };
};

/**
 * Browser leave dialog when a tester still owes feedback.
 * Also opens the in-site form: if they Cancel and stay, the form is waiting.
 * (Custom dialog text is impossible; Chrome uses its own "Leave site?" copy.)
 */
export const attachPlaytestFeedbackLeaveGuard = (
  onLeaveAttempt?: () => void,
) => {
  let reopenTimer: ReturnType<typeof setTimeout> | undefined;
  const openFormIfStillHere = () => {
    if (!shouldAskPlaytestFeedback()) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden")
      return;
    onLeaveAttempt?.();
  };
  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!shouldAskPlaytestFeedback()) return;
    event.preventDefault();
    event.returnValue = "";
    // Arm the form immediately; if they Cancel, it is already on screen.
    onLeaveAttempt?.();
    if (reopenTimer) clearTimeout(reopenTimer);
    reopenTimer = setTimeout(openFormIfStillHere, 50);
  };
  // A tab restored from the back/forward cache does not remount the form.
  const onPageShow = (event: PageTransitionEvent) => {
    if (event.persisted) openFormIfStillHere();
  };
  window.addEventListener("beforeunload", onBeforeUnload);
  window.addEventListener("pageshow", onPageShow);
  return () => {
    if (reopenTimer) clearTimeout(reopenTimer);
    window.removeEventListener("beforeunload", onBeforeUnload);
    window.removeEventListener("pageshow", onPageShow);
  };
};

export const feedbackComplete = (answers: Partial<PlaytestFeedbackAnswers>) =>
  Boolean(
    answers.howMuchPlayed &&
      answers.enjoyment != null &&
      answers.clarity != null &&
      answers.stuckWhere &&
      answers.playAgain != null &&
      answers.interesting &&
      answers.responsesEngaging &&
      answers.recommend != null &&
      answers.followUp,
  );
