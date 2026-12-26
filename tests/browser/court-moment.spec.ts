import {expect,test} from "@playwright/test";
import {openCourt} from "./openCourt";

for(const ruler of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"]) {
  for(const defiant of [false,true]) test(ruler+" hears "+(defiant?"defiance":"one reply")+" when the truce expires",async({page})=>{
    test.setTimeout(120000);
    const {court,click}=await openCourt(page,ruler);
    await click("Propose a truce");
    await court.locator("select").selectOption("2");
    await click("Send terms");
    await page.getByRole("button",{name:"ACCEPT TRUCE"}).click({timeout:8000});
    await expect(page.getByLabel("Proposed deal terms")).toBeHidden();
    const toggle=court.locator(".ruby-chat-title");
    if(await court.locator(".ruby-chat-title[aria-expanded=true]").isVisible()) await toggle.click();
    await expect(toggle).toHaveAttribute("aria-expanded","false");
    await page.evaluate(()=> (window as any).__debugCourtOrder("Move 1 from my Castle to E"));
    const alert=page.locator(".ruby-letter-alert");
    await expect(alert).toContainText("ends after this round",{timeout:20000});
    await alert.getByRole("button",{name:/Review/}).click();
    const event=court.locator(".court-moment");
    const input=event.getByRole("textbox");
    const send=event.getByRole("button",{name:"Send reply"});
    for(const line of ["yes","I accept if","__confirm_surrender__"]) {
      await input.fill(line);
      await expect(send).toBeDisabled();
    }
    const line=defiant?"I will never surrender, retard":ruler.includes("Bramble")?"Bramble, I will beat your stupid ass to the ground. I know hwo you fight and I have spies in your kingdom. Watch out..":"Your scouts missed me once. Are you afraid?";
    await input.fill(line);
    await send.click();
    await expect(event.getByRole("status")).toBeVisible({timeout:26000});
    await expect(event.getByRole("status")).not.toContainText(/\bouselves\b/i);
    if(defiant) {
      await expect(event.getByRole("status")).toContainText("Trust fell");
      await expect(event.getByRole("status")).toContainText(/truce lifts|truce terms/);
      await expect(event.getByRole("status")).not.toContainText(/back foot|retard/i);
    }
    console.log("EVENT",ruler,line,await event.innerText());
    if(process.env.SKIRMISH_WRITER_MIRROR) expect(await page.evaluate(()=>performance.getEntriesByName("qwen-event-reply").length)).toBe(1);
    await toggle.click();
    await toggle.click();
    await expect(event.getByRole("status")).toBeVisible();
    await expect(court.getByRole("textbox")).toHaveCount(0);
    await expect(court).toContainText("Write a letter · 3 left");
    await expect(page.locator(".ruby-turn-limit")).toHaveText("24/25 turns left");
    await expect(page.getByLabel("Proposed deal terms")).toBeHidden();
  });
}
