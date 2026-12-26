export type BuilderMapItem = { type: string; x: number; z: number; active?: true }

// Battle layout only — what a Ruby match fields. The lobby paints its own
// reference village and does not draw these monuments.
const STARTER_VILLAGE: BuilderMapItem[] = [
  // Homes sit behind the keep. Outposts stand on the near side, the side
  // that faces Empress Ruby once this village is carried into a battle.
  { type: "house", x: -11, z: -10 },
  { type: "house", x: -5, z: -13 },
  { type: "house", x: 1, z: -14 },
  { type: "house", x: 7, z: -13 },
  { type: "house", x: -12, z: -19 },
  { type: "house", x: 9, z: -19 },
  { type: "station1", x: -12, z: 11 },
  { type: "station1", x: -6, z: 14 },
  // The old centre-front site (0, 16) stood in the river. That station now
  // takes the (6, 14) spot, and the one that was there stands behind it.
  { type: "station1", x: 6, z: 14 },
  { type: "station1", x: 6, z: 9 },
  { type: "station1", x: 12, z: 11 },
  { type: "station1", x: 0, z: 9 },
]

const BUILDER_MAP_KEY = 'skirmish.builder-map.v1'
let savedBuilderMap: BuilderMapItem[] = STARTER_VILLAGE.map(item => ({ ...item }))
let loaded = false
let activeWard: string | undefined
const readItems = (value: unknown): BuilderMapItem[] | undefined =>
  Array.isArray(value) && value.every(item => item && typeof item.type === 'string' && Number.isFinite(item.x) && Number.isFinite(item.z))
    ? value.slice(0, 256).map(item => ({type:item.type, x:item.x, z:item.z, ...(item.active === true ? {active:true as const} : {})})) : undefined

export const getBuilderMap = (): BuilderMapItem[] => {
  if (!loaded) {
    loaded = true
    try {
      const saved = window.localStorage.getItem(BUILDER_MAP_KEY)
      const layout = saved ? JSON.parse(saved) : undefined
      const items = readItems(layout?.items ?? layout)
      if (items) {
        savedBuilderMap = items
        if (typeof layout.activeWard === 'string') activeWard = layout.activeWard
      }
    } catch { /* Keep the starter village if storage is unavailable. */ }
  }
  return savedBuilderMap.map(item => ({ ...item }))
}
export const getActiveLandmark = () => {
  const items = getBuilderMap()
  return activeWard ?? items.find(item => item.active)?.type
}
// A ward equips a battlefield site without occupying village coordinates.
export const saveBuilderMapForSession = (items: BuilderMapItem[], ward?: string) => {
  const valid = readItems(items)
  if (!valid) return
  savedBuilderMap = valid
  activeWard = ward
  loaded = true
  try { window.localStorage.setItem(BUILDER_MAP_KEY, JSON.stringify(ward ? {items:valid, activeWard:ward} : valid)) } catch { /* Keep the in-memory copy. */ }
}
