import * as THREE from 'three'

// WebGPU creates a shader variant per InstancedMesh. Keep sector bounds on
// the CPU and upload only two batches when the visible coastline changes.
export function islandRocks(sectors: THREE.InstancedMesh[], rock: THREE.BufferGeometry, distant: THREE.BufferGeometry) {
  const capacity = sectors.reduce((n, sector) => n + sector.count, 0)
  const batches = [rock, distant].map((geometry) => {
    const mesh = new THREE.InstancedMesh(geometry, sectors[0].material, capacity)
    mesh.frustumCulled = false
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.setColorAt(0, new THREE.Color())
    mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage)
    return mesh
  })
  const levels = new Int8Array(sectors.length).fill(-1)
  const transformed = new THREE.Sphere()
  const frustum = new THREE.Frustum()
  const matrix = new THREE.Matrix4()
  function update(camera: THREE.Camera, world?: THREE.Matrix4) {
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      camera.coordinateSystem,
    )
    let changed = false
    for (const [i, sector] of sectors.entries()) {
      if (!sector.boundingSphere) sector.computeBoundingSphere()
      const bounds = transformed.copy(sector.boundingSphere!)
      if (world) bounds.applyMatrix4(world)
      const close = sector.geometry === rock && bounds.distanceToPoint(camera.position) < (levels[i] === 0 ? 70 : 58)
      const level = frustum.intersectsSphere(bounds) ? (close ? 0 : 1) : 2
      if (levels[i] !== level) {
        levels[i] = level
        changed = true
      }
    }
    if (!changed) return
    for (const batch of batches) batch.count = 0
    for (const [i, sector] of sectors.entries()) {
      const batch = batches[levels[i]]
      if (!batch) continue
      const start = batch.count
      batch.instanceMatrix.array.set(sector.instanceMatrix.array.subarray(0, sector.count * 16), start * 16)
      const colors = batch.instanceColor!.array
      if (sector.instanceColor) colors.set(sector.instanceColor.array.subarray(0, sector.count * 3), start * 3)
      else colors.fill(1, start * 3, (start + sector.count) * 3)
      batch.count += sector.count
    }
    for (const batch of batches) {
      batch.visible = batch.count > 0
      batch.instanceMatrix.needsUpdate = true
      batch.instanceColor!.needsUpdate = true
    }
  }
  return { batches, update }
}
