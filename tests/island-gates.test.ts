import { expect, it } from 'vitest'
import * as THREE from 'three'
import { gateSpans, gateTemplate } from '../src/components/island-gates'

it('joins wall gaps across the seam and leaves broad crossings and slopes open', () => {
  const corners = [[0, 0], [3, 0], [3, 5], [-3, 5], [-3, 0]].map(([x, z]) => new THREE.Vector3(x, 0, z))
  const walls = [false, true, true, true, false]
  const spans = gateSpans(corners, walls)
  expect(spans).toHaveLength(1)
  expect(spans[0].width).toBe(6)
  expect(spans[0].center.length()).toBe(0)
  const gates = gateTemplate()
  const gate = gates.build(spans, 0x275692)
  expect(gate.children[0]).toMatchObject({ count: 4 })
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 1.85, 5), new THREE.Vector3(0, 0, -1))
  expect(ray.intersectObject(gate)).toHaveLength(0)
  ray.ray.origin.y = 2.94
  expect(ray.intersectObject(gate).length).toBeGreaterThan(0)
  gates.dispose()
  corners[1].y = 1
  expect(gateSpans(corners, walls)).toEqual([])
  corners[1].set(8, 0, 0)
  expect(gateSpans(corners, walls)).toEqual([])
  expect(gateSpans(corners, walls.map(() => false))).toEqual([])
})
