import { expect, test } from "@playwright/test";

for (const viewport of [
  { width: 568, height: 320 },
  { width: 667, height: 375 },
  { width: 740, height: 360 },
  { width: 844, height: 390 },
]) {
  test.describe(`${viewport.width}x${viewport.height} landscape`, () => {
    test.use({ viewport });

    test("has no horizontal overflow and keeps the battle map visible", async ({ page }) => {
      await page.goto("/#ruby");
      await expect(page.getByRole("region", { name: "Empress Ruby battle map" })).toBeVisible();

      const dimensions = await page.evaluate(() => ({
        viewport: window.innerWidth,
        document: document.documentElement.scrollWidth,
        body: document.body.scrollWidth,
      }));
      expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport + 1);
      expect(dimensions.body).toBeLessThanOrEqual(dimensions.viewport + 1);
    });
  });
}

test("resizing to a short display keeps both scores readable and frees the map for orders", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/#ruby");
  await expect(page.locator(".ruby-score-row")).toBeVisible();
  await page.setViewportSize({ width: 568, height: 320 });
  await expect(page.locator(".ruby-chat")).toHaveClass(/closed/);
  for (const score of await page.locator(".ruby-score-row strong").all()) {
    await expect(score).toBeInViewport();
    expect(await score.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(page.locator(".ruby-chat")).not.toHaveClass(/closed/);
});
