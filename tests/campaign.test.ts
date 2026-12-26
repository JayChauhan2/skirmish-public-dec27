import { focusKingdomSun } from "../src/components/civ-battlefield"
import { expect, it } from 'vitest'
import { rulers, worldRealms } from '../src/components/island-terrain'
import { campaignTempo } from '../server/player-model'
import { readMind } from '../server/ruby-mind'
import { conversationRecall } from '../server/ruby-conversation'
import { decideRubyMove } from '../server/sovereign-engine'
import * as THREE from 'three'
import { MeshStandardNodeMaterial } from 'three/webgpu'
import { atlasHaze, campaignWeather, fieldPressure, seasonAt, weatherPressure } from '../src/components/campaign-weather'

const turns = [1, 2, 3, 4].map(turn => ({
  turn, took: turn === 3 ? 1 : 0, spoke: false, underTruce: false, truceEnded: turn === 3,
}))
const model = { turns }
const scores = (...leads: number[]) => leads.map(lead => ({ lead }))

it('waits for sustained leads outside truces before adjusting legal march sizes', () => {
  expect(campaignTempo(model, scores(0, 4, 5))).toBe(0)
  expect(campaignTempo({ turns: turns.map(t => ({ ...t, past: true })) }, scores(-5,-5,-5))).toBe(0)
  const press = campaignTempo(model, scores(5,4,5))
  const hold = campaignTempo(model, scores(-6,-4,-5))
  expect(press).toBe(1)
  expect(hold).toBe(-1)
  const move = (tempo: number) => decideRubyMove({ monuments: [
    { name: 'Watch', owner: 'ruby', kind: 'outpost', troops: 10 },
    { name: 'Ford', owner: 'player', kind: 'home', troops: 1 },
  ] }, false, undefined, { tempo })
  expect(move(press).action).toBe('move_troops')
  expect(Number(move(press).amount)).toBeGreaterThan(Number(move(hold).amount))
})

it('remembers the actual turn of a post-truce capture across games', () => {
  const mind = readMind({ player: { turns: turns.map(t => ({ ...t, past: true })) } })
  expect(conversationRecall('How do I play?', mind)).toBeFalsy()
  expect(conversationRecall('Do you remember me?', mind)).toMatch(/Last time.*turn 3/)
  expect(conversationRecall('Do you remember me?', readMind({}))).not.toContain('turn 3')
})

it('starts clear, varies the storm and reaches frost after harvest', () => {
  expect(seasonAt(0, 0)).toEqual({ autumn: 0, frost: 0, rain: 0 })
  expect(seasonAt(.29, 0).rain).toBe(1)
  expect(seasonAt(.29, 1).rain).toBe(0)
  expect(seasonAt(1, .5)).toEqual({ autumn: 1, frost: 1, rain: 0 })
})

it('thins snow gradually and restores it on the same particle buffer', () => {
  const scene = new THREE.Scene()
  const field = new THREE.MeshStandardMaterial()
  const weather = campaignWeather(scene, new THREE.DirectionalLight(), field, false)
  const geometry = weather.shower.geometry
  const snow = (time: number, density: number) =>
    weather.update(time, 2, 1, 1, 0, 0, new THREE.Color(), new THREE.Color(), density)
  snow(1, 1)
  const full = geometry.drawRange.count
  snow(2, .55)
  expect(geometry.drawRange.count).toBe(full - 8)
  for (let i = 3; i < 50; i++) snow(i, .55)
  expect(geometry.drawRange.count).toBeCloseTo(full * .55)
  for (let i = 50; i < 100; i++) snow(i, 1)
  expect(weather.shower.geometry).toBe(geometry)
  expect(geometry.drawRange.count).toBe(full)
  weather.dispose()
  field.dispose()
})

it('opens Sunstone in autumn, Frostpine in snow and Emberforge in dry weather', () => {
  expect(seasonAt(0, .5, 'Queen Marigold').autumn).toBeGreaterThan(0)
  expect(seasonAt(0, .5, 'Duke Bramble').frost).toBeGreaterThan(0)
  expect(seasonAt(.5, .5, 'Lord Cinder')).toEqual({autumn:1,frost:0,rain:0})
})

