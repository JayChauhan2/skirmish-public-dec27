import { expect,test,type Page } from "@playwright/test";

export async function openCourt(page:Page,ruler:string) {
    const click = (name:string) => page.getByRole("button",{name,exact:true}).click({timeout:12000});
    await page.addInitScript(() => localStorage.setItem("skirmish.guide.done.v1","1"));
    // Start the model on the campaign reload so setup never interrupts a download.
    await page.route("**/*.gguf",route=>route.abort());
    await page.goto("/");
    await click("Skip opening");
    await page.getByLabel("Your name").fill("Tester");
    await page.getByLabel("Kingdom name").fill("Stone Vale");
    await page.getByLabel("Kingdom name").press("Enter");
    await click("SKIP PRACTICE");
    await click("Skip tour");
    await page.evaluate(async ruler => {
      const path = "/src/campaignProgress.ts";
      const {applyCampaignMatch,SOVEREIGN_CHAIN} = await import(path);
      for (const prior of SOVEREIGN_CHAIN.slice(0,SOVEREIGN_CHAIN.indexOf(ruler)))
        applyCampaignMatch(prior,"territory_defeat");
    },ruler);
    if (process.env.SKIRMISH_TEST_QWEN) {
      // Local mirror for repeated runs. The browser verifies the same pinned SHA-256.
      if (process.env.SKIRMISH_QWEN_MIRROR) await page.addInitScript(url=>{
        const fetch=window.fetch.bind(window);
        window.fetch=(input,init)=>fetch(String(input).endsWith("Qwen3-Embedding-0.6B.Q4_K_M.gguf") ? url : input,init);
      },process.env.SKIRMISH_QWEN_MIRROR);
      if (process.env.SKIRMISH_WRITER_MIRROR) await page.addInitScript(url=>{
        const fetch=window.fetch.bind(window);
        window.fetch=(input,init)=>fetch(String(input).endsWith("q4_k_m.gguf") ? url : input,init);
      },process.env.SKIRMISH_WRITER_MIRROR);
      await page.unroute("**/*.gguf");
    }
    const started=Date.now();
    await page.reload();
    await click("Skip opening");
    await page.getByRole("button",{name:"BATTLE!",exact:true}).click({timeout:65000});
    await page.getByRole("button",{name:new RegExp("^"+ruler)}).click({timeout:8000});
    if (ruler === "Empress Ruby") await click("Play Anyway");
    const court = page.getByLabel("Battle correspondence");
    await court.locator(".ruby-chat-title[aria-expanded=false]").click({timeout:20000});
    const back = court.getByRole("button",{name:"‹ Diplomacy"});
    if (await back.isVisible()) await back.click();
    if (process.env.SKIRMISH_TEST_QWEN) {
      test.setTimeout(240000);
      page.on("console",m=>{if(m.type()==="error") console.log(m.text().slice(0,200));});
      await expect(court.getByRole("button",{name:/Qwen|Turn off/i})).toHaveCount(0);
      if (process.env.SKIRMISH_WRITER_MIRROR)
        await expect.poll(()=>page.evaluate(()=>performance.getEntriesByName("qwen-dialogue-ready").length),{timeout:60000}).toBe(1);
      console.log("LOAD",ruler,Date.now()-started);
    }
    return {court,click,back};
}
