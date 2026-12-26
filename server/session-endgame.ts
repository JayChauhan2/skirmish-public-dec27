/**
 * Mid-match endgame phases — the fight gets a named spine before wipe.
 * Pure board math: mover = holdings, reader = diplomacy gates, shower = banner.
 */

export type EndgamePhase =
  | "contest"
  | "siege"
  | "last_stand"
  | "sued_for_peace";

export type EndgamePressure = "player" | "ruby" | "none";

export type EndgameState = {
  phase: EndgamePhase;
  /** Who is getting crushed (the losing side). */
  pressureOn: EndgamePressure;
  banner?: string;
  detail?: string;
  /**
   * Who may open surrender-with-terms (offer their own capitulation).
   * Contest: either. Siege / last stand: only the trailing side.
   */
  surrenderOpener: "player" | "ruby" | "either";
};

const contest = (): EndgameState => ({
  phase: "contest",
  pressureOn: "none",
  surrenderOpener: "either",
});

export const monumentHoldings = (battle?: {
  monuments?: Array<{ owner?: string }>;
}) => {
  let player = 0;
  let ruby = 0;
  for (const monument of battle?.monuments ?? []) {
    if (monument.owner === "player") player += 1;
    else if (monument.owner === "ruby") ruby += 1;
  }
  return { player, ruby };
};

/** Any surrender deal awaiting seal or refusal. */
export const surrenderPending = (state?: {
  deals?: Array<{ status?: string; clauses?: Array<{ kind?: string }> }>;
}) =>
  Boolean(
    (state?.deals ?? []).find(
      (deal) =>
        (deal.status === "proposed" || deal.status === "countered") &&
        (deal.clauses ?? []).some((clause) => clause.kind === "surrender"),
    ),
  );

export const resolveEndgame = (input: {
  player: number;
  ruby: number;
  /** Surrender terms already on the table. */
  pendingSurrender?: boolean;
}): EndgameState => {
  const player = Math.max(0, Math.floor(Number(input.player) || 0));
  const ruby = Math.max(0, Math.floor(Number(input.ruby) || 0));
  const total = player + ruby;
  if (total < 3) return contest();

  if (input.pendingSurrender) {
    const pressureOn: EndgamePressure =
      player < ruby ? "player" : ruby < player ? "ruby" : "none";
    return {
      phase: "sued_for_peace",
      pressureOn,
      banner: "SURRENDER OFFER",
      detail: "Review the surrender offer. Accept or reject it.",
      surrenderOpener: "either",
    };
  }

  if (player === ruby) return contest();

  const leader: "player" | "ruby" = player > ruby ? "player" : "ruby";
  const trailer: "player" | "ruby" = leader === "player" ? "ruby" : "player";
  const leadCount = Math.max(player, ruby);
  const trailCount = Math.min(player, ruby);
  const siegeLine = Math.ceil(total * (2 / 3));

  // Last stand: one monument left (or the board is tiny and they're at 1).
  if (trailCount <= 1 && leadCount >= total - 1) {
    return {
      phase: "last_stand",
      pressureOn: trailer,
      banner: trailer === "player" ? "YOUR LAST SITE" : "ONE ENEMY SITE LEFT",
      detail:
        trailer === "player"
          ? "You have one site left. Only you can offer to surrender."
          : "Your opponent has one site left. Only they can offer to surrender.",
      surrenderOpener: trailer,
    };
  }

  // Siege: leader owns at least two-thirds, trailer still has ground to fight for.
  if (leadCount >= siegeLine && trailCount >= 2) {
    return {
      phase: "siege",
      pressureOn: trailer,
      banner: trailer === "player" ? "YOU’RE BEHIND" : "YOU’RE AHEAD",
      detail:
        trailer === "player"
          ? "You’re behind. Only you can offer to surrender."
          : "You’re ahead. Only your opponent can offer to surrender.",
      surrenderOpener: trailer,
    };
  }

  return contest();
};

export const endgameFromBattle = (
  battle: { monuments?: Array<{ owner?: string }> } | undefined,
  state?: {
    deals?: Array<{ status?: string; clauses?: Array<{ kind?: string }> }>;
  },
): EndgameState => {
  const holdings = monumentHoldings(battle);
  return resolveEndgame({
    ...holdings,
    pendingSurrender: surrenderPending(state),
  });
};

/** Who may offer their own capitulation. */
export const canOpenSurrender = (
  who: "player" | "ruby",
  endgame: EndgameState,
): boolean =>
  endgame.surrenderOpener === "either" || endgame.surrenderOpener === who;

/**
 * Winner demanding the loser's crown — only when the player is the one under
 * pressure (or the field is still open contest / terms already out).
 */
export const canDemandPlayerSurrender = (endgame: EndgameState): boolean =>
  endgame.phase === "contest" ||
  endgame.phase === "sued_for_peace" ||
  endgame.pressureOn === "player";

export const endgameRefuseSurrenderCopy = (
  who: "player" | "ruby",
  endgame: EndgameState,
): string => {
  if (endgame.phase === "contest") return "";
  if (who === "player" && endgame.surrenderOpener === "ruby") {
    return "You’re ahead. Only I can offer to surrender.";
  }
  if (who === "ruby" && !canDemandPlayerSurrender(endgame)) {
    return "I can’t ask you to surrender yet.";
  }
  return "You can’t surrender right now.";
};
