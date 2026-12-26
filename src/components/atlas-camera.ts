import * as THREE from 'three'

// Blend the freshly reset orthographic projection toward perspective as the camera
// approaches an outer city. Keep the focus plane at its original screen scale.
export function atlasDepth(camera: THREE.OrthographicCamera, distance: number, amount: number) {
  const { near, far, projectionMatrix } = camera
  const m = projectionMatrix.elements
  const weight = amount / distance
  const wNear = 1 - amount + weight * near
  const wFar = 1 - amount + weight * far
  const zNear = camera.coordinateSystem === THREE.WebGPUCoordinateSystem ? 0 : -wNear
  m[11] = -weight
  m[15] = 1 - amount
  m[10] = (zNear - wFar) / (far - near)
  m[14] = zNear + near * m[10]
  camera.projectionMatrixInverse.copy(projectionMatrix).invert()
}

// Three's orthographic picker assumes every ray is parallel.
export function siteRay(raycaster: THREE.Raycaster, point: THREE.Vector2, camera: THREE.OrthographicCamera) {
  if (!camera.projectionMatrix.elements[11]) return raycaster.setFromCamera(point, camera)
  raycaster.camera = camera
  const { origin, direction } = raycaster.ray
  origin.set(point.x, point.y, camera.coordinateSystem === THREE.WebGPUCoordinateSystem ? 0 : -1).unproject(camera)
  direction.set(point.x, point.y, 1).unproject(camera).sub(origin).normalize()
}

// Bake the static skyline once. Keep the near plane clear without raycasting every frame.
export function cameraFloor(root: THREE.Object3D) {
  const cell = 8, tops = new Map<number, number>()
  const key = (x: number, z: number) => x * 65536 + z
  const record = (x: number, z: number, y: number) => {
    const id = key(x, z)
    if (y > (tops.get(id) ?? 0)) tops.set(id, y)
  }
  const box = new THREE.Box3(), matrix = new THREE.Matrix4(), point = new THREE.Vector3()
  const scanned = new WeakMap<object, THREE.Matrix4>()
  root.updateWorldMatrix(true, true)
  root.traverse(node => {
    if (!(node instanceof THREE.Mesh) || node instanceof THREE.SkinnedMesh || node.material.depthWrite === false) return
    const geometry = node.geometry
    if (!geometry.attributes.position) return
    // All island tiles index the same position buffer with the same transform.
    if (!(node instanceof THREE.InstancedMesh) && geometry.attributes.position.count > 10000) {
      if (scanned.get(geometry.attributes.position)?.equals(node.matrixWorld)) return
      scanned.set(geometry.attributes.position, node.matrixWorld)
    }
    if (!geometry.boundingBox) geometry.computeBoundingBox()
    for (let i = 0; i < (node instanceof THREE.InstancedMesh ? node.count : 1); i++) {
      if (node instanceof THREE.InstancedMesh) {
        node.getMatrixAt(i, matrix)
        matrix.premultiply(node.matrixWorld)
      } else matrix.copy(node.matrixWorld)
      box.copy(geometry.boundingBox).applyMatrix4(matrix)
      if (box.max.y <= 0) continue
      // Merged forests and terrain span entire kingdoms. Keep their local heights.
      if (box.max.x - box.min.x > 40 || box.max.z - box.min.z > 40) {
        const pos = geometry.attributes.position
        for (let j = 0; j < pos.count; j++) {
          point.fromBufferAttribute(pos, j).applyMatrix4(matrix)
          if (point.y > 0) record(Math.round(point.x / cell), Math.round(point.z / cell), point.y)
        }
      } else {
        for (let x = Math.round(box.min.x / cell); x <= Math.round(box.max.x / cell); x++)
          for (let z = Math.round(box.min.z / cell); z <= Math.round(box.max.z / cell); z++)
            record(x, z, box.max.y)
      }
    }
  })
  return (x: number, z: number) => {
    const cx = Math.round(x / cell), cz = Math.round(z / cell)
    let floor = 0
    for (let a = cx - 2; a <= cx + 2; a++)
      for (let b = cz - 2; b <= cz + 2; b++) {
        const top = tops.get(key(a, b))
        if (!top) continue
        const distance = Math.max(Math.abs(x - a * cell), Math.abs(z - b * cell))
        floor = Math.max(floor, (top + 5) * (1 - THREE.MathUtils.smoothstep(distance, 10, 20)))
      }
    return floor
  }
}
