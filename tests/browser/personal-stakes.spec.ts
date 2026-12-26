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

for (const choice of ["Hold","redirect","Pass","stale"]) test("convoy choice " + choice, async ({ page }, info) => {
  test.setTimeout(90000);
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.route("**/*.gguf",route=>route.abort());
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
  for(let i=0;i<4;i++) await advance(page);
  const state = () => page.evaluate(() => (window as any).__debugSupplyState());
  const court = page.getByLabel("Battle correspondence");
  await court.locator(".ruby-chat-title[aria-expanded=false]").click({timeout:5000});
  const choices = court.locator(".ruby-convoy-invite");
  console.log("COURT",await court.innerText());
  await expect(choices).toBeVisible({timeout:3000});
  await expect.poll(()=>choices.locator("img").evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
  await page.screenshot({path:info.outputPath("offer.jpg")});
  await choices.getByRole("button",{name:"Ask a question"}).click();
  for(const [question,answer] of [["What if I lose it?","Ruby"],["I accept","press Accept"]]){
    await choices.getByRole("textbox").fill(question);
    await choices.getByRole("button",{name:"Ask",exact:true}).click();
    await expect(choices.getByRole("status")).toContainText(answer);
  }
  await choices.getByRole("button",{name:"Review terms"}).click();
  const routes = choices.getByRole("button",{name:/^(Hold|Take) /});
  expect(await routes.count()).toBeGreaterThan(1);
  const before = (await state()).sites;
  await routes.first().click();
  expect((await state()).lastTurn).toBe(4);
  expect((await state()).sites).toEqual(before);
  expect((await state()).events.some((e:any)=>e.id==="invited")).toBe(false);
  await expect(choices).toBeVisible();
  if (choice === "stale") await page.evaluate(() => {
    (window as any).__debugScene.traverse(({userData:s}:any) => { if(s.monumentId) s.strongholdRole=undefined; });
  });
  if(choice==="redirect") await routes.last().click();
  const button = choices.getByRole("button",{name:choice==="Pass"?"Reject":"Accept",exact:true});
  await button.click({timeout:4000});
  expect((await state()).lastTurn).toBe(4);
  const invited = async () => (await state()).events.filter((e:any)=>e.id==="invited");
  if (choice === "Pass" || choice === "stale") {
    expect(await invited()).toHaveLength(0);
    await expect(choices).toBeHidden();
    expect(errors).toEqual([]);
    return;
  }
  expect(await invited()).toHaveLength(1);
  const target = (await invited())[0].target;
  // Both offers may be defensive. Exercise a change of flags before arrival.
  const owner = choice === "Hold" ? "player" : "ruby";
  await page.evaluate(({target,owner})=>{
    (window as any).__debugScene.traverse(({userData:s}:any)=>{
      if(s.monumentId===target) Object.assign(s,{owner,troops:2,roster:["pikeman","pikeman"]});
      // Hold the fixture steady through Ruby’s move. Otherwise she can recapture before delivery.
      if(s.monumentId && s.owner==="ruby") s.frozenFor="ruby";
    });
  },{target,owner});
  await advance(page);
  console.log("ARRIVAL",await invited());
  expect(await invited()).toMatchObject([{status:"delivered",resolvedTurn:5,target,owner,amount:3}]);
  expect((await state()).sites.find((s:any)=>s.id===target)).toMatchObject({owner,troops:5});
  expect(errors).toEqual([]);
});
