import { spawnMonumentImpact } from "../src/monumentImpact"
import { expect, it } from 'vitest'
import * as THREE from 'three'
import { batchScouts } from '../src/components/scout-batches'
import { createBattleParticles } from '../src/battleFx'

it('tracks troop pivots, faction changes, hidden parents and removals', () => {
  const scene = new THREE.Scene()
  const parent = new THREE.Group()
  scene.add(parent)
  parent.position.z = -10
  const camera = new THREE.PerspectiveCamera()
  const boot = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
  boot.userData.riverArt = true
  const troops = Array.from({ length: 130 }, () => new THREE.Group().add(boot.clone()))
  parent.add(...troops)
  const release = batchScouts(scene, troops, camera)
  const draw = () => {
    scene.updateMatrixWorld()
    scene.onBeforeRender(null!, scene, camera, null!, null!, null!)
    return scene.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh && o.visible)
  }
  expect(draw()[0].count).toBe(130)
  const foot = troops[0].children[0] as THREE.Mesh
  expect(foot.visible).toBe(false)
  foot.rotation.x = .5
  foot.material = new THREE.MeshBasicMaterial()
  troops.pop()!.removeFromParent()
  troops[1].position.x = 100
  const groups = draw()
  expect(groups.map(m => m.count).sort((a,b) => a-b)).toEqual([1,127])
  const pose = new THREE.Matrix4()
  groups.find(m => m.material === foot.material)!.getMatrixAt(0, pose)
  expect(pose.elements[14]).toBe(-10)
  expect(pose.elements[5]).toBeCloseTo(Math.cos(.5))
  parent.visible = false
  expect(draw()).toHaveLength(0)
  release()
  expect(foot.visible).toBe(true)
  expect(scene.children).toEqual([parent])
})

it('batches overlapping particles, clears expired effects and releases the stream', () => {
  const fx = createBattleParticles()
  const parent = new THREE.Group()
  const effects = Array.from({ length: 40 }, () => fx.spawnMarchDust(parent, new THREE.Vector3(), 'player'))
  effects.push(fx.spawnClashSparks(parent, new THREE.Vector3(), 'ruby'))
  const time = performance.now() * .001
  for (const effect of effects) expect(effect.update(time, .016)).toBe(true)
  expect(parent.children).toHaveLength(1)
  const mesh = parent.children[0] as THREE.Mesh
  expect(mesh.geometry.drawRange.count).toBeGreaterThan(4096)
  expect(mesh.geometry.attributes.color.getW(0)).toBeCloseTo(.62, 1)
  const before = mesh.geometry.drawRange.count
  fx.drawSlash(parent, new THREE.Vector3(), "ruby", 1, .5, .2, 1, .8)
  expect(mesh.geometry.drawRange.count).toBe(before + 24)
  mesh.onBeforeRender(null!, null!, null!, mesh.geometry, null!, null!)
  const colorBuffer = mesh.geometry.attributes.color
  if (!("updateRanges" in colorBuffer)) throw new Error("Expected standalone colors")
  expect(colorBuffer.updateRanges).toEqual([{ start: 0, count: (before + 24) * 4 }])
  fx.beginFrame()
  for (const effect of effects) expect(effect.update(time + 1, .016)).toBe(false)
  expect(mesh.visible).toBe(false)
  fx.dispose()
  expect(parent.children).toHaveLength(0)
})

it('keeps the clash readable and restores the shaken building after impact', () => {
  const field = new THREE.Group(), building = new THREE.Group()
  building.position.set(4, 2, 9)
  const original = building.position.clone()
  const impact = spawnMonumentImpact(field, original, { building, intensity: 2 })
  impact.update(impact.started + .2, .016)
  expect(field.children).toHaveLength(1)
  const mesh = field.children[0] as THREE.Mesh
  const initial = mesh.geometry.drawRange.count
  impact.update(impact.started + 1, .016)
  expect(mesh.geometry.drawRange.count).toBeLessThan(initial)
  expect(impact.update(impact.started + 3, 1 / 60)).toBe(false)
  expect(building.position.equals(original)).toBe(true)
  expect(field.children).toHaveLength(0)
})

it('prepares an empty batch once and reuses it when the troop arrives', () => {
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  const part = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial())
  part.userData.riverArt = true
  const troops: THREE.Group[] = []
  const release = batchScouts(scene, troops, camera, [part])
  const draw = () => scene.onBeforeRender(null!, scene, camera, null!, null!, null!)
  draw()
  const batch = scene.children[0] as THREE.InstancedMesh
  expect(batch.visible).toBe(true)
  expect(batch.count).toBe(0)
  scene.onBeforeRender(null!, scene, new THREE.OrthographicCamera(), null!, null!, null!)
  expect(batch.visible).toBe(true)
  draw()
  expect(batch.visible).toBe(false)
  const troop = new THREE.Group().add(part.clone())
  troops.push(troop)
  scene.add(troop)
  draw()
  expect(batch.visible).toBe(true)
  expect(batch.count).toBe(1)
  release()
  expect(scene.children).toEqual([troop])
})
