import { readFile } from 'node:fs/promises'
import { expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { dragonPatrol, ensureWingedDragon, playDragonStrike } from '../src/dragonStrike'

it('shares the dragon rig while keeping palettes, flight poses and strike cleanup independent', async () => {
  const bytes = await readFile('public/models/fiery-dragon.glb')
  expect(bytes.length).toBeLessThan(512 * 1024)
  const asset = await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer, '')
  const load = vi.spyOn(GLTFLoader.prototype, 'loadAsync')
    .mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(asset)
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    expect(await ensureWingedDragon()).toBeNull()
    await Promise.all([ensureWingedDragon(), ensureWingedDragon()])
    expect(load).toHaveBeenCalledTimes(2)
  } finally { vi.restoreAllMocks() }
  const palettes = new Set<number>()
  const wingbeats = new Set<number>()
  const scene = new THREE.Scene()
  for (const turn of [1,2,3,4]) {
    const key = 'match/Ruby/P-A/' + turn
    const patrol = dragonPatrol(key)!
    const wing = patrol.root.getObjectByName('wingR-membrane') as THREE.Mesh
    const tail = patrol.root.getObjectByName('body-hide') as THREE.Mesh
    palettes.add(wing.geometry.getAttribute('color').getY(30))
    patrol.fly(1)
    wingbeats.add(wing.morphTargetInfluences![0])
    const fallback = dragonPatrol(key, true)!
    const bent = fallback.root.getObjectByName(wing.name) as THREE.Mesh
    const released = vi.fn()
    bent.geometry.addEventListener('dispose', released)
    fallback.fly(1)
    expect(bent.geometry.morphAttributes.position).toBeUndefined()
    const base = wing.geometry.getAttribute('position').array
    const offset = wing.geometry.morphAttributes.position![0].array
    const actual = bent.geometry.getAttribute('position').array
    expect(actual).not.toBe(base)
    expect(actual.every((x,i) => Math.abs(x-base[i]-offset[i]*wing.morphTargetInfluences![0]) < 1e-5)).toBe(true)
    fallback.dispose()
    expect(released).toHaveBeenCalledTimes(1)
    const hit = vi.fn()
    const strike = (await playDragonStrike(scene,new THREE.Vector3(-18,5,14),new THREE.Vector3(),hit,'winged',key))!
    const other = strike.root.getObjectByName(wing.name) as THREE.Mesh
    expect(other.geometry).toBe(wing.geometry)
    expect((strike.root.getObjectByName(tail.name) as THREE.Mesh).geometry).toBe(tail.geometry)
    expect(other.morphTargetInfluences).not.toBe(wing.morphTargetInfluences)
    expect(strike.root.userData.lineage).toBe(patrol.profile.name)
    const surface = other.material as THREE.Material
    const version = surface.version
    const before = new THREE.Quaternion()
    for (let frame=0;frame<96;frame++) {
      before.copy(strike.root.quaternion)
      strike.update(.1)
      if (frame>=39 && frame<46) expect(before.angleTo(strike.root.quaternion)).toBeLessThan(.65)
      if (frame===34) expect(strike.root.getObjectByName('jaw')!.rotation.x).toBeGreaterThan(.5)
    }
    expect(surface.version).toBe(version)
    expect(hit).toHaveBeenCalledTimes(1)
    expect(scene.children).toHaveLength(0)
  }
  expect(palettes.size).toBe(4)
  expect(wingbeats.size).toBe(4)
})
