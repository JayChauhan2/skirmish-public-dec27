// Exercise legacy command handling through the dev-only test fixture.
test.beforeEach(async ({page})=>{await page.addInitScript(()=>Reflect.set(window,"__testCourtCommands",true));});
import { expect, test, type Page } from "@playwright/test";

const advance = async (page: Page) => {
  const turn = await page.evaluate(() => (window as any).__debugSupplyState().lastTurn);
  await page.getByRole("button", { name: "END TURN", exact: true }).click({ timeout: 5000 });
  await expect.poll(async () => {
    await page.clock.runFor(160);
    return page.evaluate(() => (window as any).__debugSupplyState().lastTurn);
  }, { timeout: 15000, intervals: [50, 100, 100] }).toBe(turn + 1);
  await page.clock.runFor(50);
};

test("warns on the real map and rewards Ruby after she takes the marked site", async ({ page }, testInfo) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.clock.install({ time: new Date("2026-12-06T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-06T12:01:00Z"));
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.route("**/api/queen-think", route => route.fulfill({ json: { reply: "Your move.", action: "wait" } }));
  await page.setViewportSize({width:667, height:375});
  await page.goto("/#ruby");
  await expect.poll(() => page.evaluate(() => typeof (window as any).__debugSupplyState)).toBe("function");
  await page.evaluate(() => {
    (window as any).__debugSetQueenPotions([]);
    (window as any).__debugScene.traverse((object: any) => {
      if (object.userData.monumentKind !== "outpost") return;
      object.userData.troops = 2;
      object.userData.roster = ["pikeman", "pikeman"];
    });
  });
  await page.clock.fastForward(4500);
  await expect.poll(async () => {
    await page.clock.fastForward(400);
    return page.locator(".ruby-battle-render-status").isVisible();
  }, { timeout: 20000 }).toBe(false);
  const counts = () => page.evaluate(() => (window as any).__debugSupplyState().sites
    .filter((site: any) => site.kind === "home").map((site: any) => site.troops));
  const opening = await counts();
  expect(opening.length).toBeGreaterThan(0);
  for (let i = 0; i < 24; i++) await page.clock.fastForward(1000);
  expect(await counts()).toEqual(opening);
  // The player opens. Supplies advance after each completed round.
  await advance(page);
  await advance(page);
  await advance(page);
  const state = await page.evaluate(() => (window as any).__debugSupplyState());
  expect(state.events).toHaveLength(1);
  expect(state.events[0].status).toBe("warning");
  const target = state.sites.find((site: any) => site.id === state.events[0].target);
  // Either side can own the selected site. Exercise both ownership states.
  await page.evaluate(({id,position}) => {
    const w = window as any;
    w.__debugScene.traverse(({userData: site}: any) => {
      if (site.monumentId === id) Object.assign(site, {owner:"player", troops:2, roster:["pikeman","pikeman"]});
    });
    w.__debugPanTo(position.x, position.z, 1.1);
  }, target);
  await page.clock.runFor(200);
  const marker = page.locator(".ruby-supply-marker");
  await expect(marker).toBeVisible();
  await expect(marker).toContainText(/for up to 3 pikemen. There’s room for [1-3] now/);
  await expect(marker).toHaveAttribute("data-escort", "Queen Marigold");
  await expect(marker).toContainText(/Hold (Home|Outpost) [A-Z]/);
  expect(await page.evaluate(() => (window as any).__debugScene.getObjectByName("supply-escort").children.length)).toBe(4);
  const court = page.getByLabel("Battle correspondence");
  const chat = court.locator(".ruby-chat-title");
  await expect(chat).toHaveAttribute("aria-expanded","false");
  await chat.click();
  const back = court.getByRole("button", { name: "‹ Diplomacy" });
  if (await back.isVisible()) await back.click();
  await court.getByRole("button", { name: "Battle log" }).click();
  await expect(court.locator(".ruby-chat-log")).toBeVisible();
  await chat.click();
  await expect(chat).toHaveAttribute("aria-expanded","false");
  await page.screenshot({ path: testInfo.outputPath("supply-warning.png") });
  await page.setViewportSize({ width: 667, height: 375 });
  await page.clock.runFor(100);
  await expect(marker).toBeVisible();
  const bounds = await marker.boundingBox();
  expect(bounds!.x).toBeGreaterThanOrEqual(0);
  expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(667);
  const hud = await page.locator(".ruby-top-stack").boundingBox();
  expect(bounds!.y >= hud!.y + hud!.height || bounds!.y + bounds!.height <= hud!.y ||
    bounds!.x >= hud!.x + hud!.width || bounds!.x + bounds!.width <= hud!.x).toBe(true);
  await page.screenshot({ path: testInfo.outputPath("supply-short.png") });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.clock.runFor(100);
  await page.evaluate(id => {
    (window as any).__debugScene.traverse((object: any) => {
      if (object.userData.monumentId !== id) return;
      object.userData.owner = "ruby";
      object.userData.troops = 5;
      object.userData.roster = Array(5).fill("pikeman");
    });
  }, target.id);
  await page.clock.runFor(100);
  await expect(marker).toContainText(/Capture (Home|Outpost) [A-Z] or Ruby could get up to 3 pikemen/);
  await advance(page);
  const after = await page.evaluate(() => (window as any).__debugSupplyState());
  expect(after.events[0]).toMatchObject({ status: "delivered", owner: "ruby" });
  // Ruby can move troops out between the warning and the actual delivery.
  const amount = after.events[0].amount;
  const troops = after.sites.find((site: any) => site.id === target.id).troops;
  expect(amount).toBeGreaterThan(0);
  expect(amount).toBeLessThanOrEqual(3);
  expect(troops).toBeGreaterThanOrEqual(amount);
  expect(troops).toBeLessThanOrEqual(6);
  if (amount < 3) expect(troops).toBe(6);
  await expect(marker).toContainText("Ruby received " + amount);
  const recap = page.locator(".ruby-order-status");
  await expect(recap).toContainText(/Ruby held (Home|Outpost) [A-Z], so Queen Marigold/);
  await expect(recap).toContainText("Queen Marigold sent Ruby " + amount);
  await expect(recap).toContainText("now has " + troops + ".");
  expect(after.log.map((entry: any) => entry.event.status)).toEqual(["warning", "delivered"]);
  await expect(marker).toContainText("Reinforcements from Queen Marigold");
  await expect(marker).not.toContainText("next turn");
  await page.screenshot({ path: testInfo.outputPath("supply-arrival.png") });
  await advance(page);
  expect((await page.evaluate(() => (window as any).__debugSupplyState())).log).toHaveLength(2);
  await page.evaluate(() => (window as any).__debugFinishBattle("victory"));
  await page.clock.runFor(100);
  await expect(marker).toBeHidden();
  expect(errors).toEqual([]);
});

