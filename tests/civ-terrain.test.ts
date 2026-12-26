import { expect, it } from 'vitest'
import { riverCarve, riverBank, riverCenterX } from '../src/components/civ-river'
import * as THREE from 'three'
import { focusKingdomSun, layCivTerrain, sampleCivGround } from '../src/components/civ-battlefield'

it('keeps full battlefield resolution and samples the same triangles near and far', () => {
  const terrain = layCivTerrain(new THREE.Group(), true, {
    turf: new THREE.Texture(), turfNormal: new THREE.Texture(),
  })
  terrain.updateMatrixWorld()
  const positions = terrain.geometry.attributes.position
  expect(positions.count).toBeLessThan(20000)
  const mid = (positions.count - 1) / 2
  expect(positions.getX(mid + 1)).toBeCloseTo(340 / 260)
  for (const [x,z] of [[-48,0],[18,21],[-83,-37],[51.9,56.3],[52,57],[-142,95],[137,-116]]) {
    const ray = new THREE.Raycaster(new THREE.Vector3(x,30,z), new THREE.Vector3(0,-1,0))
    const hit = ray.intersectObject(terrain)[0]
    expect(sampleCivGround(terrain,x,z)).toBeCloseTo(hit.point.y, 4)
  }
})

it('stabilizes city shadows during small pans and restores battle resolution on return', () => {
  const sun = new THREE.DirectionalLight()
  focusKingdomSun(sun, -24, 0, 1)
  const home = sun.position.clone()
  const camera = sun.shadow.camera
  focusKingdomSun(sun, 96, -144, .5)
  expect(sun.target.position.toArray()).toEqual([96, 0, -144])
  expect(camera.zoom).toBeLessThan(1)
  expect(camera.far).toBeGreaterThan(sun.position.distanceTo(sun.target.position))
  expect(sun.shadow.needsUpdate).toBe(true)
  sun.shadow.needsUpdate = false
  for (const x of [97,102.1,101.9,102.2]) focusKingdomSun(sun, x, -143, .11)
  expect(sun.shadow.needsUpdate).toBe(false)
  focusKingdomSun(sun, 97, -143, .08)
  expect(camera.zoom).toBe(1)
  expect(sun.position.equals(home)).toBe(true)
  expect(sun.shadow.needsUpdate).toBe(true)
})

it('keeps playable riverbanks fixed while the outer pools vary', () => {
  const pools = new Set<number>()
  for (let realm=1; realm<=14; realm++) {
    for (let z=-38; z<=38; z+=2) {
      const x = riverCenterX(z) + 1.9
      expect(riverCarve(x,z,realm)).toBe(riverCarve(x,z))
      expect(riverBank(x,z,realm)).toBe(riverBank(x,z))
    }
    pools.add(riverCarve(riverCenterX(48)+4.5,48,realm))
  }
  expect(pools.size).toBeGreaterThan(5)
})
