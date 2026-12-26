// Exercise legacy command handling through the dev-only test fixture.
test.beforeEach(async ({page})=>{await page.addInitScript(()=>Reflect.set(window,"__testCourtCommands",true));});
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { readMatchTrajectoryFile } from "../../server/match-trajectory";

function waitForPlayer() {
  const send = Worker.prototype.postMessage;
  Worker.prototype.postMessage = function(message, options) {
    if (message?.state?.mode !== "turn") return send.call(this, message, Array.isArray(options) ? {transfer: options} : options);
    const data = {id: message.id, body: {action:"wait", reply:"Your move."}};
    queueMicrotask(() => this.dispatchEvent(new MessageEvent("message", {data})));
  };
}

test("a fresh playtester can reach Ruby with Enter and export the replay on demand", async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 960, height: 540 });
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.addInitScript(waitForPlayer);
  const downloads: string[] = [];
  page.on("download", download => downloads.push(download.suggestedFilename()));

  await page.goto("/?t=playtest");
  const identity = page.getByRole("dialog", { name: "Welcome to Soverin" });
  await expect(identity).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("region", { name: "Battle loading screen" })).toHaveCount(0);
  await expect(page.getByLabel("Interactive kingdom map")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Map Builder" })).toBeHidden();
  await identity.getByLabel("Your name").fill("Playtester");
  await identity.getByLabel("Kingdom name").press("Enter");
  await expect(identity.getByRole("alert")).toHaveText("Name your kingdom (at least 2 letters).");
  await identity.getByLabel("Kingdom name").fill("Test Vale");
  await identity.getByLabel("Kingdom name").press("Enter");

  const map = page.getByRole("region", { name: "Empress Ruby battle map" });
  await expect(map).toBeVisible({ timeout: 20_000 });
  await expect(identity).toHaveCount(0);
  await expect(page.getByLabel("Interactive kingdom map")).toHaveCount(0);
  await expect(page.locator(".battle-iris")).toHaveCount(0);
  await page.getByRole("button", { name: "SKIP PRACTICE" }).click({ timeout: 30_000 });
  await page.getByRole("button", { name: "Skip tour" }).click();
  await page.getByRole("button", { name: "PLAY RUBY" }).click();
  await page.getByRole("button",{name:"Stop tips"}).click();
  await expect(page.locator(".practice-guide")).toHaveCount(0);
  await expect(page.locator(".ruby-guide")).toHaveCount(0);
  await expect(map.getByText("HIGHEST SCORE WINS")).toBeVisible();
  const scoring = map.getByText(/Strongholds 2 pts/);
  await expect(scoring).toBeInViewport({ ratio: 0.999999 });
  const endTurn = map.getByRole("button", { name: "End turn" });
  await expect(endTurn).toHaveAccessibleDescription(/Spend 1 turn.*Ruby plays next/);
  const turnCounter = map.locator(".ruby-turn-limit");
  await page.setViewportSize({ width: 667, height: 375 });
  await expect(scoring).toBeInViewport({ ratio: 0.999999 });
  await expect(endTurn).toBeInViewport({ ratio: 1 });
  await expect(turnCounter).toBeInViewport({ ratio: 1 });
  const turnsBefore = Number((await turnCounter.innerText()).split("/")[0]);
  await endTurn.click();
  await expect.poll(async () => Number((await turnCounter.innerText()).split("/")[0]), {
    timeout: 15_000,
  }).toBeLessThan(turnsBefore);

  await expect(endTurn).toBeVisible({ timeout: 15_000 });
  await page.evaluate(() => (window as any).__debugExpireMatch());
  await expect(map.getByText("Take the lead to win")).toBeVisible();
  await expect(turnCounter).toHaveText("Overtime 3/3");
  await expect(endTurn).toHaveAccessibleDescription(/Spend 1 overtime turn/);
  await endTurn.click();
  await expect(turnCounter).toHaveText("Overtime 1/3", { timeout: 15_000 });
  await endTurn.click();
  const survey = page.getByRole("button", { name: "Finish later" });
  const result = page.getByRole("dialog", { name: "Draw" });
  await expect(result).toBeVisible();
  await expect(result.getByRole("button", { name: "Rematch" })).toHaveCount(0);
  await expect(result).toContainText("Neither side took the lead in overtime.");
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(survey).toHaveCount(0);
  const savedMatches = () => page.evaluate(() =>
    JSON.parse(sessionStorage.getItem("skirmish-playtest-bag-v1")!).matches
  );
  const recapMatches = await savedMatches();
  expect(recapMatches).toMatchObject([{ result: "draw", matchId: expect.any(String) }]);
  expect(downloads).toEqual([]);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    result.getByRole("button", { name: "Download replay" }).click(),
  ]);
  const path = await download.path();
  expect(path).toBeTruthy();
  const replay = readMatchTrajectoryFile(JSON.parse(await readFile(path!, "utf8")));
  expect(replay).toMatchObject({ version: 1, result: "draw" });
  expect(replay?.opening.length).toBeGreaterThan(0);
  expect(replay?.closing?.length).toBeGreaterThan(0);
  expect(downloads).toEqual([download.suggestedFilename()]);
  await result.getByRole("button", { name: "Return to kingdom" }).click();
  await expect(result).toHaveCount(0);
  const feedback = page.getByRole("dialog", { name: "Playtest feedback" });
  for (const group of await feedback.getByRole("radiogroup").all()) {
    await group.getByRole("button").first().click();
  }
  const send = feedback.getByRole("button", { name: "Submit feedback" });
  if (await send.isVisible()) {
    await page.route("**/rest/v1/playtest_feedback", route => route.abort());
    await send.click();
    await expect(feedback.getByRole("alert")).toContainText("download a copy");
  }
  expect(downloads).toHaveLength(1);
  const [feedbackDownload] = await Promise.all([
    page.waitForEvent("download"),
    feedback.getByRole("button", { name: "Download feedback and session" }).click(),
  ]);
  const session = JSON.parse(await readFile(await feedbackDownload.path(), "utf8"));
  expect(session.feedback).toMatchObject({
    testerId: session.testerId,
    matchId: recapMatches[0].matchId,
    synced: false,
    answers: { howMuchPlayed: "Completed a full battle" },
  });
  expect(session.matches).toEqual(recapMatches);
  expect(session.sessionEvents.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Back to kingdom" }).click();
  await expect(survey).toHaveCount(0);
  expect(await savedMatches()).toEqual(recapMatches);
});

