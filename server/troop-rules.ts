/** Troop roles shared by the UI, AI, diplomacy and replay. */
export type TroopGarrison = {
  troops?: number; roster?: readonly string[]; troopKind?: string; spawnTroopKind?: string;
  hasArchers?: boolean; archerCooldownMs?: number; arrowsSpent?: number; frozenMs?: number;
};
export const troopCount = (site:TroopGarrison,kind:string):number=>{
  const total=Math.max(0,Math.floor(Number(site.troops)||0));
  const roster=(site.roster??[]).slice(0,total);
  const fallback=site.troopKind??site.spawnTroopKind??(site.hasArchers?'archer':'pikeman');
  return roster.filter(id=>id===kind).length+(fallback===kind?total-roster.length:0);
};
export const marchingTroops=(site:TroopGarrison)=>troopCount(site,'pikeman');
export const healingRecruits = (troops: number, cap: number) => Math.min(2, Math.max(0, cap - troops));
export const archerTroops=(site:TroopGarrison)=>troopCount(site,'archer');
export const readyArrows=(site:TroopGarrison)=>{
  const archers=archerTroops(site);
  // Older saves only tracked a cooldown after firing every arrow.
  if (!(site.archerCooldownMs!>0)) return archers;
  return Math.max(0,archers-Math.max(0,Math.floor(site.arrowsSpent ?? archers)));
};
export const canFireArrows=(site:TroopGarrison)=>readyArrows(site)>0 && !(site.frozenMs!>0);
/** Payments leave at least one troop guarding the source and never move archers. */
export const transferableTroops=(site:TroopGarrison)=>Math.max(0,Math.min(marchingTroops(site),(site.troops??0)-1));

export const acceptsPikemen = (site:TroopGarrison) => !(site.troops! > 0) || marchingTroops(site) === site.troops;
