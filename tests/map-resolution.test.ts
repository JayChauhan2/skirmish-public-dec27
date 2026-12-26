import { afterEach, expect, it, vi } from 'vitest'
import { cameraBlend, mapResolution } from '../src/components/map-resolution'

afterEach(() => vi.unstubAllGlobals())

function display() {
  vi.stubGlobal('devicePixelRatio', 2)
  const setDrawingBufferSize = vi.fn()
  const control = mapResolution({ setDrawingBufferSize })
  control.resize(1280, 720)
  return { control, draw: setDrawingBufferSize }
}

it('ignores spikes, responds to repeated missed frames and restores detail after recovery', () => {
  const { control, draw } = display()
  for (let i = 0; i < 180; i++) control.sample(i % 10 ? .0167 : .05)
  expect(draw).toHaveBeenCalledTimes(1)
  expect(draw).toHaveBeenLastCalledWith(1280, 720, 1.35)
  for (let i = 0; i < 180; i++) control.sample(i % 2 ? .0167 : .033)
  expect(draw).toHaveBeenLastCalledWith(1280, 720, .9)
  expect(control.constrained).toBe(true)
  for (let i = 0; i < 3000; i++) control.sample(.0167)
  expect(draw).toHaveBeenLastCalledWith(1280, 720, 1.35)
  expect(control.constrained).toBe(false)
})

it('tracks density changes without a resize and avoids redundant or zero-size allocations', () => {
  const { control, draw } = display()
  control.resize(1280, 720)
  control.resize(0, 0)
  expect(draw).toHaveBeenCalledTimes(1)
  vi.stubGlobal('devicePixelRatio', 1)
  for (let i = 0; i < 40; i++) control.sample(.0167)
  expect(draw).toHaveBeenLastCalledWith(1280, 720, 1)
  vi.stubGlobal('devicePixelRatio', 3)
  control.resize(3840, 2160)
  expect(draw).toHaveBeenLastCalledWith(3840, 2160, 1)
  control.resize(667, 375)
  expect(draw).toHaveBeenLastCalledWith(667, 375, 1.35)
})

it('keeps pan and zoom timing consistent across frame rates', () => {
  for (const speed of [.055, .13, .14]) {
    for (const hz of [30, 60, 90, 120, 144]) {
      expect((1 - cameraBlend(speed, 1 / hz)) ** (hz / 2)).toBeCloseTo((1 - speed) ** 30, 8)
    }
  }
})

it('responds to sustained work before frames drop and steps back only after stable windows', () => {
  const { control, draw } = display()
  const run = (seconds: number, work: number) => {
    for (let i = 0; i < seconds * 60; i++) control.sample(1 / 60, work)
  }
  run(3, .015)
  expect(draw.mock.calls.map(call => call[2])).toEqual([1.35, 1.17, 1, .9])
  expect(control.quality.shadowHz).toBe(3)
  run(10, .013)
  run(6, .005)
  run(1, .015)
  run(6, .005)
  expect(draw).toHaveBeenCalledTimes(4)
  run(1, .005)
  expect(control.quality.shadowHz).toBe(4)
  run(14, .005)
  expect(draw.mock.calls.slice(4).map(call => call[2])).toEqual([1, 1.17, 1.35])
  expect(control.constrained).toBe(false)
})

it('avoids reallocating standard-density buffers when only ambient detail changes', () => {
  const { control, draw } = display()
  vi.stubGlobal('devicePixelRatio', 1)
  control.resize(1280, 720)
  draw.mockClear()
  for (let i = 0; i < 60; i++) control.sample(.034)
  expect(control.quality.shadowHz).toBe(4)
  expect(draw).not.toHaveBeenCalled()
  for (let i = 0; i < 300; i++) control.sample(.034)
  expect(draw).toHaveBeenCalledTimes(1)
  expect(draw).toHaveBeenCalledWith(1280, 720, .9)
})

it('ignores suspended time and restores each step on stable browser timestamps', () => {
  const { control, draw } = display()
  let timestamp = 1
  control.frame(timestamp, 0)
  for (let i = 0; i < 90; i++) control.frame(timestamp += 34, .016)
  expect(control.quality.density).toBe(.9)
  for (let i = 0; i < 40; i++) control.frame(timestamp += 1000, .003)
  expect(draw).toHaveBeenCalledTimes(4)
  for (let i = 0; i < 1350; i++) control.frame(timestamp += 1000 / 60, .004)
  expect(draw.mock.calls.slice(4).map(call => call[2])).toEqual([1, 1.17, 1.35])
})

it('eases sustained CPU stalls before a full second, keeping assets and input resolution intact', () => {
  const { control, draw } = display()
  for (let i = 0; i < 14; i++) control.sample(.04, .029)
  expect(draw).toHaveBeenLastCalledWith(1280, 720, 1.17)
  expect(control.quality.sceneryHz).toBe(30)
})
