import { frontierIds, frontiers, type FrontierId } from "../server/frontiers"
import {
  isSovereignUnlocked,
  SOVEREIGN_CHAIN,
  standingTone,
  unlockHint,
  type CampaignProgress,
  type StandingTone,
} from "./campaignProgress";
import {
  opponentProfile,
  type OpponentId,
} from "../server/rival-profiles";
import { rivalryStance } from "../server/ruby-rivalry";

/**
 * Between-match court chatter — closed catalog, zero model calls.
 * Named Advisor asides mid-match (threat_read / …) stay a later checklist item.
 */

export type CourtAdvisor = {
  name: string;
  title: string;
};

export type CourtChatterKind =
  | "welcome"
  | "unlock"
  | "feud"
  | "standing"
  | "season"
  | "march";

export type CourtChatter = {
  advisor: CourtAdvisor;
  kind: CourtChatterKind;
  /** One short line the player can read in under 3s. */
  line: string;
  /** Which rival the line is about, when any. */
  about?: OpponentId;
};

/** One authored court voice per Sovereign — lobby guidance only. */
export const COURT_ADVISORS: Record<OpponentId, CourtAdvisor> = {
  "Empress Ruby": { name: "Warden Crumb", title: "Crimson Court" },
  "Queen Marigold": { name: "Herald Pep", title: "Sunstone Court" },
  "Duke Bramble": { name: "Ranger Moss", title: "Frostpine Court" },
  ...Object.fromEntries(frontierIds.map(id=>[id,{name:frontiers[id].advisor,title:frontiers[id].realm+" Court"}])) as Record<FrontierId,CourtAdvisor>,
  "Lord Cinder": { name: "Forge-Scribe Ash", title: "Emberforge Court" },
};

const STANDING_LINES: Record<
  Exclude<StandingTone, "unknown">,
  (short: string, subject: string) => string
> = {
  hostile: (short, subject) =>
    `${short}'s court smells steel. March ready — ${subject.toLowerCase()} will not open soft.`,
  cold: (short) =>
    `${short} keeps the table cold. Watch for short truces and sharp counters.`,
  unsettled: (short) =>
    `${short} still weighs you. One clean fight will write the standing.`,
  wary: (short, subject) =>
    `${short} grants wary respect. ${subject} may hear terms — do not waste them.`,
  respect: (short, subject) =>
    `${short} names you a peer. Press the field, or seal peace while ${subject.toLowerCase()} listens.`,
};

const SEASON_LINES = {
  early: "Season is young. First fights write the Hall — pick a keep and march.",
  mid: "Mid-season hardens the roads. Soft wars cost more than they buy.",
  late: "Late season. Courts spend little on soft wars — finish what you started.",
} as const;

const nextOpenFront = (progress: CampaignProgress): OpponentId => {
  for (const id of SOVEREIGN_CHAIN) {
    if (isSovereignUnlocked(id, progress) && !progress.faced.includes(id)) {
      return id;
    }
  }
  let pick: OpponentId = "Empress Ruby";
  let best = 0;
  for (const id of SOVEREIGN_CHAIN) {
    const standing = Math.abs(progress.standing[id] ?? 0);
    if (standing >= best) {
      best = standing;
      pick = id;
    }
  }
  return pick;
};

const feudLine = (opponent: OpponentId, rivalry: unknown): string | undefined => {
  const profile = opponentProfile(opponent);
  const Voice = profile.pronouns.subject === "she" ? "She" : "He";
  const stance = rivalryStance(rivalry, Voice);
  if (stance.kind === "betrayed") {
    return `Feud still hot with ${profile.shortName}. ${Voice} remembers the break — expect steel first.`;
  }
  if (stance.kind === "honored") {
    return `${profile.shortName} honored the last seal. ${Voice} may still deal — do not spend that trust cheap.`;
  }
  return undefined;
};

/**
 * Derive one court line from ledger / rivalry / season — never free text from storage.
 * Pass `rivalryFor` from the browser (`loadStoredRivalry`) so tests stay pure.
 */
export const resolveCourtChatter = (input: {
  progress: CampaignProgress;
  focus?: OpponentId | null;
  rivalryFor?: (id: OpponentId) => unknown;
}): CourtChatter => {
  const progress = input.progress;
  const rivalryFor = input.rivalryFor ?? (() => undefined);
  const focus = input.focus ?? null;

  if (focus) {
    const advisor = COURT_ADVISORS[focus];
    const profile = opponentProfile(focus);
    const Voice = profile.pronouns.subject === "she" ? "She" : "He";

    if (!isSovereignUnlocked(focus, progress)) {
      return {
        advisor,
        kind: "unlock",
        about: focus,
        line:
          unlockHint(focus) ||
          `That front stays shut until the prior keep falls into memory.`,
      };
    }

    const feud = feudLine(focus, rivalryFor(focus));
    if (feud) {
      return { advisor, kind: "feud", about: focus, line: feud };
    }

    if (progress.faced.includes(focus)) {
      const tone = standingTone(progress.standing[focus]);
      if (tone !== "unknown") {
        return {
          advisor,
          kind: "standing",
          about: focus,
          line: STANDING_LINES[tone](profile.shortName, Voice),
        };
      }
    }

    const phase = progress.seasonProgress.phase ?? "early";
    if (phase === "late" || phase === "mid") {
      return {
        advisor,
        kind: "season",
        about: focus,
        line: `${SEASON_LINES[phase]} ${profile.shortName}'s keep is open.`,
      };
    }

    return {
      advisor,
      kind: "march",
      about: focus,
      line: `${profile.realm} waits. Tap Challenge when your host is ready.`,
    };
  }

  if (progress.faced.length === 0) {
    return {
      advisor: COURT_ADVISORS["Empress Ruby"],
      kind: "welcome",
      about: "Empress Ruby",
      line: "The map opens at Crimson Court. March Ruby first — the other keeps wake after.",
    };
  }

  const next = nextOpenFront(progress);
  const advisor = COURT_ADVISORS[next];
  const profile = opponentProfile(next);
  const feud = feudLine(next, rivalryFor(next));
  if (feud) {
    return { advisor, kind: "feud", about: next, line: feud };
  }

  const phase = progress.seasonProgress.phase ?? "early";
  if (phase === "late") {
    return {
      advisor,
      kind: "season",
      about: next,
      line: SEASON_LINES.late,
    };
  }

  if (!progress.faced.includes(next)) {
    return {
      advisor,
      kind: "march",
      about: next,
      line: `${profile.shortName}'s keep is the open road. Drag the map, tap the pin, march.`,
    };
  }

  const tone = standingTone(progress.standing[next]);
  if (tone !== "unknown") {
    const Voice = profile.pronouns.subject === "she" ? "She" : "He";
    return {
      advisor,
      kind: "standing",
      about: next,
      line: STANDING_LINES[tone](profile.shortName, Voice),
    };
  }

  return {
    advisor: COURT_ADVISORS["Empress Ruby"],
    kind: "welcome",
    line: SEASON_LINES[phase],
  };
};
