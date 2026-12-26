import * as THREE from 'three'
import { expect, it } from 'vitest'
import { islandRocks } from '../src/components/island-rocks'

it('packs visible headlands and offshore stones with stable colors across zoom levels', () => {
  const rock = new THREE.BoxGeometry(), distant = new THREE.TetrahedronGeometry()
  const stone = new THREE.MeshBasicMaterial()
  const cliff = new THREE.InstancedMesh(rock, stone, 1)
  cliff.setColorAt(0, new THREE.Color(0xff0000))
  const shoal = new THREE.InstancedMesh(distant, stone, 1)
  shoal.setMatrixAt(0, new THREE.Matrix4().makeTranslation(2, 0, 0))
  const { batches: [near, far], update } = islandRocks([cliff, shoal], rock, distant)
  const camera = new THREE.OrthographicCamera(-4, 4, 4, -4, .1, 120)
  function view(x: number, z: number) {
    camera.position.set(x, 0, z)
    update(camera)
    return [near.count, far.count]
  }
  expect(view(0, 45)).toEqual([1, 1])
  const version = near.instanceMatrix.version
  expect(view(0, 65)).toEqual([1, 1])
  expect(near.instanceMatrix.version).toBe(version)
  expect(view(0, 80)).toEqual([0, 2])
  expect(Array.from(far.instanceColor!.array)).toEqual([1, 0, 0, 1, 1, 1])
  expect(view(0, 65)).toEqual([0, 2])
  expect(view(24, 65)).toEqual([0, 0])
  expect(view(0, 40)).toEqual([1, 1])
  expect(far.instanceMatrix.array[12]).toBe(2)
  expect(Array.from(far.instanceColor!.array.slice(0, 3))).toEqual([1, 1, 1])
})
