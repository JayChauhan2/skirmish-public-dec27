import { buildSurface } from './island-surface'

self.onmessage = ({ data }) => {
  const surface = buildSurface(data)
  self.postMessage(surface, { transfer: Object.values(surface).map(a => a.buffer) })
}