it('keeps both dry regions rain-free and clears between wind fronts', () => {
  for (const rival of ['Queen Marigold','Lord Cinder'] as const) {
    for (const seed of [0,.5,1]) {
      for (let turn = 0; turn <= 25; turn++)
        expect(seasonAt(turn / 25, seed, rival).rain).toBe(0)
      expect(weatherPressure(0,seed,rival)).toBe(0)
      expect(weatherPressure(.2+.16*seed,seed,rival)).toBe(1)
      expect(weatherPressure(.51,seed,rival)).toBe(0)
      expect(weatherPressure(.8-.14*seed,seed,rival)).toBe(1)
      expect(weatherPressure(1,seed,rival)).toBe(0)
    }
  }
})

it('blows sand sideways and clears the scene without replacing the buffer', () => {
  const field = new THREE.MeshStandardMaterial()
  const weather = campaignWeather(new THREE.Scene(), new THREE.DirectionalLight(), field, false, 'Queen Marigold')
  const step = (phase:number) => weather.update(1+phase,2,phase,1,0,0,new THREE.Color(),new THREE.Color())
  const points = weather.shower.geometry.attributes.position
  step(0)
  expect(weather.shower.visible).toBe(false)
  step(.28)
  expect(weather.shower.visible).toBe(true)
  expect(points.getX(1)-points.getX(0)).toBeGreaterThan(.3)
  expect(points.getY(1)-points.getY(0)).toBeCloseTo(.015)
  step(.51)
  expect(weather.shower.visible).toBe(false)
  expect(weather.shower.geometry.attributes.position).toBe(points)
  weather.dispose()
  field.dispose()
})

it('fades to moonlight and back even when particles are disabled', () => {
  const sky = new THREE.HemisphereLight()
  const sun = new THREE.DirectionalLight()
  const field = new THREE.MeshStandardMaterial()
  const weather = campaignWeather(new THREE.Scene().add(sky, sun), sun, field, true)
  const step = (phase: number) => weather.update(phase, 2, phase, 1, 0, 0, new THREE.Color(), new THREE.Color())
  step(0)
  expect(weather.night).toBe(0)
  const dawn = sky.color.clone()
  step(.34)
  expect(weather.night).toBeCloseTo(.5)
  step(.5)
  expect(weather.night).toBe(1)
  expect(sun.color.b).toBeGreaterThan(sun.color.r)
  expect(sky.color.r).toBeLessThan(dawn.r)
  step(.9)
  expect(weather.night).toBe(0)
  expect(sky.color.equals(dawn)).toBe(true)
  weather.dispose()
  field.dispose()
})

it('shares the rain front with the ground shader and holds wind still under reduced motion', () => {
  const field = new MeshStandardNodeMaterial()
  const weather = campaignWeather(new THREE.Scene(), new THREE.DirectionalLight(), field, true)
  expect(field.outputNode).toBeTruthy()
  expect(field.roughnessNode).toBeTruthy()
  expect(field.colorNode).toBeTruthy()
  const step = (t:number) => weather.update(1+t,2,t,1,3,6,new THREE.Color(),new THREE.Color())
  step(.37)
  expect(weather.light.weather.x).toBeCloseTo(weather.pressure(.37))
  expect(weather.light.wind.toArray()).toEqual([0,0,3,6])
  step(1)
  expect(weather.light.weather.y).toBe(1)
  expect(weather.light.weather.x).toBe(0)
  weather.dispose()
  field.dispose()
})

it.each(rulers)('drives the visible front and tactical pressure from one clock for %s', rival => {
  const field = new MeshStandardNodeMaterial()
  const weather = campaignWeather(new THREE.Scene(), new THREE.DirectionalLight(), field, false, rival)
  const sun = new THREE.Color()
  let peak = 0
  for (let turn = 0; turn <= 25; turn++) {
    const phase = turn / 25
    weather.update(turn, 2, phase, 1, -24, 0, sun, sun)
    const pressure = weather.pressure(phase)
    peak = Math.max(peak, pressure)
    expect(pressure).toBeGreaterThanOrEqual(0)
    expect(pressure).toBeLessThanOrEqual(1)
    expect(weather.shower.visible).toBe(weather.shower.material.opacity > .01)
    if (pressure > .5) expect(weather.shower.visible).toBe(true)
    if (rival === 'King Rorik') expect(weather.light.weather.x).toBeCloseTo(pressure)
    if (['Queen Marigold','Lord Cinder','Sultan Azran','King Magnus','Queen Astrid'].includes(rival))
      expect(weather.light.weather.x).toBe(0)
  }
  expect(peak).toBeGreaterThan(.9)
  weather.dispose()
  field.dispose()
})

