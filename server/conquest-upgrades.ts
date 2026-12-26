/**
 * Thin Clash-style battle slice: Watchtower, Barracks, Rage potion.
 * Match-local state — not the kingdom shop.
 */

export type ConquestBuildingKind = "watchtower" | "barracks";

export type ConquestBuilding = {
  kind: ConquestBuildingKind;
  at: string;
  owner: "player" | "ruby";
};

export type ConquestUpgradeState = {
  buildings: ConquestBuilding[];
  /** Player may place one of each building per match. */
  playerBuilt: { watchtower: boolean; barracks: boolean };
  rubyBuilt: { watchtower: boolean; barracks: boolean };
  /** One Rage potion use per match for the player. */
  rageAvailable: boolean;
  /** Next player march gets +50% effective attackers. */
  rageArmed: boolean;
};

export const initialConquestUpgrades = (): ConquestUpgradeState => ({
  buildings: [],
  playerBuilt: { watchtower: false, barracks: false },
  rubyBuilt: { watchtower: false, barracks: false },
  rageAvailable: true,
  rageArmed: false,
});

export const watchtowerDefenseBonus = 2;

export const canBuildOnNode = (
  state: ConquestUpgradeState,
  owner: "player" | "ruby",
  kind: ConquestBuildingKind,
  at: string,
  monument: { owner?: string; kind?: string },
) => {
  if (monument.owner !== owner) return false;
  if (monument.kind === "castle") return false;
  const built = owner === "player" ? state.playerBuilt : state.rubyBuilt;
  if (built[kind]) return false;
  if (state.buildings.some((b) => b.at === at)) return false;
  return true;
};

export const placeBuilding = (
  state: ConquestUpgradeState,
  owner: "player" | "ruby",
  kind: ConquestBuildingKind,
  at: string,
): ConquestUpgradeState | undefined => {
  const nextBuilt =
    owner === "player"
      ? { ...state.playerBuilt, [kind]: true }
      : { ...state.rubyBuilt, [kind]: true };
  return {
    ...state,
    buildings: [...state.buildings, { kind, at, owner }],
    playerBuilt: owner === "player" ? nextBuilt as ConquestUpgradeState["playerBuilt"] : state.playerBuilt,
    rubyBuilt: owner === "ruby" ? nextBuilt as ConquestUpgradeState["rubyBuilt"] : state.rubyBuilt,
  };
};

/** Barracks on the field add +1 to that owner's castle spawn. */
export const barracksSpawnBonus = (
  state: ConquestUpgradeState,
  owner: "player" | "ruby",
) =>
  state.buildings.some((b) => b.owner === owner && b.kind === "barracks")
    ? 1
    : 0;

export const defenseAt = (
  state: ConquestUpgradeState,
  monumentId: string,
) =>
  state.buildings.some(
    (b) => b.at === monumentId && b.kind === "watchtower",
  )
    ? watchtowerDefenseBonus
    : 0;

export const armRage = (state: ConquestUpgradeState): ConquestUpgradeState | undefined => {
  if (!state.rageAvailable || state.rageArmed) return undefined;
  return { ...state, rageAvailable: false, rageArmed: true };
};

/** Consume armed rage into an attacker multiplier (1.5x). */
export const applyRageToAttackers = (
  state: ConquestUpgradeState,
  attackers: number,
): { attackers: number; state: ConquestUpgradeState } => {
  if (!state.rageArmed) return { attackers, state };
  return {
    attackers: Math.max(1, Math.ceil(attackers * 1.5)),
    state: { ...state, rageArmed: false },
  };
};

/** Nodes revealed by a player's watchtower (adjacent enemy counts). */
export const watchtowerRevealsFrom = (
  state: ConquestUpgradeState,
  owner: "player" | "ruby",
) => {
  const tower = state.buildings.find(
    (b) => b.owner === owner && b.kind === "watchtower",
  );
  return tower?.at;
};
