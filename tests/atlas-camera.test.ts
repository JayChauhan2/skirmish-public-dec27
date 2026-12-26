import { expect, it } from 'vitest'
import * as THREE from 'three'
import { atlasDepth, cameraFloor, siteRay } from '../src/components/atlas-camera'

it('preserves city focus, depth clipping and screen positions during the approach', () => {
  const camera = new THREE.OrthographicCamera(-24, 24, 13.5, -13.5, .1, 350)
  camera.zoom = .26
  for (const api of [THREE.WebGLCoordinateSystem, THREE.WebGPUCoordinateSystem] as const) {
    camera.coordinateSystem = api
    for (const amount of [0, .3, .53, .74, 1]) {
      camera.updateProjectionMatrix()
      const point = new THREE.Vector3(16, 12, -120)
      const fixed = point.clone().project(camera)
      atlasDepth(camera, 120, amount)
      const projected = point.clone().project(camera)
      expect(projected.x).toBeCloseTo(fixed.x)
      expect(projected.y).toBeCloseTo(fixed.y)
      const ray = new THREE.Raycaster()
      const raised = new THREE.Vector3(18, 4, -78)
      const screen = raised.clone().project(camera)
      siteRay(ray, new THREE.Vector2(screen.x, screen.y), camera)
      expect(ray.ray.distanceToPoint(raised)).toBeLessThan(1e-6)
      expect(projected.unproject(camera).distanceTo(point)).toBeLessThan(1e-6)
      expect(new THREE.Vector3(0,0,-camera.near).project(camera).z).toBeCloseTo(api === THREE.WebGLCoordinateSystem ? -1 : 0)
      expect(new THREE.Vector3(0,0,-camera.far).project(camera).z).toBeCloseTo(1)
      if (amount) expect(new THREE.Vector3(16,12,-180).project(camera).x).toBeLessThan(fixed.x)
    }
  }
})

it('clears scaled, instanced towers even along bin boundaries and eases back over open land', () => {
  const root = new THREE.Group()
  root.scale.setScalar(2)
  const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(4, 18, 4), new THREE.MeshBasicMaterial(), 2)
  towers.setMatrixAt(0, new THREE.Matrix4().makeTranslation(10, 9, -10))
  towers.setMatrixAt(1, new THREE.Matrix4().makeTranslation(-30, 9, 30))
  root.add(towers)
  const floor = cameraFloor(root)
  expect(floor(24, -24)).toBe(41)
  expect(floor(-60, 60)).toBe(41)
  expect(floor(39, -20)).toBeGreaterThan(0)
  expect(floor(39, -20)).toBeLessThan(41)
  expect(floor(50, -20)).toBe(0)
})
