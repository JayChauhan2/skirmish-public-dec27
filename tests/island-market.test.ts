import { expect, it } from 'vitest'
import * as THREE from 'three'
import { marketSites, marketTemplate } from '../src/components/island-market'
import { nearKingdomRoad } from '../src/components/kingdom-roads'

it('keeps both rows clear of the road, crossroads, castle and neighbouring stalls', () => {
  const street = { halfWidth: 1.65, points: [{ x: -14, z: 10 }, { x: 0, z: 8 }, { x: 16, z: 6 }] }
  const roads = [street, { halfWidth: 1.45, points: [{ x: 9, z: -20 }, { x: 9, z: 20 }] }]
  const market = marketTemplate()
  for (let i = 0; i < 5; i++) {
    const sites = [{ x: 0, z: 0, radius: 7 }]
    const places = marketSites(street, roads, sites, () => 4, i)
    expect(places.length).toBeGreaterThan(1)
    for (const [n, matrix] of places.entries()) {
      const { x, z, radius } = sites[n + 1]
      expect(nearKingdomRoad(x, z, roads, radius)).toBe(false)
      expect(Math.abs(x)).toBeGreaterThanOrEqual(1.9)
      for (const site of sites.slice(0, n + 1)) expect(Math.hypot(x - site.x, z - site.z)).toBeGreaterThanOrEqual(radius + site.radius)
      const front = new THREE.Vector3(0, 0, 2).applyMatrix4(matrix)
      expect(nearKingdomRoad(front.x, front.z, [street])).toBe(true)
    }
    const row = market.build(places, 0x275692)
    expect(row.children).toHaveLength(2)
    for (const batch of row.children as THREE.InstancedMesh[]) {
      expect(batch.count).toBe(places.length)
      expect(batch.geometry.attributes.color.count).toBe(batch.geometry.attributes.position.count)
      batch.dispose()
    }
  }
  market.dispose()
})
