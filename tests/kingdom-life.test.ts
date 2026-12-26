import { expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { mountKingdomLife, travelerModels } from '../src/components/kingdom-life'

vi.mock('../src/components/map-model', () => ({
  loadMapModel: async () => ({
    scene: new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())),
    animations: [],
  }),
}))

it('keeps moving travelers inside their culling bounds and skips distant traffic', async () => {
  const world = new THREE.Group()
  const life = mountKingdomLife(world, {
    heightAt: () => 0, isPassable: () => true, roadX: (_, side) => side * 12,
  })
  expect(await life.ready).toBe(true)
  const layer = world.getObjectByName('kingdom-life')!
  expect(layer.children).toHaveLength(4)
  const matrix = new THREE.Matrix4()
  const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4())
  world.position.x = 500
  world.updateMatrixWorld()
  for (let step = 0; step < 80; step++) {
    life.update(step * .1, .1)
    for (const batch of layer.children as THREE.InstancedMesh[]) {
      expect(batch.frustumCulled).toBe(true)
      expect(frustum.intersectsObject(batch)).toBe(false)
      for (let i = 0; i < batch.count; i++) {
        batch.getMatrixAt(i, matrix)
        const ball = batch.geometry.boundingSphere!.clone().applyMatrix4(matrix)
        const bounds = batch.boundingSphere!
        expect(ball.center.distanceTo(bounds.center) + ball.radius).toBeLessThanOrEqual(bounds.radius + 1e-5)
      }
    }
  }
  life.dispose()
})

it('shares traveler geometry across districts until the atlas closes', async () => {
  const models = travelerModels()
  models.preload()
  const districts = [new THREE.Group(), new THREE.Group()]
  const layers = districts.map(group => mountKingdomLife(group, {
    models, heightAt: () => 0, isPassable: () => true, roadX: (_, side) => side * 12,
  }))
  await Promise.all(layers.map(layer => layer.ready))
  const [a, b] = districts.map(group => group.children[0].children[0] as THREE.InstancedMesh)
  expect(a.geometry).toBe(b.geometry)
  expect(a.instanceMatrix).not.toBe(b.instanceMatrix)
  const dispose = vi.spyOn(a.geometry, 'dispose')
  layers.forEach(layer => layer.dispose())
  expect(dispose).not.toHaveBeenCalled()
  models.dispose()
  await Promise.resolve()
  expect(dispose).toHaveBeenCalledTimes(1)
})

it('walks between towns and turns back without teleporting or adding draw batches per traveler', async () => {
  const world = new THREE.Group()
  const tradeRoad = new THREE.CatmullRomCurve3([0, 20, 40].map(x => new THREE.Vector3(x, 0, 0)))
  const life = mountKingdomLife(world, { tradeRoad, isPassable: () => false, heightAt: () => 0 })
  await life.ready
  const layer = world.getObjectByName('kingdom-life')!
  expect(layer.children).toHaveLength(3)
  const shade = layer.getObjectByName('traveler-shade') as THREE.InstancedMesh
  expect(shade.count).toBe(7)
  const walkers = layer.children[0] as THREE.InstancedMesh
  expect(walkers.count).toBe(6)
  const matrix = new THREE.Matrix4()
  const prev = new THREE.Vector3()
  const point = new THREE.Vector3()
  const bounds = new THREE.Box3()
  for (let i = 0; i < 700; i++) {
    life.update(i * .1, .1)
    walkers.getMatrixAt(0, matrix)
    point.setFromMatrixPosition(matrix)
    shade.getMatrixAt(0, matrix)
    expect(matrix.elements[12]).toBe(point.x)
    expect(matrix.elements[14]).toBe(point.z)
    if (i) expect(point.distanceTo(prev)).toBeLessThan(.12)
    bounds.expandByPoint(point)
    prev.copy(point)
  }
  expect(bounds.max.x).toBeGreaterThan(38)
  expect(bounds.min.x).toBeLessThan(2)
  expect(bounds.max.z).toBeCloseTo(.45)
  expect(bounds.min.z).toBeCloseTo(-.45)
  life.dispose()
})

it('keeps a merchant behind the counter facing the street while turning', async () => {
  const world = new THREE.Group()
  const stalls = [new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(4, 0, 5)]
  const life = mountKingdomLife(world, { heightAt: () => 0, isPassable: () => false, stalls })
  expect(await life.ready).toBe(true)
  const people = world.getObjectByName('kingdom-life')!.children[0] as THREE.InstancedMesh
  const matrix = new THREE.Matrix4()
  for (let i = 0; i < 20; i++) {
    life.update(i * .1, .1)
    people.getMatrixAt(0, matrix)
    expect(matrix.elements[12]).toBeCloseTo(3.78)
    expect(matrix.elements[14]).toBeCloseTo(5)
    expect(matrix.elements[0]).toBeGreaterThan(.75)
  }
  life.dispose()
})

it('walks residents through their doors at dusk, keeps the approach busy and returns after dawn', async () => {
  const approach = new THREE.CatmullRomCurve3([0, 20, 40].map(x => new THREE.Vector3(x, 0, 0)))
  const doorways = [1, 2, 3].map(z => ({ points: [{ x: 3, z }, { x: 8, z }] }))
  const life = mountKingdomLife(new THREE.Group(), { doorways, approach, isPassable: () => false, heightAt: () => 0 })
  await life.ready
  const walkers = life.layer.children[0] as THREE.InstancedMesh
  const shade = life.layer.getObjectByName('traveler-shade') as THREE.InstancedMesh
  const matrix = new THREE.Matrix4()
  expect(walkers.count).toBe(9)
  let entered = 0
  for (let i = 0; i < 110; i++) {
    const old = walkers.count
    let closest = Infinity
    for (let j = 6; j < old; j++) {
      walkers.getMatrixAt(j, matrix)
      closest = Math.min(closest, matrix.elements[12])
    }
    life.update(i / 10, .1, 1)
    if (walkers.count < old) {
      expect(closest).toBeLessThan(3)
      entered += old - walkers.count
    }
    expect(shade.count).toBe(walkers.count + 1)
  }
  expect(entered).toBe(3)
  walkers.getMatrixAt(0, matrix)
  const x = matrix.elements[12]
  life.update(12, .1, 1)
  walkers.getMatrixAt(0, matrix)
  expect(matrix.elements[12]).not.toBe(x)
  for (let i = 0; i < 50; i++) life.update(13 + i / 10, .1, 0)
  expect(walkers.count).toBe(9)
  life.dispose()
})
