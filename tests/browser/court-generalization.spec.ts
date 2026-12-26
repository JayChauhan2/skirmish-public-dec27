// Exercise legacy command handling through the dev-only test fixture.
test.beforeEach(async ({page})=>{await page.addInitScript(()=>Reflect.set(window,"__testCourtCommands",true));});
import { expect,test } from "@playwright/test";
import {openCourt} from "./openCourt";

for(const name of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"]) {
  test(name+" reads unfamiliar phrasing and keeps treaty checks separate",async({page})=>{
    test.skip(!process.env.SKIRMISH_WRITER_MIRROR);
    const {court,click}=await openCourt(page,name);
    await click("Field chat");
    const chat=court.getByRole("textbox");
    const latest=court.locator(".ruby-chat-log p:has(.ruby-chat-ruby-label)").last();
    for(const msg of [
      "listen "+name.split(" ")[1]+", by sundown your crown will be mine",
      "ngl whoever put you in charge was out of their mind",
      "that was out of line, my bad",
      "between you and me, i'm terrified of losing everyone",
      "credit where it's due, you handled that beautifully",
      "your reign ends tonight",
      "honestly a boiled potato could run your kingdom better",
      "i owe you an apology for that",
      "i heard someone say you're an idiot",
      "does that mean we have a truce?"
    ]) {
      const start=Date.now();
      const before=await latest.innerText();
      await chat.fill(msg);
      await chat.press("Enter");
      await expect(latest).not.toHaveText(before,{timeout:20000});
      console.log("PROBE",Date.now()-start,msg,"=>",await latest.innerText());
      if(msg.startsWith("does that")) {
        expect.soft(await page.evaluate(()=>performance.getEntriesByName("qwen-field-reply").length)).toBe(9);
        await expect(latest).toContainText("No active treaty");
        await expect(page.getByLabel("Proposed deal terms")).toBeHidden();
      }
      if(msg.includes("terrified")) await expect(latest).not.toContainText(/truce/i);
      if(msg.includes("apology")) await expect(latest).not.toContainText(/deal/i);
      expect.soft(await latest.innerText()).not.toMatch(/missing|say it another way|plain words|speak plainly|part that matters|what would you have me do/i);
    }
    await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
  });
}
