import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { getSurfaceMat } from './civ-buildings'

// Each true entry is a standing wall from corner i to i+1, including the last corner back to the first.
export function gateSpans(corners: THREE.Vector3[], standing: boolean[]) {
  const spans = []
  const n = corners.length
  for (let i = 0; i < n; i++) {
    if (!standing[(i + n - 1) % n] || standing[i]) continue
    let j = i + 1
    while (!standing[j % n]) j++
    const start = corners[i], end = corners[j % n]
    const width = start.distanceTo(end)
    // Keep broad junctions and steep gullies open.
    if (width < 3.7 || width > 9.5 || Math.abs(start.y - end.y) > .52) continue
    const center = start.clone().lerp(end, .5)
    const yaw = Math.atan2(start.z - end.z, end.x - start.x)
    spans.push({ center, yaw, width, start, end })
  }
  return spans
}

export function gateTemplate() {
  // Vary the span of each arch without changing the clearance above the road.
  const arch = new THREE.Shape()
  arch.moveTo(-3.28, -.46)
  arch.lineTo(-2.68, -.46)
  arch.lineTo(-2.68, 1.59)
  arch.bezierCurveTo(-2.68, 3.05, 2.68, 3.05, 2.68, 1.59)
  arch.lineTo(2.68, -.46)
  arch.lineTo(3.28, -.46)
  arch.lineTo(3.28, 3.16)
  arch.lineTo(-3.28, 3.16)
  arch.closePath()
  const stone: THREE.BufferGeometry[] = [new THREE.ExtrudeGeometry(arch, {
    depth: 1.14, bevelSegments: 1, bevelThickness: .035, bevelSize: .035,
  }).translate(0, 0, -.57)]
  function block(x: number, y: number, w: number, h: number, depth: number) {
    stone.push(new THREE.BoxGeometry(w, h, depth).toNonIndexed().translate(x, y, 0))
  }
  block(0, 3.1, 6.7, .18, 1.44)
  for (let i = -4; i <= 4; i++) block(i * .76, 3.38, .46, .44, 1.24)
  for (const side of [-1, 1]) {
    block(side * 3, 1, .82, 2.82, 1.52)
    block(side * 3, 2.34, .97, .28, 1.7)
    block(side * 3, .24, .98, .92, 1.7)
  }
  const shield = new THREE.Shape()
  shield.moveTo(-.39, .49)
  shield.lineTo(.39, .49)
  shield.lineTo(.36, -.28)
  shield.lineTo(0, -.59)
  shield.lineTo(-.36, -.28)
  shield.closePath()
  const badge = new THREE.ExtrudeGeometry(shield, {
    depth: .065, bevelSegments: 1, bevelThickness: .02, bevelSize: .02,
  })
  const geometry = mergeGeometries(stone)!
  const heraldry = new THREE.MeshStandardMaterial({ roughness: .72 })
  function build(spans: ReturnType<typeof gateSpans>, color: number, stoneColor = 0xc5b99f) {
    const masonry = new THREE.InstancedMesh(geometry, getSurfaceMat(stoneColor, 'stone', .7, .7), spans.length)
    masonry.name = 'City gates'
    masonry.castShadow = masonry.receiveShadow = true
    const badges = new THREE.InstancedMesh(badge, heraldry, spans.length * 4)
    const tint = new THREE.Color(color)
    const pose = new THREE.Object3D()
    spans.forEach(({ center, width, yaw }, i) => {
      pose.position.copy(center)
      pose.rotation.y = yaw
      pose.scale.set(width / 6, 1, 1)
      pose.updateMatrix()
      masonry.setMatrixAt(i, pose.matrix)
      for (let j = 0; j < 4; j++) {
        const face = j < 2 ? 1 : -1
        pose.position.set((j % 2 ? 1 : -1) * width / 2, 1.6, face * .78)
        pose.position.applyAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).add(center)
        pose.rotation.y = yaw + (face < 0 ? Math.PI : 0)
        pose.scale.set(Math.min(1, width / 6), 1, 1)
        pose.updateMatrix()
        badges.setColorAt(i * 4 + j, tint)
        badges.setMatrixAt(i * 4 + j, pose.matrix)
      }
    })
    masonry.add(badges)
    return masonry
  }
  return { build, dispose: () => heraldry.dispose() }
}
