/**
 * Session-open stakes — what the player confirms before the clock starts.
 * Pure reads from army bag + rivalry + doctrine. No lecture card.
 */

import { GAME_DATA } from "./game-data.js";
import { expandBattleRoster } from "./battle-army.js";
import {
  opponentProfile,
  type OpponentId,
} from "./rival-profiles.js";
import { rivalryStance, type RivalryStance } from "./ruby-rivalry.js";

export type TroopMixLine = {
  id: string;
  name: string;
  role: string;
  count: number;
};

export type CarriedStake = {
  kind: "fresh" | "boon" | "scar" | "memory";
  label: string;
  detail: string;
};

export type SessionOpenStakes = {
  opponent: OpponentId;
  rivalName: string;
  realm: string;
  doctrine: string;
  troopMix: TroopMixLine[];
  troopTotal: number;
  /** True when the bag was empty and the castle fills with default pikemen. */
  usingDefaultGarrison: boolean;
  carry: CarriedStake;
};

const carryFromStance = (
  kind: RivalryStance["kind"],
  voiceSubject: string,
): CarriedStake => {
  if (kind === "betrayed") {
    return {
      kind: "scar",
      label: "SCAR · BROKEN FAITH",
      detail: `${voiceSubject} opens colder. Soft terms will be harder.`,
    };
  }
  if (kind === "honored") {
    return {
      kind: "boon",
      label: "BOON · TERMS KEPT",
      detail: `${voiceSubject} remembers you kept your word — a narrower path to deals.`,
    };
  }
  if (kind === "wary") {
    return {
      kind: "memory",
      label: "CARRIED · LAST MATCH",
      detail: `${voiceSubject} has fought you before and has not forgotten.`,
    };
  }
  return {
    kind: "fresh",
    label: "FRESH FIELD",
    detail: "No history with this Sovereign yet.",
  };
};

export const troopMixFromArmy = (
  army: Record<string, number>,
): { lines: TroopMixLine[]; total: number; usingDefaultGarrison: boolean } => {
  const owned = GAME_DATA.troops
    .map((troop) => ({
      id: troop.id,
      name: troop.name,
      role: troop.role,
      count: Math.max(0, Math.floor(Number(army[troop.id]) || 0)),
    }))
    .filter((line) => line.count > 0);
  const bagTotal = owned.reduce((sum, line) => sum + line.count, 0);
  if (bagTotal > 0) {
    return { lines: owned, total: bagTotal, usingDefaultGarrison: false };
  }
  // Same fill the battle map uses when the bag is empty.
  const roster = expandBattleRoster({});
  const counts = new Map<string, number>();
  for (const id of roster) counts.set(id, (counts.get(id) ?? 0) + 1);
  const lines: TroopMixLine[] = GAME_DATA.troops
    .map((troop) => ({
      id: troop.id,
      name: troop.name,
      role: troop.role,
      count: counts.get(troop.id) ?? 0,
    }))
    .filter((line) => line.count > 0);
  return {
    lines,
    total: roster.length,
    usingDefaultGarrison: true,
  };
};

export const resolveSessionOpen = (input: {
  opponent: OpponentId;
  army: Record<string, number>;
  rivalry?: unknown;
  /** Derived doctrine line; falls back to authored doctrine. */
  doctrine?: string;
}): SessionOpenStakes => {
  const profile = opponentProfile(input.opponent);
  const Voice = profile.pronouns.subject === "he" ? "He" : "She";
  const stance = rivalryStance(input.rivalry, Voice);
  const mix = troopMixFromArmy(input.army);
  const doctrine =
    typeof input.doctrine === "string" && input.doctrine.trim()
      ? input.doctrine.trim()
      : profile.doctrine;
  return {
    opponent: input.opponent,
    rivalName: profile.displayName,
    realm: profile.realm,
    doctrine,
    troopMix: mix.lines,
    troopTotal: mix.total,
    usingDefaultGarrison: mix.usingDefaultGarrison,
    carry: carryFromStance(stance.kind, Voice),
  };
};
