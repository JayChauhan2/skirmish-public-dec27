// Run with Vite serving this checkout. The runtime uses these images directly.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const url = new URL('/bake-icons', process.argv[2] || 'http://localhost:5173').href
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
  await page.goto(url)
  const icons = await page.evaluate(async () => (await import('/src/icons3d.ts')).bakeHudIcons())
  const folder = new URL('../public/icons/hud/', import.meta.url)
  await mkdir(folder, { recursive: true })
  for (const [kind, data] of Object.entries(icons)) {
    if (!/^[a-z-]+$/.test(kind) || !data.startsWith('data:image/png;base64,')) throw Error(kind)
    await writeFile(new URL(kind + '.png', folder), Buffer.from(data.split(',')[1], 'base64'))
  }
  await page.evaluate(async () => {
    const { createGuideSprite } = await import('/src/components/GuideSprite.ts')
    const canvas = document.body.appendChild(document.createElement('canvas'))
    canvas.width = 320
    canvas.height = 390
    const rowan = createGuideSprite(canvas)
    if (!rowan) throw Error('Cannot render Rowan')
    rowan.setGesture('explain')
  })
  await page.waitForTimeout(450)
  const image = await page.locator('canvas').screenshot({ omitBackground: true })
  if (image.length < 5000) throw Error('Empty Rowan portrait')
  await writeFile(new URL('rowan.png', folder), image)
} finally {
  await browser.close()
}
