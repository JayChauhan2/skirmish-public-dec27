// Run against the local Vite server with Chrome hardware acceleration enabled.
// --production builds a temporary, loopback-only battle preview with measurement hooks.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'

const browser = await chromium.launch({
  channel: 'chrome',
  args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [],
})
let server, outDir
try {
  let base = 'http://localhost:5173/'
  if (process.argv.includes('--production')) {
    const { build, preview } = await import('vite')
    outDir = await mkdtemp(join(tmpdir(), 'skirmish-bench-'))
    await build({
      logLevel: 'error',
      build: { outDir, emptyOutDir: true },
      plugins: [{
        name: 'battle-benchmark', enforce: 'pre',
        transform(code, id) {
          if (id.endsWith('/RubyBattleMap.tsx') || id.endsWith('/KingdomHome.tsx')) return code.replaceAll('import.meta.env.DEV', 'true')
        },
      }],
    })
    server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 0 } })
    base = `http://127.0.0.1:${server.httpServer.address().port}/`
  }
  if (process.argv.includes('--island')) await benchmarkIsland(base)
  else for (const query of ['?art=classic', '', '?renderer=webgl']) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.addInitScript(() => localStorage.setItem('skirmish.guide.done.v1', '1'))
    await page.route('**/api/queen-think', route =>
      route.fulfill({ json: { action: 'wait', reply: 'Your move.' } }))
    await page.goto(base + query + '#ruby')
    await page.waitForFunction(() => window.__debugBattleRenderer?.info.frame > 0)
    const firstFrameMs = await page.evaluate(() => Math.round(performance.now()))
    const renderer = await page.locator('.ruby-battle-canvas canvas').first().getAttribute('data-renderer')
    if (query.includes('webgl')) assert.equal(renderer, 'webgl2')
    console.log({ query, renderer, firstFrameMs })
    if (!query.includes('classic')) {
      const end = page.locator('.ruby-end-turn-early:enabled')
      const result = page.locator('.ruby-battle-result')
      await end.waitFor()
      await throttle(page)
      if (process.argv.includes('--combat')) await benchmarkCombat(page)
      await page.evaluate(captureFrames, true)
      for (let i = 0; i < 25; i++) {
        await end.or(result).first().waitFor()
        if (await result.isVisible()) break
        await end.click()
        await page.waitForTimeout(600)
      }
      await result.waitFor()
      const report = await page.evaluate(() => window.reportFrames())
      assert(report.intervals > 0 && report.fps > 0, 'No match frames captured')
      console.log(report)
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  server?.httpServer.close()
  if (outDir) await rm(outDir, { recursive: true, force: true })
}

async function benchmarkCombat(page) {
  const shadows = await page.evaluate(() => {
    const scene = window.__debugScene
    const sun = scene.children.find(node => node.isDirectionalLight && node.castShadow)
    const counts = { tower: 0, cottage: 0 }
    scene.traverse(node => {
      if (!node.isMesh || !node.userData.kingdomTemplate || !node.castShadow) return
      if (!sun.shadow.camera.layers.test(node.layers) || node.layers.isEnabled(0)) return
      if (node.geometry.index.count / 3 > 1500) return
      if (node.name === 'watchtower') counts.tower++
      if (node.name === 'cottage') counts.cottage++
    })
    return counts
  })
  assert(shadows.tower > 0 && shadows.cottage > 0, 'Missing shadow-only landmark geometry')
  const troops = await page.evaluate(() => window.__debugFillOutposts())
  // Center on the defenders regardless of the opening camera or tutorial state.
  await page.evaluate(() => {
    let target
    window.__debugScene.traverse(node => {
      if (node.userData.layoutKey === 'ruby:outpost:4') target = node
    })
    const point = target.getWorldPosition(target.position.clone())
    window.__debugPanTo(point.x, point.z, .76)
  })
  await page.waitForTimeout(1200)
  // Check billboard orientation after the camera and palace transforms have settled.
  const smoke = await page.evaluate(() => new Promise(resolve => {
    const mesh = window.__debugScene.getObjectByName('ruby-smoke')
    if (!mesh?.isInstancedMesh) return resolve(null)
    const previous = mesh.onBeforeRender
    mesh.onBeforeRender = function (...args) {
      mesh.onBeforeRender = previous
      previous.apply(this, args)
      const matrix = mesh.matrix.clone()
      mesh.getMatrixAt(0, matrix)
      const normal = mesh.position.clone().set(0, 0, 1).transformDirection(matrix.premultiply(mesh.matrixWorld))
      resolve({ count: mesh.count, facing: normal.dot(args[2].getWorldDirection(mesh.position.clone())) })
    }
    setTimeout(() => resolve(null), 1500)
  }))
  assert(smoke?.count === 46 && smoke.facing < -.999, 'Ruby smoke missing or turned away from camera')
  await page.evaluate(captureFrames, true)
  const moves = await page.evaluate(() =>
    [[20, 4], [21, 5], [22, 1], [24, 2]].map(([from, to]) =>
      window.__debugMarch('player:outpost:' + from, 'ruby:outpost:' + to, false, 6).moves))
  assert.deepEqual(moves, [6, 12, 18, 24])
  await page.waitForTimeout(5500)
  const combat = await page.evaluate(() => window.reportFrames())
  console.log({ troops, moves, combat })
  assert(combat.peakDuels > 0)
  await page.waitForFunction(() => !window.__debugFightCount() && !window.__debugMarches().length)
}

