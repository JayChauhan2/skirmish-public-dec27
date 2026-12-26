/**
 * Extra numbers a building remembers beyond owner and troop count.
 * Deterministic: every resolved attack bumps the target. Reinforces do not.
 */
export const readBuildingPressure = (raw) => {
    const row = raw && typeof raw === "object" ? raw : {};
    const attackCount = Math.max(0, Math.min(999, Math.floor(Number(row.attackCount) || 0)));
    const heldCount = Math.max(0, Math.min(999, Math.floor(Number(row.heldCount) || 0)));
    return { attackCount, heldCount };
};
/** Record one resolved attack on the target building. */
export const recordBuildingAttack = (row, captured) => {
    const prior = readBuildingPressure(row);
    return {
        ...row,
        attackCount: prior.attackCount + 1,
        heldCount: captured ? prior.heldCount : prior.heldCount + 1,
    };
};
//# sourceMappingURL=battle-pressure.js.map