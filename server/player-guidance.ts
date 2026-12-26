import { canPlayerMove, type BattleMonumentKind } from "./battle-rules.js";
import { costOfPower } from "./conjuring.js";
import { monumentValue, readBattleState, type Monument } from "./sovereign-engine.js";

// The one thing worth doing right now, read off the board.
//
// A player meeting Skirmish for the first time can see the field, the clock and
// a ruler talking to them, and still not know what they are supposed to do with
// any of it. The game answers "what wins" in a manual nobody opens mid-match.
//
// This answers "what now", and it is computed rather than written: the same
// ownership rules the engine moves by, the same clash arithmetic, the same
// conjuring price. So it can never suggest a march the game would refuse, and
// it never has to be kept in step with the rules by hand — which is the only
// kind of hint worth showing, because a hint that lies once is never trusted
// again.
//
// It is deliberately one line and one action. Ranking everything available
// would be a strategy guide; naming the single best move is direction.

export type GuidanceKind = "answer-terms" | "capture" | "raise" | "hold";

export type Guidance = {
  kind: GuidanceKind;
  line: string;
  /** Named so the map can highlight what the line is talking about. */
  from?: string;
  to?: string;
  /** Troops the suggested march would send. */
  troops?: number;
};

/** Every monument keeps one behind, so this is what may actually leave. */
const canSend = (monument: Monument) => Math.max(0, Math.floor(monument.troops ?? 0)) - 1;
const held = (monument: Monument) => Math.max(0, Math.floor(monument.troops ?? 0));
const shapeOf = (monument: Monument): BattleMonumentKind => {
  if (monument.kind === "castle") return "castle";
  if (monument.kind === "home") return "home";
  if (monument.kind === "outpost") return "outpost";
  return "node";
};
const asMover = (monument: Monument) => ({
  position: monument.position,
  id: monument.id ?? monument.name,
  name: monument.name,
  owner: monument.owner,
  kind: shapeOf(monument),
  originOwner: (monument.origin ??
    (monument.owner === "neutral" ? "neutral" : monument.owner)) as
    | "player"
    | "ruby"
    | "neutral",
});

/**
 * What to do this turn.
 *
 * Ordered by what actually decides the match. Terms pause the field, so they
 * come first whatever else is available. Ground is the win condition, so a
 * capture outranks a raise — a raise kills but never takes. A raise is offered
 * only when nothing marches, because that is when it teaches itself: the player
 * learns the mechanic at the moment it is the answer rather than from a manual.
 */
export const nextMove = (
  rawState: unknown,
  options: { termsStanding?: boolean } = {},
): Guidance => {
  const monuments = readBattleState(rawState).monuments ?? [];
  if (options.termsStanding)
    return {
      kind: "answer-terms",
      line: "Her terms are on the table. Answer them — nothing moves until you do.",
    };

  const mine = monuments.filter(monument => monument.owner === "player");
  const targets = monuments.filter(
    monument => monument.owner === "ruby" || monument.owner === "neutral",
  );

  // Taking ground needs more troops arriving than are standing there, and the
  // source still has to leave its own garrison behind. Only adjacent nodes.
  let best: { from: Monument; to: Monument; troops: number; score: number } | undefined;
  for (const from of mine) {
    const spare = canSend(from);
    if (spare <= 0) continue;
    for (const to of targets) {
      if (!canPlayerMove(asMover(from), asMover(to))) continue;
      const troops = held(to) + 1;
      if (spare < troops) continue;
      // The prize first, then the cheaper of two equal prizes.
      const score = monumentValue(to) * 100 - troops;
      if (!best || score > best.score) best = { from, to, troops, score };
    }
  }
  const called = (monument: Monument) => monument.displayName ?? monument.name;

  if (best)
    return {
      kind: "capture",
      line: held(best.to) === 0
        ? `${called(best.to)} stands empty. One troop from ${called(best.from)} takes it.`
        : `${called(best.to)} is held by ${held(best.to)}. Send ${best.troops} from ${called(best.from)} and it is yours.`,
      from: best.from.name,
      to: best.to.name,
      troops: best.troops,
    };

  // Nothing marches. A raise reaches what troops cannot — and this is the
  // moment the mechanic explains itself.
  const cheapest = costOfPower(1);
  const raiser = mine.find(monument => canSend(monument) >= cheapest);
  const hers = monuments.filter(monument => monument.owner === "ruby");
  const target = hers.find(monument => held(monument) > 0) ?? hers[0];
  if (raiser && target)
    return {
      kind: "raise",
      line: `Nothing of yours marches far enough. Raise something instead — tell her: "raise a golem from ${called(raiser)} against ${called(target)}".`,
      from: raiser.name,
      to: target.name,
    };

  return {
    kind: "hold",
    line: "Nothing is in reach. End the turn — your Castle is making troops.",
  };
};
