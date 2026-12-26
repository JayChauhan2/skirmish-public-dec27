import * as THREE from 'three'

// Tileable wind ripples and breaking crests. Only the UV offsets move each frame.
export function islandWater() {
  const size = 128
  const field = new Float32Array(size * size)
  const normals = new Uint8Array(size * size * 4)
  const foam = new Uint8Array(size * size * 4)
  let seed = 857
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let frequency = 4; frequency <= 64; frequency *= 2) {
    const grid = Float32Array.from({ length: frequency ** 2 }, () => random() - .5)
    const sample = (x: number, y: number) => grid[(y % frequency) * frequency + x % frequency]
    for (let i = 0; i < field.length; i++) {
      const x = (i % size) * frequency / size
      const y = Math.floor(i / size) * frequency / size
      const u = Math.floor(x), v = Math.floor(y)
      const fx = THREE.MathUtils.smoothstep(x - u, 0, 1)
      const fy = THREE.MathUtils.smoothstep(y - v, 0, 1)
      const a = THREE.MathUtils.lerp(sample(u,v), sample(u+1,v), fx)
      const b = THREE.MathUtils.lerp(sample(u,v+1), sample(u+1,v+1), fx)
      field[i] += THREE.MathUtils.lerp(a,b,fy) * Math.sqrt(4 / frequency)
    }
  }
  for (let i = 0; i < field.length; i++) {
    const x = i % size, y = Math.floor(i / size)
    const phase = (y * 7 + x) * Math.PI * 2 / size + 3 * field[i]
    const dx = field[i - x + (x + 1) % size] - field[i]
    const dy = field[(i + size) % field.length] - field[i] + .13 * Math.cos(phase)
    const scale = 127 / Math.hypot(dx, dy, .45)
    normals[4*i] = 128 - dx * scale
    normals[4*i+1] = 128 - dy * scale
    normals[4*i+2] = 128 + .45 * scale
    normals[4*i+3] = 255
    const crest = Math.sin(phase) + 2 * field[i]
    foam[4*i] = foam[4*i+1] = foam[4*i+2] = 255
    foam[4*i+3] = 255 * THREE.MathUtils.smoothstep(crest, -.45, .85)
  }
  function tile(data: Uint8Array) {
    const texture = new THREE.DataTexture(data, size, size)
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping
    texture.magFilter = THREE.LinearFilter
    texture.minFilter = THREE.LinearMipmapLinearFilter
    texture.generateMipmaps = true
    texture.needsUpdate = true
    return texture
  }
  return { ripples: tile(normals), spray: tile(foam) }
}