test("a supply defense sends enough to hold the site and warns if reduced", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  const suggest = page.getByRole("button", {name:"Suggest move"});
  await expect(suggest).toBeVisible({timeout:20000});
  await page.evaluate(() => {
    const w = window as any;
    w.__debugSetQueenPotions([]);
    const state = w.__debugSupplyState();
    state.events.push({id:"test", target:"P-B", status:"warning", arrivalTurn:state.lastTurn + 1, warnedTurn:state.lastTurn});
    const counts: Record<string, number> = {"P-A":5, "P-B":3, "P-Castle":2};
    w.__debugScene.traverse(({userData: site}: any) => {
      if (!site.monumentId) return;
      if (site.monumentId === "P-A") site.owner = "ruby";
      site.troops = counts[site.monumentId] ?? 0;
      site.roster = Array(site.troops).fill("pikeman");
    });
  });
  await suggest.click();
  const order = page.getByRole("dialog", {name:"Confirm troop order"});
  await expect(order.locator("[data-count]")).toHaveText("2");
  await expect(order).not.toContainText("still take");
  await order.getByRole("button", {name:"Send fewer pikemen"}).click();
  await expect(order).toContainText("Ruby can still take it with 5 troops.");

  await order.getByRole("button", {name:"Cancel"}).click();
  await page.evaluate(() => {
    (window as any).__debugScene.traverse(({userData: site}: any) => {
      if (site.monumentId === "P-A" || site.monumentId === "P-B") {
        site.troops++;
        site.roster.push("pikeman");
      }
    });
  });
  await suggest.click();
  await expect(order.locator("[data-count]")).toHaveText("2");
  await expect(order).toContainText("You need all 6 to stop Ruby.");
  await expect(order).toContainText("The convoy can’t add troops while the site is full.");
  await order.getByRole("button", {name:"Cancel"}).click();
  await page.evaluate(() => (window as any).__debugSetQueenPotions(["FIRE POTION"]));
  await suggest.click();
  await expect(order).toContainText("Ruby could use Fire to remove 2 troops and take it.");
  await order.getByRole("button", {name:"Cancel"}).click();
  await page.evaluate(() => {
    const w = window as any;
    w.__debugSupplyState().events[0].target = "R-T";
  });
  await suggest.click();
  await expect(order.locator(".ruby-order-heading")).not.toContainText("Outpost T");
  await expect(order.locator("[data-outcome]")).toContainText("Ruby gets any reinforcements at Outpost T.");
});

