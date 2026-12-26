import { expect, test, type Page } from "@playwright/test";

async function openFirstBattle(page: Page) {
  await page.clock.install({ time: new Date("2026-12-08T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-08T12:01:00Z"));
  await page.goto("/#ruby");
  const guide = page.getByRole("dialog", { name: "Rowan, your field scout" });
  const picker = page.getByRole("group", { name: "Home troop production" });
  await expect.poll(async () => {
    await page.clock.fastForward(500);
    return await guide.isVisible() && !(await page.locator(".ruby-battle-render-status").isVisible());
  }, { timeout: 20000 }).toBe(true);
  await page.clock.runFor(800);
  await expect(guide).toContainText("Pikemen move between sites. Archers shoot from here.");
  await expect(picker).toBeVisible();
  return { guide, picker };
}

test("a first-time player chooses recruits and sends the first pikeman from the guide", async ({ page }, info) => {
  test.setTimeout(90000);
  await page.setViewportSize({ width: 667, height: 375 });
  const { guide, picker } = await openFirstBattle(page);
  const focus = page.locator(".ruby-guide-focus");
  await expect(focus).toHaveAttribute("data-stage", "homes");
  await expect(focus).toHaveCSS("pointer-events", "none");
  const card = await guide.locator(".ruby-guide-card").boundingBox();
  const choices = await picker.boundingBox();
  expect(card && choices && (card.x + card.width <= choices.x || choices.x + choices.width <= card.x ||
    card.y + card.height <= choices.y || choices.y + choices.height <= card.y)).toBe(true);
  await page.screenshot({ path: info.outputPath("first-home.png") });

  await picker.getByRole("button", { name: "Produce pikemen" }).click();
  await expect(guide).toContainText("Move Troops");
  await expect(focus).toHaveAttribute("data-stage", "move");
  await expect(picker.getByRole("button", { name: "Produce pikemen" })).toHaveAttribute("aria-pressed", "true");
  const toolbar = page.locator(".ruby-selection-toolbar");
  await expect(toolbar).toContainText(/1 pikeman/i);
  await toolbar.getByRole("button", { name: "MOVE TROOPS", exact: true }).click();
  await page.clock.runFor(200);
  const friendly = page.locator("button.ruby-move-destination.friendly:visible");
  await expect(friendly.first()).toBeVisible();
  const outposts = friendly.filter({ hasNotText: /castle/i });
  const target = await outposts.count() ? outposts.first() : friendly.first();
  await target.click();
  const order = page.getByRole("dialog", { name: "Confirm troop order" });
  await expect(order).toBeInViewport({ ratio: 1 });
  await expect(order.locator("[data-origin]")).not.toBeEmpty();
  await expect(order.locator("[data-target]")).not.toHaveText(await order.locator("[data-origin]").innerText());
  await expect(order).toContainText(/1 pikeman ready/);
  await expect(order).toContainText(/open spaces?|no garrison limit/);
  await expect(page.locator("[data-count]")).toHaveText("1");
  await page.getByRole("button", { name: "Move Here" }).click();
  const receipt = page.locator(".ruby-order-status");
  await expect(receipt).toContainText("1 pikeman is marching from");
  await expect(guide).toContainText("Take ground");
  const marching = await page.evaluate(() => (window as any).__debugMarches().length);
  expect(marching).toBeGreaterThanOrEqual(1);
  await expect.poll(async () => {
    await page.clock.runFor(150);
    return receipt.textContent();
  }, { intervals: [25] }).toMatch(/had \d+\. You added 1, bringing it to \d+\. Your score stays the same/);
  await guide.getByRole("button", { name: "Next" }).click();
  await expect(guide).toContainText("Neighboring kingdoms");
  await expect(guide).toContainText("Whoever holds the marked site");
  await guide.getByRole("button", { name: "Next" }).click();
  await guide.getByRole("button",{name:"Engineers"}).click();
  await expect(guide).toContainText("Break through guards");
  await page.screenshot({path:test.info().outputPath("units.jpg")});
  await guide.getByRole("button",{name:"Next"}).click();
  await expect(guide).toContainText("Write a letter");
  await expect(page.getByRole("button", {name:/^Diplomacy/})).toBeVisible();
  await guide.getByRole("button", { name: "Got it" }).click();
  await page.clock.runFor(1000);
  await expect(guide).toHaveCount(0);
  await page.getByRole("button", { name: "How to play" }).click();
  const manual = page.getByRole("dialog", { name: "How to play" });
  await manual.getByText("Strongholds and supply carts", { exact: true }).click();
  await expect(manual.getByText("Granary", { exact: true })).toBeVisible();
  await page.screenshot({ path: info.outputPath("manual-short.png") });
  await manual.getByRole("button", { name: "Got it" }).click();
  await expect(manual).toHaveCount(0);
  await page.reload();
  await page.clock.fastForward(15000);
  await expect(page.locator(".ruby-battle-map")).not.toHaveAttribute("data-onboard", /.+/);
});

test("choosing archers teaches firing and lets the player confirm a volley", async ({ page }) => {
  test.setTimeout(95000);
  const { guide, picker } = await openFirstBattle(page);
  await picker.getByRole("button", { name: "Produce archers" }).click();
  await expect(guide).toContainText("choose how many arrows to fire");
  await expect(picker.getByRole("button", { name: "Produce archers" })).toHaveAttribute("aria-pressed", "true");
  await guide.getByRole("button", { name: "Next" }).click();
  await expect(guide).toContainText("Lead on points");
  await guide.getByRole("button", { name: "Next" }).click();
  await expect(guide).toContainText("Neighboring kingdoms");
  await expect(guide).toContainText("Whoever holds the marked site");
  await guide.getByRole("button", { name: "Next" }).click();
  await guide.getByRole("button",{name:"Engineers"}).click();
  await expect(guide).toContainText("Break through guards");
  await page.screenshot({path:test.info().outputPath("units.jpg")});
  await guide.getByRole("button",{name:"Next"}).click();
  await expect(guide).toContainText("Write a letter");
  await expect(page.getByRole("button", {name:/^Diplomacy/})).toBeVisible();
  await guide.getByRole("button", { name: "Got it" }).click();
  await page.clock.runFor(1000);
  await expect(guide).toHaveCount(0);
  await expect.poll(async () => {
    await page.clock.fastForward(1000);
    return page.evaluate(() => (window as any).__debugGetBuildings().some(
      (site: any) => site.owner === "player" && site.roster.includes("archer"),
    ));
  }, { timeout: 20000 }).toBe(true);
  await page.evaluate(() => {
    const game = window as any;
    const source = game.__debugGetBuildings().find((site: any) => site.owner === "player" && site.roster.includes("archer"));
    game.__debugSelectBuilding(source.id, "player");
    game.__debugPanTo(0, 0, 0.38);
  });
  await page.clock.runFor(800);
  await page.locator(".ruby-selection-toolbar").getByRole("button", { name: "ATTACK", exact: true }).click();
  await page.clock.runFor(400);
  await page.locator("button.ruby-move-destination.hostile:visible").first().click();
  const order = page.getByRole("dialog", { name: "Confirm troop order" });
  await expect(order).toBeInViewport({ ratio: 1 });
  await expect(order).toContainText(/0 left after firing.*Only pikemen capture sites/);
  await order.getByRole("button", { name: "ATTACK", exact: true }).click();
  const receipt = page.locator(".ruby-order-status");
  await expect(receipt).toContainText("Archers firing from");
  const sourceId = await page.evaluate(() => (window as any).__debugGetBuildings().find((site:any) => site.owner==="player" && site.roster.includes("archer")).id);
  const quiver = () => page.evaluate(id => {
    let state: { remaining:number; goldArrow:boolean } | undefined;
    (window as any).__debugScene.traverse(({userData:d, children}:any) => {
      if (d.monumentId===id && d.monumentKind) state = {
        remaining:d.roster.filter((unit:string)=>unit==="archer").length-(d.arrowsSpent??0),
        goldArrow:children.find((c:any) => c.userData.fieldTroops)?.userData.archersOnly,
      };
    });
    return state;
  }, sourceId);
  expect(await quiver()).toEqual({remaining:0,goldArrow:false});
  await expect.poll(async () => {
    await page.clock.runFor(150);
    return receipt.textContent();
  }, { intervals: [25] }).toMatch(/Volley at .* complete/);
  await page.clock.fastForward(16000);
  await page.clock.runFor(100);
  expect((await quiver())?.remaining).toBeGreaterThan(0);
});

test("Rowan shows his waving hand inside the tutorial portrait", async ({ page }) => {
  await page.route("**/rowan-check", route => route.fulfill({
    contentType: "text/html", body: '<canvas style="width:144px;height:174px"></canvas>',
  }));
  await page.goto("/rowan-check");
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 60_000));
  await page.evaluate(async () => {
    const path = "/src/components/GuideSprite.ts";
    const { createGuideSprite } = await import(path);
    const canvas = document.querySelector("canvas")!;
    canvas.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: true });
    const sprite = createGuideSprite(canvas);
    sprite.setGesture("wave");
    Object.assign(window, { sprite });
  });
  await page.clock.runFor(800);
  const hand = await page.evaluate(() => {
    const canvas = document.querySelector("canvas")!;
    const gl = canvas.getContext("webgl2")!;
    // The strip beside the hood should contain fingers above the cuff.
    const w = Math.floor(canvas.width * .16), h = Math.floor(canvas.height * .15);
    const pixels = new Uint8Array(w * h * 4);
    gl.readPixels(canvas.width - w, Math.floor(canvas.height * .34), w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    let skin = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] > 160 && pixels[i] > pixels[i + 1] + 20 && pixels[i + 3] > 200) skin++;
    }
    (window as any).sprite.dispose();
    return skin / (w * h);
  });
  expect(hand).toBeGreaterThan(.025);
});
