import { it, expect } from "vitest";
import {
  counterTruce,
  negotiateDiplomacy,
  readDiplomacyState,
  attacksBlockedByTruce,
  truceTerms,
} from "../server/diplomacy-engine";
import { initialRubyCognition } from "../server/ruby-cognition";
import { OPPONENT_PROFILES } from "../server/rival-profiles";
const mood = initialRubyCognition();
const fleet = { target: "R-A", until: 4 };
const pending = readDiplomacyState({
  turn: 1,
  deals: [
    {
      id: "deal-1-1",
      status: "proposed",
      proposedBy: "ruby",
      proposedOnTurn: 1,
      clauses: [{ kind: "ceasefire" }],
      expiry: { endsAfterTurn: 1 },
    },
  ],
});
const counter = (text: string) => counterTruce(text, pending, {}, mood, fleet);
it.each([
  "What if I remove my blockade instead of my pikemen?",
  "I'd remove my blockade for a truce",
  "ill pull my ships back for peace",
  "What if I lift my blockade for two rounds?",
  "truce if i call off the blockade?",
])("%s", (text) => {
  const result = counter(text)!;
  expect(result.deal?.liftBlockade).toEqual(fleet);
  expect(attacksBlockedByTruce(result.state)).toBe(false);
  expect(
    counterTruce(text, result.state!, {}, mood, fleet)?.deal,
  ).toBeUndefined();
});
it.each([
  "I will move my ships closer",
  "I won't lift my blockade",
  "What happens if I lift the blockade?",
  "I'll lift your blockade",
  "I might pull my ships back",
  "I'll remove my blockade for 9 rounds",
  "I'll withdraw my fleet if you give me food",
  "I refuse to withdraw my ships",
  "I will lift my blockade next round",
  "I'd lift my blockade and take your castle",
])("leaves terms alone for %s", (text) =>
  expect(counter(text)?.deal).toBeUndefined(),
);
it("substitutes the fleet for collateral and preserves the pledge on duration changes", () => {
  const state = structuredClone(pending);
  state.deals[0].clauses.push({ kind: "hostage", from: "player", troops: 2 });
  const revised = counterTruce(
    "I'll drop my blockade",
    state,
    {},
    mood,
    fleet,
  )!;
  expect(revised.deal?.clauses).toEqual([{ kind: "ceasefire" }]);
  const longer = counterTruce(
    "make it two rounds",
    revised.state!,
    {},
    { ...mood, trust: 1 },
    fleet,
  )!;
  expect(truceTerms(longer.deal!)?.duration).toBe(2);
  expect(longer.deal?.liftBlockade).toEqual(fleet);
  expect(
    counterTruce(
      "I'll drop my blockade",
      state,
      {},
      { ...mood, sealedWord: -1 },
      fleet,
    )?.deal,
  ).toBeUndefined();
});
it("reserves a final reply", () => {
  expect(
    counterTruce(
      "I'll drop my blockade for 2 rounds",
      pending,
      { playerTurnsLeft: 4, liveContext: { tacticalSearch: true } },
      mood,
      fleet,
    )?.deal,
  ).toBeUndefined();
});
it.each(Object.values(OPPONENT_PROFILES))(
  "$shortName only signs the revised document",
  (profile) => {
    const revised = counterTruce(
      "I'd remove my blockade for a truce",
      pending,
      {},
      mood,
      fleet,
      profile,
    )!;
    expect(revised.reply).toMatch(/ships|river/);
    const sign = (text: string) =>
      negotiateDiplomacy(
        {},
        text,
        revised.state,
        mood,
        undefined,
        Infinity,
        false,
        profile,
      );
    for (const stale of ["yes", "__confirm_truce__", "__deal:deal-1-1:accept"])
      expect(sign(stale).dealAccepted).toBeUndefined();
    const accepted = sign("__deal:" + revised.deal!.id + ":accept");
    expect(accepted.dealAccepted?.liftBlockade).toEqual(fleet);
    expect(attacksBlockedByTruce(accepted.state)).toBe(true);
    expect(accepted.tributeTransfer).toBeUndefined();
  },
);
