import { afterEach, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { buildKingdomDistricts, type KingdomArt } from '../src/components/kingdom-art'
import { kingdomRoads } from '../src/components/kingdom-roads'

afterEach(() => vi.unstubAllGlobals())

it('shares cottage batches across districts and restores them after panning and zooming', () => {
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => ({
    createRadialGradient: () => ({ addColorStop() {} }), fillRect() {},
  }) }) })
  const world = new THREE.Group()
  const camera = new THREE.OrthographicCamera(-70, 70, 55, -55, .1, 200)
  const cottage = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
  const distantCottage = new THREE.Mesh(new THREE.BoxGeometry(), cottage.material)
  const art = { cottage, distantCottage, track: new THREE.Texture() } as unknown as KingdomArt
  const districts = buildKingdomDistricts(world, art, [], kingdomRoads([]), () => 0, camera)
  function view(x: number, zoom: number) {
    camera.position.set(x, 90, 0)
    camera.lookAt(x, 0, 0)
    camera.zoom = zoom
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    districts.update(1, true)
    return world.children[0].children.filter((m): m is THREE.InstancedMesh =>
      m instanceof THREE.InstancedMesh && m.visible && m.material === cottage.material)
  }
  const [near] = view(-25, 1)
  expect(near.geometry).toBe(cottage.geometry)
  expect(near.count).toBe(districts.paths.length)
  const lanterns = world.getObjectByName('Lantern spill') as THREE.InstancedMesh
  expect(lanterns.visible).toBe(false)
  districts.update(1, true, 1)
  expect(lanterns.visible).toBe(true)
  expect(lanterns.count).toBe(districts.paths.length)
  districts.update(2, true, 0)
  expect(lanterns.visible).toBe(false)
  const matrices = near.instanceMatrix.array.slice()
  const version = near.instanceMatrix.version
  view(-25, 1)
  expect(near.instanceMatrix.version).toBe(version)
  const [partial] = view(-25, 2)
  expect(partial.count).toBeGreaterThan(0)
  expect(partial.count).toBeLessThan(districts.paths.length)
  const matrix = new THREE.Matrix4()
  const bounds = new THREE.Box3(
    new THREE.Vector3(-25 - 35, -1, -27.5),
    new THREE.Vector3(-25 + 35, 1, 27.5),
  )
  const visible = []
  for (let i = 0; i < matrices.length; i += 16) {
    matrix.fromArray(matrices, i)
    if (new THREE.Box3().setFromObject(cottage).applyMatrix4(matrix).intersectsBox(bounds)) {
      visible.push(...matrix.elements)
    }
  }
  expect(Array.from(partial.instanceMatrix.array.slice(0, partial.count * 16))).toEqual(visible)
  expect(view(250, 1)).toHaveLength(0)
  const [far] = view(-25, .55)
  expect(far.geometry).toBe(distantCottage.geometry)
  expect(far.count).toBe(districts.paths.length)
  expect(view(-25, 1)).toHaveLength(1)
  expect(near.instanceMatrix.array).toEqual(matrices)
  districts.dispose()
  expect(world.children).toHaveLength(0)
})
