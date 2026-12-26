// Exercise legacy command handling through the dev-only test fixture.
test.beforeEach(async ({page})=>{await page.addInitScript(()=>Reflect.set(window,"__testCourtCommands",true));});
import { test, expect } from "@playwright/test";

test("fresh practice through local diplomacy and Blue's first turn", async ({page}, info) => {
  test.setTimeout(130000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => { if (r.url().includes("/api/queen")) errors.push(r.url()); });
  const click = (name:string) => page.getByRole("button",{name,exact:true}).click({timeout:20000});
  await page.setViewportSize({width:960,height:540});
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message, options) {
      if (message?.state?.message === "How do I win?") {
        if (!document.documentElement.dataset.crashed) {
          document.documentElement.dataset.crashed = "true";
          this.dispatchEvent(new Event("error"));
          return;
        }
        document.addEventListener("release-chat", () => send.call(this, message, Array.isArray(options) ? {transfer: options} : options), {once:true});
        document.documentElement.dataset.held = "true";
        return;
      }
      if (message?.state?.mode === "turn") {
        const { deals, turn, spiteTarget } = message.state.diplomacy;
        const field = document.documentElement.dataset;
        // Exercise the basic planner's opening demand, then the full planner's
        // response to refusal. Full search may prefer immediate capture.
        if (!field.protection) {
          message.state.liveContext.tacticalSearch = false;
          // Fix the demand preconditions for this worker test despite variable opening garrisons.
          message.state.cognition = {...message.state.cognition, aggression:0.95, confidence:0.9, perceivedPlayerTreachery:0};
          for(const site of message.state.monuments) if(site.owner==="ruby"&&site.kind==="castle") site.troops=18;
        }
        if (field.counterTarget && message.state.monuments.some((site: {name:string, owner:string}) =>
          site.name === field.counterTarget && site.owner === "ruby")) {
          field.counterResolved = spiteTarget ? "repeated" : "once";
        }
        if (spiteTarget) this.addEventListener("message", ({data}) => {
          if (data.body?.action === "move_troops" && data.body.diplomacy && !data.body.diplomacy.spiteTarget)
            field.counterTarget = data.body.to;
        }, {once:true});
        const protection = deals.find((deal: {status: string, clauses: {kind:string}[]}) => deal.status === "active" && deal.clauses.some(c => c.kind === "spare"));
        document.documentElement.dataset.protection = String(protection ? protection.expiry.endsAfterTurn - turn + 1 : 0);
      }
      return send.call(this, message, Array.isArray(options) ? {transfer: options} : options);
    };
  });
  await page.goto("/?t=playtest");
  await page.getByLabel("Your name").fill("Tester");
  await page.getByLabel("Kingdom name").fill("Stone Vale");
  await page.getByLabel("Kingdom name").press("Enter");
  const portrait = async (selector: string) => {
    const art = page.locator(selector);
    await expect(art).toBeVisible();
    await expect(art).toHaveAttribute("src", /rowan[^/]*\.webp/);
    await art.evaluate((image: HTMLImageElement) => image.decode());
    return art.getAttribute("src");
  };
  for (const text of ["This is your castle", "This is your home", "This is your outpost"]) {
    await expect(page.locator(".practice-guide")).toContainText(text, {timeout:30000});
    await expect(page.locator(".ruby-practice-spotlight")).toBeVisible();
    await click("NEXT");
  }
  const scout = await portrait(".practice-rowan-portrait");
  const site = page.locator(".ruby-lesson-site");
  await expect(site.filter({hasText:/Home [A-Z]/})).toBeVisible({timeout:30000});
  const rim = page.locator(".ruby-practice-spotlight mask polygon");
  await expect(rim).toHaveAttribute("points", /^(\S+ ){5}\S+$/);
  const homeOutline = await rim.getAttribute("points");
  await site.filter({hasText:"Home"}).click();
  await expect(site.filter({hasText:/Outpost [A-Z]/})).toBeVisible();
  await expect(rim).not.toHaveAttribute("points", homeOutline!);
  await site.filter({hasText:"Outpost"}).click();
  const confirm = page.getByRole("dialog",{name:"Confirm troop order"});
  await expect(confirm).toBeInViewport({ratio:1});
  await confirm.getByText("MOVE HERE").click();
  await click("NEXT");
  await site.filter({hasText:"Smart Attack"}).click();
  await expect(confirm).toBeInViewport({ratio:1});
  await confirm.getByText("ATTACK",{exact:true}).click();
  await expect(page.locator(".ruby-battle-canvas")).toHaveAttribute("data-lesson","chat");
  const court = page.getByLabel("Battle correspondence");
  const chat = court.getByRole("textbox", {name:/Message Empress/});
  await click("Offer troops for protection");
  await click("Send terms");
  await click("ACCEPT TERMS");
  await click("NEXT");
  await expect(page.locator(".practice-guide")).toContainText("Write a letter");
  await click("NEXT");
  await expect(page.locator(".practice-guide")).toContainText("These are potions.");
  await click("NEXT");
  await expect(page.locator(".practice-guide")).toContainText("supply cart");
  await click("NEXT");
  await page.locator('.practice-guide').getByRole("button",{name:"Engineers"}).click();
  await expect(page.locator('.practice-guide')).toContainText("Break through guards");
  await click("NEXT");
  await expect(page.locator(".practice-guide")).toContainText("These are gems.");
  await click("BUY HEALING · 120");
  await click("NEXT");
  await expect(page.locator(".ruby-battle-canvas")).toHaveAttribute("data-lesson","done");
  await click("OPEN MAP BUILDER");
  const menu = page.getByLabel("Builder monument menu");
  await expect(menu).toBeVisible();
  // Check the first rendered stage. Waiting for "ready" alone would miss the bare hex animation.
  const village = page.locator(".clash-village-map[data-arrival]");
  await village.waitFor({state:"visible"});
  expect(await village.getAttribute("data-arrival")).toBe("ready");
  const canvas = page.locator(".clash-village-map canvas").first();
  await menu.locator("[draggable=true]").first().dragTo(canvas,{targetPosition:{x:320,y:285}});
  await menu.getByText("FOUNTAIN",{exact:true}).click();
  await click("BUY");
  await menu.locator("[data-landmark=fountain]").dragTo(canvas,{targetPosition:{x:320,y:285}});
  await menu.getByText("MILL",{exact:true}).click();
  await click("BUY");
  await click("SAVE");
  const layout = await page.evaluate(()=>JSON.parse(localStorage.getItem("skirmish.builder-map.v1")!));
  expect(layout.filter((item:any) => item.active).map((item:any) => item.type)).toEqual(["windmill"]);
  const flag = layout.find((item:any)=>item.type==="bannerpost");
  const fountain = layout.find((item:any)=>item.type==="fountain");
  expect(Math.hypot(flag.x-fountain.x,flag.z-fountain.z)).toBeGreaterThanOrEqual(2.5);
  expect(await page.evaluate(()=>localStorage.getItem("skirmish.builder-map.v1"))).toContain("bannerpost");
  const play = page.getByRole("button",{name:"PLAY RUBY"});
  const tour = page.getByLabel("Kingdom tutorial");
  const spotlight = async (selector: string) => {
    // Let the dock settle after the shop closes. Keep the subpixel tolerance.
    await expect(async () => {
      const ring = await tour.locator(".kh-spotlight").boundingBox()
      const control = await page.locator(selector).boundingBox()
      expect(ring && control).toBeTruthy()
      expect(Math.abs(ring!.x + 4 - control!.x)).toBeLessThan(1)
      expect(Math.abs(ring!.y + 4 - control!.y)).toBeLessThan(1)
      expect(Math.abs(ring!.width - 8 - control!.width)).toBeLessThan(1)
    }).toPass({timeout:1500})
  }
  await expect(tour).toContainText("These are gems.");
  await expect(tour).toContainText("200 gems");
  await spotlight(".kh-currency.gems")
  await expect(play).toBeDisabled();
  await page.screenshot({path:info.outputPath("tour.png")});
  expect(await portrait(".kh-coach img")).toBe(scout)
  await page.getByRole("button",{name:/Spend gems.*200 available/}).click();
  await page.getByText("How do I earn gems?",{exact:true}).click();
  await expect(page.locator("details.home-shop-earn")).toContainText("150 gems");
  await page.locator(".home-panel-close").click();
  await expect(page.locator(".kh-player")).toContainText("0 wins");
  await expect(tour).toContainText("standing")
  await spotlight('.kh-dock-item[aria-label="RECORD"]')
  await click("RECORD");
  await expect(page.getByLabel("Battle record",{exact:true})).toContainText("No battles yet");
  await click("Close record");
  await expect(tour).toContainText("Home C");
  await spotlight(".kh-battle")
  await play.click();
  await expect(tour).toHaveCount(0);
  await click("Ask Rowan");
  expect(await portrait(".field-portrait")).toBe(scout);
  await expect(page.locator(".ruby-battle-canvas canvas").first()).toHaveAttribute("aria-label", /bannerpost/);
  await expect(page.locator(".ruby-battle-render-status")).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__debugGetBuildings().find((b:any)=>b.id === "P-C")?.troops)).toBe(3);
  await click("Close guide");
  await expect(page.getByRole("button", {name: /^(Unmute|Mute) sound effects$/})).toHaveCount(1);
  await click("How to play");
  expect(await portrait(".manual-rowan")).toBe(scout);
  await click("Got it");
  const counter = page.locator(".ruby-turn-limit");
  const endTurn = page.getByRole("button", {name:/^End turn$/i});
  await expect(counter).toHaveText("25/25 turns left");
  const openLetter = async () => {
    const closed = court.locator(".ruby-chat-title[aria-expanded=false]");
    if (await closed.isVisible()) await closed.click();
    const back = court.getByRole("button", {name:"‹ Diplomacy"});
    if (await back.isVisible() && !await chat.isVisible()) await back.click();
    const write = court.getByRole("button", {name:"Field chat"});
    if (await write.isVisible()) await write.click();
    await expect(chat).toBeVisible();
  };
  await openLetter();
  await chat.fill("How do I win?");
  await chat.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("data-held","true");
  await expect(endTurn).toBeDisabled({timeout:1500});
  await expect(page.getByRole("button",{name:"Send message"})).toBeDisabled();
  await page.evaluate(() => document.dispatchEvent(new Event("release-chat")));
  await expect(page.locator(".ruby-chat-log")).toContainText("Finish with more points",{timeout:7000});
  await expect(counter).toHaveText("25/25 turns left");
  // The worker has loaded. Negotiation and the next decision must survive a disconnect.
  await page.context().setOffline(true);
  for (const [question, answer] of [
    ["ngl that was a good move", "Which part gave me away?"],
    ["u scared of me?", "which march is the decoy"],
    ["nah seriously, are you scared?", "A decoy only has to fool me once."],
    ["are you bluffing?", "would you still leave that flank open?"],
    ["you're dodging the question", "Watch which flank I guard."],
  ]) {
    await chat.fill(question);
    await chat.press("Enter");
    await expect(page.locator(".ruby-chat-log")).toContainText(answer);
    await expect(counter).toHaveText("25/25 turns left");
  }
  await chat.fill("Why do you defend the bridge?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText("The bridge blocks one hit per attack.");
  await chat.fill("Why did you defend M instead of L?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText("Outpost M is worth");
  await chat.fill("Can you attack M?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText(/(?:already hold|can’t take|could take) Outpost M/);
  await chat.fill("How do I catch up?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText(/You’d lead by|We’d be tied|I’d still lead by|You can’t capture a site yet/);
  await expect(counter).toHaveText("25/25 turns left");
  await chat.fill("Why should I spare Outpost T if you threaten Outpost A?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText("Sparing Outpost T alone won’t protect Outpost A.");
  await expect(counter).toHaveText("25/25 turns left");
  await chat.fill("Does Fire break a truce?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText("Fire and Freeze are blocked.");
  await expect(page.getByRole("button",{name:"ACCEPT TERMS"})).toBeHidden();
  await chat.fill("What does protect cost?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText(/protect/i);
  await expect(page.getByRole("button",{name:"ACCEPT TERMS"})).toBeHidden();
  for (const [question, answer] of [
    ["what would protection for Outpost A cost for three turns?", "Outpost A costs 5 pikemen"],
    ["what's in it for you?", "I get 5 pikemen now"],
    ["nah i can only spare two guys", "I’d take 2 for one turn."],
    ["would you take six instead?", "Keep the extra."],
  ]) {
    await chat.fill(question);
    await chat.press("Enter");
    await expect(page.locator(".ruby-chat-log")).toContainText(answer);
    await expect(page.getByRole("button",{name:"ACCEPT TERMS"})).toBeHidden();
    await expect(counter).toHaveText("25/25 turns left");
  }
  await chat.fill("I offer 2 troops from my Castle if you spare Outpost A for 3 turns");
  await chat.press("Enter");
  const accept = page.getByRole("button",{name:"ACCEPT TERMS"});
  await expect(accept).toBeVisible({timeout:7000});
  const terms = page.getByLabel("Pending offers").getByRole("button").first();
  const paper = page.getByLabel("Proposed deal terms");
  await expect(paper).toContainText(/5 pikemen once from Your Castle.*outpost A is safe.*3 turns/i);
  await page.getByRole("button",{name:"Close terms"}).click();
  await expect(page.locator(".ruby-turn-indicator")).toHaveText("READ THE TERMS");
  await expect(endTurn).toBeHidden();
  await expect(counter).toHaveText("25/25 turns left");
  await terms.click({timeout:5000});
  await accept.click({timeout:7000});
  await expect(paper).toBeHidden();
  await openLetter();
  await expect(page.locator(".ruby-chat-log")).toContainText(/Deal accepted/i);
  await expect(page.locator(".ruby-chat-log")).toContainText(/will not attack A on my next 3 turns/i);
  await expect(counter).toHaveText("25/25 turns left");
  // This fixture exercises the turn worker. Expedition dispatches resolve before the worker.
  await page.evaluate(() => { (window as any).__campaign().expedition.choose=()=>undefined });
  await endTurn.click();
  await expect(counter).toHaveText("24/25 turns left",{timeout:15000});
  await expect(paper).toBeVisible({timeout:16000});
  await expect(endTurn).toBeHidden();
  await expect(page.locator("html")).toHaveAttribute("data-protection","3");
  const refuse = page.getByRole("button",{name:/^(REFUSE|KEEP FIGHTING)$/});
  await expect(paper).toContainText("PAY FOR PROTECTION");
  await refuse.click();
  await expect(paper).toBeHidden();
  await expect(endTurn).toBeEnabled();
  let refusals = 1;
  await openLetter();
  await chat.fill("Why do you want to protect Outpost A?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText("Your pikemen join my army.");
  await chat.fill("Why did you take Outpost A?");
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText("I have no record of that move at Outpost A");
  await chat.fill("Which sites are protected?",{timeout:5000});
  await chat.press("Enter");
  await expect(page.locator(".ruby-chat-log")).toContainText(/I must spare A for 2 more turns/i);
  await expect(counter).toHaveText("24/25 turns left");
  for (const remaining of [2, 1, 0]) {
    await expect(endTurn.or(terms).or(refuse).first()).toBeVisible({timeout:15000});
    if (await terms.isVisible()) await terms.click();
    if (await refuse.isVisible()) { await refuse.click(); refusals++; }
    await endTurn.click({timeout:6000});
    await expect(counter).toHaveText(`${21 + remaining}/25 turns left`,{timeout:15000});
    await expect(endTurn.or(terms).or(refuse).first()).toBeVisible({timeout:16000});
    await expect(page.locator("html")).toHaveAttribute("data-protection",String(remaining));
  }
  await openLetter();
  await expect(page.locator(".ruby-chat-log")).toContainText(/protection over.*your opponent can attack Outpost A again/i);
  await expect(page.locator(".ruby-chat-log")).not.toContainText(/\b[PR]-[A-Z]\b|__deal:|unavailable/);
  await expect(page.locator(".ruby-objective-title")).toBeHidden();
  await expect(page.locator(".ruby-score-row")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-counter-resolved","once",{timeout:1000});
  await page.locator(".ruby-surrender-offer").click();
  await page.getByRole("dialog",{name:"Confirm surrender"}).getByRole("button",{name:"SURRENDER",exact:true}).click();
  await expect(page.locator(".ruby-end-footer")).toContainText("-125 gems");
  const recorded = await page.evaluate(() => {
    const bag = JSON.parse(sessionStorage.getItem("skirmish-playtest-bag-v1")!);
    const match = bag.matches.at(-1);
    const events = match.commands.map((event: {name:string}) => event.name);
    return {runtime:match.opponentRuntime, turns:match.turnsPlayed, sealed:events.filter((name:string)=>name==="deal_sealed").length,
      refused:events.filter((name:string)=>name==="deal_refused").length};
  });
  expect(refusals).toBeGreaterThan(0);
  expect(recorded).toEqual({runtime:expect.objectContaining({turn:4,retried:1,recovered:1,failed:0}), turns:4, sealed:1, refused:refusals});
  expect(errors).toEqual([]);
});

test("a silent worker recovers on the main thread after a live move on a small screen", async ({ page }) => {
  test.setTimeout(90000);
  await page.setViewportSize({width:768,height:432});
  await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1","1"));
  await page.addInitScript(() => {
    const send = Worker.prototype.postMessage;
    Worker.prototype.postMessage = function (message, options) {
      if (message?.state?.mode === "turn") {
        const field = document.documentElement.dataset;
        field.stalled = String(Number(field.stalled ?? 0) + 1);
        return;
      }
      return send.call(this, message, Array.isArray(options) ? {transfer: options} : options);
    };
  });
  const shaderErrors: string[] = [];
  page.on("console", message => {
    if (/shader error|too many vertex attributes|INVALID_OPERATION/i.test(message.text())) shaderErrors.push(message.text());
  });
  await page.goto("/?t=playtest&renderer=webgl");
  await page.getByLabel("Your name").fill("Tester");
  await page.getByLabel("Kingdom name").fill("Stone Vale");
  await page.getByLabel("Kingdom name").press("Enter");
  for (const name of ["SKIP PRACTICE", "Skip tour", "PLAY RUBY", "Stop tips"])
    await page.getByRole("button",{name}).click();
  const court = page.getByLabel("Battle correspondence");
  const chatToggle = court.locator(".ruby-chat-title");
  await expect(chatToggle).toHaveAttribute("aria-expanded","false");
  const score = await page.locator(".ruby-top-stack header").boundingBox();
  const clock = await page.locator(".ruby-turn-limit").boundingBox();
  expect(score!.x + score!.width).toBeLessThan(clock!.x);
  // Fixed opening camera at 768x432. Select Castle, then Outpost E.
  await expect(page.locator("canvas[data-renderer=webgl2]").first()).toBeVisible();
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));

  const inputStart = Date.now();
  await page.mouse.click(302,270);
  await expect(page.getByText("MOVE TROOPS",{exact:true}).first()).toBeVisible();
  console.log("Click to selection, ms", Date.now()-inputStart);
  await page.mouse.click(186,255);
  const order = page.getByRole("dialog",{name:"Confirm troop order"});
  await expect(order).toBeInViewport({ratio:1});
  const initial=await page.evaluate(()=>{
    const {field,expedition}=(window as any).__campaign();
    // Force the worker path so the silent-worker fault is actually injected.
    expedition.choose=()=>undefined;
    return field.posts.find((p:any)=>p.name==="Outpost E").troops
  })
  await expect(order).toContainText((6-initial)+" open spaces");
  await order.getByRole("button",{name:"Site orders ›"}).click();
  await expect(order).toBeHidden();
  const siteOrders=page.locator(".field-ranks");
  await expect(siteOrders.locator(".rank-context")).toContainText("Outpost E");
  await siteOrders.getByLabel("Open orders").click();
  await siteOrders.getByRole("button",{name:"Guards",exact:true}).click();
  await expect(siteOrders.locator(".rank-preview")).toContainText("Outpost E");
  await page.getByLabel("Cancel field order").click();
  await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
  await page.mouse.click(302,270);
  await page.mouse.click(186,255);
  await expect(order).toBeVisible();
  const alternate=order.locator(".rank-alternatives button").first();
  await expect(alternate).toBeVisible();
  await page.screenshot({path:test.info().outputPath("alternatives.jpg")});
  await alternate.click();
  await expect(order).toBeHidden();
  await expect(page.locator(".rank-preview")).toContainText("Outpost E");
  await page.getByLabel("Cancel field order").click();
  await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
  await page.mouse.click(302,270);
  await page.mouse.click(186,255);
  await expect(order).toBeVisible();
  await order.locator('[data-adjust="1"]').click();
  await expect(order).toContainText("will have "+(initial+2)+" troops");
  await order.getByText("MOVE HERE").click();
  await expect(order).toBeHidden();
  await chatToggle.click();
  await expect(page.locator(".ruby-turn-limit")).toHaveText("24/25 turns left",{timeout:16000});
  await expect(page.locator(".ruby-end-turn-early")).toBeVisible({timeout:16000});
  await page.mouse.move(page.viewportSize()!.width / 2, 32);
  await expect(page.locator(".ruby-top-stack header")).toHaveAttribute("data-peek", "");
  await court.getByRole("button",{name:"Field chat"}).click();
  const log = court.locator(".ruby-chat-log");
  await expect(log).not.toContainText("Opponent unavailable");
  const chat = court.getByRole("textbox",{name:/Message Empress/});
  const sendLetter = court.getByRole("button",{name:"Send message"});
  await chat.fill("How am I playing?");
  await expect(sendLetter).toBeEnabled();
  await chat.press("Enter");
  await expect(chat).toHaveValue("");
  await expect(page.locator(".ruby-top-stack header")).not.toHaveAttribute("data-peek", "");
  await expect(log).toContainText(/last march was to reinforce (Outpost )?E/i);
  expect(shaderErrors).toEqual([]);
  await expect(page.locator("html")).toHaveAttribute("data-stalled","2");
  await expect(page.getByRole("button",{name:"End turn"})).toBeEnabled();
  await expect(page.locator(".ruby-turn-limit")).toHaveText("24/25 turns left");
  await chat.fill("Move 1 from my Castle to E");
  await chat.press("Enter");
  await expect(log).toContainText(/You’re moving 1 from (?:Your )?Castle to (Outpost )?E/i);
  await expect(page.locator(".ruby-turn-limit")).toHaveText("23/25 turns left");
  await chat.fill("How am I playing?");
  await expect(sendLetter).toBeDisabled();
  await expect(page.locator(".ruby-turn-limit")).toHaveText("23/25 turns left",{timeout:16000});
  await expect(page.locator(".ruby-end-turn-early")).toBeVisible({timeout:16000});
});
