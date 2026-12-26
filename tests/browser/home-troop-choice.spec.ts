// Exercise legacy command handling through the dev-only test fixture.
test.beforeEach(async ({page})=>{await page.addInitScript(()=>Reflect.set(window,"__testCourtCommands",true));});
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-05T12:00:00Z") });
  await page.clock.pauseAt(new Date("2026-12-05T12:01:00Z"));
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/#ruby");
  await page.waitForFunction(() => typeof (window as any).__debugGetBuildings === "function");
  // Shader compilation runs on the real GPU while the test clock is paused.
  await expect.poll(async () => {
    await page.clock.runFor(100);
    return page.getByText("Preparing the battlefield…").isVisible();
  }, {timeout:15000}).toBe(false);
});

test("changes only this home's next troop and exposes both actions for mixed troops", async ({ page }, testInfo) => {
  test.setTimeout(60000);
  for (let seconds = 0; seconds < 12; seconds++) await page.clock.fastForward(1000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  const original = await page.evaluate(() => {
    const state = (window as any).__debugGetBuildings();
    const home = state.find((site: any) => site.owner === "player" && site.kind === "home" && site.troops < 4);
    (window as any).__debugSelectBuilding(home.id, "player");
    return home;
  });
  const readArcherBanners = () => page.evaluate(() => {
    const flags: boolean[] = [];
    (window as any).__debugScene.traverse((site:any) => {
      if (site.userData.owner !== "player" || site.userData.monumentKind !== "home") return;
      const badge = site.children.find((c:any) => c.userData.fieldTroops);
      const roster = site.userData.roster ?? [];
      if (!badge || !roster.length) return;
      if (badge.userData.archersOnly !== roster.every((id:string) => id === "archer"))
        throw Error("Wrong archer marker at " + site.userData.monumentId);
      flags.push(badge.userData.archersOnly);
    });
    return flags;
  });
  expect(await readArcherBanners()).toEqual(expect.arrayContaining([true,false]));
  const picker = page.getByRole("group", { name: "Home troop production" });
  await page.clock.runFor(100);
  await expect(picker).toBeVisible();
  const choice = original.spawnTroopKind === "archer" ? "pikeman" : "archer";
  await picker.getByRole("button", { name: choice === "archer" ? "Produce archers" : "Produce pikemen" }).click();
  await expect(picker.getByRole("button", { name: choice === "archer" ? "Produce archers" : "Produce pikemen" })).toHaveAttribute("aria-pressed", "true");
  const immediate = await page.evaluate(id => (window as any).__debugGetBuildings().find((site: any) => site.id === id), original.id);
  expect(immediate.roster).toEqual(original.roster);
  expect(immediate.troops).toBe(original.troops);
  const readHome = () => page.evaluate(id => (window as any).__debugGetBuildings().find((site: any) => site.id === id), original.id);
  await page.clock.fastForward(60000);
  expect((await readHome()).roster).toEqual(original.roster);
  const end = page.locator(".ruby-end-turn-early");
  let produced = immediate;
  for (let round = 0; round < 4 && produced.troops === original.troops; round++) {
    await end.click();
    await expect(end).toBeHidden();
    await expect.poll(async () => {
      await page.clock.fastForward(500);
      return end.isVisible();
    }, {timeout:15000, intervals:[100]}).toBe(true);
    produced = await readHome();
  }
  expect(produced.roster.at(-1)).toBe(choice);
  await readArcherBanners();
  expect(produced.troops).toBe(original.troops + 1);
  await page.evaluate(id => (window as any).__debugSelectBuilding(id, "player"), original.id);
  if (produced.roster.includes("pikeman") && produced.roster.includes("archer")) {
    await expect(page.locator(".ruby-selection-toolbar").getByRole("button", { name: "MOVE TROOPS" })).toBeVisible();
    await expect(page.locator(".ruby-selection-toolbar").getByRole("button", { name: "ATTACK", exact: true })).toBeVisible();
  }
  await page.screenshot({ path: testInfo.outputPath("home-production.png") });
  expect(errors).toEqual([]);
});

test("hides production on outposts and enemy homes; fits a short screen", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 667, height: 375 });
  for (const target of [{ owner: "player", kind: "outpost" }, { owner: "ruby", kind: "home" }]) {
    await page.evaluate(target => {
      const site = (window as any).__debugGetBuildings().find((site: any) => site.owner === target.owner && site.kind === target.kind);
      (window as any).__debugSelectBuilding(site.id, site.owner);
    }, target);
    await expect(page.getByRole("group", { name: "Home troop production" })).toBeHidden();
  }
  await page.evaluate(() => {
    const home = (window as any).__debugGetBuildings().find((site: any) => site.owner === "player" && site.kind === "home");
    (window as any).__debugSelectBuilding(home.id, "player");
  });
  const picker = page.getByRole("group", { name: "Home troop production" });
  await expect(picker).toBeVisible();
  await page.clock.runFor(100);
  await expect.poll(async () => {
    const rect = await picker.boundingBox();
    return !!rect && rect.x >= 0 && rect.y >= 0 && rect.x + rect.width <= 667 && rect.y + rect.height <= 375;
  }).toBe(true);
  await picker.getByRole("button", { name: "Produce archers" }).click();
  await expect(picker.getByRole("button", { name: "Produce archers" })).toHaveAttribute("aria-pressed", "true");
  await page.screenshot({ path: testInfo.outputPath("home-production-short.png") });
});

