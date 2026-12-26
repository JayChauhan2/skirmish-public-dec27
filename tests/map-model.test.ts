import { expect, it } from 'vitest'
import * as THREE from 'three'
import { batchMapModel } from '../src/components/map-model'

it('preserves nested building transforms and leaves lit windows untinted', () => {
  const island = new THREE.Group()
  const house = new THREE.Group()
  house.position.y = 1
  const roof = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial())
  roof.position.x = 2
  const light = roof.clone()
  light.name = 'window-light'
  house.add(roof, light)
  const placement = new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(5, 0, 4)
  const layer = batchMapModel(island, house, [new THREE.Matrix4(), placement], 0)
  const [roofs, windows] = layer.children as THREE.InstancedMesh[]
  const transform = new THREE.Matrix4()
  roofs.getMatrixAt(1, transform)
  expect(new THREE.Vector3().setFromMatrixPosition(transform).toArray()).toEqual([5, 1, 2])
  expect(roofs.instanceColor?.count).toBe(2)
  expect(windows.instanceColor).toBeNull()
  expect(island.getObjectByName(light.name)).toBe(windows)
})
