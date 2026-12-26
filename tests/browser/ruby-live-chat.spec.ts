import { expect, test } from "@playwright/test";

test("answers a field-chat message through the live queen endpoint", async ({ page }) => {
  test.skip(!process.env.E2E_LIVE_OPENROUTER, "Set E2E_LIVE_OPENROUTER=1 to use the live provider.");

  await page.goto("/#ruby");
  await page.locator(".ruby-chat-title[aria-expanded=false]").click();
  const input = page.getByRole("textbox", { name: "Message Empress Ruby…" });
  await input.fill("What do you see on the field right now?");
  const responsePromise = page.waitForResponse((response) =>
    response.url().endsWith("/api/queen-think") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Send message" }).click();

  const response = await responsePromise;
  expect(response.status()).toBe(200);
  const body = await response.json() as { reply?: string };
  expect(body.reply).toEqual(expect.any(String));
  expect(body.reply?.length).toBeGreaterThan(0);
  await expect(page.locator(".ruby-chat-log p").filter({ hasText: "EMPRESS RUBY" }).last()).toContainText(body.reply!);
});
