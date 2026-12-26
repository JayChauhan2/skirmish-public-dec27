// Run after npm run build. Check the actual distribution, including the service worker.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { preview } from 'vite'

const assets = readdirSync('dist/assets').filter(file => file.includes('.glb-'))
const models = ['fiery-dragon.glb', 'river-crossing.glb',
  ...readdirSync('public/models/kingdom').filter(file => file.endsWith('.glb')).map(file => 'kingdom/' + file)]
for (const model of models) {
  const packed = assets.find(file => file.startsWith(model.split('/').at(-1) + '-'))
  assert(packed, 'Missing packed ' + model)
  assert(gunzipSync(readFileSync('dist/assets/' + packed)).equals(readFileSync('public/models/' + model)), model)
}

const server = await preview({ preview: { host: '127.0.0.1', port: 4198 } })
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', args: process.platform === 'darwin' ? ['--use-angle=metal', '--enable-gpu'] : [] })
  for (const fallback of [false, true]) {
    const page = await browser.newPage({ serviceWorkers: fallback ? 'block' : 'allow' })
    const errors = []
    const urls = []
    let navigations = 0
    page.on('pageerror', error => errors.push(error.message))
    page.on('request', request => {
      if (request.resourceType() === 'document') navigations++
      if (request.url().includes('.glb')) urls.push(new URL(request.url()).pathname)
    })
    if (fallback) await page.route('**/*.glb-*.bin', route => route.abort())
    await page.addInitScript(() => localStorage.setItem('skirmish.guide.done.v1', '1'))
    await page.goto(server.resolvedUrls.local[0] + (fallback ? '?renderer=webgl' : '') + '#ruby')
    if (!fallback) await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await page.locator('.ruby-end-turn-early:enabled').waitFor()
    await page.waitForFunction(() => performance.getEntriesByType('resource').some(e => e.name.includes('haycart.glb')))
    assert.equal(navigations, 1)
    for (const model of models) {
      const original = '/models/' + model
      assert.equal(urls.includes(original), fallback, original)
      const name = '/' + model.split('/').at(-1) + '-'
      assert(urls.some(url => url.includes(name)), name)
    }
    if (!fallback) assert.equal(urls.length, models.length)
    assert.deepEqual(errors, [])
    console.log(fallback ? 'Original model fallback passed' : 'First install and packed models passed')
    await page.close()
  }
} finally {
  await browser?.close()
  await server.close()
}
