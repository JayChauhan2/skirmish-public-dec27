import { expect, it } from 'vitest'
import * as THREE from 'three'
import { createAmbientBird } from '../src/components/AmbientBird'

it('batches each rigid part while keeping the wing beats and glides', () => {
  const bird = createAmbientBird(0)
  const meshes: THREE.Mesh[] = []
  bird.group.traverse(node => { if (node instanceof THREE.Mesh) meshes.push(node) })
  expect(meshes).toHaveLength(6)
  for (const { geometry } of meshes) {
    expect(geometry.attributes.color.count).toBe(geometry.attributes.position.count)
  }
  const wing = bird.group.children.find(node => node.children.length === 2)!
  bird.update(1)
  expect(Math.abs(wing.rotation.x)).toBeGreaterThan(.4)
  bird.update(4)
  expect(Math.abs(wing.rotation.x)).toBeCloseTo(.09)
  bird.dispose()
})
