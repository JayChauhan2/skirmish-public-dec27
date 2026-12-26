import { rulers } from "../../src/components/island-terrain"
import { test, expect } from '@playwright/test'

async function enterKingdom(page: import('@playwright/test').Page) {
  await page.goto('/')
  await page.evaluate(async () => {
    const path = '/src/playtestLedger.ts'
    const ledger = await import(path)
    localStorage.setItem('skirmish-player-profile-v1:' + ledger.playtestTesterId(),
      JSON.stringify({ username: 'Test', kingdomName: 'Blue' }))
  })
  await page.getByLabel('Skip opening').click()
}

async function reviewProtection(page: import('@playwright/test').Page) {
  await page.getByRole('button', {name:'Offer troops for protection', exact:true}).click()
  await expect(page.getByLabel('Practice protection deal')).toContainText('Ruby’s next three turns')
  await page.getByRole('button', {name:'Send terms', exact:true}).click()
  await expect(page.getByLabel('Practice protection deal')).toContainText('Review her offer with Rowan')
}

test('Rowan teaches a direct move and a cancellable Smart Attack', async ({page}) => {
  test.setTimeout(90000)
  page.on('pageerror', error => console.error(error.message))
  await enterKingdom(page)
  const site = page.locator('.ruby-lesson-site')
  const next = page.getByRole('button', {name:'NEXT', exact:true})
  await expect(page.locator('.practice-guide')).toContainText('your 25th turn',{timeout:20000})
  const visibleRims = () => page.evaluate(() => {
    const rims: boolean[] = []
    ;(window as any).__debugScene.traverseVisible((mesh:any) => {
      if (mesh.name === 'site-ground-rim') rims.push(mesh.material.depthTest && mesh.position.y > 0 && mesh.rotation.x === 0 && mesh.scale.x === 1)
    })
    return rims
  })
  await expect(page.locator('.ruby-practice-spotlight svg > polygon')).toHaveCount(0)
  await expect.poll(visibleRims).toEqual([true])
  const drill = page.getByRole('button', {name:'Turn off this countdown'})
  await expect(drill).toHaveCount(0)
  for (let i=0;i<3;i++) {
    await next.click()
    await expect.poll(visibleRims).toEqual([true])
  }
  await expect(drill).toContainText('Plan a march')
  await expect(drill).not.toContainText('20s')
  await drill.click()
  await expect(page.locator('.practice-guide')).toContainText('At your pace')
  await expect(page.locator('.ruby-chat-stack')).toBeHidden()
  await expect(page.locator('.battle-iris')).toHaveCount(0)
  await site.filter({hasText:'Home'}).click({timeout:5000})
  await site.filter({hasText:'Outpost'}).click({timeout:5000})
  const order = page.getByRole('dialog', {name:'Confirm troop order'})
  await order.getByText('MOVE HERE').click({timeout:5000})
  await next.click()
  await expect(drill).toContainText('Line up a strike')
  const attack = site.filter({hasText:'Smart Attack'})
  await attack.click({timeout:5000})
  await expect(order).toContainText('Smart Attack · Pikemen')
  await expect.poll(visibleRims).toEqual([true,true])
  await expect(page.locator('.ruby-order-focus g, .ruby-order-focus polyline')).toHaveCount(0)
  await expect.poll(() => page.evaluate(() => {
    const route = (window as any).__debugScene.getObjectByName('order-route')
    return route?.material.depthTest && route.count > 0
  })).toBe(true)
  await page.keyboard.press('Escape')
  await expect(order).toBeHidden()
  await expect.poll(visibleRims).toEqual([true])
  await expect(drill).toHaveCount(0)
  await expect(page.locator('.practice-guide')).toContainText('Quick strike')
  await attack.click({timeout:5000})
  await order.getByText('ATTACK', {exact:true}).click()
  await expect(page.locator('.ruby-battle-canvas')).toHaveAttribute('data-lesson','chat')
  await expect(page.locator('[data-order-focus]')).toHaveCount(0)
  await expect(page.locator('.practice-guide').getByText('NEXT',{exact:true})).toBeHidden()
  await reviewProtection(page)
  await page.getByRole('button', {name:'WHAT DOES IT COST?', exact:true}).click()
  await expect(page.locator('.practice-guide')).toContainText('Pay three pikemen from your castle')
  await page.getByRole('button', {name:'REFUSE', exact:true}).click()
  await expect(page.locator('.practice-guide')).toContainText('You keep your pikemen')
})