test("a full captured home keeps its troops and allows its new owner to choose", async ({ page }) => {
  const homeId = await page.evaluate(() => {
    const home = (window as any).__debugGetBuildings().find((site: any) => site.owner === "ruby" && site.kind === "home");
    (window as any).__debugScene.traverse((object: any) => {
      if (object.userData.monumentId !== home.id) return;
      object.userData.owner = "player";
      object.userData.troops = 4;
      object.userData.roster = ["pikeman", "pikeman", "pikeman", "pikeman"];
    });
    (window as any).__debugSelectBuilding(home.id, "player");
    return home.id;
  });
  await page.clock.runFor(100);
  const picker = page.getByRole("group", { name: "Home troop production" });
  await expect(page.locator(".ruby-move-status")).toContainText("Pikemen can’t attack from home.");
  await expect(picker).toContainText("HOME FULL · 4/4");
  await picker.getByRole("button", { name: "Produce archers" }).focus();
  await page.keyboard.press("Enter");
  await expect(picker.getByRole("button", { name: "Produce archers" })).toHaveAttribute("aria-pressed", "true");
  for (let seconds = 0; seconds < 12; seconds++) await page.clock.fastForward(1000);
  const home = await page.evaluate(id => (window as any).__debugGetBuildings().find((site: any) => site.id === id), homeId);
  expect(home.troops).toBe(4);
  expect(home.roster).toEqual(["pikeman", "pikeman", "pikeman", "pikeman"]);
  expect(home.spawnTroopKind).toBe("archer");
});

