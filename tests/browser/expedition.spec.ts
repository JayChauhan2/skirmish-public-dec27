import { test, expect } from "@playwright/test";
import { doctrines } from "../../server/expedition";
import { rulers } from "../../server/realm-atlas";

import { openCourt } from "./openCourt";

for (const ruler of rulers) {
  test(
    ruler + " opens a staffed field and issues one field order",
    async ({ page }, info) => {
      test.setTimeout(100000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.setViewportSize({ width: 1366, height: 820 });
      const { court } = await openCourt(page, ruler);
      await court
        .getByRole("button", { name: "Battle log", exact: true })
        .click();
      await court.locator(".field-report > summary").click();
      await expect(court.locator(".field-report")).toContainText(
        doctrines[ruler].line,
      );
      if (ruler === "Empress Ruby")
        await page.screenshot({ path: info.outputPath("log.jpg") });
      await court.locator(".ruby-chat-title[aria-expanded=true]").click();
      await expect(
        page.getByText("Preparing the battlefield", { exact: false }),
      ).toBeHidden({ timeout: 30000 });
      await expect(page.getByText("War council", { exact: true })).toHaveCount(
        0,
      );
      const panel = page.locator(".field-ranks");
      await expect(panel).not.toContainText(/provisions?|coins?|morale|gems/i);
      await panel.getByLabel("Open orders").click();
      await panel
        .getByRole("button", { name: "Recruit troops", exact: true })
        .click();
      await expect(panel.locator(".rank-preview")).toContainText(
        /Recruit [0-9]+ (archers?|pikem[ae]n) at/,
      );
      await expect(panel.locator(".rank-cost")).toContainText(
        /Costs [34] funds.*Rest 2 rounds/,
      );
      await page.screenshot({ path: info.outputPath("recruit.jpg") });
      await panel.getByLabel("Cancel field order").click();
      expect(
        await page.evaluate(() =>
          (window as any)
            .__campaign()
            .field.posts.filter((p: any) => p.kind === "outpost")
            .every((p: any) => p.troops > 0),
        ),
      ).toBe(true);
      await panel.getByLabel("Open orders").click();
      await panel.getByRole("button", { name: "Guards", exact: true }).click();
      await expect(panel.locator(".rank-send")).toContainText("Post guards");
      await expect(panel.locator(".rank-cost")).toContainText(
        /Costs [12] food.*Rest 1 round/,
      );
      await page.screenshot({ path: info.outputPath("orders.jpg") });
      await panel.locator(".rank-send").click();
      await expect(
        page.locator('.field-impact[data-side="player"]'),
      ).toContainText("Guards");
      await expect(panel.locator(".rank-send")).toBeHidden();
      await expect
        .poll(() =>
          page.evaluate(() =>
            (window as any).__debugScene
              .getObjectByName("Field companies")
              ?.children.some((m: any) => m.name === "guard"),
          ),
        )
        .toBe(true);
      await page.screenshot({ path: info.outputPath("field.jpg") });
      expect(
        await page.evaluate(
          () =>
            (window as any)
              .__campaign()
              .expedition.reports.filter((r: any) => r.side === "player")
              .length,
        ),
      ).toBe(1);
      expect(errors).toEqual([]);
    },
  );
}

for (const [i, ruler] of rulers.entries()) {
  test(
    ruler + " previews three battalions and dispatches one from the field",
    async ({ page }, info) => {
      test.setTimeout(90000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const { court } = await openCourt(page, ruler);
      await court.locator(".ruby-chat-title[aria-expanded=true]").click();
      await expect(
        page.getByText("Preparing the battlefield", { exact: false }),
      ).toBeHidden({ timeout: 30000 });
      const ranks = page.locator(".field-ranks");
      await expect(ranks).toBeVisible();
      await page.screenshot({ path: info.outputPath("bar.jpg") });
      for (let n = 1; n <= 3; n++) {
        const name = ["Cavalry", "Engineers", "Rangers"][(i + n) % 3];
        await ranks.getByLabel("Open orders").click();
        if (n === 1) {
          await page.waitForTimeout(520);
          await page.screenshot({ path: info.outputPath("wheel.jpg") });
        }
        await ranks.getByRole("button", { name, exact: true }).click();
        await expect(ranks.locator(".rank-send")).toBeEnabled();
        await expect(ranks.locator(".rank-cost")).toContainText(
          /Costs 1 food.*Rest 1 round|No supplies needed.*Ready next round/,
        );
        expect(
          await page.evaluate(
            () =>
              (window as any).__debugScene.getObjectByName(
                "battalion-range",
              ) !== undefined,
          ),
        ).toBe(true);
        if (n < 3) await ranks.getByLabel("Cancel field order").click();
      }
      await page.screenshot({ path: info.outputPath("preview.jpg") });
      const reports = () =>
        page.evaluate(() =>
          (window as any)
            .__campaign()
            .expedition.reports.filter((r: any) => r.side === "player"),
        );
      expect(await reports()).toHaveLength(0);
      await ranks.locator(".rank-send").click();
      await page.waitForTimeout(350);
      await page.screenshot({ path: info.outputPath("dispatch.jpg") });
      const orders = await reports();
      expect(orders).toHaveLength(1);
      expect(orders[0].unit).toBe(["cavalry", "engines", "rangers"][i % 3]);
      expect(orders[0].route.length).toBeGreaterThan(1);
      expect(errors).toEqual([]);
    },
  );
}

test("compact field shows costs and prevents unaffordable orders", async ({
  page,
}, info) => {
  test.setTimeout(75000);
  const { court } = await openCourt(page, "Empress Ruby");
  await court.locator(".ruby-chat-title[aria-expanded=true]").click();
  await page.setViewportSize({ width: 768, height: 432 });
  const panel = page.locator(".field-ranks");
  await expect(panel).toBeVisible();
  await expect(panel.locator(".rank-stock")).toContainText("1 turn per order");
  const resources = page.getByRole("group", { name: "Resources" });
  await expect(resources).toContainText("5 Food");
  await expect(resources).toContainText("5 Funds");
  const gems = await resources.locator(".ruby-gem-counter").boundingBox();
  const stores = await resources.locator(".battle-stores").boundingBox();
  expect(Math.abs(gems!.y - stores!.y)).toBeLessThan(3);
  expect(gems!.x + gems!.width).toBeLessThanOrEqual(stores!.x);
  await page.screenshot({ path: info.outputPath("compact.jpg") });
  await page.evaluate(() => {
    (window as any).__campaign().expedition.forces.player.food = 0;
  });
  await panel.getByLabel("Open orders").click();
  await page.waitForTimeout(480);
  await page.screenshot({ path: info.outputPath("smallwheel.jpg") });
  await panel.getByRole("button", { name: "Guards", exact: true }).click();
  await expect(panel.locator(".rank-send")).toBeDisabled();
  await expect(panel.locator(".rank-cost img")).toHaveAttribute("src", "/icons/hud/food.svg");
  await expect(panel.locator(".rank-send")).toContainText("Need 2 more food");
  await expect(panel.locator(".rank-cost")).toContainText(
    "Costs 2 food · You have 0",
  );
  await page.screenshot({ path: info.outputPath("short.jpg") });
  await panel.getByLabel("Cancel field order").click();
  await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
});

test("a blockade sails in with the player's colours and spends food once", async ({
  page,
}, info) => {
  test.setTimeout(75000);
  const { court } = await openCourt(page, "Empress Ruby");
  await court.locator(".ruby-chat-title[aria-expanded=true]").click();
  await page.getByLabel("Open orders").click();
  await page.getByRole("button", { name: "Blockade", exact: true }).click();
  await expect(page.locator(".rank-cost")).toContainText("Costs 3 food");
  // Simultaneous blockades must not share a berth or cloth.
  await page.evaluate(() => {
    const { field, expedition } = (window as any).__campaign();
    const home = field.posts.find(
      (p: any) => p.owner === "player" && p.kind === "home",
    );
    expedition.effects.push({
      kind: "blockade",
      target: home.id,
      side: "ruby",
      until: 4,
    });
  });
  await page.locator(".rank-send").click();
  await expect(
    page.locator(".field-impact[data-action=blockade]"),
  ).toContainText("2 food left");
  await expect(page.locator(".battle-stores")).toContainText("2 Food");
  await expect(page.locator(".field-impact small img")).toHaveAttribute("src", "/icons/hud/food.svg");
  const fleet = () =>
    page.evaluate(() => {
      const w = window as any;
      const ship = w.__debugScene
        .getObjectByName("Field companies")
        .getObjectByName("blockade");
      const foe = w.__debugScene.getObjectByName("ruby-blockade");
      const dye = (boat: any) =>
        boat
          .getObjectByName("Fleet colours")
          .material.map.image.getContext("2d")
          .getImageData(20, 20, 1, 1)
          .data.join();
      return (
        ship &&
        foe && {
          z: ship.position.z,
          flag:
            dye(ship) !== dye(foe) && foe.position.z < 0 && ship.position.z > 0,
          food: w.__campaign().expedition.forces.player.food,
        }
      );
    });
  await expect.poll(fleet).toMatchObject({ flag: true, food: 2 });
  const start = await fleet();
  await expect
    .poll(async () => Math.abs((await fleet()).z - start.z))
    .toBeGreaterThan(0.5);
  const timings = await page.evaluate(async () => {
    const times: number[] = [];
    const start = performance.now();
    while (performance.now() - start < 1000)
      times.push(
        await new Promise<number>((done) => requestAnimationFrame(done)),
      );
    return times;
  });
  const gaps = timings.slice(1).map((t,i)=> t-timings[i]).sort((a,b)=>a-b);
  console.log("Blockade frames in 1s", timings.length, "p95 ms", gaps[Math.floor(gaps.length*.95)]);
  await page.screenshot({ path: info.outputPath("fleet.jpg") });
});

test("intelligence unlocks still fit the wheel and preview without spending", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const { court } = await openCourt(page, "Empress Ruby");
  await court.locator(".ruby-chat-title[aria-expanded=true]").click();
  await page.getByLabel("Open orders").click();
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
  const buttons = page.locator(".wheel-order");
  await expect(
    page.getByRole("button", { name: "Sabotage", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Ambush", exact: true }),
  ).toBeVisible();
  await page.mouse.move(1, 1);
  await page.waitForTimeout(600);
  await page.screenshot({ path: info.outputPath("unlocked.jpg") });
  for (const b of await buttons.all()) {
    await b.hover({ timeout: 3000 });
    await expect(b.locator(":scope > svg")).not.toHaveCSS(
      "animation-name",
      "none",
    );
    await expect(page.locator(".wheel-hub")).toContainText(
      /Costs|No supplies needed/,
    );
  }
  await page.keyboard.press("Escape");
  await expect(page.locator(".order-wheel")).toBeHidden();
  await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
});
