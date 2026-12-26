import { MATCH_TURN_LIMIT } from "../battle-clock.js";
import type { StateFrame } from "./state-frame.js";

export type TensionPhase = "setup" | "build" | "peak" | "release" | "climax";

export type TensionRead = {
  tension: number;
  phase: TensionPhase;
};

const clampUnit = (value: number) => Math.max(0, Math.min(1, value));

const phaseFrom = (turnsLeft: number): TensionPhase => {
  if (turnsLeft <= 3) return "climax";
  if (turnsLeft <= 7) return "peak";
  if (turnsLeft <= 12) return "build";
  if (turnsLeft <= 18) return "setup";
  return "setup";
};

export const computeTension = (frame: StateFrame): TensionRead => {
  const turnsLeft = Math.max(0, Math.floor(frame.turnsLeft ?? 0));

  // Contested board: how much contact exists near the front.
  const contact = clampUnit((frame.frontContacts ?? 0) / 8);

  // Volatility: lead is swinging recently.
  const volatility = clampUnit(
    (Math.abs(frame.leadMomentum1 ?? 0) + Math.abs(frame.leadMomentum3 ?? 0)) /
      30,
  );

  // Threat: either castle could realistically be reached soon.
  const castleThreatDist = Math.min(
    frame.playerCastleThreatDist ?? 99,
    frame.rubyCastleThreatDist ?? 99,
  );
  const castleThreat = clampUnit(1 - castleThreatDist / 10);

  // Endgame: game is nearing the end of the shared clock.
  const endgame = clampUnit(1 - turnsLeft / MATCH_TURN_LIMIT);

  const tension = clampUnit(
    0.25 * contact +
      0.25 * volatility +
      0.35 * castleThreat +
      0.15 * endgame,
  );

  return { tension: Number(tension.toFixed(3)), phase: phaseFrom(turnsLeft) };
};

