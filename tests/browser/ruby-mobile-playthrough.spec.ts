import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 667, height: 375 } });

test("uses the Ruby manual and agrees a truce at a compact viewport", async ({ page }, testInfo) => {
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  await page.locator(".ruby-end-turn-early:enabled").waitFor();
  const map = page.getByRole("region", { name: "Empress Ruby battle map" });
  await expect(map).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("ruby-initial.png") });

  await page.getByRole("button", { name: "How to play" }).click();
  await expect(page.getByRole("dialog", { name: "How to play" })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("ruby-how-to-play.png") });
  await page.getByRole("button", { name: "GOT IT" }).click();

  const court = page.getByLabel("Battle correspondence");
  await court.getByRole("button", { name: "Diplomacy", exact: true }).click();
  await court.getByRole("button", { name: "Propose a truce" }).click();
  const send = court.getByRole("button", { name: "Send terms" });
  await expect(send).toBeInViewport({ ratio: 1 });
  await send.click();
  await page.getByRole("button", { name: "ACCEPT TRUCE" }).click();
  await expect(page.locator(".ruby-top-right .ruby-truce-status")).toContainText("TRUCE ACTIVE");
  await page.screenshot({ path: testInfo.outputPath("ruby-truce.png") });
});

test("desktop players can ask Rowan for help during play", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  await page.locator(".field-help").click();
  for (const topic of ["Advice", "Map", "Troops", "Help"])
    await expect(page.getByText(topic, {exact:true}).first()).toBeVisible();
});
