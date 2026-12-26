import { describe, expect, it } from "vitest";
import { computeTension } from "../server/soverin/tension";
import type { StateFrame } from "../server/soverin/state-frame";

const baseFrame = (over: Partial<StateFrame> = {}): StateFrame => ({
  turn: 10,
  turnsLeft: 15,
  suddenDeath: false,
  playerScore: 10,
  rubyScore: 10,
  lead: 0,
  leadMomentum1: 0,
  leadMomentum3: 0,
  turnsSinceCapture: 0,
  turnsSinceLeadChange: 0,
  playerTroops: 20,
  rubyTroops: 20,
  troopRatio: 1,
  playerStrongholds: 0,
  rubyStrongholds: 0,
  playerHolds: {},
  rubyHolds: {},
  playerCastleThreatDist: 99,
  rubyCastleThreatDist: 99,
  frontContacts: 0,
  ...over,
});

describe("I3 tension", () => {
  it("rises when a castle is threatened", () => {
    const calm = computeTension(baseFrame({ rubyCastleThreatDist: 99, playerCastleThreatDist: 99 }));
    const hot = computeTension(baseFrame({ rubyCastleThreatDist: 2, playerCastleThreatDist: 99 }));
    expect(hot.tension).toBeGreaterThan(calm.tension);
  });

  it("rises with more front contact", () => {
    const calm = computeTension(baseFrame({ frontContacts: 0 }));
    const hot = computeTension(baseFrame({ frontContacts: 8 }));
    expect(hot.tension).toBeGreaterThan(calm.tension);
  });

  it("rises when the lead is swinging", () => {
    const calm = computeTension(baseFrame({ leadMomentum1: 0, leadMomentum3: 0 }));
    const hot = computeTension(baseFrame({ leadMomentum1: 8, leadMomentum3: -12 }));
    expect(hot.tension).toBeGreaterThan(calm.tension);
  });

  it("enters climax late in the match", () => {
    expect(computeTension(baseFrame({ turnsLeft: 2 })).phase).toBe("climax");
    expect(computeTension(baseFrame({ turnsLeft: 6 })).phase).toBe("peak");
  });
});

