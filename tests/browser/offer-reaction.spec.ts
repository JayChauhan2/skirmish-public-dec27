import { expect,test } from "@playwright/test";
import { openCourt } from "./openCourt";

for (const ruler of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"]) {
  test(ruler+" reacts without signing or spending a seal",async ({page})=>{
    test.setTimeout(120000);
    const {court,click,back}=await openCourt(page,ruler);
    await click("Propose a truce");
    await click("Send terms");
    const sheet=page.getByLabel("Proposed deal terms");
    await sheet.getByText("Ask about these terms").click({timeout:8000});
    const input=sheet.getByRole("textbox");
    const status=sheet.getByRole("status");
    const ask=async (text:string)=>{
      const start=Date.now();
      await input.fill(text);
      await input.press("Enter");
      await expect(input).toHaveValue("",{timeout:25000});
      console.log(ruler,text,await status.innerText(),Date.now()-start);
      await expect(page.getByRole("button",{name:"ACCEPT TRUCE"})).toBeVisible();
      await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
    };
    await ask("I will never surrender, retard");
    await expect(status).toContainText(/crown|throne|pause|truce/i);
    await expect(status).not.toContainText(/back foot|retard/i);
    await expect(status).not.toContainText("Neither of us");
    if (ruler==="Empress Ruby" || ruler==="Lord Cinder") await expect(page.getByLabel(ruler+" is furious")).toHaveCount(1);
    if(process.env.SKIRMISH_WRITER_MIRROR)
      expect(await page.evaluate(()=>performance.getEntriesByName("qwen-offer-reply").length)).toBe(1);
    const first=await status.innerText();
    await ask("you stupid idit");
    const second=(await status.innerText()).split("· ").pop()!;
    expect(second).not.toMatch(/negotiat|withdraw|reject/i);
    expect(first).not.toContain(second.split(" ").slice(0,5).join(" "));
    await ask("how long?");
    await expect(status).toContainText("1 round");
    await ask("I went too far. Sorry.");
    await expect(status).not.toContainText("Neither of us");
    await expect(status).not.toContainText(/is this a game|is it not clear/i);
    await expect(status).not.toContainText(/your (?:promise|pledge|oath|word)/i);
    await ask("you idiot, how much does this cost?");
    await expect(status).toContainText(/payment|pikem/i);
    await expect(status).not.toHaveText(/· (?:No payment|You risk|You pay)/);
    await ask("yes");
    await expect(status).toContainText("Nothing changed");
    await click("ACCEPT TRUCE");
    await expect(sheet).toBeHidden();
    if (await court.locator(".ruby-chat-title[aria-expanded=false]").isVisible()) await court.locator(".ruby-chat-title").click();
    if (await back.isVisible()) await back.click();
    await expect(court.getByRole("button",{name:/Write a letter/})).toContainText("3 left");
  });
}
