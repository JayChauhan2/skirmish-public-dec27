import { afterEach, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { createIntentField } from '../src/intentField'

afterEach(() => vi.unstubAllGlobals())

it('retargets existing arcs and clears future orders without retaining obsolete labels', () => {
  vi.stubGlobal('document', { createElement: () => ({ width: 300, height: 84, getContext: () => null }) })
  const scene = new THREE.Scene()
  const field = createIntentField(scene)
  const origin = new THREE.Object3D(), target = new THREE.Object3D()
  target.position.x = 5
  field.set(origin, target, 'A')
  field.set(origin, target, 'B', { tone: 'future' })
  const group = scene.children[0]
  const line = group.children[0] as THREE.Line
  const label = group.children.find(node => node instanceof THREE.Sprite) as THREE.Sprite
  const texture = label.material.map!
  const dispose = vi.spyOn(texture, 'dispose')
  const distances = line.geometry.getAttribute('lineDistance')
  const oldLength = distances.getX(48)
  field.clear()
  expect(group.visible).toBe(false)
  target.position.x = 20
  field.set(origin, target, 'C')
  const camera = new THREE.OrthographicCamera(-50, 50, 50, -50)
  field.update(1, true, true, .04, camera)
  expect(label.position.x).toBeCloseTo(20)
  expect(label.position.y).toBeCloseTo(.35 - 40 * .04)
  camera.position.x = 30
  camera.updateMatrixWorld()
  field.update(2, true, true, .04, camera)
  expect(label.position.x).toBeCloseTo(20)
  expect(group.children.filter(node => node.visible)).toHaveLength(4)
  expect(line.visible).toBe(true)
  expect(line.geometry.getAttribute('lineDistance')).toBe(distances)
  expect(distances.getX(48)).toBeGreaterThan(oldLength)
  expect(line.geometry.boundingSphere!.center.x).toBeCloseTo(10)
  expect(dispose).toHaveBeenCalledOnce()
  const replacement = label.material.map
  field.set(origin, target, 'C')
  expect(label.material.map).toBe(replacement)
  const release = vi.spyOn(line.geometry, 'dispose')
  field.dispose()
  expect(release).toHaveBeenCalledOnce()
  expect(scene.children).toHaveLength(0)
})

it('keeps a short-screen warning fully inside the map and hides it when the site leaves view', () => {
  vi.stubGlobal('document', { createElement: () => ({ width: 600, height: 84, getContext: () => null }) })
  const scene = new THREE.Scene()
  const field = createIntentField(scene)
  const target = new THREE.Object3D()
  target.position.x = -27
  field.set(new THREE.Object3D(), target, 'Ruby may attack')
  const label = scene.children[0].children.find(node => node instanceof THREE.Sprite) as THREE.Sprite
  const camera = new THREE.OrthographicCamera(-28.4, 28.4, 16, -16)
  field.update(1, true, false, .1, camera)
  expect(label.position.x - label.scale.x / 2).toBeGreaterThan(-28.4)
  expect(label.position.y).toBeCloseTo(.35 - 40 * .1)
  target.position.x = 23
  field.update(1, true, false, .1, camera, 290)
  expect(label.position.x + label.scale.x / 2).toBeLessThan(28.4 - 29)
  target.position.x = -27
  camera.position.x = 10
  camera.updateMatrixWorld()
  field.update(2, true, false, .1, camera)
  expect(label.visible).toBe(false)
  field.dispose()
})
