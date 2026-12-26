import { expect, test } from "@playwright/test";

test("Blue can accept an unbeatable lead without spending another turn", async ({page}) => {
  test.setTimeout(90000);
  await page.clock.install({time:new Date("2026-12-06T12:00:00Z")});
  await page.clock.pauseAt(new Date("2026-12-06T12:01:00Z"));
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  await expect.poll(() => page.evaluate(() => typeof (window as any).__debugSupplyState)).toBe("function");
  await page.evaluate(() => {
    const game = window as any;
    game.__debugSetQueenPotions([]);
    game.__debugScene.traverse(({userData: site}: any) => {
      if (site.owner !== "ruby" || !site.monumentKind) return;
      if (site.monumentKind !== "castle") site.owner = "player";
      site.troops = 0;
      site.roster = [];
    });
  });
  await page.clock.fastForward(4500);
  const accept = page.getByRole("button",{name:"Accept win"});
  const pass = page.getByRole("button",{name:"END TURN",exact:true});
  await expect(accept).toBeHidden();
  for (let i=0; i<8 && !await accept.isVisible(); i++) {
    await expect.poll(async () => {
      await page.clock.fastForward(400);
      return await page.locator(".ruby-battle-render-status").isHidden() && await pass.isVisible() && await pass.isEnabled();
    },{timeout:25000}).toBe(true);
    if (await accept.isVisible()) break;
    await pass.click({timeout:4000});
    await page.clock.fastForward(4000);
  }
  await expect(accept).toBeVisible();
  await expect(pass).toBeVisible();
  const turns = page.locator(".ruby-turn-limit");
  const before = await turns.innerText();
  await accept.click();
  await page.clock.fastForward(3000);
  await expect(page.getByRole("button",{name:"Return to kingdom"})).toBeVisible();
  await expect(turns).toHaveText(before);
});
