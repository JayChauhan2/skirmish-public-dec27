// What the end card should say beyond troop counts: what she remembered and
// what she did. Pure text from the match record — no model call.

import {
  resolveSessionOutcome,
  sessionOutcomeMeta,
  type SessionOutcome,
} from "./session-outcome.js";

export type MatchEpisode = { kind: string; summary: string };

export type MatchStoryInput = {
  result?: "victory" | "defeat" | "draw";
  conclusion?: "conquest" | "time" | "surrender" | "terms" | "rival_surrender";
  /** Prefer this when the engine already named how the war ended. */
  outcome?: SessionOutcome;
  rivalName: string;
  /** Current-match counters, not the rival's bounded, cross-match memory. */
  record?: { holdings: { player: number; ruby: number }; holdingsGained: number };
  predictions?: {expected: string; actual: string; hit: boolean}[];
  episodes?: MatchEpisode[];
  playerBrokeDeals?: number;
  playerHonoredDeals?: number;
};

export type MatchStory = {
  outcome: SessionOutcome;
  eyebrow: string;
  title: string;
  /** One line under the title. */
  blurb: string;
  /** Short citations — monuments taken, deals broken, what stayed in her mind. */
  citations: string[];
};

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * Build the end-card story from her episodes and the deal record.
 * Prefer betrayal and ground changing hands; fall back to deal counts.
 */
export const matchStory = (input: MatchStoryInput): MatchStory => {
  const rival = input.rivalName.trim() || "Ruby";
  const episodes = Array.isArray(input.episodes) ? input.episodes : [];
  const broke = Math.max(0, Math.floor(Number(input.playerBrokeDeals) || 0));
  const honored = Math.max(0, Math.floor(Number(input.playerHonoredDeals) || 0));

  const outcome =
    input.outcome ??
    resolveSessionOutcome({
      result: input.result ?? "defeat",
      conclusion: input.conclusion,
    });
  const meta = sessionOutcomeMeta(outcome);

  const taken = episodes.filter((episode) => episode.kind === "gain");
  const lost = episodes.filter((episode) => episode.kind === "loss");
  const betrayals = episodes.filter((episode) => episode.kind === "betrayal");
  const deals = episodes.filter((episode) => episode.kind === "deal");

  const citations: string[] = [];

  if (betrayals.length) {
    const last = betrayals[betrayals.length - 1]!.summary.trim();
    if (last) citations.push(last);
  }

  if (taken.length) {
    citations.push(
      meta.side === "defeat"
        ? `${rival} took ${plural(taken.length, "monument", "monuments")} this match.`
        : `${rival} had taken ${plural(taken.length, "monument", "monuments")} before the field fell.`,
    );
  }

  if (lost.length && meta.side === "victory") {
    citations.push(
      `You peeled ${plural(lost.length, "holding", "holdings")} from ${rival}.`,
    );
  }

  if (broke > 0) {
    citations.push(
      `${rival} counted ${plural(broke, "broken deal", "broken deals")} against you.`,
    );
  } else if (honored > 0 && !betrayals.length) {
    citations.push(
      `${rival} counted ${plural(honored, "deal you kept", "deals you kept")}.`,
    );
  }

  if (citations.length < 2 && deals.length) {
    const last = deals[deals.length - 1]!.summary.trim();
    if (last) citations.push(last);
  }

  if (input.record) {
    citations.length = 0;
    const predictions = input.predictions ?? [];
    const last = predictions.at(-1);
    if (last) {
      const hits = predictions.filter(p => p.hit).length;
      const example = last.hit
        ? `${rival} correctly predicted your attack on ${last.actual}.`
        : `${rival} expected you to attack ${last.expected}. You attacked ${last.actual} instead.`;
      citations.push(predictions.length === 1 ? example :
        `${rival} predicted ${hits} of ${predictions.length} targets correctly. ${last.hit
          ? `Your attack on ${last.actual} was one of them.` : `You attacked ${last.actual} instead of ${last.expected}.`}`);
    } else if (input.record.holdingsGained > 0) {
      citations.push(`You took ${plural(input.record.holdingsGained, "site", "sites")}, counting recaptures.`);
    }
    if (broke || honored) citations.push(broke && honored
      ? `You kept ${plural(honored, "deal", "deals")} and broke ${broke}.`
      : broke ? `You broke ${plural(broke, "deal", "deals")}.` : `You kept ${plural(honored, "deal", "deals")}.`);
  }
  const score = input.record?.holdings;
  const scoreLine = input.conclusion === "time" && score
    ? `Final holdings: ${score.player} yours, ${score.ruby} ${rival}'s.` : "";
  return {
    outcome,
    eyebrow: meta.eyebrow,
    title: meta.title,
    blurb: [meta.blurb(rival), scoreLine].filter(Boolean).join(" "),
    citations: citations.slice(0, 3),
  };
};
