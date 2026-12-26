/**
 * Mid-match Director beats — short named toasts from real board/deal deltas.
 * Quiet is allowed. No LLM.
 */

import { captureSwing } from "./stronghold-roles.js";
import type { EndgamePhase, EndgamePressure } from "./session-endgame.js";

export type DirectorBeatId =
  | "field_flips"
  | "pressure_on_you"
  | "you_push"
  | "siege"
  | "last_stand"
  | "terms_on_table"
  | "break_of_faith";

export type DirectorBeatFace =
  | "OBSERVING"
  | "CALCULATING"
  | "JUDGING"
  | "HUNTING"
  | "FURIOUS"
  | "DESPERATE";

export type DirectorBeat = {
  id: DirectorBeatId;
  line: string;
  face: DirectorBeatFace;
  /** New endgame phase — ignores the 3-turn cooldown. */
  urgent?: boolean;
};

export type DirectorBeatSnapshot = {
  turn: number;
  player: number;
  ruby: number;
  endgamePhase: EndgamePhase;
  sharedTurns?: number;
  rubyCastles?: number;
  pressureOn: EndgamePressure;
  termsOnTable: boolean;
  /** One-shot pulse: a truce/spare was just breached. */
  faithBroken?: boolean;
};

export type DirectorBeatMemory = {
  lastBeatTurn?: number;
};

const COOLDOWN_TURNS = 3;

const leaderOf = (
  player: number,
  ruby: number,
): "player" | "ruby" | "tie" => {
  if (player > ruby) return "player";
  if (ruby > player) return "ruby";
  return "tie";
};

const cooled = (
  next: DirectorBeatSnapshot,
  memory: DirectorBeatMemory,
  urgent?: boolean,
) => {
  if (urgent) return false;
  if (memory.lastBeatTurn === undefined) return false;
  return next.turn - memory.lastBeatTurn < COOLDOWN_TURNS;
};

/**
 * Compare previous board/deal snapshot to the next one.
 * First sample (no prev) is always quiet — establishes the baseline.
 */
export const resolveDirectorBeat = (
  prev: DirectorBeatSnapshot | undefined,
  next: DirectorBeatSnapshot,
  memory: DirectorBeatMemory = {},
): DirectorBeat | null => {
  if (!prev) return null;

  // Priority: faith → endgame enter → terms → lead flip → pressure / push.
  if (next.faithBroken && !prev.faithBroken) {
    const beat: DirectorBeat = {
      id: "break_of_faith",
      line: "The deal was broken. Open Diplomacy to see why.",
      face: "FURIOUS",
      urgent: true,
    };
    if (!cooled(next, memory, beat.urgent)) return beat;
  }

  if (
    next.endgamePhase === "siege" &&
    prev.endgamePhase !== "siege"
  ) {
    const gap = next.ruby - next.player;
    const maxSwing = next.sharedTurns === undefined ? Infinity
      : captureSwing(Math.ceil(next.sharedTurns / 2),next.rubyCastles ?? 0);
    const beat: DirectorBeat = {
      id: "siege",
      line: next.pressureOn !== "player" ? "You’re ahead. Defend your strongholds."
        : gap > maxSwing ? "Even your biggest captures won’t close the gap."
        : gap === maxSwing ? "You need the biggest captures every turn just to tie."
        : next.rubyCastles ? "Taking a castle moves 3 points from your rival to you."
        : "You’re behind. Taking a stronghold adds 2 points and costs your rival 2.",
      face: next.pressureOn === "player" ? "HUNTING" : "DESPERATE",
      urgent: true,
    };
    if (!cooled(next, memory, beat.urgent)) return beat;
  }

  if (
    next.endgamePhase === "last_stand" &&
    prev.endgamePhase !== "last_stand"
  ) {
    const beat: DirectorBeat = {
      id: "last_stand",
      line: next.pressureOn === "player" ? "Defend your last site" : "Capture their last site to win",
      face: next.pressureOn === "player" ? "FURIOUS" : "DESPERATE",
      urgent: true,
    };
    if (!cooled(next, memory, beat.urgent)) return beat;
  }

  if (next.termsOnTable && !prev.termsOnTable) {
    const beat: DirectorBeat = {
      id: "terms_on_table",
      line: "Open Diplomacy to answer the offer.",
      face: "JUDGING",
    };
    if (!cooled(next, memory, beat.urgent)) return beat;
  }

  const prevLead = leaderOf(prev.player, prev.ruby);
  const nextLead = leaderOf(next.player, next.ruby);
  if (
    prevLead !== "tie" &&
    nextLead !== "tie" &&
    prevLead !== nextLead
  ) {
    const beat: DirectorBeat = {
      id: "field_flips",
      line: nextLead === "player" ? "YOU TAKE THE LEAD" : "YOU LOST THE LEAD",
      face: "CALCULATING",
    };
    if (!cooled(next, memory, beat.urgent)) return beat;
  }

  const nextEdge = next.ruby - next.player;
  const prevEdge = prev.ruby - prev.player;
  if (nextEdge >= 2 && nextEdge > prevEdge) {
    const beat: DirectorBeat = {
      id: "pressure_on_you",
      line: `YOU TRAIL BY ${nextEdge} POINTS`,
      face: "HUNTING",
    };
    if (!cooled(next, memory, beat.urgent)) return beat;
  }

  const nextPush = next.player - next.ruby;
  const prevPush = prev.player - prev.ruby;
  if (nextPush >= 2 && nextPush > prevPush) {
    const beat: DirectorBeat = {
      id: "you_push",
      line: `YOU LEAD BY ${nextPush} POINTS`,
      face: "DESPERATE",
    };
    if (!cooled(next, memory, beat.urgent)) return beat;
  }

  return null;
};