test("the regular kingdom keeps the opponent picker and potion choice", async ({ page }) => {
  test.setTimeout(45_000);
  await page.addInitScript(() => {
    new MutationObserver(() => {
      if (document.querySelector(".kh-map")) document.documentElement.dataset.villageMounted = "yes";
    }).observe(document, {childList:true,subtree:true});
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Skip opening" }).click();
  await expect(page.locator(".skirmish-entry-curtain")).toHaveCount(0);
  const identity = page.getByRole("dialog", { name: "Welcome to Soverin" });
  await expect(identity).toBeVisible({ timeout: 20_000 });
  await identity.getByLabel("Your name").fill("Playtester");
  await identity.getByLabel("Kingdom name").fill("Test Vale");
  await expect(identity.getByLabel("Your name")).toHaveValue("Playtester");
  await expect(identity.getByLabel("Kingdom name")).toHaveValue("Test Vale");
  await identity.getByLabel("Kingdom name").press("Enter");
  await expect(page.getByRole("button", { name: "SKIP PRACTICE" })).toBeVisible({timeout:20000});
  await expect(page.locator("html")).not.toHaveAttribute("data-village-mounted","yes");
  const practice = page.getByRole("dialog", { name: "Practice", exact: true });
  for (const text of ["Rowan, your scout", "holding every site", "You’re Blue", "your 25th turn"]) {
    await expect(practice).toContainText(text);
  }
  await page.getByRole("button", { name: "SKIP PRACTICE" }).click({ timeout: 20_000 });
  await page.getByRole("button", { name: "Skip tour" }).click();
  await expect(page.getByRole("button", { name: "Battle!" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Skip opening" }).click();
  await expect(page.getByRole("button", { name: "Battle!" })).toBeVisible();
  await expect(practice).toHaveCount(0);
  await page.getByRole("button", { name: "Battle!" }).click();
  await expect(page.locator(".battle-opponent.locked")).toHaveCount(3);
  await expect(page.locator(".battle-opponent.locked").first()).toContainText("Face Ruby first");
  for (const ruler of ["Empress Ruby", "Queen Marigold", "Duke Bramble", "Lord Cinder"]) {
    const about = page.getByRole("button", { name: "About " + ruler });
    await about.click();
    const story = page.getByRole("dialog", {name: ruler});
    await expect(story).toContainText("Rowan’s advice");
    await story.getByText("Back to opponents").click();
    await expect(about).toBeFocused();
  }
  await page.locator(".battle-opponent.ruby").click();
  const warning = page.getByRole("dialog", { name: "No potions warning" });
  await expect(warning).toContainText("Fire removes up to 2 defenders before you attack. Hold the Shrine to refill your potions.");
  await expect(warning.getByRole("button", { name: "Play Anyway" })).toBeVisible();
  await expect(warning.getByRole("button", { name: "Buy Potions" })).toBeVisible();
});

test("a saved banner and a single potion purchase survive reload together", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({width:960,height:540});
  const click = (name: string) => page.getByRole("button", {name, exact:true}).click({timeout:12000});
  await page.goto("/");
  await click("Skip opening");
  await expect(page.locator(".skirmish-entry-curtain")).toHaveCount(0);
  await page.getByLabel("Your name").fill("Tester");
  await page.getByLabel("Kingdom name").fill("Stone Vale");
  await page.getByLabel("Kingdom name").press("Enter");
  await click("SKIP PRACTICE");
  await page.getByLabel("Builder monument menu").locator("[draggable=true]").first()
    .dragTo(page.locator(".clash-village-map canvas").first(),{targetPosition:{x:320,y:285}});
  await click("SAVE");
  await click("Skip tour");
  const gems = page.locator(".kh-currency.gems b");
  const balance = Number(await gems.innerText());
  await click("UPGRADES");
  const potion = page.locator("article").filter({hasText:"HEALING POTION"});
  await potion.getByRole("button",{name:"BUY",exact:true}).click();
  await expect(gems).toHaveText(String(balance - 120));
  await page.reload();
  const skip = page.getByRole("button",{name:"Skip opening"});
  const upgrades = page.getByRole("button",{name:"UPGRADES"});
  await skip.or(upgrades).first().waitFor({timeout:15000});
  if (await skip.isVisible()) await skip.click();
  await upgrades.click();
  await expect(gems).toHaveText(String(balance - 120));
  await expect(potion.getByRole("button",{name:"BOUGHT"})).toBeDisabled();
  expect(await page.evaluate(()=>localStorage.getItem("skirmish.builder-map.v1"))).toContain("bannerpost");
  await page.locator(".home-panel-close").click();
  await page.getByRole("button",{name:"Battle!"}).click();
  await page.getByRole("button",{name:/^Empress Ruby/}).click();
  await expect(page.locator(".ruby-battle-canvas canvas").first()).toHaveAttribute("aria-label", /bannerpost/, {timeout:15000});
});

test("blocked browser storage still lets a new player start practice", async ({page}) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    for (const key of ["sessionStorage", "localStorage"]) {
      Object.defineProperty(window, key, { get() { throw new DOMException("Denied", "SecurityError"); } });
    }
  });
  await page.goto("/?t=playtest");
  await page.getByLabel("Your name").fill("Tester");
  await page.getByLabel("Kingdom name").fill("Stone Vale");
  await page.getByLabel("Kingdom name").press("Enter");
  await expect(page.locator(".ruby-lesson-site")).toHaveText("Your castle",{timeout:20000});
  expect(errors).toEqual([]);
});

test("typed attacks show the forecast and cancel without spending a turn", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({width:960, height:540});
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.addInitScript(waitForPlayer);
  await page.goto("/?t=playtest");
  await page.getByLabel("Your name").fill("Tester");
  await page.getByLabel("Kingdom name").fill("Stone Vale");
  await page.getByLabel("Kingdom name").press("Enter");
  for (const name of ["SKIP PRACTICE", "Skip tour", "PLAY RUBY", "Stop tips"]) {
    await page.getByRole("button", {name}).click();
  }
  await page.locator(".ruby-chat-title[aria-expanded=false]").click();
  await page.getByLabel("Battle correspondence").getByRole("button", { name: "Field chat" }).click();
  const chat = page.getByRole("textbox", { name: /Message Empress/ });
  const send = async (text: string) => {
    await chat.fill(text);
    await chat.press("Enter");
  };
  const log = page.locator(".ruby-chat-log");
  const turns = page.locator(".ruby-turn-limit");
  for (const question of ["What can I do in chat?", "What is field chat for?"]) {
    await send(question);
    await expect(log.locator(":scope > *").last()).toContainText("You can negotiate a truce");
    await expect(turns).toHaveText(/^25\//);
  }
  await send("What does the Forge do?");
  await expect(log).toContainText("The Forge adds one hit to each marching attack.");
  await send("What are my castle upgrades?");
  await expect(log).toContainText("After your third order, each castle gets two automatic upgrades.");
  await send("Why does the bridge matter?");
  await expect(log).toContainText("are worth two points each.");
  await send("Spare the south bridge for four turns");
  await expect(log).toContainText("Ask for a truce");
  await expect(turns).toHaveText(/^25\//);
  await send("Why do you still have potions?");
  await expect(log).toContainText("It restores one spent potion every other turn");
  await send("How do I use my fire potion?");
  await expect(log).toContainText("Remove up to 2 defenders from an enemy site.");
  await expect(log).toContainText("You don’t have one ready.");
  await send("How do I recharge Fire?");
  await expect(log).toContainText(/Shrine at .+last used potion back/);
  await send("Which of my sites are you threatening?");
  await expect(log).toContainText(/could take|can’t take a blue site/);
  await send("move 99 from Castle to B");
  const smaller = page.getByRole("dialog", {name:"Confirm troop order"});
  await expect(smaller).toContainText("Send 6 instead?");
  await smaller.locator("[data-cancel]").click();
  await expect(turns).toHaveText(/^25\//);
  await page.getByRole("button", {name:"Suggest move"}).click();
  await expect(smaller).toContainText("Rowan’s opening move");
  await expect.poll(() => page.evaluate(() => {
    const scene = (window as any).__debugScene;
    return scene.getObjectsByProperty("name", "site-ground-rim")
      .map((rim: any) => rim.material.depthTest && rim.material.color.getHexString());
  })).toEqual(["8edfff", "72ffad"]);
  await expect(smaller).toContainText("will be empty");
  await smaller.locator("[data-cancel]").click();
  await expect(turns).toHaveText(/^25\//);
  await send("move 6 from Castle to B");
  await expect(turns).toHaveText(/^24\//, {timeout:15000});
  await expect(page.locator(".ruby-end-turn-early")).toBeVisible({timeout:16000});
  await send("Where can I attack?");
  await expect(log).toContainText(/Send 5 troops from Outpost B.*You gain 2 points. You lose no troops/);
  await page.getByRole("button", {name:"Suggest move"}).click();
  await expect(smaller.locator("[data-outcome]")).toContainText(/You lead 18–14|You tie 16–16|You lead 17–15/);
  await expect(smaller.getByRole("button", {name:"Compare"})).toHaveCount(0);
  await smaller.locator("[data-cancel]").click();
  await expect(turns).toHaveText(/^24\//);
  await send("move 6 from B to M");
  const preview = page.getByRole("dialog", {name:"Confirm troop order"});
  await expect(preview).toContainText(/You take|Ruby keeps/);
  await expect(preview.locator("[data-count]")).toHaveText("6");
  await preview.locator("[data-cancel]").click();
  await expect(preview).toBeHidden();
  await expect(turns).toHaveText(/^24\//);
  await page.getByRole("button", {name:"Suggest move"}).click();
  await smaller.locator("[data-confirm]").click();
  await expect(turns).toHaveText(/^23\//, {timeout:15000});
  await expect(page.locator(".ruby-end-turn-early")).toBeVisible({timeout:16000});
  const center = () => page.evaluate(() => (window as any).__debugGetHexScreenPos(0, 0));
  await page.evaluate(() => (window as any).__debugPanTo(-14, -8, .91));
  await page.waitForTimeout(300);
  const before = await center();
  await page.getByRole("button", {name:"Suggest move"}).click();
  const first = await smaller.locator("[data-target]").textContent();
  await expect(smaller.getByRole("button", {name:/^Compare/})).toHaveText(/^Compare with [^·]+$/);
  await smaller.getByRole("button", {name:"Compare"}).click({timeout:4000});
  await expect(smaller.locator("[data-target]")).not.toHaveText(first!);
  await expect(smaller).toContainText("You take");
  await smaller.locator("[data-cancel]").click();
  await expect.poll(async () => {
    const after = await center();
    return Math.hypot(after.x - before.x, after.y - before.y);
  }).toBeLessThan(3);
  await expect(turns).toHaveText(/^23\//);
});


test("a truce proposal gives the player a decision and releases their turn", async ({page}) => {
  test.setTimeout(60000);
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/?t=playtest");
  await page.getByLabel("Your name").fill("Tester");
  await page.getByLabel("Kingdom name").fill("Stone Vale");
  await page.getByLabel("Kingdom name").press("Enter");
  for (const name of ["SKIP PRACTICE", "Skip tour", "PLAY RUBY", "Stop tips"]) {
    await page.getByRole("button", {name, exact:true}).click();
  }
  const court = page.getByLabel("Battle correspondence");
  await court.getByRole("button", {name: "Diplomacy", exact: true}).click();
  await court.getByRole("button", {name: "Propose a truce"}).click();
  await court.getByLabel("Length").selectOption("2");
  await court.getByRole("button", {name: "Send terms"}).click();
  await expect(page.getByLabel("Proposed deal terms")).toContainText("for 2 rounds");
  await page.getByRole("button",{name:"ACCEPT TRUCE"}).click();
  await expect(page.getByRole("button",{name:"End turn"})).toBeEnabled();
  await expect(page.locator(".ruby-top-right .ruby-truce-status")).toContainText("TRUCE ACTIVE");
});

test("protection follows Ruby’s announced opening attack", async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({width:960, height:540});
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1", "1"));
  await page.goto("/?t=playtest");
  await page.getByLabel("Your name").fill("Tester");
  await page.getByLabel("Kingdom name").fill("Stone Vale");
  await page.getByLabel("Kingdom name").press("Enter");
  for (const name of ["SKIP PRACTICE", "Skip tour", "PLAY RUBY", "Stop tips"]) {
    await page.getByRole("button", {name}).click();
  }
  const court = page.getByLabel("Battle correspondence");
  await court.getByRole("button", {name:"Diplomacy", exact:true}).click();
  await court.getByRole("button", {name:"Field chat"}).click();
  await court.getByRole("textbox", {name:/Message Empress/}).fill("move 6 from Castle to B");
  await court.getByRole("button", {name:"Send message"}).click();
  const turns = page.locator(".ruby-turn-limit");
  await expect(turns).toHaveText(/^24\//, {timeout:15000});
  await expect(page.locator(".ruby-end-turn-early")).toBeVisible({timeout:16000});
  const protection = court.getByRole("button", {name:"Protect Outpost A", exact:true});
  if (await protection.getAttribute("aria-expanded") === "true") await protection.click();
  await protection.click();
  await expect(court).toContainText("Offer 2 pikemen from Outpost B.");
  await expect(court).toContainText("Outpost A is safe from their attacks for one turn.");
});
