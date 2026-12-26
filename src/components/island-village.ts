import * as THREE from 'three'
import { getBuilderMap } from '../builderMapSession'
import { decorBuilderItems } from './BuilderMonumentPreview'
import { buildBuilderMonumentGroup } from './builderMonumentMesh'
import { buildVillage, villagePaths, villagePlacements } from './builder-village'
import type { KingdomRoad, KingdomSite } from './kingdom-roads'
import { isBuildingMaterial } from './civ-buildings'
import { batchKeep } from './kingdom-keep-details'

export function islandVillage(parent: THREE.Group, heightAt: (x: number, z: number) => number, occupied: KingdomSite[]) {
  const details = new THREE.Group()
  const { castleGroup, homes, homeSites, posts, windmillRotors } = buildVillage(details, () => {}, false)
  parent.add(castleGroup)
  castleGroup.position.y = heightAt(0, 0)
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(5.7, 5.7, .45, 40),
    new THREE.MeshStandardMaterial({ color: 0xb4a896 }))
  plaza.position.y = -.155
  castleGroup.add(plaza)
  for (const site of [...details.children, ...posts]) {
    const { x, z } = site.position
    site.position.y += heightAt(x, z) - .08
    if (site instanceof THREE.Group) occupied.push({ x, z, radius: 1.55 })
  }
  details.remove(...homes)
  // Match the builder's last saved position per decoration. Battle homes and stations are separate.
  const saved = getBuilderMap()
  for (const { type, ward } of decorBuilderItems) {
    if (ward) continue
    const item = saved.findLast(site => site.type === type && Math.abs(site.x) <= 73 && Math.abs(site.z) <= 58)
    if (!item) continue
    // Preserve the core layout and direction. Compress the outskirts inside the 26-unit shoreline.
    const radius = Math.hypot(item.x, item.z)
    const scale = radius > 20 ? (20 + 5 * (radius - 20) / (radius - 15)) / radius : 1
    const x = item.x * scale, z = item.z * scale
    const y = heightAt(x, z)
    if (!Number.isFinite(y) || y < 2) continue
    const model = buildBuilderMonumentGroup(type, item.x, item.z)
    model.position.set(x, y - .04, z)
    details.add(model)
    occupied.push({ x, z, radius: 1.6 })
    const sails = model.getObjectByName('mill-sails')
    if (sails instanceof THREE.Group) windmillRotors.push(sails)
  }
  batchKeep(details)
  const roads: KingdomRoad[] = []
  villagePaths((x, z, endX, endZ, width = 1.1) => {
    roads.push({ points: [{ x, z }, { x: endX, z: Math.min(endZ, 25) }], halfWidth: width / 2 })
  })
  roads.push({ points: [{ x: -12, z: 8 }, { x: -15, z: 6 }], halfWidth: .6 })
  function dispose() {
    const owned = new Set<THREE.Material>()
    for (const root of [castleGroup, details]) root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return
      for (const material of [node.material].flat()) if (!isBuildingMaterial(material)) owned.add(material)
    })
    owned.forEach(material => material.dispose())
  }
  return { details, dispose, roads, homes: villagePlacements(homes, homeSites), towers: villagePlacements(posts), windmillRotors }
}
