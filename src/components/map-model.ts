import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

declare const __PACKED_MODELS__: Record<string, string>

const downloads = new Map<string, Promise<ArrayBuffer>>()

async function unpack(url: string) {
  const response = await fetch(url)
  if (!response.ok || !response.body) throw new Error('Missing packed model')
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

// Share in-flight downloads. Each scene owns and disposes its own meshes.
export async function loadMapModel(path: string) {
  const loader = new GLTFLoader()
  const base = import.meta.env.BASE_URL
  const packed = import.meta.env.PROD && __PACKED_MODELS__[path.split('?')[0]]
  if (packed && typeof DecompressionStream !== 'undefined') {
    try {
      let bytes = downloads.get(path)
      if (!bytes) {
        bytes = unpack(base + packed)
        downloads.set(path, bytes)
        // Keep the two shared village buildings (~1.8 MB) across practice, lobby and battle.
        bytes.then(data => {
          if (data.byteLength > 160_000 && path !== 'models/kingdom/cottage.glb' && path !== 'models/kingdom/watchtower.glb') downloads.delete(path)
        }, () => downloads.delete(path))
      }
      return await loader.parseAsync(await bytes, base + path.slice(0, path.lastIndexOf('/') + 1))
    } catch {
      // A cached shell may still reference a previous deployment's packed file.
    }
  }
  return loader.loadAsync(base + path)
}

export function batchMapModel(group: THREE.Group, source: THREE.Object3D, matrices: THREE.Matrix4[], homeSeed?: number) {
  const layer = new THREE.Group()
  const world = new THREE.Matrix4()
  source.updateMatrixWorld(true)
  source.traverse((node) => {
    if (!(node instanceof THREE.Mesh)) return
    const mesh = new THREE.InstancedMesh(node.geometry, node.material, matrices.length)
    mesh.name = node.name
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, world.multiplyMatrices(matrix, node.matrixWorld)))
    if (homeSeed !== undefined && !node.name.includes('light')) {
      const local = [0xffffff, 0xffd1c0, 0xffedbc, 0xbcdcff, 0xe1b294][homeSeed % 5]
      const wash = new THREE.Color(local).multiplyScalar(homeSeed === 2 ? 1.65 : homeSeed === 0 ? 1 : 1.15)
      const shade = new THREE.Color()
      matrices.forEach((_, i) => {
        const tone = (i * 17 + homeSeed) % 5
        shade.setHex([0xffefd6, 0xfffcf3, 0xd6dbe0, 0xffd4ae, 0xe1ddd7][tone])
        mesh.setColorAt(i, shade.multiply(wash))
      })
    }
    mesh.castShadow = mesh.receiveShadow = true
    layer.add(mesh)
  })
  group.add(layer)
  return layer
}
