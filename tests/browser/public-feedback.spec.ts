import { expect, test } from "@playwright/test";

test("public battles show feedback on tab close and on return to the kingdom", async ({ page }) => {
  test.setTimeout(75_000);
  const click = (name: string) => page.getByRole("button", { name, exact: true }).click({ timeout: 20_000 });
  const feedback = page.getByRole("dialog", { name: "Playtest feedback" });
  await page.goto("/");
  await click("Skip opening");
  await page.getByLabel("Your name").fill("Tester");
  await page.getByLabel("Kingdom name").fill("Stone Vale");
  await page.getByLabel("Kingdom name").press("Enter");
  await click("SKIP PRACTICE");
  await click("Skip tour");
  await expect(feedback).toHaveCount(0);
  await click("BATTLE!");
  await page.getByRole("button", { name: /^Empress Ruby/ }).click();
  await click("Play Anyway");
  const surrender = page.locator(".ruby-surrender-offer");
  await expect(surrender).toBeVisible({ timeout: 20_000 });
  await expect.poll(() => page.evaluate(() => localStorage.getItem("skirmish-playtest-feedback-pending-v1:public"))).toBeTruthy();

  const closePrompt = page.waitForEvent("dialog");
  await page.close({ runBeforeUnload: true });
  const prompt = await closePrompt;
  expect(prompt.type()).toBe("beforeunload");
  await prompt.dismiss();
  await expect(feedback).toBeVisible();
  await feedback.getByRole("button", { name: "Finish later" }).click();

  await surrender.click();
  await page.locator(".ruby-surrender-terms").getByText("SURRENDER", { exact: true }).click();
  await click("Return to kingdom");
  await expect(feedback).toBeVisible();
  for (const group of await feedback.getByRole("radiogroup").all()) {
    await group.getByRole("button").first().click();
  }
  const send = feedback.getByRole("button", { name: "Submit feedback" });
  if (await send.isVisible()) {
    await page.route("**/rest/v1/playtest_feedback", route => route.fulfill({ status: 201 }));
    const [post] = await Promise.all([
      page.waitForRequest("**/rest/v1/playtest_feedback"),
      send.click(),
    ]);
    expect(post.postDataJSON()).toMatchObject({ tester_id: expect.any(String), match_id: expect.any(String) });
  } else {
    await feedback.getByRole("button", { name: "Download feedback and session" }).click();
  }
  await click("BACK TO KINGDOM");
  await expect(feedback).toHaveCount(0);
});
