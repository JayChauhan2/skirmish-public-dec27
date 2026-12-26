import { MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { fog, cameraPosition, materialColor, materialRoughness, mix, normalWorld, output, positionView, positionWorld,
  smoothstep, texture, uniform, vec2, vec3, vec4 } from 'three/tsl'
import * as THREE from 'three'

// Sample a shared, mipmapped wind field. World coordinates keep cloud edges
// continuous across the battlefield seam and still while dragging the camera.
export function valleyLight(haze: THREE.Color) {
  const data = new Uint8Array(128 * 128)
  let seed = 117
  for (let i = 0; i < data.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    data[i] = seed >>> 24
  }
  const noise = new THREE.DataTexture(data, 128, 128, THREE.RedFormat)
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping
  noise.generateMipmaps = true
  noise.minFilter = THREE.LinearMipmapLinearFilter
  noise.magFilter = THREE.LinearFilter
  noise.needsUpdate = true
  const weather = new THREE.Vector4()
  const wind = new THREE.Vector4()
  // View-relative extinction keeps the map legible when the atlas camera pulls back.
  // Apply it to trees, walls and figures as well as the ground so they share an air layer.
  const flow = uniform(wind), conditions = uniform(weather)
  const focusDepth = cameraPosition.distance(vec3(flow.z,0,flow.w))
  const depth = positionView.z.negate().sub(focusDepth).mul(conditions.w)
  const view = smoothstep(.001,.005,conditions.w)
  const far = smoothstep(.015,1.08,depth)
  const valley = smoothstep(1,16,positionWorld.y).oneMinus()
  const breeze = positionWorld.xz.sub(flow.xy)
  const ripple = breeze.x.mul(.08).add(breeze.y.mul(.14)).sin()
    .mul(breeze.y.mul(.047).sub(breeze.x.mul(.115)).cos()).mul(.5).add(.5)
  const veil = valley.mul(ripple).mul(conditions.z.add(.22)).mul(smoothstep(-.11,.47,depth))
  const extinction = far.mul(.57).add(veil).max(smoothstep(.81,1.39,depth))
  const air = fog(uniform(haze).mul(.77), extinction.min(1).mul(view).add(.009).min(1))
  const bind = (material: MeshStandardNodeMaterial, rock?: THREE.Texture) => {
    const air = uniform(wind), climate = uniform(weather)
    const p = positionWorld.xz
    const sample = (uv: Node<'vec2'>) => texture(noise, uv).r
    const cloud = (uv: Node<'vec2'>) => sample(uv).mul(.55).add(sample(uv.mul(2.37)).mul(.3))
      .add(sample(uv.mul(5.2)).mul(.15))
    const sunbreak = smoothstep(.23, .74, cloud(p.add(air.xy).div(3000)))
    const grain = cloud(p.div(384))
    const local = smoothstep(60, 128, p.add(vec2(24,0)).length()).oneMinus()
    const snow = smoothstep(.39,.76,grain.mul(.47).add(climate.y.mul(.56))
      .add(positionWorld.y.mul(.008).clamp(-.06,.18))).mul(climate.y).mul(local)
    const wet = climate.x.mul(local).mul(smoothstep(.15,.63,grain))
    material.colorNode = materialColor.mul(grain.mul(.51).add(.72)).mul(wet.mul(.33).oneMinus())
    if (rock) {
      // Project stone down the face, avoiding vertical streaks from the overhead turf UV.
      const wall = vec2(p.x.sub(p.y.mul(.81)),positionWorld.y.add(p.y.mul(.18)))
      const strata = texture(rock,wall.div(22)).rgb
      const joint = smoothstep(.18,.72,strata.r.mul(1.8).add(grain.mul(.27)))
      const exposed = smoothstep(.12,.65,normalWorld.y.oneMinus()).mul(smoothstep(5,21,positionWorld.y))
      material.colorNode = material.colorNode.mul(mix(1,joint.mul(1.45).add(.32),exposed))
    }
    material.roughnessNode = mix(materialRoughness,.36,wet)

    // Distance relative to the camera's target, independent of orthographic retreat.
    const focus = cameraPosition.distance(vec3(air.z,0,air.w))
    const horizon = smoothstep(-.1,.63,positionView.z.negate().sub(focus).mul(climate.w))
    const mist = cloud(p.mul(vec2(.7,1.7)).sub(air.xy.mul(.48)).div(1450))
    const bank = smoothstep(2,25,positionWorld.y).oneMinus().mul(smoothstep(.28,.75,mist))
    const lit = output.rgb.mul(mix(vec3(.5,.62,.78),vec3(1.19,1.11,1.02),sunbreak))
    const sky = uniform(haze)
    const frosted = mix(lit,sky.mul(1.22),snow.mul(.74).mul(smoothstep(.57,.98,normalWorld.y)))
    const fog = bank.mul(horizon.mul(.06).add(.018).add(climate.z.mul(.24))).min(.24)
    material.outputNode = vec4(mix(frosted,sky,fog),output.a)
  }
  // The sea mesh extends far past the clip plane. Use horizontal range so the
  // near shore stays transparent to mist and the distant sea meets the sky.
  const sea = (material: MeshStandardNodeMaterial) => {
    material.fog = false
    const range = positionWorld.xz.sub(flow.zw).length().mul(conditions.w)
    const fade = smoothstep(.25,1.35,range).mul(view)
    material.outputNode = vec4(mix(output.rgb,uniform(haze).mul(.77),fade),output.a)
  }
  return { bind, sea, air, wind, weather, dispose: () => noise.dispose() }
}
