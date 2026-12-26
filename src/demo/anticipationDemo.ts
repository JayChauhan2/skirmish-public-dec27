import type { MarchEvent } from "../../server/player-trajectory";
import type { ForecastAttempt } from "../../server/forecast-record";

// Showcase preset for the predictive control loop, kept in its own directory on
// purpose.
//
// The previous demo preset system lived inline in the battle map, and when it
// was removed as temporary scaffolding it took the anticipation feature's
// client wiring out with it -- 23 lines deleted by a commit whose stated job
// was dropping demo code, in a file long enough that nobody saw it go. Every
// server test stayed green, because none of them touch the client.
//
// So this seeds observations and nothing else: no board staging, no camera, no
// panel state, no turn scripting beyond who moves first. It touches exactly
// three call sites, listed here so the next person removing it knows where to
// look and can be sure they have got all of it:
//
//   src/KingdomHome.tsx        -- opens Ruby's map on the demo hash
//   src/components/RubyBattleMap.tsx (seed)  -- loads the observations
//   src/components/RubyBattleMap.tsx (open)  -- lets the player move first
//
// Deleting this directory and those three references removes the demo whole.

export const anticipationDemoHash = "demo/anticipation";

export type AnticipationDemo = {
  /** Sample march history. Labelled as sample in the panel; never presented as live play. */
  playerEvents: MarchEvent[];
  /** Sample scored claims. Verdicts are recomputed on read, so this cannot assert a hit. */
  forecastRecord: ForecastAttempt[];
  /** Both armies start near an open crossing. */
  garrisons: Record<string, number>;
};

export const isAnticipationDemo = (hash?: string) =>
  (hash ?? (typeof window === "undefined" ? "" : window.location.hash))
    .replace(/^#/, "").trim() === anticipationDemoHash;

// Eight attacks on one outpost: enough for the model to leave "learning" and
// commit to a read the player can then break.
const playerEvents: MarchEvent[] = Array.from({ length: 8 }, (_, index) => ({
  seq: index + 1, kind: "attack", target: "R-T", targetKind: "outpost",
  commitment: .8, resistance: .3,
}));

// Two early misses while the habit was still forming, then the read lands.
// Deliberately imperfect: a scorecard that never misses reads as a script,
// which is the opposite of what showing it is for.
const forecastRecord: ForecastAttempt[] = [
  { seq: 3, expected: "R-X", actual: "R-T", hit: false, confidence: .31 },
  { seq: 4, expected: "R-X", actual: "R-T", hit: false, confidence: .28 },
  { seq: 5, expected: "R-T", actual: "R-T", hit: true, confidence: .44 },
  { seq: 6, expected: "R-T", actual: "R-T", hit: true, confidence: .55 },
  { seq: 7, expected: "R-T", actual: "R-T", hit: true, confidence: .62 },
  { seq: 8, expected: "R-T", actual: "R-T", hit: true, confidence: .67 },
];

// The player can reach T from L. Ruby can counter from X.
const garrisons: Record<string, number> = {
  "R-Palace": 12, "P-Castle": 18, "R-T": 3, "R-X": 12, "P-L": 12,
};

export const readAnticipationDemo = (hash?: string): AnticipationDemo | undefined =>
  isAnticipationDemo(hash) ? { playerEvents, forecastRecord, garrisons } : undefined;
