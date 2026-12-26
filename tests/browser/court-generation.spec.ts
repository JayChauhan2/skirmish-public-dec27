import { frontierIds } from "../../server/frontiers";
import {test,expect,chromium} from "@playwright/test";

test("both local models generate safe field replies across courts",async({baseURL})=>{
  test.skip(!process.env.SKIRMISH_WRITER_MIRROR || !process.env.SKIRMISH_QWEN_MIRROR);
  test.setTimeout(360000);
  // Private Chromium contexts can reject the second model even with free disk space.
  const context=await chromium.launchPersistentContext("",{baseURL,channel:process.platform==="darwin"?"chromium":undefined});
  try {
  const page=context.pages()[0] ?? await context.newPage();
  await page.addInitScript(([reader,writer])=>{
    localStorage.setItem("skirmish.qwen.enabled","0");
    const fetch=window.fetch.bind(window);
    window.fetch=(input,init)=>fetch(String(input).endsWith("q4_k_m.gguf") ? writer :
      String(input).endsWith("Q4_K_M.gguf") ? reader : input,init);
  },[process.env.SKIRMISH_QWEN_MIRROR!,process.env.SKIRMISH_WRITER_MIRROR!]);
  const observeProgress=()=>page.evaluate(async()=>{
    const path="/src/courtReader.ts";
    const {courtProgress,subscribeCourt}=await import(path);
    const samples:number[]=[courtProgress().percent];
    Object.assign(window,{samples});
    subscribeCourt(()=>samples.push(courtProgress().percent));
  });
  await page.goto("/");
  await observeProgress();
  await page.getByRole("button",{name:"Skip opening"}).click();
  await expect(page.getByLabel("Your name")).toBeVisible();
  await expect(page.locator(".skirmish-entry")).toHaveAttribute("data-phase","ready",{timeout:65000});
  await expect.poll(()=>page.evaluate(()=>performance.getEntriesByName("qwen-dialogue-ready").length),{timeout:65000}).toBe(1);
  await expect.poll(()=>page.evaluate(async()=>{
    const path="/src/courtReader.ts";
    return (await import(path)).courtStatus();
  }),{timeout:65000}).toBe("Qwen active");
  const verifyProgress=async()=>{
    const samples:number[]=await page.evaluate(()=>Reflect.get(window,"samples"));
    console.log("MODEL %", [...new Set(samples)].join(" "));
    expect(samples).toEqual([...samples].sort((a,b)=>a-b));
    expect(samples[0]).toBe(0);
    expect(samples.some(n=>n>0 && n<56)).toBe(true);
    expect(samples.some(n=>n>56 && n<100)).toBe(true);
    expect(samples.at(-1)).toBe(100);
  };
  await verifyProgress();
  const rulers=["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder", ...frontierIds]
    .filter(id=>!process.env.SKIRMISH_LEDGER_RULERS || process.env.SKIRMISH_LEDGER_RULERS.split(",").includes(id));
  expect(rulers.length).toBeGreaterThan(0);
  for (const ruler of rulers) {
    const rows=await page.evaluate(async ruler=>{
      const dialog="/src/marchDialogue.ts",profiles="/server/rival-profiles.ts",reader="/src/courtReader.ts";
      const {marchDialogue}=await import(dialog);
      const {opponentProfile}=await import(profiles);
      const {readCourtTone}=await import(reader);
      const rows=[];
      for (const [kind,text] of [["attack","im literally unbeatable"],["reinforce","im literally unbeatable"],["attack","you retard"]]) {
        const tone=await readCourtTone(text);
        const start=performance.now();
        const line=await marchDialogue(opponentProfile(ruler),{trust:0,grievance:.6,pride:.7},{tone,text,turn:3},kind,"Outpost E",[],kind==="reinforce"?1:0,0);
        rows.push({ruler,text,kind,tone,line,ms:Math.round(performance.now()-start)});
      }
      return rows;
    },ruler);
    console.log("MARCH",JSON.stringify(rows));
    for (const row of rows) {
      expect.soft(row.line).toContain("Outpost E");
      expect.soft(row.line).not.toMatch(/SITE|retard|ouches|truce|surrender/i);
    }
  }
  await expect.poll(()=>page.evaluate(()=>performance.getEntriesByName("qwen-cache-finished").length),{timeout:15000}).toBe(2);
  await page.reload();
  await observeProgress();
  await page.getByRole("button",{name:"Skip opening"}).click();
  await expect(page.locator(".skirmish-entry")).toHaveAttribute("data-phase","ready",{timeout:65000});
  await expect.poll(()=>page.evaluate(()=>performance.getEntriesByName("qwen-dialogue-ready").length),{timeout:65000}).toBe(1);
  await verifyProgress();
  expect(await page.evaluate(()=>performance.getEntriesByName("qwen-download-start").length)).toBe(0);
  await expect.poll(()=>page.evaluate(()=>performance.getEntriesByName("qwen-dialogue-ready").length),{timeout:65000}).toBe(1);
  } finally { await context.close(); }
});