test("a normal defense warns when removing one pikeman would lose the outpost", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  const suggest = page.getByRole("button", {name:"Suggest move"});
  await expect(suggest).toBeVisible({timeout:20000});
  await page.evaluate(() => {
    const counts: Record<string, number> = {"P-A":5, "P-B":3, "P-Castle":2};
    (window as any).__debugScene.traverse(({userData: site}: any) => {
      if (!site.monumentId) return;
      if (site.monumentId === "P-A") site.owner = "ruby";
      site.troops = counts[site.monumentId] ?? (site.owner === "ruby" ? 6 : 0);
      site.roster = Array(site.troops).fill(site.monumentId.startsWith("R-") ? "archer" : "pikeman");
    });
  });
  await suggest.click();
  const order = page.getByRole("dialog", {name:"Confirm troop order"});
  await expect(order).toContainText("Defend Outpost B against Ruby");
  await order.getByRole("button", {name:"Send fewer pikemen"}).click();
  await expect(order).toContainText("Ruby can still take it with 5 troops.");
  await order.getByText("Cancel").click();
  await page.evaluate(() => {
    const w = window as any;
    w.__debugSetQueenPotions(["FIRE POTION"]);
    w.__debugScene.traverse(({userData: site}: any) => {
      if (site.monumentId === "P-A") Object.assign(site, {troops:1, roster:["pikeman"]});
      if (site.monumentId === "P-B") Object.assign(site, {troops:0, roster:[]});
      if (site.monumentId === "P-Castle") Object.assign(site, {troops:3, roster:Array(3).fill("pikeman")});
    });
  });
  await suggest.click();
  await expect(order.locator("[data-count]")).toHaveText("3");
  await expect(order).not.toContainText("could use Fire");
  await order.getByRole("button", {name:"Send fewer pikemen"}).click();
  await expect(order).toContainText("could use Fire");
  await order.getByText("Cancel").click();
  // At a bridge three arrows leave four pikemen, enough to capture B.
  // Four arrows leave only three. The tie keeps B blue.
  const archers = (count:number) => page.evaluate(n => {
    (window as any).__debugSetQueenPotions([]);
    (window as any).__debugScene.traverse(({userData: site}: any) => {
      if (site.monumentId === "P-A") Object.assign(site, {troops:6, roster:Array(6).fill("pikeman"), strongholdRole:"bridge_head"});
      if (site.monumentId === "P-B") Object.assign(site, {troops:3, roster:Array(3).fill("pikeman")});
      if (site.monumentId === "P-Castle") Object.assign(site, {troops:n, roster:Array(n).fill("archer")});
    });
  },count);
  await archers(3);
  await suggest.click();
  await expect(order).toBeVisible();
  await expect(order).not.toContainText("defend Outpost B");
  await order.getByText("Cancel").click();
  await archers(4);
  await suggest.click();
  await expect(order).toContainText("Weaken this force to defend Outpost B");
  await expect(page.locator(".ruby-progress")).toBeVisible();
  await expect(page.locator(".ruby-objective-title")).toBeHidden();
  await expect(page.locator(".ruby-gem-counter")).toBeHidden();
  await expect(order).toContainText("3 defenders remain");
  await order.getByText("Cancel").click();
  // Neither group alone can take the Shrine. Together they can.
  await page.evaluate(() => {
    (window as any).__debugScene.traverse(({userData: site}: any) => {
      if (!site.monumentId) return;
      if (site.strongholdRole === "shrine") site.strongholdRole = undefined;
      if (site.monumentId === "P-A") Object.assign(site, {troops:4, roster:Array(4).fill("pikeman"), strongholdRole:"shrine"});
      if (site.monumentId === "P-Castle") Object.assign(site, {troops:4, roster:Array(4).fill("pikeman")});
    });
  });
  const court = page.getByLabel("Battle correspondence");
  await court.locator(".ruby-chat-title[aria-expanded=false]").click();
  const back = court.getByRole("button", { name: "‹ Diplomacy" });
  if (await back.isVisible()) await back.click();
  await court.getByRole("button", { name: "Field chat" }).click();
  const chat = court.getByRole("textbox", { name: /Message Empress/ });
  await chat.fill("Why should I trust you?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText("Check the terms before you agree.");
  await chat.fill("How can I take the Shrine?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText(/Send 3 .* to Outpost B.*Taking the Shrine stops my potion refills/);
});

test("Smart Attack sends the last guard when that prevents a counterattack", async ({page}) => {
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  const suggest = page.getByRole("button", {name:"Suggest move"});
  await expect(suggest).toBeVisible({timeout:20000});
  await page.evaluate(() => {
    // Isolate troop strength. With Fire, Ruby can soften even the full garrison.
    (window as any).__debugSetQueenPotions([]);
    (window as any).__debugScene.traverse(({userData: site}: any) => {
      if (!site.monumentId) return;
      site.troops = ["P-B", "R-O"].includes(site.monumentId) ? 6 : 0;
      site.roster = Array(site.troops).fill("pikeman");
    });
  });
  await suggest.click();
  const order = page.getByRole("dialog", {name:"Confirm troop order"});
  await expect(order).toContainText("Outpost M");
  await expect(order.locator("[data-count]")).toHaveText("6");
  await expect(order).not.toContainText("could retake");
  await order.getByRole("button", {name:"Send fewer pikemen"}).click();
  await expect(order).toContainText("Ruby could retake Outpost M with 6 troops from Outpost O");
});

test("Ruby marches from her palace to reclaim an occupied outpost", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  await expect(page.getByRole("button", { name: "Suggest move" })).toBeVisible({timeout:20000});
  await page.evaluate(() => {
    const game = window as any;
    game.__debugSetQueenPotions([]);
    game.__debugScene.traverse(({userData: site}: any) => {
      if (!site.monumentKind) return;
      if (site.monumentId === "R-N") site.owner = "player";
      site.troops = site.monumentId === "R-N" ? 1 : site.owner === "ruby" && site.monumentKind === "castle" ? 5 : 0;
      site.roster = Array(site.troops).fill("pikeman");
    });
  });
  const post = () => page.evaluate(() => (window as any).__debugSupplyState().sites.find((s:any) => s.id === "R-N"));
  expect(await post()).toMatchObject({owner:"player", troops:1});
  const score = page.locator(".ruby-score-row strong");
  await expect(score).toHaveText(["19", "17"]);
  await page.getByRole("button", { name: "END TURN", exact:true }).click();
  await expect.poll(() => page.evaluate(() => (window as any).__debugMarches().length), {timeout:8000}).toBeGreaterThan(0);
  await expect.poll(post, {timeout:10000}).toMatchObject({owner:"ruby"});
  expect((await post()).troops).toBeGreaterThan(0);
  await expect(score).toHaveText(["18", "18"]);
});
