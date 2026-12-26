import type {FieldKind} from "../../server/soverin/field-events"
import { MeshStandardNodeMaterial } from 'three/webgpu'
import { worldRealms } from './island-terrain'
import { valleyLight } from "./valley-light"
import { frontierFor } from "../../server/frontiers"
import * as THREE from 'three'
import type { OpponentId } from '../../server/rival-profiles'

export function seasonAt(progress: number, variation: number, opponent: OpponentId = "Empress Ruby") {
  const phase = progress
  const realm=frontierFor(opponent)
  if(realm) progress=opponent==="Queen Astrid" ? .86+.14*phase : realm.biome==="volcanic" ? .52+.16*phase : .08+.22*phase
  if (opponent === "Queen Marigold") progress = .34 + progress * .34
  if (opponent === "Duke Bramble") progress = .81 + progress * .19
  if (opponent === "Lord Cinder") progress = .56 + progress * .14
  const autumn = THREE.MathUtils.smoothstep(progress, .23, .61)
  const winter = opponent === "Empress Ruby" || opponent === "Duke Bramble" || opponent === "Queen Astrid"
  const frost = winter ? THREE.MathUtils.smoothstep(progress, .7, .98) : 0
  const front = (phase - .29 - .18 * variation) / .14
  return { autumn, frost, rain: opponent === "Empress Ruby" ? Math.max(0, 1 - front * front) : 0 }
}

// Both the ruler and the renderer sample the same front, independent of frame rate.
const severity:Partial<Record<FieldKind,number>> = {Blizzard:1, Sandstorm:1, "Flash flood":.9, Wildfire:.76, Dragon:.65}
export function fieldPressure(ambient:number,incident?:FieldKind) {
  return Math.max(ambient,incident ? severity[incident] ?? 0 : 0)
}
export function weatherPressure(phase: number, variation: number, opponent: OpponentId) {
  if (opponent === "Empress Ruby") {
    const { rain, frost } = seasonAt(phase, variation, opponent)
    return Math.max(rain, frost)
  }
  const front = (center: number) => Math.max(0, 1 - ((phase - center) / .145) ** 2)
  const wind = front(.2 + .16 * variation) + front(.8 - .14 * variation)
  return opponent === "Duke Bramble" ? .2 + .8 * wind : wind
}

const seaMist = new THREE.Color(0x89c9bc)
const climateHaze = {
  volcanic: new THREE.Color(0xbe8a6d), desert: new THREE.Color(0xf4cd8e),
  orchard: new THREE.Color(0xcabd99), meadow: new THREE.Color(0x9fb5a8),
  alpine: new THREE.Color(0xc4d9ee),
}

// Keep the active front in its valley. Neighboring courts have their own air and visibility.
export function atlasHaze(color: THREE.Color, x: number, z: number, strength: number) {
  for (const realm of worldRealms) {
    const d = (realm.x - x) ** 2 + (realm.z - z) ** 2
    if (d >= 65 ** 2) continue
    const tint = realm === worldRealms[13] ? seaMist : climateHaze[realm.biome]
    color.lerp(tint, strength * (1 - THREE.MathUtils.smoothstep(d, 18 ** 2, 65 ** 2)))
  }
  return color
}

// One shared clock across the battlefield and the surrounding kingdoms.
export function nightAt(phase: number) {
  return THREE.MathUtils.smoothstep(phase, .24, .44) * (1 - THREE.MathUtils.smoothstep(phase, .64, .84))
}

