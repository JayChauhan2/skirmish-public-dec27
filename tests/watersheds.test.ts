import { initialCognitionFor, retaliationWeight, OPPONENT_PROFILES } from '../server/rival-profiles'
import { reactToSpeech } from '../src/royalLetters'
import * as THREE from 'three'
import { seaCourts, frontierKeep } from '../src/components/sea-courts'
import { it, expect } from 'vitest'
import { frontierIds, frontiers } from '../server/frontiers'
import kit from '../src/assets/sea-courts.json'
import { keepSignal } from '../src/components/kingdom-art'
import { battleGeography, scale, valleyEdge } from '../src/components/island-terrain'
import { buildSurface } from '../src/components/island-surface'

it('ships complete regional keeps and houses with baked light at every triangle corner', () => {
  const keys = [...frontierIds.map((id) => frontiers[id].realm), 'Sunstone', 'Frostpine', 'Emberforge']
  const models: Record<string, number[][]> = kit
  const keeps = new Set<string>()
  for (const [i, key] of keys.entries()) {
    keeps.add(JSON.stringify(models[key][0]))
    for (const name of [key, 'house' + i]) {
      const [verts, faces, light] = models[name]
      expect(
        faces.every((n, k) => Number.isInteger(n) && n >= 0 && n < (k % 4 === 3 ? 10 : verts.length / 3)),
        name,
      ).toBe(true)
      expect(light, name).toHaveLength((3 * faces.length) / 4)
      expect(
        light.every((n) => n > 0 && n <= 100),
        name,
      ).toBe(true)
    }
  }
  expect(keeps.size).toBe(keys.length)
})

it('restores palace colours after truce, recovery or capture', () => {
  expect(keepSignal(true, 2, false)).toBe('alarm')
  expect(keepSignal(true, 2, true)).toBe('truce')
  expect(keepSignal(false, 2, true)).toBe('watch')
  expect(keepSignal(true, 3, false)).toBe('watch')
})

it('keeps three continuous watersheds outside the tactical field at Ironpeak', () => {
  const geo = battleGeography(12, { x: -47, z: 0 })
  const { stream, streamIndex, groves } = buildSurface(geo)
  expect(groves.length).toBeGreaterThan(7000)
  expect(groves.every(Number.isFinite)).toBe(true)
  const parent = Array.from({ length: stream.length / 3 }, (_, i) => i)
  function root(k: number): number {
    while (parent[k] !== k) k = parent[k]
    return k
  }
  for (let j = 0; j < streamIndex.length; j += 3) {
    const p = root(streamIndex[j])
    parent[root(streamIndex[j + 1])] = p
    parent[root(streamIndex[j + 2])] = p
  }
  expect(new Set(Array.from(streamIndex, root)).size).toBe(3)
  expect(
    parent.every(
      (_, i) => valleyEdge(stream[i * 3] * scale + geo.x + 24, stream[i * 3 + 2] * scale + geo.z) >= 1.44,
    ),
  ).toBe(true)
}, 15000)

it('lights only the current supply port and clears it on a change of donor', () => {
  const root = new THREE.Group()
  const port = seaCourts(root, { rockNormal: new THREE.Texture<HTMLImageElement>() })
  for (const donor of [undefined, 'Queen Nalia', 'Admiral Drake', 'King Magnus', 'Queen Nalia', undefined]) {
    port.update(0, donor)
    for (const name of ['Queen Nalia', 'Admiral Drake']) {
      expect(root.getObjectByName('supply-pennant-' + name)?.visible).toBe(donor === name)
      expect(root.getObjectByName('supply-fire-' + name)?.visible).toBe(donor === name)
    }
  }
  port.dispose()
})
it('keeps stone and slate coordinates inside the shared texture for each keep', () => {
  for (let index = 2; index < 15; index++) {
    const keep = frontierKeep(index)
    const uv = keep.geometry.attributes.uv
    expect(uv.array.every((v, i) => Number.isFinite(v) && (i % 2 === 0 || (v > 0 && v < 1)))).toBe(true)
    const glass = keep.material.emissiveMap
    expect(glass).toBeTruthy()
    const slotCount = Array.from(uv.array).filter((v, i) => i % 2 && v >= 63 / 64).length
    expect(slotCount).toBeGreaterThan(0)
    expect(slotCount).toBeLessThan(uv.count / 2)
    keep.geometry.dispose()
    keep.material.dispose()
  }
})

it('gives danger and truces priority over retaliation at every court', () => {
  for (const { id, fixedTraits } of Object.values(OPPONENT_PROFILES)) {
    const start = initialCognitionFor(id)
    const signal = (tone: string, troops = 5, truce = false) => {
      const mood = reactToSpeech(start, tone, tone === 'insult' ? 'You idiot.' : 'Well fought.')
      return keepSignal(true, troops, truce, retaliationWeight(mood.grievance, fixedTraits.vindictiveness))
    }
    expect(signal('insult'), id).toBe('defiance')
    expect(signal('praise'), id).toBe('watch')
    expect(signal('insult', 2), id).toBe('alarm')
    expect(signal('insult', 2, true), id).toBe('truce')
  }
})

it('treats an insult after an apology as a breach of trust across courts', () => {
  for (const { id } of Object.values(OPPONENT_PROFILES)) {
    const mood = initialCognitionFor(id)
    const jab = reactToSpeech(mood, 'insult', 'You fool.')
    const relapse = reactToSpeech(mood, 'insult', 'You fool.', 'regret')
    expect(relapse.trust, id).toBeLessThan(jab.trust)
    expect(relapse.suspicion, id).toBeGreaterThan(jab.suspicion)
    expect(relapse.grievance, id).toBe(.25) // Per-event ceiling
  }
})
