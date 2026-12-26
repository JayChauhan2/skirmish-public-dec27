import {test,expect} from "@playwright/test";
import {openCourt} from "./openCourt";

import { OPPONENT_PROFILES } from "../../server/rival-profiles";
const rulers=process.env.SKIRMISH_ALL_FIELDS ? Object.keys(OPPONENT_PROFILES) : ["Empress Ruby"];
for (const [index,ruler] of rulers.entries()) test(ruler+" a field warning locates the site for free and clears after the next round",async({page})=>{
  test.skip(!process.env.SKIRMISH_TEST_QWEN);
  test.setTimeout(240000);
  const errors:string[]=[];
  page.on("pageerror",e=>errors.push(e.message));
  const {court,click,back}=await openCourt(page,ruler);
  if(process.env.SKIRMISH_ALL_FIELDS){
    const text=["You stupid idit. I will never surrender.","My spies know your plans. Sleep well.","I admire your nerve, but I won't accept a truce.","My scouts were a bluff. I want peace."][index%4];
    await click("Write a letter · 3 left");
    await court.getByLabel("Royal letter").fill(text);
    const start=Date.now();
    await click("Seal and send");
    await expect(court.locator(".royal-scroll")).toContainText("2 of 3 seals left",{timeout:30000});
    const reply=await court.locator(".royal-record").innerText();
    expect(reply).not.toMatch(/trying to bluff|reach your camp|we have peace/i);
    if(index%4!==2) expect(reply).toContain("Trust fell");
    console.log("LETTER",JSON.stringify({ruler,text,reply,ms:Date.now()-start,generated:await page.evaluate(()=>performance.getEntriesByName("qwen-sealed-reply").length>0)}));
    await expect(page.locator(".field-coach")).toBeHidden();
    await page.screenshot({path:test.info().outputPath("letter.png")});
    await back.click();
  }
  await court.locator(".ruby-chat-title").click();
  const read=()=>page.evaluate(()=>(window as any).__debugSupplyState());
  const alert=page.locator(".ruby-field-warning");
  const end=page.getByRole("button",{name:/^End turn$/i});
  const terms=page.getByLabel("Pending offers").getByRole("button").first();
  const refuse=page.getByRole("button",{name:/^(REFUSE|KEEP FIGHTING)$/});
  let seen=false;
  for(let n=1;n<=12;n++){
    await expect(end.or(terms).or(refuse).first()).toBeVisible({timeout:15000});
    if(await terms.isVisible()) await terms.click();
    if(await refuse.isVisible()) await refuse.click();
    await end.click({timeout:6000});
    await expect.poll(async()=> (await read()).lastTurn,{timeout:20000}).toBe(n);
    const current=await read();
    if(seen && current.warning?.kind==="Rescue") {
      expect(current.warning.cause).toBeTruthy();
      await expect(alert).toContainText("Rescue");
      continue;
    }
    if(seen){
      expect(current.warning).toBeUndefined();
      await expect(alert).toBeHidden();
      await page.screenshot({path:test.info().outputPath("after.png")});
      expect(errors).toEqual([]);
      return;
    }
    if(!current.warning) continue;
    console.log("FIELD",ruler,JSON.stringify(current.warning));
    await expect(alert).toContainText(current.warning.kind);
    await expect(alert.locator(".field-site b")).toHaveText(Array(current.warning.link ? 2 : 1).fill(/^.+ · \d+$/));
    await expect(alert.locator(".field-timing")).toContainText("After both moves");
    if (current.warning.sponsor) {
      expect(current.warning.sponsor).not.toBe(ruler);
      await expect(alert.locator("small")).toBeVisible();
    }
    await expect.poll(()=>alert.locator("img").evaluate((img:HTMLImageElement)=>img.naturalWidth)).toBeGreaterThan(0);
    await alert.screenshot({path:test.info().outputPath("warning.png")});
    await page.screenshot({path:test.info().outputPath("before.png")});
    await alert.click();
    const frames=await page.evaluate(async()=>{
      const times:number[]=[];
      for(let i=0;i<36;i++) times.push(await new Promise<number>(r=>requestAnimationFrame(r)));
      return times.slice(1).map((t,i)=>Math.round(t-times[i])).sort((a,b)=>a-b);
    });
    console.log("FRAME",ruler,frames[17],frames[33]);
    await page.screenshot({path:test.info().outputPath("field.png")});
    if(current.warning.link) await alert.click();
    expect((await read()).lastTurn).toBe(n);
    seen=true;
  }
  throw Error("No resolved warning in 12 rounds");
});