test("enemy-first orders use a reachable force, reject stale orders and fall back to archers", async ({ page }) => {
  test.setTimeout(60000);
  for (let i = 0; i < 6; i++) await page.clock.fastForward(1000);
  await page.setViewportSize({width:768,height:432});
  const target = await page.evaluate(async () => {
    const path = "/server/hex-board.ts";
    const { pointHex, marchRoute } = await import(path);
    const w = window as any;
    const sites: any[] = [];
    w.__debugScene.traverse((o:any) => {
      if (o.userData.monumentId && o.userData.monumentKind) sites.push(o);
    });
    const pos = (o:any) => o.getWorldPosition(o.position.clone());
    const ours = sites.filter(o => o.userData.owner === "player");
    const theirs = sites.filter(o => o.userData.owner === "ruby" && o.userData.monumentKind === "outpost");
    const target = theirs.find(t => ours.some(s => s.userData.monumentKind === "outpost" && marchRoute(pos(s),pos(t))));
    const source = ours.find(s => s.userData.monumentKind === "outpost" && marchRoute(pos(s),pos(target)));
    for (const s of ours) Object.assign(s.userData, {troops:0, roster:[]});
    Object.assign(source.userData, {troops:3, roster:Array(3).fill("pikeman")});
    Object.assign(target.userData, {troops:1, roster:["pikeman"]});
    w.testSource = source;
    w.testTarget = target;
    const point = pos(target);
    w.__debugPanTo(point.x, point.z, 1);
    return pointHex(point);
  });
  await page.clock.runFor(100);
  const hoverPoint = await page.evaluate(({q,r}) => (window as any).__debugGetHexScreenPos(q,r,1), target);
  await page.mouse.move(hoverPoint.x,hoverPoint.y);
  await page.clock.runFor(350);
  await expect(page.locator(".ruby-site-tooltip")).toContainText("1 Pikeman");
  const clickTarget = async () => {
    const point = await page.evaluate(({q,r}) => (window as any).__debugGetHexScreenPos(q,r,1), target);
    await page.mouse.click(point.x,point.y);
  };
  await clickTarget();
  const order = page.getByRole("dialog", {name:"Confirm troop order"});
  await expect(order).toBeInViewport({ratio:1});
  await expect(order.getByText("ATTACK",{exact:true})).toBeInViewport({ratio:1});
  await expect(order).toContainText("Smart Attack · Pikemen");
  await expect(order).toContainText("3 pikemen ready");
  await expect(order).toContainText("Each side loses 1 troop.");
  await expect(order).toContainText("1 troop stays behind");
  await expect(order.locator("[data-count]")).toHaveText("2");
  await order.locator('[data-adjust="1"]').click();
  await expect(order.locator("[data-count]")).toHaveText("3");
  await order.getByRole("button", {name:"Send fewer pikemen"}).click();
  await order.getByRole("button", {name:"Send maximum pikemen"}).click();
  await expect(order.locator("[data-count]")).toHaveText("3");
  await expect(order).toContainText("will be empty");
  await page.evaluate(() => (window as any).testTarget.userData.roster = ["knight"]);
  await order.locator("[data-confirm]").click();
  await expect(order).toBeHidden();
  expect(await page.evaluate(() => (window as any).testSource.userData.troops)).toBe(3);
  await clickTarget();
  await page.evaluate(() => (window as any).testSource.userData.frozenFor = "player");
  await order.locator("[data-confirm]").click();
  await expect(order).toBeHidden();
  expect(await page.evaluate(() => (window as any).testSource.userData.troops)).toBe(3);
  await page.evaluate(() => {
    const w = window as any;
    w.__debugSelectBuilding(w.testSource.userData.monumentId, "player");
  });
  await page.clock.runFor(100);
  await page.getByRole("button", {name:"MOVE TROOPS", exact:true}).click();
  await expect(page.locator(".ruby-move-status")).toContainText("frozen");
  await page.locator(".ruby-selection-close").click();
  await page.evaluate(() => {
    const w = window as any;
    Object.assign(w.testSource.userData, {troops:2, roster:["pikeman","pikeman"], frozenFor:undefined});
    Object.assign(w.testTarget.userData, {strongholdRole:"bridge_head",troops:0,roster:[]});
  });
  await clickTarget();
  await expect(order.locator("[data-count]")).toHaveText("2");
  await order.locator('[data-adjust="-1"]').click();
  await expect(order).toContainText("The bridge blocks the entire attack.");
  await expect(order.locator("[data-confirm]")).toBeDisabled();
  await order.locator('[data-adjust="1"]').click();
  await expect(order.locator("[data-confirm]")).toBeEnabled();
  await order.getByText("Cancel").click();
  await page.evaluate(() => Object.assign((window as any).testSource.userData, {troops:1, roster:["pikeman"]}));
  await clickTarget();
  await expect(order).toBeHidden();
  await expect(page.locator(".ruby-move-status")).toContainText("The bridge blocks the first hit.");
  await page.clock.runFor(100);
  await page.locator(".ruby-selection-close").click();
  await page.evaluate(() => Object.assign((window as any).testTarget.userData, {strongholdRole:undefined, troops:1, roster:["pikeman"]}));
  await page.evaluate(() => Object.assign((window as any).testSource.userData, {frozenFor:undefined, troops:3, roster:Array(3).fill("archer")}));
  await clickTarget();
  await expect(order).toContainText("Smart Attack · Volley");
  await order.getByText("Cancel").click();
  await page.evaluate(() => (window as any).__debugSelectBuilding("P-Castle", "player"));
  await clickTarget();
  await expect(order.locator(".ruby-order-heading")).toContainText("Castle has no troops. Fire from");
  await order.getByText("Cancel").click();
  await expect(order).toBeHidden();
  await page.evaluate(() => Object.assign((window as any).testTarget.userData, {troops:0, roster:[]}));
  await clickTarget();
  await expect(order).toBeHidden();
});

