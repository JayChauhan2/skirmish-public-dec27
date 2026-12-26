// Only the 3D buffer scales. Keep HUD, input and gameplay at full fidelity.
const levels = [
  { density: 1.35, sceneryHz: Infinity, shadowHz: 8, weather: 1 },
  { density: 1.17, sceneryHz: 30, shadowHz: 6, weather: .85 },
  { density: 1, sceneryHz: 24, shadowHz: 4, weather: .7 },
  { density: .9, sceneryHz: 20, shadowHz: 3, weather: .55 },
]

export function mapResolution(renderer: { setDrawingBufferSize(w: number, h: number, ratio: number): void }) {
  let width = 0, height = 0, density = 0, ratio = 0, level = 0
  let elapsed = 0, frames = 0, late = 0, busy = 0, work = 0, smooth = 0
  function apply(resized = false) {
    const next = Math.min(density, levels[level].density, Math.max(1, Math.sqrt(3840 * 2160 / (width * height))))
    if (resized || ratio !== next) renderer.setDrawingBufferSize(width, height, next)
    ratio = next
  }
  function resize(w: number, h: number) {
    if (w < 2 || h < 2 || (w === width && h === height && density === devicePixelRatio)) return
    const resized = width !== w || height !== h
    width = w
    height = h
    density = devicePixelRatio
    apply(resized)
    elapsed = frames = late = busy = work = smooth = 0
  }
  // Browser frame timestamps exclude jitter in when our callback gets to run.
  let previous = 0
  function frame(timestamp: number, workSeconds: number) {
    if (previous && timestamp - previous < 250) sample((timestamp - previous) / 1000, workSeconds)
    previous = timestamp
  }
  function sample(seconds: number, workSeconds = 0) {
    if (!width || seconds <= 0) return
    elapsed += Math.min(seconds, .05)
    frames++
    work += workSeconds
    if (seconds > .022) late++
    if (workSeconds > .014) busy++
    if (elapsed < .5) return
    // A display change can occur without a CSS resize.
    if (density !== devicePixelRatio) return resize(width, height)
    // Shed one level early when input and rendering both miss their budget.
    if (elapsed < 1 && !(late / frames >= .6 && busy / frames >= .6)) return
    const pressure = late / frames >= .25 || busy / frames >= .4
    // Reserve time for input and animation before bringing detail back.
    const clear = late / frames <= .05 && busy / frames <= .05 && work / frames < .011
    elapsed = frames = late = busy = work = 0
    if (pressure) {
      if (level < levels.length - 1) {
        level++
        apply()
      }
      smooth = 0
    } else if (level && clear) {
      if (++smooth < 7) return
      level--
      apply()
      smooth = 0
    } else smooth = 0
  }
  return { resize, frame, sample, get constrained() { return level > 0 }, get quality() { return levels[level] } }
}

// Preserve the original 60 Hz camera feel at other refresh rates.
export function cameraBlend(fraction: number, seconds: number) {
  return 1 - (1 - fraction) ** (seconds * 60)
}
