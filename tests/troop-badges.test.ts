import { atlasDepth } from "../src/components/atlas-camera"
import { afterEach, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { addTroopCount, addTroopProductionRing, setTroopCount, setTroopProductionProgress, updateFieldMarkerPresentation } from '../src/components/KingdomModels'

afterEach(() => vi.unstubAllGlobals())

function homeWithCanvas() {
  const context = {
    beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, closePath() {}, arc() {},
    fill() {}, stroke() {}, strokeText() {}, fillText: vi.fn(), clearRect: vi.fn(),
  }
  vi.stubGlobal('document', { createElement: () => ({ getContext: () => context }) })
  const home = new THREE.Group()
  home.userData = { monumentKind: 'home', owner: 'player', displayName: 'B' }
  return { home, context }
}

it('repaints a captured badge in place and skips unchanged counts', () => {
  const { home, context } = homeWithCanvas()
  addTroopCount(home, 3, 2)
  const badge = home.children[0] as THREE.Sprite
  const texture = badge.material.map!
  const initial = texture.version
  setTroopCount(home, 2)
  expect(texture.version).toBe(initial)
  home.userData.owner = 'ruby'
  setTroopCount(home, 2)
  expect(texture.version).toBe(initial + 1)
  home.userData.displayName = 'C'
  setTroopCount(home, 4, '4+')
  expect(badge.material.map).toBe(texture)
  expect(context.clearRect).toHaveBeenCalledTimes(2)
  expect(context.fillText.mock.calls.slice(-2).map(call => call[0])).toEqual(['C', '4+'])
})

it('stops uploading capped production rings and redraws on resuming', () => {
  const { home } = homeWithCanvas()
  addTroopProductionRing(home, 3)
  const ring = home.children[0] as THREE.Sprite
  const texture = ring.material.map!
  const initial = texture.version
  setTroopProductionProgress(home, 0.5, false)
  expect(ring.visible).toBe(false)
  expect(texture.version).toBe(initial)
  setTroopProductionProgress(home, 0.6, true)
  expect(ring.visible).toBe(true)
  expect(texture.version).toBe(initial + 1)
})

it('keeps the production ring centered on the badge through zoom and a model swap', () => {
  const { home } = homeWithCanvas()
  addTroopCount(home, 3, 2)
  addTroopProductionRing(home, 3)
  const [badge, ring] = home.children
  const model = new THREE.Group()
  home.add(model)
  const traverse = vi.spyOn(model, 'traverse')
  updateFieldMarkerPresentation([home], 0, 0, 1)
  const size = ring.scale.x
  expect(traverse).not.toHaveBeenCalled()
  home.remove(model)
  home.add(new THREE.Group())
  updateFieldMarkerPresentation([home], 0, 0, 0.6)
  expect(ring.scale.x).toBeGreaterThan(size)
  expect(ring.position.equals(badge.position)).toBe(true)
  expect(ring.scale.x).toBeCloseTo(1.45 * Math.max(badge.scale.x, badge.scale.y))
})

it('separates crowded Home rings in the camera plane without drift', () => {
  const camera = new THREE.OrthographicCamera()
  const homes = [-.6, 0, .6].map(x => {
    const { home } = homeWithCanvas()
    home.position.x = x
    home.rotation.y = .7
    addTroopCount(home, 3, 2)
    addTroopProductionRing(home, 3)
    return home
  })
  const layout = () => {
    updateFieldMarkerPresentation(homes, 0, 0, .6, undefined, camera)
    return homes.map(home => {
      const [badge, ring] = home.children
      expect(ring.position.equals(badge.position)).toBe(true)
      return badge.getWorldPosition(new THREE.Vector3()).x
    })
  }
  const positions = layout()
  expect(positions[2] - positions[1]).toBeGreaterThan(homes[0].children[1].scale.x * .77)
  expect(layout()).toEqual(positions)
  homes.forEach(home => home.position.x *= 20)
  expect(layout()).toEqual([-12, 0, 12])
})

it('keeps distant home counts clear and aligned under perspective', () => {
  const camera = new THREE.OrthographicCamera(-20,20,20,-20,.1,200)
  atlasDepth(camera, 60, .53)
  const homes = [-45,-75].map(z => {
    const { home } = homeWithCanvas()
    home.position.set(0,0,z)
    addTroopCount(home, 3, 2)
    addTroopProductionRing(home, 3)
    return home
  })
  updateFieldMarkerPresentation(homes, 0, 0, .6, undefined, camera)
  for (const home of homes) {
    const [badge, ring] = home.children
    expect((badge as THREE.Sprite).material.fog).toBe(false)
    expect((ring as THREE.Sprite).material.fog).toBe(false)
    expect(ring.position.equals(badge.position)).toBe(true)
  }
})
