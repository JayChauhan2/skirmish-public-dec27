import * as THREE from 'three'
import type { KingdomArt } from './kingdom-art'
import { batchKeep } from './kingdom-keep-details'
import { nearKingdomRoad, type KingdomRoad, type KingdomSite } from './kingdom-roads'

export function practiceGrounds(world: THREE.Object3D, art: KingdomArt, sites: KingdomSite[],
  roads: KingdomRoad[], heightAt: (x: number, z: number) => number) {
  const camp = new THREE.Group()
  camp.name = "Rowan’s Vale"
  camp.userData.fieldGround = true
  world.add(camp)
  const canvas = [0xffedc6, 0x24518c, 0xb74928, 0xe2ac4b].map(color =>
    new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: .94 }))
  const timber = new THREE.MeshStandardMaterial({ map: art.bark })
  const sand = new THREE.MeshStandardMaterial({ map: art.track, color: 0xecc18c })
  function part(geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number) {
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    camp.add(mesh)
    return mesh
  }
  const standards: KingdomSite[] = []
  for (const side of [1, -1]) {
    const owner = side === 1 ? 'player' : 'ruby'
    const base = side === 1 ? 0 : -47
    let placed = 0
    for (let i = 0; i < 96 && placed < 8; i++) {
      const angle = i * 2.4
      const r = 9 + i % 11
      const x = base + Math.cos(angle) * r, z = Math.sin(angle) * r
      if ((x + 23.5) * side < 9 || nearKingdomRoad(x, z, roads, 2.3) ||
        sites.some(s => Math.hypot(x - s.x, z - s.z) < s.radius + 2.4)) continue
      const y = heightAt(x, z)
      if (Math.abs(heightAt(x + 1.6, z) - y) + Math.abs(heightAt(x, z + 1.6) - y) > .45) continue
      sites.push({ x, z, radius: 2.3, owner })
      const drill = placed++ % 2
      const ground = part(new THREE.CircleGeometry(2.12, 36), sand, x, y + .04, z)
      ground.rotation.x = -Math.PI / 2
      ground.castShadow = false
      if (drill) {
        const ring = part(new THREE.RingGeometry(1.91, 1.98, 48), canvas[0], x, y + .06, z)
        ring.rotation.x = -Math.PI / 2
        for (const dx of [-1, 0, 1]) {
          for (const tilt of [-.31, .31])
            part(new THREE.CylinderGeometry(.04, .065, 1.4, 6), timber, x + dx, y + .46, z).rotation.x = tilt
          for (const [j, color] of [3, 0, 2, 0, 2].entries())
            part(new THREE.CircleGeometry(.44 - j * .086, 24), canvas[color], x + dx, y + .89, z + .2 + j * .009).rotation.x = -.34
        }
        continue
      }
      for (let j = 0; j < 16; j++) {
        const a = j * Math.PI / 8
        const cloth = canvas[j % 2 ? side === 1 ? 1 : 2 : 0]
        part(new THREE.CylinderGeometry(.08, 1.74, 1.37, 2, 3, true, a, Math.PI / 8), cloth, x, y + 2.1, z)
        if (j !== 0 && j !== 15)
          part(new THREE.CylinderGeometry(1.48, 1.61, 1.65, 2, 1, true, a, Math.PI / 8), cloth, x, y + .61, z)
        if (j % 2 === 0)
          part(new THREE.CylinderGeometry(.032, .056, 1.77, 6), timber, x + 1.61 * Math.sin(a), y + .6, z + 1.61 * Math.cos(a))
      }
      part(new THREE.CylinderGeometry(.035, .078, 4, 8), timber, x, y + 1.9, z)
      standards.push({ x, z, owner, radius: 0 })
    }
  }
  batchKeep(camp)
  for (const { x, z, owner } of standards) art.banner(camp, owner!, x, heightAt(x,z) + 3.45, z, .86)
  camp.traverse(node => { node.raycast = () => {} })
  return camp
}
