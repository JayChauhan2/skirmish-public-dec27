import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { nearKingdomRoad, type KingdomRoad, type KingdomSite } from './kingdom-roads'

// Leave room for a cart to pass and for the castle's front approach.
export function marketSites(street: KingdomRoad, roads: KingdomRoad[], occupied: KingdomSite[],
  heightAt: (x: number, z: number) => number, index: number) {
  const places: THREE.Matrix4[] = []
  const radius = 1.55
  for (const side of [-1, 1]) {
    for (let i = 1; i < street.points.length; i++) {
      const a = street.points[i - 1], b = street.points[i]
      const angle = Math.atan2(a.z - b.z, b.x - a.x)
      const length = Math.hypot(b.x - a.x, b.z - a.z)
      for (let t = 1.7 + (index * .71 + side + 1) % 3; t < length; t += 3.55) {
        const offset = side * (street.halfWidth + radius + .16)
        const x = a.x + t * Math.cos(angle) + offset * Math.sin(angle)
        const z = a.z - t * Math.sin(angle) + offset * Math.cos(angle)
        if (Math.abs(x) < 1.9 || Math.hypot(x, z) > 14 || nearKingdomRoad(x, z, roads, radius)) continue
        if (occupied.some(p => Math.hypot(x - p.x, z - p.z) < radius + p.radius)) continue
        const y = heightAt(x, z)
        if ([-1, 1].some(d => Math.abs(heightAt(x + d, z) - y) > .13 || Math.abs(heightAt(x, z + d) - y) > .13)) continue
        occupied.push({ x, z, radius })
        places.push(new THREE.Matrix4().makeRotationY(angle + (side > 0 ? Math.PI : 0)).setPosition(x, y, z))
      }
    }
  }
  return places
}

export function marketTemplate() {
  const timber: THREE.BufferGeometry[] = [], stripes: THREE.BufferGeometry[] = []
  function paint(shape: THREE.BufferGeometry, hex: number, cloth = false) {
    const g = shape.index ? shape.toNonIndexed() : shape
    const rgb = new THREE.Color(hex)
    const colors = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
    for (let i = 0; i < colors.count; i++) colors.setXYZ(i, rgb.r, rgb.g, rgb.b)
    g.setAttribute('color', colors)
    const parts = cloth ? stripes : timber
    parts.push(g)
  }
  function board(x: number, y: number, z: number, w: number, h: number, d: number, color: number) {
    paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color)
  }
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) board(side * 1.08, 1, end * .59, .075, 2.36, .075, 0x64412a)
    board(0, 2.04, side * .6, 2.46, .09, .08, 0x75462a)
  }
  // A folded canopy with a raised ridge and scalloped valance.
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * .28
    const colored = i % 2 === 0
    const dye = colored ? 0xffffff : 0xffedc2
    const canvas = new THREE.PlaneGeometry(.28, 1.6, 2, 10).rotateX(-Math.PI / 2)
    const p = canvas.attributes.position
    for (let n = 0; n < p.count; n++) {
      const t = Math.abs(p.getZ(n)) / .8
      p.setY(n, 2.52 - .68 * t + .17 * t * t + (p.getX(n) === 0 ? .013 : 0))
    }
    canvas.computeVertexNormals()
    paint(canvas.translate(x, 0, 0), dye, colored)
    for (const side of [-1, 1]) {
      const edge = new THREE.PlaneGeometry(.28, .16, 4, 1)
      const v = edge.attributes.position
      for (let n = 5; n < 10; n++) v.setY(n, -.16 + .09 * (v.getX(n) / .14) ** 2)
      paint(edge.rotateY(side < 0 ? Math.PI : 0).translate(x, 1.93, side * .8), dye, colored)
    }
  }
  for (let i = 0; i < 4; i++) board(0, .075 + .15 * i, .63, 2.1, .14, .08, i % 2 ? 0x845130 : 0x704229)
  board(0, .64, .44, 2.32, .09, .6, 0xb17b46)
  for (let i = -1; i <= 1; i++) {
    for (const side of [-1, 1]) board(i * .67, .75, .44 + side * .21, .65, .14, .04, 0x906039)
    for (let n = 0; n < 11; n++) {
      const fruit = new THREE.IcosahedronGeometry(.085).translate(i * .67 + (n % 4 - 1.5) * .14,
        .79 + (n >= 8 ? .12 : 0), .44 + Math.sin(n * 4) * .115)
      paint(fruit, [0xb2351d, 0xe6a427, 0x7f9a39][i + 1])
    }
  }
  const frame = mergeGeometries(timber)!, awning = mergeGeometries(stripes)!
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .94, side: THREE.DoubleSide })
  return {
    build(places: THREE.Matrix4[], color: number) {
      const row = new THREE.Group()
      for (const geometry of [frame, awning]) {
        const batch = new THREE.InstancedMesh(geometry, material, places.length)
        batch.castShadow = batch.receiveShadow = true
        places.forEach((matrix, i) => {
          batch.setMatrixAt(i, matrix)
          if (geometry === awning) batch.setColorAt(i, new THREE.Color(i % 3 === 1 ? 0x98603b : color))
        })
        row.add(batch)
      }
      return row
    },
    dispose() { frame.dispose(); awning.dispose(); material.dispose() },
  }
}
