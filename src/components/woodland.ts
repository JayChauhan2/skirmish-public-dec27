import * as THREE from 'three'

// The atlas camera keeps a fixed bearing. Paint distant treelines once and let the
// depth buffer sort their roots against the ridges. Streets use animated 3D trees.
export function woodland(root: THREE.Group, sites: Float32Array) {
  const tree = new THREE.Object3D(),
    tint = new THREE.Color()
  const layers = [0, 1].map((pine) => {
    let seed = 910 + pine
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 256
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#513926'
    ctx.fillRect(123, 52, 10, 204)
    for (let j = 0; j < 150; j++) {
      const h = j / 150
      const a = j * 2.4
      const r = pine ? (1 - h) * 85 : Math.sqrt(h * (1 - h)) * 175
      const x = 128 + r * Math.sin(a) * (0.45 + 0.55 * rand())
      const y = 194 - h * 163 + rand() * 13
      const size = pine ? 6 + (1 - h) * 22 : 16 + rand() * 14
      for (let k = 0; k < 34; k++) {
        const theta = rand() * 2 * Math.PI
        const d = Math.sqrt(rand()) * size
        const bright = Math.min(255, 83 + h * 100 + Math.cos(a) * 28 + rand() * 50 - Math.sin(theta) * 26)
        ctx.fillStyle = 'rgb(' + bright + ',' + bright + ',' + bright * 0.93 + ')'
        ctx.beginPath()
        ctx.arc(
          x + Math.cos(theta) * d,
          y + Math.sin(theta) * d * 0.7,
          (k < 9 ? 0.49 : 0.19) * size,
          0,
          Math.PI * 2,
        )
        ctx.fill()
      }
    }
    const map = new THREE.CanvasTexture(canvas)
    const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.34, roughness: 1 })
    const shape = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0).rotateX(-0.64)
    const trees = new THREE.InstancedMesh(shape, mat, sites.length / 7)
    trees.count = 0
    for (let i = 0; i < sites.length; i += 7) {
      if (sites[i + 4] !== pine) continue
      tree.position.fromArray(sites, i)
      tree.rotation.y = 0.727 + (rand() - 0.5) * 0.65
      const size = sites[i + 3]
      tree.scale.set(size * (pine ? 0.7 : 1.08), size * 1.16, size)
      tree.updateMatrix()
      trees.setMatrixAt(trees.count, tree.matrix)
      trees.setColorAt(trees.count++, tint.setHex(sites[i + 5]).multiplyScalar(sites[i + 6]))
    }
    root.add(trees)
    return () => {
      mat.dispose()
      map.dispose()
    }
  })
  return () => layers.forEach((f) => f())
}