function captureFrames(battle) {
  let finished = false, peakDuels = 0, peakDrawCalls = 0, peakTriangles = 0
  let last, lastCallback
  const start = performance.now()
  const initial = battle && window.__debugBattleRenderer.info.frame
  const frames = [], callbacks = [], hitches = []
  const observer = new PerformanceObserver(list => {
    for (const entry of list.getEntries()) {
      if (entry.duration < 80) continue
      const script = entry.scripts.toSorted((a,b) => b.duration - a.duration)[0]
      hitches.push({ ms: Math.round(entry.duration), realm: window.benchPin, script: script?.invoker, url:script?.sourceURL?.slice(0,130), fn: script?.sourceFunctionName, pos: script?.sourceCharPosition,
        work: Math.round(script?.duration ?? 0), at: Math.round(entry.startTime - start) })
    }
  })
  if (PerformanceObserver.supportedEntryTypes.includes('long-animation-frame'))
    observer.observe({ type: 'long-animation-frame' })
  // rAF timestamps share a frame clock. Callback arrival also includes
  // work done by earlier callbacks and can vary within the same frame.
  function tick(stamp) {
    if (finished) return
    if (battle) {
      const info = window.__debugBattleRenderer.info.render
      peakDuels = Math.max(peakDuels, window.__debugFightCount())
      peakDrawCalls = Math.max(peakDrawCalls, info.drawCalls ?? info.calls)
      peakTriangles = Math.max(peakTriangles, info.triangles)
    }
    const now = performance.now()
    if (last !== undefined) {
      frames.push(stamp - last)
      callbacks.push(now - lastCallback)
    }
    last = stamp
    lastCallback = now
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  function stats(samples) {
    samples.sort((a, b) => a - b)
    const round = value => Math.round(value * 10) / 10
    return {
      p95ms: round(samples[Math.floor(samples.length * 0.95)]),
      worstMs: round(samples.at(-1)),
      over25ms: samples.filter(dt => dt > 25).length,
    }
  }
  window.reportFrames = () => {
    finished = true
    observer.disconnect()
    const draws = battle ? window.__debugBattleRenderer.info.frame - initial : frames.length
    return {
      ...(battle && { peakDuels, peakDrawCalls, peakTriangles }),
      fps: draws * 1000 / (performance.now() - start),
      intervals: frames.length, hitches,
      frameClock: stats(frames),
      callbackArrival: stats(callbacks),
    }
  }
}

async function throttle(page) {
  const rate = Number(process.env.CPU_THROTTLE || 1)
  assert(Number.isFinite(rate) && rate >= 1)
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate })
}

async function benchmarkIsland(base) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const webgpu = process.argv.includes('--webgpu')
  await page.addInitScript(() => localStorage.setItem('skirmish.guide.done.v1', '1'))
  const realm = process.env.BENCH_REALM || 'ruby'
  await page.goto(base + (webgpu ? '?' : '?renderer=webgl&') + 'realm=' + encodeURIComponent(realm) + '#ruby')
  if (realm !== 'ruby') assert.equal((await page.locator('[data-rival]').first().getAttribute('data-rival')).toLowerCase(),realm)
  const host = page.locator('.ruby-battle-canvas')
  await page.waitForFunction(() => window.__debugBattleRenderer?.info.frame > 0)
  const firstFrameMs = await page.evaluate(() => Math.round(performance.now()))
  await page.evaluate(captureFrames, true)
  await host.locator('[aria-label="Show whole world"]').waitFor({ state: 'attached' })
  await page.waitForSelector('[data-world-ready=true]')
  const readyMs = await page.evaluate(() => Math.round(performance.now()))
  const renderer = await host.locator('canvas').first().getAttribute('data-renderer')
  assert.equal(renderer, webgpu ? 'webgpu' : 'webgl2')
  console.log({ firstFrameMs, readyMs, warmup: await page.evaluate(() => window.reportFrames()) })
  await throttle(page)
  await page.evaluate(captureFrames, true)
  const opened = Date.now()
  const pins = host.getByRole('button', { name: /^Visit / })
  await page.mouse.move(700, 450)
  await page.mouse.wheel(0, 3200)
  await page.waitForTimeout(650)
  await page.mouse.wheel(0, 3200)
  await pins.first().waitFor()
  const overviewMs = Date.now() - opened
  await page.waitForTimeout(1000)
  console.log({ firstZoom: await page.evaluate(() => window.reportFrames()) })
  await page.evaluate(captureFrames, true)
  for (const index of [2, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 3, 4, 1, 0]) {
    await page.evaluate(pin => { window.benchPin = pin }, index)
    await pins.nth(index).click()
    await page.waitForTimeout(700)
    await page.mouse.move(700, 450)
    await page.mouse.down()
    await page.mouse.move(560, 360, { steps: 40 })
    await page.mouse.up()
    await page.mouse.wheel(0, 3200)
  }
  await page.keyboard.press('Escape')
  await page.waitForTimeout(600)
  const report = await page.evaluate(() => window.reportFrames())
  assert(report.intervals > 0, 'No island frames captured')
  assert.deepEqual(errors, [])
  console.log({ renderer, overviewMs, ...report })
}
