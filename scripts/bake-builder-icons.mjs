// Run against Vite after changing the builder palette or its models.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  await page.goto(process.argv[2] || 'http://localhost:5173')
  const icons = await page.evaluate(async () => {
    const { decorBuilderItems } = await import('/src/components/BuilderMonumentPreview.tsx')
    const { builderMonumentThumbnail } = await import('/src/components/builderMonumentMesh.ts')
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    return Promise.all(decorBuilderItems.map(async ({ type }) => {
      const img = new Image()
      img.src = builderMonumentThumbnail(type)
      await img.decode()
      canvas.width = img.width
      canvas.height = img.height
      ctx.drawImage(img, 0, 0)
      const { data } = ctx.getImageData(0, 0, img.width, img.height)
      let visible = false
      for (let i = 3; i < data.length; i += 4) {
        if (!data[i]) continue
        visible = true
        const pixel = (i - 3) / 4
        const x = pixel % img.width, y = Math.floor(pixel / img.width)
        if (!x || !y || x === img.width - 1 || y === img.height - 1) throw Error('Clipped ' + type)
      }
      if (!visible) throw Error('Blank ' + type)
      return [type, canvas.toDataURL('image/webp', .95)]
    }))
  })
  const folder = new URL('../public/icons/builder/', import.meta.url)
  await mkdir(folder, { recursive: true })
  assert(icons.length)
  for (const [kind, data] of icons) {
    assert(/^[a-z0-9-]+$/.test(kind) && data.startsWith('data:image/webp;base64,'))
    await writeFile(new URL(kind + '.webp', folder), Buffer.from(data.split(',')[1], 'base64'))
  }
} finally {
  await browser.close()
}
