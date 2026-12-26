import { PlaneGeometry } from 'three'
import { expect, it } from 'vitest'
import { updateAnimatedNormals } from '../src/components/animated-normals'

it('matches Three lighting on folding cloth and a collapsed smoke tail', () => {
  const grid = new PlaneGeometry(2, 3, 18, 34)
  const { position, normal } = grid.attributes
  if (!("version" in normal)) throw new Error("Expected a standalone normal buffer")
  for (const amplitude of [1, 0.4, 0]) {
    for (let i = 0; i < position.count; i++) {
      position.setXYZ(i, i % 19 * amplitude, Math.floor(i / 19), amplitude * Math.sin(i))
    }
    grid.computeVertexNormals()
    const expected = normal.array.slice()
    normal.array.fill(1)
    const version = normal.version
    updateAnimatedNormals(grid)
    expect(normal.version).toBe(version + 1)
    expect(normal.array).toEqual(expected)
  }
})
