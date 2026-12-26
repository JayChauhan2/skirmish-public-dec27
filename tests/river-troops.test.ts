import { readFile } from 'node:fs/promises'
import { expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { addSpearScout } from '../src/components/KingdomModels'
import { loadRiverCrossingArt, poseDuel } from '../src/components/river-crossing-art'
import { animateArcherShot } from '../src/components/ArcherAnimation'
import { batchScouts } from '../src/components/scout-batches'

it('shares repeated costume parts while keeping independent poses and heraldry', async () => {
  const file = await readFile('public/models/river-crossing.glb')
  const loader = new GLTFLoader().register(() => ({
    name: 'SkipImageDecode', loadTexture: async () => new THREE.Texture(),
  }))
  const asset = await loader.parseAsync(Uint8Array.from(file).buffer, '')
  vi.spyOn(GLTFLoader.prototype, 'loadAsync').mockResolvedValueOnce(asset)
  const art = await loadRiverCrossingArt().finally(() => vi.restoreAllMocks())
  const sentry = art.sentry()
  expect(sentry.children).toHaveLength(3)
  expect(sentry.children[0]).not.toBe(asset.scene.getObjectByName('Pikeman'))
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  const troops = (['player','ruby'] as const).map((owner, i) => {
    const color = i ? 0xcc5159 : 0x5f9bdc
    const group = addSpearScout(scene, i, -8, color => new THREE.MeshStandardMaterial({color}), 0, color, 'archer', true)
    art.scout(group, 'archer', owner, color)
    return group
  })
  const guard = addSpearScout(scene, 0, -8, () => { throw new Error('unused legacy material') }, 0, 0, 'pikeman', true)
  art.scout(guard, 'pikeman', 'player')
  expect(guard.children).toHaveLength(3)
  const leg = guard.userData.scoutLegs[0]
  const boot = leg.children[0]
  guard.updateMatrixWorld()
  const standing = boot.matrixWorld.clone()
  leg.rotation.x = .4
  guard.updateMatrixWorld()
  expect(boot.matrixWorld.equals(standing)).toBe(false)
  const shaft = guard.getObjectByName('AshPike')!
  const shield = guard.getObjectByName('Heater')!
  const tip = () => shaft.localToWorld(new THREE.Vector3(.36, 2.43, .15))
  const idle = tip()
  const shieldHeight = () => shield.getWorldPosition(new THREE.Vector3()).y
  const resting = shieldHeight()
  poseDuel(guard, .5, 1, true)
  expect(tip().z - idle.z).toBeGreaterThan(.6)
  expect(tip().y).toBeLessThan(idle.y - 1)
  poseDuel(guard, .58, -1, false)
  expect(shieldHeight()).toBeGreaterThan(resting)
  poseDuel(guard, 1, -1, false)
  expect(tip().distanceTo(idle)).toBeLessThan(1e-6)
  guard.removeFromParent()
  const release = batchScouts(scene, troops, camera)
  const draw = () => {
    scene.updateMatrixWorld()
    scene.onBeforeRender(null!, scene, camera, null!, null!, null!)
    return scene.children.filter((m): m is THREE.InstancedMesh => m instanceof THREE.InstancedMesh && m.visible)
  }
  const batches = draw()
  const colors = batches.filter(m => (m.material as THREE.Material).name === 'Heraldry')
  expect(colors.map(m => (m.material as THREE.MeshStandardMaterial).color.getHex()).sort((a,b) => a-b)).toEqual([0x5f9bdc, 0xcc5159])
  const arms = batches.find(m => (m.material as THREE.MeshStandardMaterial).color.getHex() === 0x615445)!
  expect(arms.count).toBe(4)
  const before = arms.instanceMatrix.array.slice(0,64)
  const action = animateArcherShot(troops[0], new THREE.Vector3(10,0,5))
  action.tick(.3)
  draw()
  expect(arms.instanceMatrix.array.slice(0,32)).not.toEqual(before.slice(0,32))
  expect(arms.instanceMatrix.array.slice(32,64)).toEqual(before.slice(32))
  action.dispose()
  release()
  art.dispose()
})
