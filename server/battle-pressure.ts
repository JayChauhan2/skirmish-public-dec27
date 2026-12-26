/**
 * Extra numbers a building remembers beyond owner and troop count.
 * Deterministic: every resolved attack bumps the target. Reinforces do not.
 */

export type BuildingPressure = {
  /** Times this place has been attacked this match. */
  attackCount: number;
  /** Times it was attacked and still held afterward. */
  heldCount: number;
};

export const readBuildingPressure = (raw: unknown): BuildingPressure => {
  const row =
    raw && typeof raw === "object" ? (raw as Partial<BuildingPressure>) : {};
  const attackCount = Math.max(0, Math.min(999, Math.floor(Number(row.attackCount) || 0)));
  const heldCount = Math.max(0, Math.min(999, Math.floor(Number(row.heldCount) || 0)));
  return { attackCount, heldCount };
};

/** Record one resolved attack on the target building. */
export const recordBuildingAttack = <T extends object>(
  row: T,
  captured: boolean,
): T & BuildingPressure => {
  const prior = readBuildingPressure(row);
  return {
    ...row,
    attackCount: prior.attackCount + 1,
    heldCount: captured ? prior.heldCount : prior.heldCount + 1,
  };
};
