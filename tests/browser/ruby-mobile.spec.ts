import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 667, height: 375 } });

test("keeps the Ruby mobile HUD inside the landscape viewport", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  await page.locator(".ruby-end-turn-early:enabled").waitFor();
  const map = page.getByRole("region", { name: "Empress Ruby battle map" });
  await expect(map).toBeVisible();

  const geometry = await page.evaluate(() => {
    const rect = (selector: string) => {
      const element = document.querySelector(selector);
      if (!element) throw new Error(`Missing ${selector}`);
      const box = element.getBoundingClientRect();
      return { x: box.x, y: box.y, width: box.width, height: box.height };
    };
    return {
      viewport: { width: window.innerWidth, height: window.innerHeight },
      header: rect(".ruby-battle-map header"),
      turns: rect(".ruby-turn-limit"),
      progress: rect(".ruby-progress"),
      progressText: rect(".ruby-progress > span"),
      chat: rect(".ruby-chat"),
      help: rect(".field-help"),
    };
  });

  const centered = (box: { x: number; width: number }, width: number) =>
    Math.abs(box.x + box.width / 2 - width / 2);
  expect(centered(geometry.header, geometry.viewport.width)).toBeLessThan(20);
  expect(geometry.turns.width).toBeGreaterThan(0);
  expect(centered(geometry.progress, geometry.viewport.width)).toBeLessThan(20);
  expect(centered(geometry.progressText, geometry.viewport.width)).toBeLessThan(20);
  expect(geometry.chat.x).toBeGreaterThanOrEqual(0);
  expect(geometry.chat.x + geometry.chat.width).toBeLessThanOrEqual(geometry.viewport.width + 1);
  expect(geometry.chat.y + geometry.chat.height).toBeLessThanOrEqual(geometry.viewport.height + 1);
  expect(geometry.help.x).toBeGreaterThanOrEqual(0);
  expect(geometry.help.y + geometry.help.height).toBeLessThanOrEqual(geometry.viewport.height + 1);
});

test("Ruby's mood leaves the turn instructions readable after capture", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  await page.locator(".ruby-end-turn-early:enabled").waitFor();
  await expect(page.locator(".ruby-turn-limit")).toBeVisible();
  await page.evaluate(() => (window as any).__debugSetRubyCastleOwner("player"));
  const mood = page.locator(".ruby-queen-mood");
  await expect(mood).toHaveText(/desperate/i);
  await expect.poll(() => mood.evaluate(label => {
    const controls = document.querySelector(".ruby-top-right")!.getBoundingClientRect();
    const tag = label.getBoundingClientRect();
    return tag.right <= controls.left || tag.top >= controls.bottom || getComputedStyle(label).opacity === "0";
  })).toBe(true);
});
