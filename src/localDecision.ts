import { validChoice } from "../server/player-trajectory";
import { predictPlayer } from "../server/player-network";
import { runQueenTurn } from "../server/queen-turn";

// Identical inference for the normal worker and browsers that block workers.
export async function localDecision(state: Record<string, unknown>) {
  const { learning, ...request } = state;
  const data = learning as { samples: unknown; context: unknown; personal?: unknown; retakes?: unknown; chains?: { attack: boolean[]; reinforce: boolean[] }; choice?: unknown } | undefined;
  const prediction = data && predictPlayer(data.samples, data.context, data.personal);
  const retakes = Array.isArray(data?.retakes) && data.retakes.length >= 3 ? data.retakes : undefined;
  const choice = validChoice(data?.choice) ? data.choice : undefined;
  const chains = data?.chains;
  const remembered = chains && (chains.attack?.length >= 3 || chains.reinforce?.length >= 3);
  const preference = retakes || choice || remembered ? {...prediction, retakes, choice, ...(remembered ? {chains} : {})} : prediction;
  const { status, body } = await runQueenTurn({ ...request, preference });
  if (preference && body && typeof body === "object") Object.assign(body, { preference });
  return status === 200 ? body : null;
}
