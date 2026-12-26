import { expect, test } from "@playwright/test";

// The predictive read reaches the player through client state that no unit test
// touches: march events are accumulated inside the battle component, posted with
// the turn, and the countermove is read back off the response. HANDOFF records
// that `mind` silently stopped round-tripping here for most of the project's
// life while every server test stayed green. This asserts the whole path in a
// real browser instead.
test("reads the player's habit, then answers it on the board", async ({ page }) => {
  await page.goto("/#demo/anticipation");

  const panel = page.getByRole("region", { name: "Ruby's anticipation" });
  await expect(panel).toBeVisible();

  // The seeded history is observed marches, not an asserted forecast.
  await expect(panel.getByLabel("8 observed marches")).toBeVisible();

  // Eight attacks on one outpost read as a habit, and the most likely target leads.
  const branches = panel.locator(".ruby-forecast-branches > div");
  await expect(branches.first()).toBeVisible();
  const leadingTarget = (await branches.first().locator("span").innerText()).trim();
  expect(leadingTarget.length).toBeGreaterThan(0);
  const leading = Number((await branches.first().locator("b").innerText()).replace("%", ""));
  expect(leading).toBeGreaterThan(30);

  // Ending the turn lets her act on the read. The predictive controller runs
  // without the language model, so this holds with no API key configured.
  await page.getByRole("button", { name: "END TURN" }).click();

  const countermove = panel.locator(".ruby-forecast-response");
  await expect(countermove).toBeVisible({ timeout: 30_000 });
  expect(leadingTarget).toBe("Outpost T");
  // She attacks the source of the threat across the bridge.
  await expect(countermove).toContainText(/from .*X to .*L in response to your recent moves/);
});

// The record is the only artefact that can catch the forecast being wrong, and
// it is worth nothing if it never leaves the client. This pins both ends: what
// the panel shows, and what actually rides out with the turn to calibrate the
// policy.
test("scores its own predictions and sends them back with the turn", async ({ page }) => {
  await page.addInitScript(() => {
    const post = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function(message, options) {
      if (message?.state?.mode === "turn") (window as any).turnRecord = message.state.forecastRecord;
      return post.call(this, message, Array.isArray(options) ? {transfer: options} : options);
    };
  });
  await page.goto("/#demo/anticipation");
  const panel = page.getByRole("region", { name: "Ruby's anticipation" });
  await expect(panel).toBeVisible();

  // Six scored claims, two of them wrong. A scorecard that never misses would
  // read as a script, which is the opposite of what it is there to show.
  const marks = panel.getByLabel(/predictions correct/);
  await expect(marks).toBeVisible();
  await expect(marks.locator("i.hit")).toHaveCount(4);
  await expect(marks.locator("i.miss")).toHaveCount(2);
  await expect(panel.locator(".ruby-scorecard-heading b")).toHaveText("4 OF 6");

  await page.getByRole("button", { name: "END TURN" }).click();
  await page.waitForFunction(() => Boolean((window as any).turnRecord));

  const record = await page.evaluate(() => (window as any).turnRecord) as {hit:boolean}[];
  expect(record).toHaveLength(6);
  expect(record.filter((attempt) => attempt.hit)).toHaveLength(4);
});