it('keeps the same weather front across graphics settings and match reconstruction', () => {
  for (const rival of rulers) {
    const scene = new THREE.Scene()
    const sun = new THREE.DirectionalLight()
    const ground = new THREE.MeshStandardMaterial()
    const weather = campaignWeather(scene, sun, ground, false, rival)
    const reduced = campaignWeather(scene, sun, ground, true, rival)
    const sample = (id: string, system: typeof weather) => {
      system.setMatch(id)
      return Array.from({length: 26}, (_, turn) => system.pressure(turn / 25))
    }
    const first = sample('winter-03', weather)
    expect(sample('summer-96', weather)).not.toEqual(first)
    expect(sample('winter-03', reduced)).toEqual(first)
    expect(sample('winter-03', weather)).toEqual(first)
    for (let turn = 0; turn <= 25; turn++) {
      const { frost } = seasonAt(turn / 25, .5, rival)
      if (rival === 'Queen Astrid' || rival === 'Duke Bramble') expect(frost).toBeGreaterThan(0)
      else if (rival !== 'Empress Ruby') expect(frost).toBe(0)
    }
    weather.dispose()
    reduced.dispose()
    ground.dispose()
  }
})

it('reserves cold air for the snowy capital and preserves the distant overview', () => {
  const sample = (index: number, blend = 1) => {
    const { x, z } = worldRealms[index]
    return atlasHaze(new THREE.Color(0), x, z, blend)
  }
  expect(sample(5).b).toBeGreaterThan(sample(5).r)
  expect(sample(6).r).toBeGreaterThan(sample(6).b)
  expect(sample(13).g).toBeGreaterThan(sample(13).r)
  for (const i of worldRealms.keys()) expect(sample(i, 0).getHex()).toBe(0)
})

it('keeps distinct polar, desert and reef sunlight stable while panning', () => {
  const elevations = new Set<number>()
  for (const rival of ['Queen Astrid', 'Sultan Azran', 'Queen Nalia'] as const) {
    const sun = new THREE.DirectionalLight()
    const weather = campaignWeather(new THREE.Scene(), sun, new THREE.MeshStandardMaterial(), true, rival)
    const direction = () => sun.position.clone().sub(sun.target.position).normalize()
    const start = direction()
    elevations.add(start.y)
    focusKingdomSun(sun, 96, -144, .3)
    expect(direction().distanceTo(start)).toBeLessThan(1e-6)
    focusKingdomSun(sun, -24, 0, 1)
    expect(direction().distanceTo(start)).toBeLessThan(1e-6)
    weather.dispose()
  }
  expect(elevations.size).toBe(3)
})

it('restores valley lighting and terrain after a blizzard', () => {
  const sun = new THREE.DirectionalLight()
  const ground = new THREE.MeshStandardMaterial()
  const weather = campaignWeather(new THREE.Scene(), sun, ground, true)
  const step = (time:number, storm?:'Blizzard') =>
    weather.update(time, 2, 0, 1, -24, 0, new THREE.Color(), new THREE.Color(), 1, storm)
  step(1)
  const light = sun.intensity, color = ground.color.clone()
  step(2, 'Blizzard')
  expect(weather.conditions).toMatchObject({snow:1, shelter:1})
  expect(sun.intensity).toBeLessThan(light)
  expect(ground.color).not.toEqual(color)
  step(3)
  expect(weather.conditions).toEqual({snow:0, gust:0, shelter:0})
  expect(sun.intensity).toBe(light)
  expect(ground.color).toEqual(color)
})

it("moves foliage and shelters travelers under seeded weather across every court",()=>{
  for(const rival of rulers){
    const ground=new THREE.MeshStandardMaterial()
    const weather=campaignWeather(new THREE.Scene(),new THREE.DirectionalLight(),ground,true,rival)
    const step=(phase:number)=>weather.update(phase+1,2,phase,1,0,0,new THREE.Color(),new THREE.Color())
    step(0)
    const calm={...weather.conditions}
    step(rival==="Empress Ruby" ? .38 : .28)
    expect(weather.conditions.gust).toBeGreaterThan(calm.gust)
    expect(weather.conditions.shelter).toBeGreaterThan(calm.shelter)
    expect(weather.conditions.shelter).toBeLessThan(1)
    expect(fieldPressure(0,"Blizzard")).toBe(1)
    expect(fieldPressure(.96,"Flash flood")).toBe(.96)
    expect(fieldPressure(.2,"Raiders")).toBe(.2)
    weather.dispose()
    ground.dispose()
  }
})
