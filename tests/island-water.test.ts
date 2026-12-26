import { expect, it } from 'vitest'
import * as THREE from 'three'
import { islandWater } from '../src/components/island-water'

it('tiles ocean normals and leaves gaps between breaking crests', () => {
  const { ripples, spray } = islandWater()
  for (const tile of [ripples, spray]) {
    expect(tile.wrapS).toBe(THREE.RepeatWrapping)
    expect(tile.wrapT).toBe(THREE.RepeatWrapping)
    expect(tile.generateMipmaps).toBe(true)
  }
  const data = ripples.image.data
  const foam = spray.image.data
  if (!data || !foam) throw new Error("Missing ocean texture data")
  let open = 0, crest = 0, error = 0
  for (let i = 0; i < data.length; i += 4) {
    const length = Math.hypot(data[i]-128, data[i+1]-128, data[i+2]-128)
    error = Math.max(error, Math.abs(length - 127))
    const alpha = foam[i+3]
    if (alpha === 0) open++
    if (alpha === 255) crest++
  }
  expect(error).toBeLessThan(2)
  expect(Math.min(open, crest)).toBeGreaterThan(data.length / 40)
  ripples.dispose()
  spray.dispose()
})
