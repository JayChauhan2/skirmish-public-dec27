import { expect,test } from "@playwright/test";
import { openCourt } from "./openCourt";

for (const ruler of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"]) {
  test(ruler+" remembers a sealed challenge and judges the next march",async ({page})=>{
    test.setTimeout(120000);
    const {court,click,back}=await openCourt(page,ruler);
    const threat="Hey "+ruler.split(" ")[1]+", I want you to know youre going to lose so badly youll regret even trying.";
    const insult="Youre a fuckingn dumbass";
    const chat=court.getByRole("textbox");
    await expect(court.getByRole("button",{name:"Field chat"})).toHaveCount(0);
    await expect(chat).toHaveCount(0);
    await click("Write a letter · 3 left");
    const send=court.getByRole("button",{name:"Seal and send"});
    for(const line of ["I accept if","move 1 from my Castle to E","__confirm_surrender__","…"]) {
      await chat.fill(line);
      await expect(send).toBeDisabled();
    }
    const broken=ruler.includes("Cinder") || ruler.includes("Bramble");
    const scroll=court.locator(".royal-scroll");
    const record=scroll.locator(".royal-record");
    for (const [i,line] of [threat,insult,"I went too far. I'm sorry."].entries()) {
      await chat.fill(line);
      if(i===2) await court.getByRole("combobox",{name:"Pledge your next march"}).selectOption(broken?"attack":"reinforce");
      if(i===0 && ruler.includes("Ruby")) await court.screenshot({path:"/tmp/sk-head-eval/seal.png"});
      const start=Date.now();
      await send.click();
      await expect(scroll).toContainText((2-i)+" of 3 seals left",{timeout:20000});
      console.log("SEAL",ruler,Date.now()-start,await record.innerText());
      await expect(record).toContainText(i===2?"Trust grew":"Trust fell");
      await expect(record).not.toContainText(/join us|our agreement|I insulted you/i);
      if(i===0) {
        await chat.fill(line);
        await expect(send).toBeDisabled();
      }
    }
    if(process.env.SKIRMISH_WRITER_MIRROR)
      expect(await page.evaluate(()=>performance.getEntriesByName("qwen-sealed-reply").length)).toBe(3);
    await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
    await back.click();
    await expect(court.getByRole("button",{name:/Write a letter/})).toBeDisabled();
    await expect(court).toContainText("Next march sworn");
    await page.evaluate(()=> (window as any).__debugCourtOrder("Move 1 from my Castle to E"));
    await expect(page.locator(".ruby-turn-limit")).toHaveText("24/25 turns left",{timeout:18000});
    if (!await back.isVisible() && !await court.getByRole("button",{name:"Battle log"}).isVisible()) await court.locator(".ruby-chat-title").click();
    await click("Battle log");
    await expect(court.locator(".royal-record")).toHaveCount(3);
    await expect(court.locator(".royal-record").last()).toContainText(broken?"Word broken":"Word kept");
    await expect(court.locator(".royal-record").last()).toContainText(broken?"one extra pikeman":"one fewer pikeman");
  });
}
