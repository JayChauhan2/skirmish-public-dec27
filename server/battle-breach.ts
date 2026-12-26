// Pure breach-confirm decisions that used to sit inside openMovePicker.
// The map still owns the modal DOM; this answers whether a move needs a
// confirmation, what the copy says, and which breaches to fire in order.

import {
  attacksBlockedByTruce,
  breachCeasefire,
  breachBridgePromise,
  breachPromise,
  playerPromisedBridges,
  playerPromisedMonuments,
  readDiplomacyState,
} from "./diplomacy-engine.js";
import type { DiplomacyAdvance } from "./diplomacy-types.js";
import { readRubyCognition } from "./ruby-cognition.js";

export type MoveBreachEval = {
  needed: boolean;
  truceBroken: boolean;
  swornOff?: string;
  bridgePledgeIndex?: number;
};

export const evaluateMoveBreach = (args: {
  attacking: boolean;
  destinationName?: string;
  crossedBridgeIndex?: number;
  diplomacy: unknown;
}): MoveBreachEval => {
  const truceBroken = args.attacking ? attacksBlockedByTruce(args.diplomacy) : false;
  const swornOff = args.destinationName
    ? playerPromisedMonuments(readDiplomacyState(args.diplomacy)).find(
        (name) => name === args.destinationName,
      )
    : undefined;
  const bridgePledgeIndex = Number.isFinite(Number(args.crossedBridgeIndex))
    ? playerPromisedBridges(readDiplomacyState(args.diplomacy)).find(
        (index) => index === Math.floor(Number(args.crossedBridgeIndex)),
      )
    : undefined;
  return {
    needed: Boolean(truceBroken || swornOff || bridgePledgeIndex !== undefined),
    truceBroken,
    swornOff,
    bridgePledgeIndex,
  };
};

export const breachConfirmCopy = (
  truceBroken: boolean,
  swornOff: string | undefined,
  bridgePledgeIndex: number | undefined,
  shortName: string,
) => ({
  heading: truceBroken ? "BREAK THE TRUCE?" : "BREAK YOUR WORD?",
  warning: truceBroken
    ? `${shortName} will remember this betrayal.`
    : swornOff
      ? `You swore to leave ${swornOff} alone. ${shortName} will remember this.`
      : `You swore not to cross the ${bridgePledgeIndex === 0 ? "NORTH BRIDGE" : "SOUTH BRIDGE"}. ${shortName} will remember this.`,
  keep: truceBroken ? "KEEP TRUCE" : "KEEP MY WORD",
  breakLabel: swornOff || truceBroken ? "ATTACK ANYWAY" : "CROSS ANYWAY",
});

/**
 * Apply truce then pledge breaches in the same order the map used to, so
 * chained state never drifts (pledge sees the post-truce state when both fire).
 */
export const applyMoveBreaches = (
  rawState: unknown,
  rawCognition: unknown,
  opts: { truceBroken: boolean; swornOff?: string; bridgePledgeIndex?: number },
): DiplomacyAdvance => {
  let state = readDiplomacyState(rawState);
  let cognition = readRubyCognition(rawCognition);
  const events: DiplomacyAdvance["events"] = [];
  if (opts.truceBroken) {
    const next = breachCeasefire(state, cognition);
    state = next.state;
    cognition = next.cognition;
    events.push(...next.events);
  }
  if (opts.swornOff) {
    const next = breachPromise(state, opts.swornOff, cognition);
    state = next.state;
    cognition = next.cognition;
    events.push(...next.events);
  }
  if (opts.bridgePledgeIndex !== undefined) {
    const next = breachBridgePromise(state, opts.bridgePledgeIndex, cognition);
    state = next.state;
    cognition = next.cognition;
    events.push(...next.events);
  }
  return { state, cognition, events };
};
