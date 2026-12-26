import { test, expect } from "@playwright/test";

test("Rowan introduces real sites once and stays available on request", async ({page}) => {
  test.setTimeout(90000);
  page.setDefaultTimeout(4500);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.addInitScript(() => sessionStorage.setItem("skirmish.rowan.session.v1","1"));
  await page.goto("/#ruby");
  const coach = page.getByLabel("Rowan’s battle guide");
  await expect(coach).toContainText("Beat Ruby on points", {timeout:25000});
  await expect(page.locator(".ruby-battle-render-status")).toHaveCount(0, {timeout:25000});
  const home = await coach.getByRole("button", {name:/^Show Home /i}).innerText();
  await expect(coach.getByRole("button", {name: home})).toHaveAttribute("title", "Show on map without moving troops");
  expect((await coach.locator(".field-scroll").innerText()).trim().split(/\s+/).length).toBeLessThanOrEqual(35);
  await coach.getByText("Back to battle").click();
  await expect(page.locator(".ruby-lesson-site")).toHaveText(home.replace(/^Show /i, "") + " · Move Troops", {ignoreCase:true});
  await page.getByRole("button",{name:"Ask Rowan",exact:true}).click();
  await coach.getByText("Troops",{exact:true}).click();
  await coach.getByText("Which troops have an advantage?").click();
  await expect(coach).toContainText("Lancer");
  await coach.getByText("Help",{exact:true}).click();
  await coach.getByText("How do I defend a site?").click();
  await expect(coach.getByText(/A red path shows where Ruby/)).toBeVisible();
  await coach.getByText("Map",{exact:true}).click();
  await expect(coach.locator("[data-side=ruby]")).toHaveCount(0);
  await coach.getByText("Ruby’s sites").click();
  await expect(coach.locator("[data-side=ruby]").first()).toBeVisible();
  await expect(coach).not.toContainText("Move pikemen here");
  await coach.getByText("Your sites").click();
  await coach.locator("[data-side=player]").first().click();
  await expect(page.locator(".ruby-lesson-site")).toBeVisible();
  await page.getByRole("button",{name:"Ask Rowan",exact:true}).click();
  await coach.getByRole("button", {name:/^Show Home /i}).click();
  await expect(page.locator(".ruby-lesson-site")).toBeVisible();
  for (let turn=2;turn<=3;turn++) {
    await page.locator(".ruby-end-turn-early").click();
    await expect(page.locator(".ruby-end-turn-early")).toBeHidden();
    await expect(page.locator(".ruby-end-turn-early")).toBeVisible({timeout:15000});
    await expect(coach).toBeHidden();
    {
      await page.getByRole("button",{name:"Ask Rowan",exact:true}).click();
      await expect(coach).toContainText(`Your turn ${turn}`);
      await coach.getByText("Back to battle").click();
    }
  }
  await expect(coach).toBeHidden();
  expect(errors).toEqual([]);
});

test("capture summary clears Field Chat before the first resize callback", async ({ page }) => {
  test.setTimeout(65000);
  await page.addInitScript(() => sessionStorage.setItem("skirmish.rowan.session.v1","1"));
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/#ruby");
  await page.getByText("Back to battle",{exact:true}).click({timeout:25000});
  await expect(page.locator(".ruby-chat")).toBeVisible();
  const status = page.locator(".ruby-order-status");
  await status.waitFor({state:"attached",timeout:25000});
  const gap = await status.evaluate(el => {
    const chat = document.querySelector<HTMLElement>(".ruby-chat")!;
    chat.classList.remove("closed");
    chat.style.width = "330px";
    chat.style.height = "200px";
    el.style.setProperty("--chat-inset","220px");
    el.textContent = "Captured Outpost M · Watchtower · You lost 0 · Cinder lost 1 · 2 at M after this attack";
    return chat.getBoundingClientRect().left - el.getBoundingClientRect().right;
  });
  expect(gap).toBeGreaterThanOrEqual(8);
});
