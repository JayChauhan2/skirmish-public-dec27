import { expect, it } from 'vitest'
import { districtLayout, kingdomRoads, nearKingdomRoad } from '../src/components/kingdom-roads'
import { riverCenterX, riverHalfWidth } from '../server/hex-board'

it.each(Array.from({length:14}, (_,i)=>i+1))('connects both settlements without building on roads, farms, monuments or water in realm %i', realm => {
  const sites = [{ x: 15, z: 19, radius: 2.75, owner: 'player' as const }]
  const roads = kingdomRoads(sites, realm)
  const layout = districtLayout(sites, roads, realm)
  expect(layout).toEqual(districtLayout(sites, roads, realm))
  const { districts, paths, plots } = layout
  const homes = districts.flatMap(d => d.lots)
  expect(paths).toHaveLength(homes.length)
  for (const owner of ['player', 'ruby']) {
    expect(homes.filter(h => h.owner === owner).length).toBeGreaterThan(20)
  }
  for (const [i, home] of homes.entries()) {
    const { x, z, radius } = home
    expect(Math.abs(x - riverCenterX(z))).toBeGreaterThanOrEqual(riverHalfWidth(z) + 8)
    expect(nearKingdomRoad(x, z, roads, radius)).toBe(false)
    expect(nearKingdomRoad(x, z, paths.filter((_, j) => i !== j), radius)).toBe(false)
    const [door, junction] = paths[i].points
    expect(Math.hypot(x - door.x, z - door.z)).toBeLessThan(radius)
    expect(nearKingdomRoad(junction.x, junction.z, roads)).toBe(true)
    for (const other of [...sites, ...plots, ...homes.slice(0, i)]) {
      expect(Math.hypot(x - other.x, z - other.z)).toBeGreaterThan(radius + other.radius)
    }
  }
})
