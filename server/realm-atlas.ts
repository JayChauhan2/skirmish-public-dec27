import { frontierIds, frontiers } from './frontiers.js'
import type { OpponentId } from './rival-profiles.js'
export const rulers: OpponentId[] = [
  'Empress Ruby',
  'Queen Marigold',
  'Duke Bramble',
  'Lord Cinder',
  ...frontierIds,
]
export const realms = [
  { x: -25, z: 99, color: 0x275692, biome: 'meadow' as const },
  { x: 79, z: 53, color: 0xa32e43, biome: 'orchard' as const },
  { x: 49, z: -69, color: 0xe3a03e, biome: 'desert' as const },
  { x: -64, z: -61, color: 0x29736a, biome: 'alpine' as const },
  { x: -111, z: 16, color: 0xb95529, biome: 'volcanic' as const },
]
// Keep campaign order independent of the geography. The last two ports share the eastern strait.
export const capitals = [
  [-39, -158],
  [88, -149],
  [157, -43],
  [-153, -116],
  [176, 66],
  [-136, 105],
  [67, 149],
  [-197, -9],
  [338, 69],
  [331, -83],
]
export const worldRealms = [
  ...realms,
  ...frontierIds.map((id, i) => {
    const [x, z] = capitals[i]
    const { color, biome } = frontiers[id]
    return { x, z, color, biome }
  }),
]