test('build, then open Rowan’s field lesson directly from home', async ({ page }) => {
  test.setTimeout(90000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await enterKingdom(page)
  const skip = page.getByRole('button', { name: 'SKIP PRACTICE' })
  await expect(skip).toBeVisible({ timeout: 20000 })
  await expect(page.locator('.battle-iris')).toHaveCount(0)
  await skip.click()
  await expect(page.getByLabel("Kingdom tutorial")).toContainText("Bridge A")
  await page.reload()
  await page.getByLabel('Skip opening').click()
  await expect(page.getByLabel("Kingdom tutorial")).toContainText("Bridge A")
  await page.getByRole("button",{name:"Skip tour"}).click()
  await expect(page.locator('.kh-builder-toggle')).toBeVisible()
  await page.reload()
  await page.getByLabel('Skip opening').click()
  await page.locator('.kh-builder-toggle').click()
  await expect(page.locator('.kh-builder-list img')).toHaveCount(12)
  await page.locator('.kh-builder-list img').evaluateAll(images =>
    Promise.all(images.map(image => (image as HTMLImageElement).decode())))
  const mill = page.locator('.kh-builder-list [draggable]').filter({ has: page.getByText('MILL', { exact: true }) })
  await mill.click()
  await page.getByRole('button',{name:'BUY',exact:true}).click()
  const millPose = () => page.evaluate((): { y: number; angle: number } | null => {
    const lobby = (window as any).__debugLobby
    let pose: { y: number; angle: number } | null = null
    lobby.scene.traverse((node: any) => {
      if (node.userData.mill) pose = { y: node.position.y, angle: node.userData.mill.rotation.z }
    })
    return pose
  })
  await mill.dragTo(page.locator('.clash-village-map canvas'), { targetPosition: { x: 510, y: 410 } })
  await expect.poll(millPose).not.toBeNull()
  const pose = await millPose()
  expect(pose?.y).toBeCloseTo(-.04, 2)
  await expect.poll(millPose).not.toEqual(pose)
  await page.getByText('CANCEL', { exact: true }).click()
  await expect.poll(millPose).toBeNull()
  await expect(page.getByLabel('ISLAND', { exact: true })).toHaveCount(0)
  await page.getByLabel('PRACTICE', { exact: true }).click()
  const lesson = page.locator('.ruby-battle-canvas')
  const next = page.getByRole('button', { name: 'NEXT', exact: true })
  await expect(next).toBeVisible({ timeout: 15000 })
  await expect(page.locator('.battle-iris')).toHaveCount(0)
  for (const text of ['This is your castle', 'This is your home', 'This is your outpost']) {
    await expect(page.locator('.practice-guide')).toContainText(text)
    await expect(page.locator('.ruby-practice-spotlight mask polygon')).toHaveAttribute('points', text.includes('castle') ? /^(\S+ ){17}\S+$/ : /^(\S+ ){5}\S+$/)
    await next.click()
  }
  await expect(page.locator('.ruby-potion-station')).toBeHidden()
  await page.setViewportSize({ width: 768, height: 500 })
  await expect(lesson).toHaveAttribute('data-lesson','home-march')
  await expect(page.locator('.ruby-chat-stack')).toBeHidden()
  const marks = page.locator('.ruby-lesson-site')
  await marks.filter({hasText:'Home'}).click()
  await marks.filter({hasText:'Outpost'}).click()
  const order = page.getByRole('dialog', { name:'Confirm troop order' })
  await order.getByText('MOVE HERE').click()
  await page.setViewportSize({ width: 667, height: 375 })
  await expect(lesson).toHaveAttribute('data-lesson','reach')
  await next.click()
  await page.getByRole('button',{name:'TRY FIRE', exact:true}).click()
  await expect(page.locator('.practice-guide')).toContainText('Fire removed')
  await marks.filter({hasText:'Smart Attack'}).click()
  await order.getByText('ATTACK',{exact:true}).click()
  await expect(lesson).toHaveAttribute('data-lesson','chat')
  await expect(page.locator('.ruby-chat-stack')).toBeVisible()
  await reviewProtection(page)
  await page.getByRole('button', {name:'ACCEPT TERMS', exact:true}).click()
  await expect(page.getByLabel('Practice protection deal')).toBeHidden()
  await next.click()
  await expect(lesson).toHaveAttribute('data-lesson','letters')
  const letter=page.getByLabel('Practice letter')
  await letter.getByRole('button',{name:/Write a letter/}).click()
  await expect(letter).toContainText('3 of 3 seals left')
  await letter.getByLabel('Attach an attack warning').selectOption('Bridge A')
  await expect(letter).toContainText('within two rounds')
  await letter.getByLabel('Pledge your next march').selectOption('reinforce')
  await letter.getByRole('button',{name:'Seal and send'}).click()
  await expect(letter).toContainText('2 left')
  await expect(letter).toContainText('reinforce on your next march')
  await expect(letter).toContainText('Battle log')
  await next.click()
  await expect(lesson).toHaveAttribute('data-lesson', 'potions')
  for (const name of ['Healing','Rapid Fire','Fire','Freeze']) {
    await page.locator('.practice-flasks').getByRole('button', {name, exact:true}).click()
    await expect(page.locator('.ruby-lesson-site').first()).toHaveText(name === 'Rapid Fire' ? 'Archers ready' : name === 'Freeze' ? 'No moves or shots next turn' : /troops/)
  }
  await next.click()
  await expect(lesson).toHaveAttribute('data-lesson', 'convoy')
  await expect(page.locator('.practice-guide')).toContainText('If Ruby takes it first')
  await next.click()
  await page.locator('.practice-guide').getByRole("button",{name:"Engineers"}).click();
  await expect(page.locator('.practice-guide')).toContainText("Break through guards");
  await page.screenshot({path:test.info().outputPath("units.jpg")});
  await next.click();
  await expect(lesson).toHaveAttribute('data-lesson', 'gems')
  await page.setViewportSize({width:568,height:320})
  const guide = page.locator('.practice-guide')
  await expect(guide).toBeInViewport({ratio:0.99})
  await expect(guide.getByText('BUY HEALING · 120')).toBeInViewport({ratio:1})
  await guide.getByText('DRAW',{exact:true}).click()
  await expect(guide).toContainText('70 practice gems')
  await guide.getByText('LOSS',{exact:true}).click()
  await expect(guide).toContainText('Your savings stay safe')
  await guide.getByRole('button', {name:'TRY A WIN',exact:true}).click()
  await guide.getByText('BUY HEALING · 120').click()
  await next.click()
  await expect(lesson).toHaveAttribute('data-lesson', 'done')
  expect(errors).toEqual([])
})

test('zoom from a running battle into each realm on the same canvas', async ({ page }, info) => {
  test.setTimeout(90000)
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => localStorage.setItem('skirmish.guide.done.v1', '1'))
  await page.goto('/#ruby')
  const host = page.locator('.ruby-battle-canvas')
  await expect(host).toHaveAttribute('data-world-ready', 'true', { timeout: 30000 })
  await page.setViewportSize({width:768, height:432})
  await host.locator('canvas').first().evaluate(canvas => canvas.dataset.original = 'true')
  const pins = host.getByRole('button', { name: /^Visit / })
  for (let i = 0; i < 15; i++) {
    await page.mouse.move(384, 216)
    // The first scroll stops at the tactical view only when leaving battle.
    if (i === 0) {
      await page.mouse.wheel(0, 3200)
      await page.waitForTimeout(600)
      await expect(pins).toHaveCount(0)
    }
    await page.mouse.wheel(0, 3200)
    await expect(pins).toHaveCount(15)
    await expect(page.locator('.field-ranks')).toBeHidden()
    if (i === 0) {
      await expect.poll(() => pins.evaluateAll(nodes => {
        const rects = nodes.map(node => node.getBoundingClientRect())
        return rects.every((a, index) => a.left > 0 && a.right < innerWidth && a.top > 0 && a.bottom < innerHeight &&
          nodes[index].scrollWidth <= nodes[index].clientWidth &&
          rects.every((b, j) => j === index || b.left >= a.right || b.right <= a.left || b.top >= a.bottom || b.bottom <= a.top))
      })).toBe(true)
    }
    await pins.nth(i).click()
    await expect(pins).toHaveCount(0)
    if (i === 0) await expect(host.getByLabel('Return to battle')).toBeVisible()
    else await expect(host.getByLabel('Show whole world')).toContainText(
      rulers[i - 1])
    await expect(host.locator('.realm-listen,.realm-story')).toHaveCount(0)
    await page.mouse.move(384,216)
    await page.mouse.wheel(0,-3000)
    // Allow the camera to reach the chosen capital before dragging it.
    await page.waitForTimeout(850)
    const view = await page.evaluate(() => (window as any).__cameraView())
    expect(view.eye).toBeGreaterThanOrEqual(view.floor - .001)
    expect(view.zoom).toBeLessThanOrEqual(i === 1 ? 1.56 : .46)
    await page.screenshot({path: info.outputPath('capital-'+i+'.jpg')})
    await page.mouse.down()
    await page.mouse.move(324, 186, { steps: 6 })
    await page.mouse.up()
  }
  await page.keyboard.press('Escape')
  await expect(host.getByLabel('Return to battle')).toBeHidden()
  await expect(host.locator('canvas[data-original]')).toBeVisible()
  await expect(page.locator('.ruby-chat-stack')).toBeVisible()
  expect(errors).toEqual([])
})
