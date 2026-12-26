import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 } });

test("shows the rotate-phone lock in portrait", async ({ page }, testInfo) => {
  await page.goto("/#ruby");
  const lock = page.getByRole("alert");
  await expect(lock).toBeVisible();
  await expect(lock).toContainText("ROTATE YOUR PHONE");
  await page.screenshot({ path: testInfo.outputPath("ruby-portrait-lock.png") });
});