test("potion previews name the real drop target and preserve invalid drops", async ({page}) => {
  test.setTimeout(60000);
  for (let i = 0; i < 6; i++) await page.clock.fastForward(1000);
  const target = await page.evaluate(async () => {
    const path = "/server/hex-board.ts";
    const {pointHex} = await import(path);
    const w = window as any;
    w.__debugAddPotion("FIRE POTION");
    w.__debugAddPotion("HEALING POTION");
    w.__debugAddPotion("FREEZE POTION");
    let enemy: any;
    w.__debugScene.traverse((o:any) => {
      if (o.userData.owner === "ruby" && o.userData.monumentKind === "outpost") enemy = o;
    });
    Object.assign(enemy.userData, {troops:3, roster:Array(3).fill("pikeman")});
    w.testTarget = enemy;
    const point = enemy.getWorldPosition(enemy.position.clone());
    w.__debugPanTo(point.x,point.z,1);
    return pointHex(point);
  });
  await page.clock.runFor(100);
  const badge = page.locator('.ruby-player-potion-badge').first();
  const other = page.locator(".ruby-player-potion-badge").nth(1);
  const before = await other.boundingBox();
  await badge.click();
  await expect(badge).toBeVisible();
  await expect(badge.getByText(/Use before attacking/)).toBeInViewport({ratio:1});
  const point = await page.evaluate(({q,r}) => (window as any).__debugGetHexScreenPos(q,r,1),target);
  await badge.hover();
  await page.mouse.down();
  await page.mouse.move(point.x,point.y,{steps:5});
  await expect(page.getByText(/Outpost .*1 left. Ruby keeps the site/)).toBeVisible();
  await page.mouse.up();
  await expect(badge).toBeHidden();
  expect(await other.boundingBox()).toEqual(before);
  expect(await page.evaluate(() => (window as any).testTarget.userData.troops)).toBe(1);
  await expect(page.locator(".ruby-end-turn-early")).toBeVisible();
  const freeze = page.locator(".ruby-player-potion-badge").nth(2);
  await freeze.click();
  await expect(page.locator(".ruby-potion-result")).toContainText("Tap a highlighted site");
  await freeze.click();
  await expect(page.locator(".ruby-potion-result")).toBeHidden();
  await freeze.click();
  await page.mouse.click(point.x,point.y);
  const frozen = () => page.evaluate(() => (window as any).testTarget.userData.frozenFor);
  const ice = () => page.evaluate(() => (window as any).testTarget.children.find((o:any) => o.userData.fieldTroops).userData.frozen);
  expect(await ice()).toBe(true);
  expect(await frozen()).toBe("ruby");
  await page.clock.fastForward(20000);
  expect(await frozen()).toBe("ruby");
  await page.evaluate(() => {
    let assigned = false;
    (window as any).__debugScene.traverse((o:any) => {
      if (!assigned && o.userData.owner === "player" && o.userData.monumentKind === "home") {
        o.userData.strongholdRole = "shrine";
        assigned = true;
      }
    });
  });
  await page.locator(".ruby-end-turn-early").click();
  await expect.poll(async () => {
    await page.clock.fastForward(1000);
    return frozen();
  }, { timeout: 15000 }).toBeUndefined();
  expect(await ice()).toBe(false);
  await expect(freeze).toBeHidden();
  await expect(badge).toBeHidden();
  await page.locator(".ruby-end-turn-early").click();
  await expect.poll(async () => {
    await page.clock.fastForward(400);
    return freeze.isVisible();
  }, { timeout: 15000 }).toBe(true);
  await expect(badge).toBeHidden();
  await expect(page.locator(".ruby-potion-result")).toContainText("The Shrine restored your Freeze Potion.");
});

