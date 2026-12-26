export const troopCount = (site, kind) => {
    const total = Math.max(0, Math.floor(Number(site.troops) || 0));
    const roster = (site.roster ?? []).slice(0, total);
    const fallback = site.troopKind ?? site.spawnTroopKind ?? (site.hasArchers ? 'archer' : 'pikeman');
    return roster.filter(id => id === kind).length + (fallback === kind ? total - roster.length : 0);
};
export const marchingTroops = (site) => troopCount(site, 'pikeman');
export const healingRecruits = (troops, cap) => Math.min(2, Math.max(0, cap - troops));
export const archerTroops = (site) => troopCount(site, 'archer');
export const readyArrows = (site) => {
    const archers = archerTroops(site);
    // Older saves only tracked a cooldown after firing every arrow.
    if (!(site.archerCooldownMs > 0))
        return archers;
    return Math.max(0, archers - Math.max(0, Math.floor(site.arrowsSpent ?? archers)));
};
export const canFireArrows = (site) => readyArrows(site) > 0 && !(site.frozenMs > 0);
/** Payments leave at least one troop guarding the source and never move archers. */
export const transferableTroops = (site) => Math.max(0, Math.min(marchingTroops(site), (site.troops ?? 0) - 1));
export const acceptsPikemen = (site) => !(site.troops > 0) || marchingTroops(site) === site.troops;
//# sourceMappingURL=troop-rules.js.map