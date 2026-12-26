export type BuilderMonument =
  | 'house'
  | 'station1'
  | 'station2'
  | 'station3'
  | 'station4'
  | 'station5'
  | 'station6'
  | 'station7'
  | 'station8'
  | 'station9'
  | 'station10'
  | 'watchtower'
  | 'guildhall'
  | 'fountain'
  | 'forge'
  | 'garden'
  | 'bannerpost'
  | 'castle'
  | 'cottage'
  | 'stable'
  | 'storage'
  | 'farm'
  | 'windmill'
  | 'well'
  | 'market'
  | 'trainingyard'
  | 'campfire'
  | 'signpost'
  | 'lantern'

/** Short blurbs — shown in the builder so every structure has a job. */
export const BUILDING_PURPOSE: Record<BuilderMonument, string> = {
  house: 'Dwelling — spawns troops in battle. Place up to 6.',
  station1: 'March Outpost — baseline. Attacks launch from here.',
  station2: 'Stone Mill — +2 start garrison on this outpost.',
  station3: 'Barracks Gate — +1 garrison, +1 attack power when marching out.',
  station4: 'Mortar House — +2 attack power when marching out.',
  station5: 'Watch Fort — +1 garrison, +2 defense when held.',
  station6: 'River Gate — +2 garrison, +1 attack, +1 defense.',
  station7: 'Royal Archive — +2 garrison, +1 attack, +2 defense.',
  station8: 'Ember Citadel — +3 garrison, +1 attack, +2 defense.',
  station9: 'Moon Garrison — +3 garrison, +2 attack, +2 defense.',
  station10: 'Grand Fortress — +4 garrison, +2 attack, +3 defense.',
  watchtower: 'Post guards at a lookout to defend a distant outpost.',
  guildhall: 'The Sun Spire blocks Fire and Freeze at Shrine L while you hold it.',
  fountain: 'Give the soldiers guarding your shrine a place to refill their water.',
  forge: 'The Iron Gate blocks Fire and Freeze at Bridge A while you hold it.',
  garden: 'Grow food for the soldiers guarding your grain store.',
  bannerpost: 'Fly your banner to guard the river crossing.',
  castle: 'Flair — decorative keep on your map (battle castles are fixed).',
  cottage: 'Flair — kingdom map only.',
  stable: 'Flair — map decoration (train cavalry in Troops → Stable).',
  storage: 'Flair — kingdom map only.',
  farm: 'Feed extra soldiers so they can defend a home.',
  windmill: 'Grind grain to feed the soldiers defending a village home.',
  well: 'Supply water to soldiers guarding a home.',
  market: 'Stock an outpost with supplies for more soldiers.',
  trainingyard: 'Flair — stays on your kingdom.',
  campfire: 'Set up camp so soldiers can guard a home from the start.',
  signpost: 'Flair — stays on your kingdom.',
  lantern: 'Light the path to help your soldiers defend an outpost.',
}

/** One copy per type. Only the selected landmark sends starting troops. */
export const decorBuilderItems: { type: BuilderMonument; label: string; site: string; ward?: boolean; cost?: number; after?: string }[] = [
  { type: 'bannerpost', label: 'BANNER', site: 'A' },
  { type: 'lantern', label: 'LANTERN', site: 'E', cost: 150 },
  { type: 'garden', label: 'GARDEN', site: 'B', cost: 150 },
  { type: 'fountain', label: 'FOUNTAIN', site: 'L', cost: 150 },
  { type: 'windmill', label: 'MILL', site: 'C', cost: 150 },
  { type: 'forge', label: 'IRON GATE', site: 'A', cost: 750, ward: true },
  { type: 'guildhall', label: 'SUN SPIRE', site: 'L', cost: 900, ward: true },
  { type: 'campfire', label: 'CAMPFIRE', site: 'D', after: 'Empress Ruby' },
  { type: 'watchtower', label: 'LOOKOUT', site: 'H', after: 'Queen Marigold' },
  { type: 'farm', label: 'FARM', site: 'F', after: 'Queen Marigold' },
  { type: 'well', label: 'WELL', site: 'G', after: 'Duke Bramble' },
  { type: 'market', label: 'MARKET', site: 'I', after: 'Lord Cinder' },
]
export const landmarkTroops = (item: { cost?: number; after?: string }) => item.cost || item.after ? 2 : 1
export const landmarkCost = (item: typeof decorBuilderItems[number]) => item.cost ?? (item.after ? 150 : 0)
export const landmarkKey = (type: string) => 'Landmark: ' + type
export const landmarkTarget = (site: string) =>
  ({A:'Bridge A', B:'Granary B', L:'Shrine L'} as Record<string,string>)[site] ??
  ('EHI'.includes(site) ? 'Outpost ' : 'Home ') + site

/** The map's own model, drawn once for the builder list. */
export const BuilderMonumentPreview = ({ type }: { type: BuilderMonument }) => {
  const src = import.meta.env.BASE_URL + 'icons/builder/' + type + '.webp'
  return (
    <span
      className="kh-builder-preview kh-builder-preview-3d"
      aria-hidden="true"
    >
      <img src={src} alt="" draggable={false} />
    </span>
  )
}
