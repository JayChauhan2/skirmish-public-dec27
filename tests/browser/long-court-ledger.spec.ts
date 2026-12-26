import {expect,test} from "@playwright/test";
import {openCourt} from "./openCourt";

test.skip(!process.env.SKIRMISH_WRITER_MIRROR,"Requires the local Qwen mirror");
for (const ruler of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"]) {
  test(ruler+" long conversation across letters, terms and a march",async({page})=>{
    test.setTimeout(360000);
    const {court,click,back}=await openCourt(page,ruler);
    test.setTimeout(360000);
    const record=async(channel:string,input:string,send:()=>Promise<string>)=>{
      const count=()=>page.evaluate(c=>performance.getEntriesByName("qwen-"+c+"-reply").length,channel);
      const before=await count();
      const start=Date.now();
      const reply=(await send()).trim();
      const ms=Date.now()-start;
      console.log("LEDGER "+JSON.stringify({ruler,channel,input,reply,ms,generated:(await count())>before}));
      expect(reply).toBeTruthy();
      if(input.includes("Finch.")) expect.soft(reply).not.toMatch(/spies.*spies/i);
      if(input.startsWith("Why does")) {
        expect.soft(reply).toMatch(/because/i);
        expect.soft(await count()).toBeGreaterThan(before);
      }
      if(input.startsWith("I made")) expect.soft(reply).not.toMatch(/were you bluffing|did you make up|should i still worry|no spies/i);
      if(input.startsWith("I went too far")) expect.soft(reply).not.toMatch(/is it not clear|what do you mean/i);
      if(input.startsWith("Did I keep")) expect.soft(reply).toContain("You reinforced Outpost E");
      if(input.startsWith("Was Finch")) expect.soft(reply).toContain("bluff");
      if(input.startsWith("Would you trust")) expect.soft(reply).toContain("one fewer pikeman");
    };
    const letter=async(input:string,left:number)=>{
      await court.getByLabel("Royal letter").fill(input);
      if(left===3) await court.getByRole("combobox",{name:"Pledge your next march"}).selectOption("reinforce");
      await record("sealed",input,async()=>{
        await click("Seal and send");
        const scroll=court.locator(".royal-scroll");
        await expect(scroll).toContainText((left-1)+" of 3 seals left",{timeout:30000});
        return (await scroll.locator(".royal-answer").last().innerText()).replace(/— [^\n]+$/,"");
      });
    };
    console.log("OPENING",ruler,JSON.stringify(await court.getByRole("button").allTextContents()));
    await click("Write a letter · 3 left");
    await letter("I have spies in your kingdom. My best spy goes by Finch.",3);
    await back.click();
    await click("Propose a truce");
    await court.locator("select").selectOption("2");
    await click("Send terms");
    const sheet=page.getByLabel("Proposed deal terms");
    await sheet.getByText("Ask about these terms").click({timeout:8000});
    const box=sheet.getByRole("textbox");
    const quick=sheet.locator(".ruby-term-drafts button");
    console.log("QUICK",ruler,await quick.allTextContents());
    await quick.first().click();
    await expect(box).toHaveValue("Can I still reinforce?");
    await expect(sheet.getByRole("status")).toBeEmpty();
    for(const line of [
      "What was the name of my spy?", "I made that up. I have no spies.",
      "What do you fear most?", "Why does that scare you?", "ngl that was a smart move",
      "you stupid idit","I went too far. Sorry.","you idiot, how much does this cost?",
      "how long?", "What did I promise in my letter?", "Did I ever admit I lied about my spies?",
      "You said I could attack during the truce. True?", "What if I refuse?", "yes"
    ]){
      await box.fill(line);
      await record("offer",line,async()=>{
        await box.press("Enter");
        await expect(box).toHaveValue("",{timeout:30000});
        return sheet.getByRole("status").innerText();
      });
      await expect(page.getByRole("button",{name:"ACCEPT TRUCE"})).toBeVisible();
      await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
    }
    await click("ACCEPT TRUCE");
    await expect(sheet).toBeHidden();
    if(await court.locator(".ruby-chat-title[aria-expanded=true]").isVisible()) await court.locator(".ruby-chat-title").click();
    await page.evaluate(()=> (window as any).__debugCourtOrder("Move 1 from my Castle to E"));
    const alert=page.locator(".ruby-letter-alert");
    await expect(alert).toBeVisible({timeout:20000});
    console.log("NOTICE",ruler,await alert.innerText());
    const kind=await alert.getAttribute("data-event");
    expect(["protection","expiry","pressure","lead","castle","convoy"]).toContain(kind);
    await alert.getByRole("button",{name:/Review/}).click();
    // A neighboring supply offer can take priority over the ruler’s expiring truce.
    if (kind==="convoy") {
      const invite=court.locator(".ruby-convoy-invite");
      await invite.getByRole("button",{name:"Reject",exact:true}).click();
      await expect(invite).toBeHidden();
      await expect(page.locator(".ruby-turn-limit")).toHaveText("24/25 turns left");
    }
    const event=court.locator(".court-moment");
    const line="Did I keep my word? What did I do?";
    const suggestion=event.getByRole("button",{name:/^Draft/});
    await suggestion.click({timeout:5000});
    const draft=event.getByRole("textbox");
    await expect(draft).not.toHaveValue("");
    console.log("DRAFT",ruler,await draft.inputValue());
    await draft.fill(line);
    await record("event",line,async()=>{
      await click("Send reply");
      await expect(event.getByRole("status")).toBeVisible({timeout:30000});
      return event.getByRole("status").innerText();
    });
    if(await back.isVisible()) await back.click();
    console.log("MENU",ruler,JSON.stringify(await court.getByRole("button").allTextContents()));
    await click("Write a letter · 2 left");
    await letter("Was Finch real, or did I tell you I was bluffing?",2);
    await letter("Would you trust my next promise after that march?",1);
    await back.click();
    await click("Battle log");
    await expect(court.locator(".royal-record").first()).toContainText("Word kept");
    await expect(page.locator(".ruby-turn-limit")).toHaveText("24/25 turns left");
  });
}
