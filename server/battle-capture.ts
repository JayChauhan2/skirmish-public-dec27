// Capture aftermath that used to live inside moveTroops / territory transfers.
// Ownership conversion meshes stay in the map; this only answers who owns the
// ground, whether the match ends, and what deferred war FX to queue.

import type { BattleOwner } from "./battle-rules.js";
import { evaluateConquestWinner } from "./conquest-map.js";

export type CaptureFxIntent = {
  team: BattleOwner;
  intensity: number;
};

export type CaptureAftermath = {
  owner: BattleOwner;
  /** +1 when the player took the monument; 0 otherwise. */
  monumentsCapturedDelta: number;
  finish?: "victory" | "defeat";
  captureFx?: CaptureFxIntent;
};

export type PendingWarFx = {
  pops: { amount: number; kind: "loss" | "gain" }[];
  finalTroops: number;
  capture?: CaptureFxIntent;
  finish?: "victory" | "defeat";
  released: boolean;
};

export type BoardMonument = {
  owner: string;
  troops?: number;
};

/** Victory / defeat from territory wipe or troop wipe. */
export const matchFinishFromBoard = (
  monuments: BoardMonument[],
  turnsLeft = 1,
): "victory" | "defeat" | undefined => {
  const winner = evaluateConquestWinner(monuments, { turnsLeft });
  if (winner === "player") return "victory";
  if (winner === "ruby") return "defeat";
  return undefined;
};

/** After a clash — owners/troops must already reflect the fight. */
export const resolveCaptureAftermath = (args: {
  captured: boolean;
  team: BattleOwner;
  ownersAfterFlip: BattleOwner[];
  monumentsAfter?: BoardMonument[];
  turnsLeft?: number;
  captureIntensity?: number;
}): CaptureAftermath | undefined => {
  const finish = matchFinishFromBoard(
    args.monumentsAfter ??
      args.ownersAfterFlip.map((owner) => ({ owner })),
    args.turnsLeft ?? 1,
  );
  if (!args.captured && !finish) return undefined;
  return {
    owner: args.team,
    monumentsCapturedDelta: args.captured && args.team === "player" ? 1 : 0,
    finish,
    ...(args.captured
      ? {
          captureFx: {
            team: args.team,
            intensity: args.captureIntensity ?? 1.8,
          } satisfies CaptureFxIntent,
        }
      : {}),
  };
};

export const buildPendingWarFx = (args: {
  pops: PendingWarFx["pops"];
  finalTroops: number;
  capture?: CaptureFxIntent;
  finish?: "victory" | "defeat";
}): PendingWarFx => ({
  pops: args.pops,
  finalTroops: args.finalTroops,
  capture: args.capture,
  finish: args.finish,
  released: false,
});

/** Skip transfers onto ground the receiver already holds. */
export const shouldApplyTerritoryTransfer = (
  currentOwner: BattleOwner | undefined,
  to: BattleOwner,
) => Boolean(currentOwner && currentOwner !== to);

export const conquestFinishFromOwners = (
  owners: BattleOwner[],
  monuments?: BoardMonument[],
  turnsLeft = 1,
): "victory" | "defeat" | undefined =>
  matchFinishFromBoard(
    monuments ?? owners.map((owner) => ({ owner })),
    turnsLeft,
  );
