/** Why a session ended, including territory decisions and draws at the turn limit. */

export type SessionOutcome =
  | "total_conquest"
  | "sued_for_peace"
  | "terms_sealed"
  | "overrun"
  | "yielded"
  | "territory_victory"
  | "territory_defeat"
  | "stalemate";

export type SessionOutcomeMeta = {
  id: SessionOutcome;
  /** Short eyebrow above the title. */
  eyebrow: string;
  title: string;
  /** Fallback blurb when match-story has nothing richer. */
  blurb: (rival: string) => string;
  /** Player-facing result for SFX / campaign unlocks. */
  side: "victory" | "defeat" | "draw";
};

export const SESSION_OUTCOMES: Record<SessionOutcome, SessionOutcomeMeta> = {
  territory_victory: {
    id: "territory_victory", eyebrow: "TURN LIMIT REACHED", title: "TERRITORY VICTORY",
    blurb: rival => `You scored more points than ${rival} when the turns ran out.`, side: "victory",
  },
  territory_defeat: {
    id: "territory_defeat", eyebrow: "TURN LIMIT REACHED", title: "TERRITORY DEFEAT",
    blurb: rival => `${rival} scored more points when the turns ran out.`, side: "defeat",
  },
  stalemate: {
    id: "stalemate", eyebrow: "TURN LIMIT REACHED", title: "STALEMATE",
    blurb: rival => `You and ${rival} finished with the same score. The battle ends in a draw.`, side: "draw",
  },
  total_conquest: {
    id: "total_conquest",
    eyebrow: "THE FIELD IS YOURS",
    title: "TOTAL CONQUEST",
    blurb: (rival) =>
      `You captured every site and defeated ${rival}.`,
    side: "victory",
  },
  sued_for_peace: {
    id: "sued_for_peace",
    eyebrow: "YOUR OPPONENT SURRENDERED",
    title: "VICTORY",
    blurb: (rival) =>
      `${rival} surrendered. You accepted the surrender and won the battle.`,
    side: "victory",
  },
  terms_sealed: {
    id: "terms_sealed",
    eyebrow: "PEACE AGREEMENT",
    title: "TERMS SEALED",
    blurb: (rival) =>
      `You and ${rival} agreed to end the battle.`,
    side: "victory",
  },
  overrun: {
    id: "overrun",
    eyebrow: "THE FIELD IS LOST",
    title: "OVERRUN",
    blurb: (rival) =>
      `${rival} captured every site.`,
    side: "defeat",
  },
  yielded: {
    id: "yielded",
    eyebrow: "YOU LAID DOWN ARMS",
    title: "YIELDED",
    blurb: (rival) =>
      `You surrendered. ${rival} won the battle.`,
    side: "defeat",
  },
};

export const sessionOutcomeMeta = (id: SessionOutcome): SessionOutcomeMeta =>
  SESSION_OUTCOMES[id];

/** Map legacy victory/defeat + how it ended into a named outcome. */
export const resolveSessionOutcome = (input: {
  result: "victory" | "defeat" | "draw";
  conclusion?: "conquest" | "time" | "surrender" | "terms" | "rival_surrender";
}): SessionOutcome => {
  const { result, conclusion } = input;
  if (conclusion === "time") return result === "draw" ? "stalemate" : result === "victory" ? "territory_victory" : "territory_defeat";
  if (conclusion === "surrender") return "yielded";
  if (conclusion === "rival_surrender") return "sued_for_peace";
  if (conclusion === "terms") return "terms_sealed";
  if (result === "victory") return "total_conquest";
  return "overrun";
};

export const isSessionOutcome = (value: unknown): value is SessionOutcome =>
  typeof value === "string" && value in SESSION_OUTCOMES;
