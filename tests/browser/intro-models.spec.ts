import { expect, test } from "@playwright/test";

for (const skip of [false,true]) {
  test("court loading follows "+(skip?"Skip":"Let's Go"), async ({page}) => {
    let requests=0;
    let release!:()=>void;
    const hold=new Promise<void>(resolve=>{release=resolve;});
    await page.route("**/*.gguf",async route=>{
      requests++;
      await hold;
      await route.abort();
    });
    await page.goto(process.env.SKIRMISH_INTRO_URL || "/");
    await expect(page.getByRole("button",{name:"Skip opening"})).toBeVisible();
    await expect(page.locator(".skirmish-entry")).toHaveAttribute("data-phase","opening");
    if (!skip) await page.locator(".ruby-opening audio").dispatchEvent("ended");
    const go=page.getByRole("button",{name:skip?"Skip opening":"Let's Go"});
    await expect(go).toBeVisible();
    expect(requests).toBe(0);
    await go.click();
    await expect.poll(()=>requests).toBe(1);
    const bar = page.getByRole("progressbar",{name:"Preparing the court"});
    await expect(page.getByLabel("Court loading screen")).toBeVisible();
    await expect(bar).toHaveAttribute("aria-valuenow","0");
    await expect(page.getByLabel("Your name")).toBeEditable();
    await expect(page.locator(".identity-setup .court-transfer")).toContainText("0%");
    await expect(bar).toBeVisible();
    release();
    await expect(bar).toHaveCount(0);
    await expect(page.getByLabel("Your name")).toBeVisible();
    await expect(page.locator("body")).not.toContainText(/Qwen|model data|local court|processed on server|dialogue offline/i);
    expect(requests).toBe(1);
  });
}
