import { watchCrown } from "../src/components/sea-courts"
import { expect, it } from 'vitest'
import * as THREE from 'three'
import { buildCivWingBuilding, buildCivGardenRing, buildCivRubyPalace, fillCivCastle, waveStandard } from '../src/components/civ-buildings'
import { addKingdomKeepDetails, batchKeep } from '../src/components/kingdom-keep-details'

function measure(root: THREE.Group) {
  const bounds = new THREE.Box3().setFromObject(root, true)
  let meshes = 0, triangles = 0
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh)) return
    meshes++
    triangles += (node.geometry.index ?? node.geometry.attributes.position).count / 3
  })
  return { bounds, meshes, triangles }
}

it.each(['ruby', 'player', 'dome', 'spire', 'forge'] as const)('batches the %s keep without losing detail', faction => {
  const keep = new THREE.Group()
  if (faction === 'ruby') buildCivRubyPalace(keep, { detailed: true })
  else fillCivCastle(keep, 'player', undefined, false, faction === 'player' ? undefined : faction)
  addKingdomKeepDetails(keep, faction === 'ruby' ? 'ruby' : 'player', false)
  const before = measure(keep)
  batchKeep(keep)
  const after = measure(keep)
  expect(after.meshes).toBeLessThan(before.meshes / 2)
  expect(after.triangles).toBe(before.triangles)
  expect(after.bounds.min.distanceTo(before.bounds.min)).toBeLessThan(0.0001)
  expect(after.bounds.max.distanceTo(before.bounds.max)).toBeLessThan(0.0001)
})

it('batches the flowering garden and basin into a small number of meshes', () => {
  const stats = measure(buildCivGardenRing(new THREE.Group()))
  expect(stats.meshes).toBeLessThanOrEqual(10)
  expect(stats.bounds.max.y).toBeGreaterThan(1)
})

it('pins the royal standard to its mast while the fabric moves after batching', () => {
  const keep = fillCivCastle(new THREE.Group())
  batchKeep(keep)
  const flag = keep.getObjectByName('royal-standard') as THREE.Mesh<THREE.PlaneGeometry>
  const points = flag.geometry.attributes.position
  const start = points.clone()
  waveStandard(flag.geometry, 1)
  expect(points.getZ(20)).not.toBeCloseTo(start.getZ(20))
  for (let i = 0; i < points.count; i += 21) {
    expect(points.getZ(i)).toBeCloseTo(0)
    expect(points.getY(i)).toBe(start.getY(i))
    expect(points.getX(i) + flag.position.x).toBeCloseTo(0)
  }
})

it('keeps the full village detail and moving windmill when batching prop parts', async () => {
  const { buildVillageWell, buildVillageMarket, buildVillageStorage, buildVillageSails } =
    await import('../src/components/VillageProps')
  const village = new THREE.Group()
  buildVillageWell(village, 2, -12)
  buildVillageMarket(village, 12, 11)
  buildVillageStorage(village, 7, -4, 0xb69860)
  const rotor = new THREE.Group()
  village.add(rotor)
  buildVillageSails(rotor)
  const before = measure(village)
  const blade = measure(rotor).bounds
  village.children.forEach(batchKeep)
  const after = measure(village)
  expect(after.meshes).toBeLessThan(before.meshes / 3)
  expect(after.triangles).toBe(before.triangles)
  expect(after.bounds.max.distanceTo(before.bounds.max)).toBeLessThan(1e-5)
  expect(after.bounds.min.distanceTo(before.bounds.min)).toBeLessThan(1e-5)
  rotor.rotation.z = Math.PI / 4
  expect(measure(rotor).bounds.max.distanceTo(blade.max)).toBeGreaterThan(.1)
})

it.each(['hospital', 'archery_range', 'armory', 'barracks', 'guard_tower'] as const)('batches a %s wing without changing its silhouette', type => {
  const wing = buildCivWingBuilding(new THREE.Group(), type)
  const before = measure(wing)
  batchKeep(wing)
  const after = measure(wing)
  expect(after.triangles).toBe(before.triangles)
  expect(after.bounds.min.distanceTo(before.bounds.min)).toBeLessThan(.0001)
  expect(after.bounds.max.distanceTo(before.bounds.max)).toBeLessThan(.0001)
  expect(after.meshes).toBeLessThanOrEqual(before.meshes)
})

it('fits distinct regional watch roofs to the same tower shell', () => {
  const silhouettes = new Set<string>()
  for (let realm = 1; realm <= 14; realm++) {
    const roof = watchCrown(realm)
    const box = new THREE.Box3().setFromObject(roof)
    expect(box.min.y).toBeCloseTo(5.53, 0)
    expect(box.max.y).toBeLessThan(9.5)
    expect(Math.max(box.max.x, box.max.z, -box.min.x, -box.min.z)).toBeLessThan(2.4)
    silhouettes.add(roof.geometry.attributes.position.array.join(','))
    roof.geometry.dispose()
    roof.material.dispose()
  }
  expect(silhouettes.size).toBe(14)
})