test("rival saves fire for occupied sites and never burns an empty castle", async ({page}) => {
  for (let i = 0; i < 6; i++) await page.clock.fastForward(1000);
  await page.evaluate(() => {
    const w = window as any;
    w.__debugSetQueenPotions(["FIRE POTION"]);
    w.__debugScene.traverse((o:any) => {
      if (o.userData.owner !== "player" || !o.userData.monumentKind) return;
      Object.assign(o.userData, {troops:0, roster:[]});
      if (o.userData.monumentKind === "outpost") w.testTarget = o;
    });
  });
  await expect.poll(() => page.evaluate(() => (window as any).__debugGetQueenPotions())).toEqual(["FIRE POTION"]);
  await expect(page.locator(".ruby-queen-potion-badge")).toHaveAccessibleName(/Ruby can remove up to 2 defenders from one of your sites/);
  expect(await page.evaluate(() => {
    const w = window as any;
    w.__debugTriggerQueenPotion();
    const kept = w.__debugGetQueenPotions().length;
    Object.assign(w.testTarget.userData, {troops:3, roster:Array(3).fill("pikeman")});
    w.__debugTriggerQueenPotion();
    return [kept, w.__debugGetQueenPotions().length, w.testTarget.userData.troops];
  })).toEqual([1,0,1]);
  const court = page.getByLabel("Battle correspondence");
  await court.locator(".ruby-chat-title[aria-expanded=false]").click();
  const back = court.getByRole("button", { name: "‹ Diplomacy" });
  if (await back.isVisible()) await back.click();
  await court.getByRole("button", { name: "Field chat" }).click();
  const chat = court.getByRole("textbox", { name: /Message Empress/ });
  await chat.fill("Where did my troops go?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText("lost 2 defenders.");
});

test("Move Troops brings offscreen enemy sites into view", async ({page}) => {
  for (let i = 0; i < 6; i++) await page.clock.fastForward(1000);
  await page.evaluate(() => {
    const w = window as any;
    w.__debugScene.traverse((o:any) => {
      if (o.userData.monumentId !== "P-A") return;
      Object.assign(o.userData, {troops:2, roster:["pikeman","pikeman"]});
      const pos = o.getWorldPosition(o.position.clone());
      w.__debugPanTo(pos.x, pos.z, 2);
    });
    w.__debugSelectBuilding("P-A", "player");
  });
  await page.clock.runFor(100);
  const range = () => page.evaluate(() => (window as any).__debugScene.children
    .filter((ring:any) => ring.name === "march-range")
    .map((ring:any) => ring.userData.target.userData.monumentId).sort());
  const dimmed = () => page.evaluate(() => {
    const result: string[] = [];
    (window as any).__debugScene.traverse((obj:any) => {
      if (obj.userData.fieldTroops && obj.material.opacity < 1) result.push(obj.parent.userData.monumentId);
    });
    return result;
  });
  const depthTested = () => page.evaluate(() => (window as any).__debugScene.children
    .filter((mesh:any) => mesh.userData.hexMarker || mesh.name === "Legal potion targets")
    .every((mesh:any) => mesh.material.depthTest));
  const visible = await range();
  expect(await depthTested()).toBe(true);
  const faded = await dimmed();
  expect(faded.length).toBeGreaterThan(0);
  expect(faded.some(id => id === "P-A" || visible.includes(id))).toBe(false);
  expect(visible.length).toBeGreaterThan(0);
  await expect(page.locator(".ruby-move-status")).toContainText("Tap an orange ring to attack");
  await page.getByRole("button", {name:"MOVE TROOPS", exact:true}).click();
  await page.clock.runFor(1200);
  expect(await range()).toEqual([]);
  expect(await depthTested()).toBe(true);
  expect(await dimmed()).toEqual([]);
  expect(await page.locator("button.ruby-move-destination").evaluateAll(nodes =>
    nodes.map(n => n.getAttribute("data-destination")).sort())).toEqual(visible);
  const attacks = page.locator(".ruby-move-destination.hostile");
  expect(await attacks.count()).toBeGreaterThan(0);
  for (const attack of await attacks.all()) {
    await expect(attack).toBeVisible();
    await expect(attack).toBeInViewport();
  }
  await attacks.first().click();
  const order = page.getByRole("dialog", {name:"Confirm troop order"});
  await expect(order).toBeInViewport({ratio:1});
  await expect(page.locator(".ruby-selection-toolbar")).toBeHidden();
  await expect(page.locator("[data-order-focus] .ruby-order-focus")).toBeVisible();
  await order.getByRole("button", {name:"Cancel"}).click();
  await expect(page.locator("[data-order-focus]")).toHaveCount(0);
});

test("a distant volley shows the shortest route through a friendly outpost", async ({page}) => {
  for (let i=0; i<6; i++) await page.clock.fastForward(1000);
  await page.setViewportSize({width:768,height:432});
  const hex = await page.evaluate(async () => {
    const path = "/server/hex-board.ts";
    const {pointHex} = await import(path);
    const w = window as any;
    const sites: Record<string,any> = {};
    w.__debugScene.traverse((o:any) => {
      if (o.userData.monumentId && o.userData.monumentKind) sites[o.userData.monumentId] = o;
    });
    for (const site of Object.values(sites)) {
      if (site.userData.monumentKind === "outpost")
        Object.assign(site.userData,{troops:0,roster:[],strongholdRole:undefined});
    }
    Object.assign(sites["P-Castle"].userData,{troops:6,roster:Array(6).fill("pikeman")});
    Object.assign(sites["P-J"].userData,{troops:2,roster:["archer","archer"]});
    const target = sites["R-T"];
    Object.assign(target.userData,{troops:2,roster:["pikeman","pikeman"]});
    const pos = target.getWorldPosition(target.position.clone());
    w.__debugPanTo(pos.x,pos.z,1);
    return pointHex(pos);
  });
  await page.clock.runFor(100);
  const point = await page.evaluate(({q,r}) => (window as any).__debugGetHexScreenPos(q,r,1),hex);
  await page.mouse.click(point.x,point.y);
  const order = page.getByRole("dialog",{name:"Confirm troop order"});
  await expect(order).toContainText("To reach Outpost T, move pikemen from Castle through Outpost L.");
  await expect(order).toBeInViewport({ratio:1});
  await expect(order).toContainText("2 arrows ready");
  await order.getByRole("button",{name:"Send fewer arrows"}).click();
  await expect(order).toContainText("1 left after firing");
  await expect(order).toContainText("1 defender remains");
  await order.locator("[data-confirm]").click();
  await expect.poll(async () => {
    await page.clock.runFor(150);
    return page.locator(".ruby-order-status").textContent();
  }, { intervals: [25] }).toMatch(/Volley at .* complete/);
  expect(await page.evaluate(() => {
    const counts:Record<string,number[]> = {};
    (window as any).__debugScene.traverse(({userData:d}:any) => {
      if (d.monumentKind) counts[d.monumentId]=[d.troops,d.arrowsSpent??0];
    });
    return counts;
  })).toMatchObject({"P-J":[2,1],"R-T":[1,0]});
});

test("a blocked attack explains which force is frozen from the target alone", async ({page}) => {
  for (let i=0; i<6; i++) await page.clock.fastForward(1000);
  await page.setViewportSize({width:768,height:432});
  const hex = await page.evaluate(async () => {
    const path = "/server/hex-board.ts";
    const {pointHex} = await import(path);
    const w = window as any;
    const sites: Record<string,any> = {};
    w.__debugScene.traverse((o:any) => {
      if (o.userData.monumentId && o.userData.monumentKind) sites[o.userData.monumentId] = o;
    });
    for (const site of Object.values(sites)) {
      if (site.userData.monumentKind !== "castle")
        Object.assign(site.userData,{troops:0,roster:[],strongholdRole:undefined});
    }
    Object.assign(sites["P-L"].userData,{troops:3,roster:Array(3).fill("pikeman"),frozenFor:"player"});
    const target = sites["R-T"];
    Object.assign(target.userData,{troops:1,roster:["pikeman"]});
    const pos = target.getWorldPosition(target.position.clone());
    w.__debugPanTo(pos.x,pos.z,1);
    return pointHex(pos);
  });
  await page.clock.runFor(100);
  const point = await page.evaluate(({q,r}) => (window as any).__debugGetHexScreenPos(q,r,1),hex);
  await page.mouse.click(point.x,point.y);
  await page.clock.runFor(200);
  await expect(page.getByText("Outpost L is frozen. Its pikemen can’t attack Outpost T this turn.", {exact:true})).toBeVisible();
  await page.mouse.click(point.x,point.y); // Deselect before adding a ready archer.
  await page.evaluate(() => {
    (window as any).__debugScene.traverse((o:any) => {
      if (o.userData.monumentId === "P-J") Object.assign(o.userData,{troops:1,roster:["archer"]});
    });
  });
  await page.mouse.click(point.x,point.y);
  const order = page.getByRole("dialog",{name:"Confirm troop order"});
  await expect(order).toContainText("Outpost L is frozen.");
});

test("a home with one route names its only open destination before the player taps", async ({page}) => {
  await page.evaluate(() => {
    const game = window as any;
    game.__debugScene.traverse(({userData: site}: any) => {
      if (site.owner !== "player") return;
      if (site.monumentKind === "outpost" || site.monumentKind === "home") {
        site.troops = site.troopCap;
        site.roster = Array(site.troops).fill("pikeman");
      }
      if (site.monumentId === "P-G") {
        site.troops = 1;
        site.roster = ["pikeman"];
      }
    });
    game.__debugSelectBuilding("P-G", "player");
  });
  await page.clock.runFor(100);
  await expect(page.locator(".ruby-move-status")).toContainText("Tap Castle to send pikemen there.");
  await page.getByRole("button", {name:"MOVE TROOPS",exact:true}).click();
  await expect(page.locator("button.ruby-move-destination")).toHaveCount(1);
});

test("an empty castle shows a legal route to bring pikemen home", async ({page}) => {
  await page.evaluate(() => {
    const game = window as any;
    game.__debugScene.traverse(({userData: site}: any) => {
      if (site.owner !== "player") return;
      site.troops = site.monumentId === "P-G" ? 1 : 0;
      site.roster = site.troops ? ["pikeman"] : [];
    });
    game.__debugSelectBuilding("P-Castle", "player");
  });
  await page.clock.runFor(100);
  await expect(page.locator(".ruby-move-status")).toContainText("To send pikemen here, tap Home G, then tap Castle.");
});

test("the overtime tie remains visible before the rival starts the first extra move", async ({page}) => {
  await page.evaluate(() => (window as any).__debugExpireMatch(true));
  await page.clock.fastForward(1900);
  await expect(page.locator(".ruby-turn-limit")).toHaveText("Overtime 3/3");
  await expect(page.locator(".ruby-order-status")).toContainText("Ruby moves first in overtime. The first capture wins.");
  await expect(page.locator(".ruby-end-turn-early")).toBeHidden();
  await expect.poll(async () => {
    await page.clock.fastForward(400);
    return page.locator(".ruby-turn-limit").textContent();
  }, {timeout:15000}).not.toBe("Overtime 3/3");
});

test("Home C can reinforce Outpost A six spaces away in one turn", async ({page}) => {
  for (let i=0; i<6; i++) await page.clock.fastForward(1000);
  await page.evaluate(() => {
    const game = window as any;
    game.__debugScene.traverse((site:any) => {
      if (site.userData.monumentId !== "P-C") return;
      const pos = site.getWorldPosition(site.position.clone());
      game.__debugPanTo(pos.x,pos.z,2);
    });
    game.__debugSelectBuilding("P-C","player");
  });
  await page.clock.runFor(100);
  await page.getByRole("button",{name:"MOVE TROOPS", exact:true}).click();
  await page.clock.runFor(1400);
  const target = page.locator('button[data-destination="P-A"]');
  await expect(target).toBeInViewport();
  await target.click();
  const order = page.getByRole("dialog",{name:"Confirm troop order"});
  await expect(order).toContainText("Home C will be empty");
  await expect(order).toContainText("Outpost A will have 1 troop");
  await order.getByRole("button",{name:"MOVE HERE"}).click();
  await page.clock.runFor(1600);
  const sites = await page.evaluate(() => (window as any).__debugGetBuildings());
  expect(sites.find((m:any)=>m.id==="P-C").troops).toBe(0);
  expect(sites.find((m:any)=>m.id==="P-A").troops).toBe(1);
});
