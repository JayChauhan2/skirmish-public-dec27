import * as THREE from 'three'

// Local movement belongs to the seat. Only the battle weather system changes combat.
export function courtAir(index: number, parent: THREE.Group, ground = 4) {
  const furnace = index === 4 || index === 12
  const maritime = index === 13 || index === 14
  const snow = [3, 5, 8].includes(index)
  const dust = index === 2 || index === 6
  const material = new THREE.MeshBasicMaterial({
    color: [
      0xffdd88, 0xff9b47, 0xffdb96, 0xe6faff, 0xff8223, 0xffffff, 0xffdaad, 0xe6f983, 0xbdd8ed, 0xffc8d3, 0xc6e38c,
      0xffdddf, 0xffbc55, 0xfffdee, 0xb5c4c4,
    ][index],
    transparent: true,
    opacity: dust ? 0.29 : maritime ? 0.93 : 0.78,
    depthWrite: false,
    side: THREE.DoubleSide,
  })
  const shape = new THREE.BufferGeometry()
  shape.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      maritime
        ? [-1, 0.3, 0, 0, 0, 0, -0.25, 0.3, -0.25, 0, 0, 0, 1, 0.3, 0, 0.25, 0.3, -0.25]
        : [-1, 0, 0, 0, 0.52, 0.4, 1, 0, 0, 1, 0, 0, 0, -0.52, 0, -1, 0, 0],
      3,
    ),
  )
  const count = maritime ? 7 : snow ? 170 : furnace ? 62 : 74
  const motes = new THREE.InstancedMesh(shape, material, count)
  motes.frustumCulled = false
  motes.raycast = () => {}
  motes.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  parent.add(motes)
  // Smoke uses soft-edged camera-facing billows. No transparency sorting between buildings.
  const plume = furnace ? new THREE.Group() : undefined
  if (plume) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 64
    const ctx = canvas.getContext('2d')!
    const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, '#fff')
    gradient.addColorStop(.6, '#ffffff55')
    gradient.addColorStop(1, '#ffffff00')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 64, 64)
    const smoke = new THREE.CanvasTexture(canvas)
    for (let k = 0; k < 12; k++) {
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: smoke, color: index === 4 ? 0x766962 : 0xb4aea1, transparent: true, depthWrite: false,
      }))
      sprite.raycast = () => {}
      plume.add(sprite)
    }
    parent.add(plume)
  }
  const object = new THREE.Object3D()
  function update(t: number) {
    plume?.children.forEach((node, k) => {
      const sprite = node as THREE.Sprite
      const f = (k * .251 + t * .19) % 1
      const stack = index === 4 ? k % 3 - 1 : 0
      const wind = f * (3.5 + 1.1 * Math.sin(t + k))
      sprite.position.set(stack * 2.56 + wind, ground + (stack ? 6.7 : 9.1) + f * 8, -1.32 + f * Math.sin(k + t))
      sprite.scale.setScalar(1.7 + 6 * f)
      sprite.material.opacity = Math.sin(f * Math.PI) * (index === 4 ? .68 : .21)
    })
    for (let i = 0; i < count; i++) {
      const phase = i * 4.17 + index
      const f = (i * 0.618 + t * (furnace ? 0.37 : snow ? 0.094 : 0.053)) % 1
      const a = phase + t * 0.36
      let size = 0.085 + 0.05 * Math.sin(i * 71)
      if (maritime) {
        const angle = t * 0.19 + index + i * 0.16
        object.position.set(Math.sin(angle) * (13 + i), 16 + Math.sin(a) * 1.1 + i * 0.43, Math.cos(angle) * 16)
        object.rotation.set(Math.sin(a) * 0.28, angle + 1.57, 0.17)
        size = 0.82
      } else if (furnace) {
        const stack = (i % 3) - 1
        const y = index === 4 ? (stack ? 6.6 : 9) : 9.3
        object.position.set(
          stack * 2.56 + Math.sin(a) * (0.42 + f) + f * 2,
          ground + y + f * 6,
          (index === 4 ? -1.32 : -2) + Math.cos(a) * (0.53 + f),
        )
        object.rotation.set(a, t * 3 + phase, a * 0.5)
      } else {
        const x = 21 * Math.sin(phase) + 2 * Math.sin(a)
        const z = 19 * Math.cos(phase * 3.09) + Math.sin(a * 0.6)
        object.position.set(
          dust ? 40 * f - 20 : x,
          index === 10 ? 5.6 + Math.sin(a) : dust ? 5 + Math.sin(a) : 5 + 14 * (1 - f),
          z,
        )
        object.rotation.set(a * 0.7, a, a * 0.2)
      }
      size *= maritime ? 1 : Math.sin(f * Math.PI)
      object.scale.set(size * (dust ? 5 : 1), size * (maritime ? 1.8 * Math.sin(t * 4 + phase) : 1), size)
      object.updateMatrix()
      motes.setMatrixAt(i, object.matrix)
    }
    motes.instanceMatrix.needsUpdate = true
  }
  return { update, dispose() {
    material.dispose()
    shape.dispose()
    motes.dispose()
    if (plume) {
      (plume.children[0] as THREE.Sprite).material.map?.dispose()
      for (const child of plume.children) (child as THREE.Sprite).material.dispose()
    }
  } }
}