export function campaignWeather(scene: THREE.Scene, sun: THREE.DirectionalLight, field: THREE.MeshStandardMaterial | MeshStandardNodeMaterial,
  reduced: boolean, opponent: OpponentId = "Empress Ruby") {
  const haze = new THREE.Color()
  const light = valleyLight(haze)
  if (field instanceof MeshStandardNodeMaterial) light.bind(field)
  const oldFog = scene.fogNode
  scene.fogNode = light.air
  let variation = .5
  const pressure = (phase: number) => weatherPressure(phase, variation, opponent)
  const weather=frontierFor(opponent)?.weather
  const dust = opponent === "Queen Marigold" || weather==="Dust winds"
  const flecks = weather==="Petal drift" ? 0xffb2d6 : weather==="Golden pollen" ? 0xffd555
    : weather==="Marsh lights" ? 0xabff83 : weather==="Forest mist" ? 0xdcffeb : 0
  const ash = opponent === "Lord Cinder" || frontierFor(opponent)?.biome==="volcanic"
  const dry = dust || ash || !!flecks
  const ground = new THREE.Color(), foliage = new THREE.Color()
  const straw = new THREE.Color(0xffe2b4), ice = new THREE.Color(0xc6deff)
  const amber = new THREE.Color(0xffad55), white = new THREE.Color()
  const cloud = new THREE.Color(dust ? 0xffbc70 : ash ? 0xdba088 : 0xc9ddff)
  const mist = weather === "Forest mist" || weather === "Marsh lights"
  const scatter = new THREE.Color(ash ? 0xe6ac86 : dust ? 0xffdea6 : mist ? 0xb3d7c6 :
    opponent === "Queen Nalia" ? 0xa0d6dd : weather === "Petal drift" ? 0xe4cbd8 :
    weather === "Golden pollen" ? 0xeaddb9 : 0xc4d9ee)
  const sky = scene.children.find((light): light is THREE.HemisphereLight => light instanceof THREE.HemisphereLight)
  const polar = opponent === "Duke Bramble" || opponent === "Queen Astrid" || opponent === "King Rorik"
  const reef = opponent === "Queen Nalia"
  const daylightSky = new THREE.Color(polar ? 0xb0ceef : reef ? 0xb8e7ef : mist ? 0xb4cacc : 0xb1c4de)
  const morning = new THREE.Color(polar ? 0xffefde : reef ? 0xffedcd : ash ? 0xffb980 : 0xffd6a1)
  // Keep the shadow direction fixed while the shadow camera follows the settlement.
  const key = new THREE.Vector3(-74, polar ? 29 : reef ? 54 : dust ? 43 : 33, -12)
  sun.userData.valleySun = key
  sun.position.copy(sun.target.position).add(key)
  sun.shadow.needsUpdate = true
  const moon = new THREE.Color(0x91baff)
  const nightSky = new THREE.Color(0x7499dd)
  let night = 0
  const count = 340
  const geometry = new THREE.BufferGeometry()
  const position = new THREE.BufferAttribute(new Float32Array(count * 6), 3).setUsage(THREE.DynamicDrawUsage)
  geometry.setAttribute('position', position)
  const material = new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, color: flecks || (dust ? 0xffd898 : ash ? 0xff9751 : 0xe3f4ff) })
  const shower = new THREE.LineSegments(geometry, material)
  shower.frustumCulled = false
  shower.raycast = () => {}
  scene.add(shower)
  const fronts:Partial<Record<FieldKind,THREE.Color>>={
    Blizzard:new THREE.Color(0xc5ddff), Sandstorm:new THREE.Color(0xffb561),
    "Flash flood":new THREE.Color(0x83bacc), Wildfire:new THREE.Color(0xff8a46),
    Dragon:new THREE.Color(0xe4875c)
  }
  const conditions = { snow: 0, gust: 0, shelter: 0 }
  let front:FieldKind|undefined, strength=0
  let progress = 0, last = -1, particles = count
  return {
    conditions, foliage, ground, shower, pressure, light, haze,
    // Match IDs travel with the ledger. Replaying one must restore the same front.
    setMatch(matchId: string) {
      let hash = 2166136261
      for (let i = 0; i < matchId.length; i++) hash = Math.imul(hash ^ matchId.charCodeAt(i), 16777619)
      variation = (hash >>> 0) / 4294967296
    },
    get night() { return night },
    update(time: number, dt: number, phase: number, zoom: number, x: number, z: number,
      daylight: THREE.Color, sunset: THREE.Color, density = 1, incident?:FieldKind) {
      progress += (phase - progress) * Math.min(1, dt * .9)
      light.wind.set(reduced ? 0 : time*.91, reduced ? 0 : time*.34, x, z)
      light.weather.w = zoom / 42
      night = nightAt(progress)
      haze.copy(scatter).lerp(nightSky, night).multiplyScalar(1 - .77*night)
      const next=incident && fronts[incident] ? incident : undefined
      if (!strength || reduced) front=next
      const target=front && front===next ? 1 : 0
      strength=reduced ? target : strength+THREE.MathUtils.clamp(target-strength,-dt*.85,dt*.85)
      // People and foliage respond to the valley, independent of the camera.
      const { autumn, frost, rain } = seasonAt(progress, variation, opponent)
      const intensity = opponent === "Empress Ruby" ? Math.max(rain,frost) : pressure(progress)
      const wind = strength * (front === "Sandstorm" ? 1 : front === "Blizzard" ? .76 : front === "Flash flood" ? .42 : .12)
      conditions.snow = Math.max(frost*.65,front === "Blizzard" ? strength : 0)
      conditions.gust = Math.max(wind,intensity*(dust ? .64 : flecks ? .25 : .48))
      conditions.shelter = Math.max(strength,THREE.MathUtils.smoothstep(intensity,.45,1)*(flecks ? .12 : ash ? .45 : .65))
      const tint=front && fronts[front]
      const blend=strength*(1-THREE.MathUtils.smoothstep(Math.hypot(x+24,z),72,105))
      if(tint) haze.lerp(tint,blend*.34*(1-night*.88))
      if (time - last < 1 / 30) return
      last = time
      ground.copy(white).lerp(straw, autumn).lerp(ice, frost)
      foliage.copy(white).lerp(amber, autumn).lerp(ice, frost)
      field.color.copy(ground)
      light.weather.set(Math.max(rain, !dry && !frost ? intensity : 0), frost,
        (mist ? .23 : ash || dust ? .09 : .045) + intensity*.14, zoom / 42)
      const twilight = 4 * night * (1 - night)
      sun.color.copy(daylight).lerp(morning, .88).lerp(cloud, intensity * (dry ? .7 : .58))
        .lerp(sunset, Math.max(twilight, ash ? .55 : 0)).lerp(moon, night)
      sun.intensity = THREE.MathUtils.lerp((reef ? 3.4 : dust ? 3.85 : 4.65) - intensity * 1.18, 1.12, night)
      if (sky) {
        sky.color.copy(daylightSky).lerp(nightSky, night)
        sky.intensity = THREE.MathUtils.lerp(1.42 + intensity * .13, .84, night)
      }
      if(tint && blend>0){
        const storm=front==="Blizzard" || front==="Flash flood"
        sun.color.lerp(tint,.52*blend)
        sun.intensity*=1-blend*(storm?.32:.21)
        if(sky) sky.color.lerp(tint,.36*blend)
        light.weather.z+=blend*(storm?.22:.13)
        if(front==="Flash flood") light.weather.x=Math.max(light.weather.x,blend*.93)
        if(front==="Blizzard") light.weather.y=Math.max(light.weather.y,blend*.88)
        ground.lerp(tint,.24*blend)
        field.color.copy(ground)
        foliage.lerp(tint,.32*blend)
      }
      const snow = frost > 0
      const local = 1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(x + 24) / 90, Math.abs(z) / 61), .7, 1.1)
      material.opacity = local * intensity * (snow ? .54 : dry ? .46 : .27) * THREE.MathUtils.smoothstep(zoom, .24, .55)
      shower.visible = !reduced && material.opacity > .01
      if (!shower.visible) return
      shower.position.set(x, 0, z)
      const width = 56 / zoom
      // Fade density changes over several updates without rebuilding the shower.
      particles += THREE.MathUtils.clamp(Math.round(count * density) - particles, -4, 4)
      geometry.setDrawRange(0, particles * 2)
      const drift = time * (dust ? 7 : 2.5) / width
      for (let i = 0; i < particles; i++) {
        if (dry) {
          const x = ((i * .75487766 + drift) % 1 - .5) * width
          const y = .5 + (i * 11.13 + time * (ash ? .9 : .2)) % (ash ? 15 : 4)
          const z = ((i * .56984029) % 1 - .5) * width
          position.setXYZ(i * 2, x, y, z)
          position.setXYZ(i * 2 + 1, x + (weather==="Forest mist" ? 1.6 : dust ? .33 : .07), y + (dust ? .015 : .06), z)
          continue
        }
        const y = 34 - (i * 11.13 + time * (snow ? 2.2 : 22)) % 34
        const u = ((i * .75487766) % 1 - .5) * width - y * .17 + (snow ? Math.sin(time + i) : 0)
        const v = ((i * .56984029) % 1 - .5) * width
        position.setXYZ(i * 2, u, y, v)
        position.setXYZ(i * 2 + 1, u + (snow ? .04 : .09), y - (snow ? .09 : .54), v)
      }
      position.needsUpdate = true
    },
    dispose() {
      if (scene.fogNode === light.air) scene.fogNode = oldFog
      delete sun.userData.valleySun
      light.dispose()
      shower.removeFromParent()
      geometry.dispose()
      material.dispose()
    },
  }
}
