import { test, expect } from "@playwright/test";
import { openCourt } from "./openCourt";

for (const action of [
  "blockade",
  "cavalry",
  "guard",
  "siege",
  "watch",
  "plant",
  "levy",
  "raid",
  "rangers",
  "engines",
  "reduced",
  "takeover",
  "ambush",
  "wreck",
  "defect",
]) {
  test("Orders camera " + action, async ({ page }, info) => {
    test.setTimeout(75000);
    const reduced = action === "reduced";
    if (reduced) await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (err) => errors.push(err.message));
    const { court } = await openCourt(page, "Empress Ruby");
    await court.locator(".ruby-chat-title[aria-expanded=true]").click();
    await page.getByLabel("Open orders").click();
    if (["ambush", "wreck", "defect"].includes(action)) {
      await page.getByRole("button", { name: "Guards", exact: true }).click();
      await page.evaluate(() => {
        const { field, expedition } = (window as any).__campaign();
        const post = expedition
          .orders(field, "player")
          .find((o: any) => o.action === "watch");
        for (const kind of ["watch", "plant"])
          expedition.effects.push({
            kind,
            target: post.target,
            side: "player",
            until: 4,
          });
      });
      await page.getByLabel("Cancel field order").click();
      await page.getByLabel("Open orders").click();
    }
    await page
      .locator(
        '.wheel-order[data-action="' +
          (reduced || action === "takeover" ? "guard" : action) +
          '"]',
      )
      .click();
    await page.waitForTimeout(500);
    const initial = await page.evaluate(
      () => (window as any).__campaign().zoom,
    );
    if (action === "blockade")
      await page.evaluate(() => {
        const times: number[] = ((window as any).__times = []);
        const sample = (t: number) => {
          if ((window as any).__campaign().shot) times.push(t);
          if (times.length === 0 || t - times[0] < 1600)
            requestAnimationFrame(sample);
        };
        requestAnimationFrame(sample);
      });
    await page.locator(".rank-send").click();
    await page.waitForTimeout(540);
    const state = () =>
      page.evaluate(() => {
        const { shot, zoom } = (window as any).__campaign();
        return { shot, zoom };
      });
    const at = await state();
    console.log(action, initial, at);
    await page.screenshot({ path: info.outputPath(action + ".jpg") });
    expect(at.shot).toBe(!reduced);
    if (reduced) expect(at.zoom).toBeCloseTo(initial, 1);
    else expect(at.zoom).toBeGreaterThan(initial + 0.25);
    if (action === "takeover") {
      await page.mouse.move(440, 300);
      await page.mouse.wheel(0, 30);
      await page.waitForTimeout(280);
      expect((await state()).shot).toBe(false);
    }
    if (action === "blockade") {
      await expect
        .poll(async () => (await state()).shot, { intervals: [30] })
        .toBe(false);
      expect((await state()).zoom).toBeCloseTo(initial, 1);
      const times: number[] = await page.evaluate(
        () => (window as any).__times,
      );
      const gaps = times
        .slice(1)
        .map((t, i) => t - times[i])
        .sort((a, b) => a - b);
      console.log(
        "Blockade close-up fps",
        (1000 * gaps.length) / (times.at(-1)! - times[0]),
        "p95 ms",
        gaps[Math.floor(gaps.length * 0.95)],
      );
    }
    expect(errors).toEqual([]);
  });
}

test("Orders camera stays above scenery through maximum zoom and drag", async ({
  page,
}, info) => {
  test.setTimeout(75000);
  const { court } = await openCourt(page, "Empress Ruby");
  await court.locator(".ruby-chat-title[aria-expanded=true]").click();
  await page.mouse.move(450, 350);
  await page.mouse.wheel(0, -3000);
  await page.waitForTimeout(900);
  await page.mouse.down();
  for (const x of [1100, 200, 750]) {
    await page.mouse.move(x, 400, { steps: 15 });
    const { eye, floor, zoom } = await page.evaluate(() => {
      const { eye, floor, zoom } = (window as any).__cameraView();
      return { eye, floor, zoom };
    });
    console.log({ eye, floor, zoom });
    expect(eye).toBeGreaterThanOrEqual(floor - 0.001);
    expect(zoom).toBeGreaterThan(1);
  }
  await page.mouse.up();
  await page.screenshot({ path: info.outputPath("manual.jpg") });
});
