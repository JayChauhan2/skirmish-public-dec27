// Blue opens and has the final order. AI and treaty durations use alternating actions.
export const PLAYER_TURNS = 25;
export const MATCH_TURN_LIMIT = PLAYER_TURNS * 2 - 1;
export const WINGS_AT = MATCH_TURN_LIMIT - 5;
export const playerTurnsRemaining = (actions: number) => Math.max(0, Math.ceil(actions / 2));

// Wait for the last duel, then give Blue time to read the result before any counterattack.
export const PLAYER_RESULT_MS = 1500;
export const rivalMayRespond = (marching: number, fighting: number, pending: boolean, until: number, now: number) =>
  !marching && !fighting && !pending && now >= until;
