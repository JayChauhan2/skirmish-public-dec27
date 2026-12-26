import {test,expect} from "@playwright/test";
import {openCourt} from "./openCourt";
import {frontierIds} from "../../server/frontiers";
const arcs=[
["ur gonna regret ever marching here lol","What, scared already?","I take it back. You fought well."],
["My cook says your scout Moss works for me.","I lied. Moss doesn't exist.","Who did I make up?"],
["wow, handing me your flank. genius 🙄","No, seriously. I respect you.","Do you trust me now?"],
["I'm an idiot for leaving that road open.","I called myself an idiot, not you.","Will you spare my villagers?"],
["If I pull my archers back, will you leave the mill alone?","That wasn't a promise.","What did I promise you?"],
["You fight like my brother did before he died.","I miss him.","Can we bury our dead in peace?"],
["My spies are in your kitchen. Ask Finch.","Finch is a bluff. I have no spies.","Do you still believe Finch is real?"]
];
for (const [i,id] of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder",...frontierIds].entries()) test(id,async({page})=>{
  test.skip(!process.env.SKIRMISH_TEST_QWEN);
  const {court,click}=await openCourt(page,id);
  await click("Write a letter · 3 left");
  const scroll=court.locator(".royal-scroll");
  for(const [j,text] of arcs[i%arcs.length].entries()){
    const box=court.getByLabel("Royal letter");
    await box.fill(text,{timeout:5000});
    const count=()=>page.evaluate(()=>performance.getEntriesByName("qwen-sealed-reply").length);
    const before=await count(),start=Date.now();
    await click("Seal and send");
    try{await expect(scroll).toContainText((2-j)+" of 3 seals left",{timeout:26000})}
    catch(e){console.log("FAILURE",id,text,await scroll.innerText());throw e}
    const reply=await scroll.locator(".royal-answer").last().innerText();
    const effect=await scroll.locator(".royal-record strong").first().innerText();
    console.log("LEDGER",JSON.stringify({id,text,ms:Date.now()-start,reply,effect,generated:await count()>before}));
    expect.soft(reply.split("\n")[0]).toMatch(/[.!?]$/);
    if (i%arcs.length===0 && !j) expect.soft(effect).toContain("Trust fell");
    if (i%arcs.length===1 && j===1) expect.soft(effect).toContain("Trust fell");
    if (i%arcs.length===1 && j===2) expect.soft(reply).toContain("Moss");
    if (i%arcs.length===2 && j===2) expect.soft(reply).toMatch(/^No\./);
    if (i%arcs.length===3 && j<2) expect.soft(effect).toContain("Trust held");
    if (i%arcs.length===4 && j===0) expect.soft(effect).toContain("Trust held");
    if (i%arcs.length===4 && j===2) expect.soft(reply).toContain("haven’t sworn");
    if (i%arcs.length===5 && j<2) expect.soft(reply).not.toMatch(/sell|price|bread|my brother/i);
    if (i%arcs.length===6 && j===2) expect.soft(reply).toMatch(/Finch.*bluff/i);
  }
});
