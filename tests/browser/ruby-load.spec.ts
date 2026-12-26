// Exercise legacy command handling through the dev-only test fixture.
test.beforeEach(async ({page})=>{await page.addInitScript(()=>Reflect.set(window,"__testCourtCommands",true));});
import { expect, test } from "@playwright/test";

test("opens Ruby's battle map", async ({ page }) => {
  // Returning players see the HUD. First-time players see Rowan instead.
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");

  const map = page.getByRole("region", { name: "Empress Ruby battle map" });
  await expect(map).toBeVisible();
  await expect(page.locator(".ruby-progress")).toBeVisible();
  await expect(page.getByRole("button", { name: "Diplomacy", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "How to play" }).click();
  const manual = page.getByRole("dialog", { name: "How to play" });
  await expect(manual.locator(".manual-rowan")).toBeVisible();
  await expect(manual.getByText("Rowan", { exact: true })).toBeVisible();
  await manual.getByRole("button", { name: "Got it" }).click();
  await expect(manual).toHaveCount(0);
});

test("an empty source gets a usable suggestion without spending the turn", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  await page.locator(".ruby-end-turn-early:enabled").waitFor();
  await page.locator(".ruby-chat-title[aria-expanded=false]").click();
  const court = page.getByLabel("Battle correspondence");
  await court.getByRole("button", { name: "Field chat" }).click();
  const log = court.locator(".ruby-chat-log");
  await court.getByRole("textbox", { name: "Message Empress Ruby…" }).fill("send 1 from A to B");
  await court.getByRole("button", { name: "Send message" }).click();
  await expect(log).toContainText("A has no troops to send");
  await expect(log).toContainText("move 1 from Castle to B");
  await expect(page.locator(".ruby-end-turn-early")).toBeEnabled();
  await expect(log.getByText("send 1 from A to B")).toHaveCount(1);
});
