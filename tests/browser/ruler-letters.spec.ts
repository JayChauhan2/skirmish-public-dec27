// Exercise legacy command handling through the dev-only test fixture.
test.beforeEach(async ({page})=>{await page.addInitScript(()=>Reflect.set(window,"__testCourtCommands",true));});
import { openCourt } from "./openCourt";
import { expect, test } from "@playwright/test";
import { opponentProfile, rivalVoice } from "../../server/rival-profiles";

for (const ruler of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const) {
  test(`${ruler} answers challenges and bargains in character`, async ({page}) => {
    test.setTimeout(110000);
    const voice = rivalVoice(opponentProfile(ruler));
    const {court,click,back}=await openCourt(page,ruler);
    await click("Field chat");
    const chat = court.getByRole("textbox");
    const ledger = (question:string,reply:string) => console.log("LEDGER "+JSON.stringify({ruler,question,reply}));
    const latest = court.locator(".ruby-chat-log p:has(.ruby-chat-ruby-label)").last();
    const ask = async (question:string, answer:string) => {
      const before = await latest.count() ? await latest.innerText() : "";
      await chat.fill(question,{timeout:6000});
      // Measure submit to reply in the browser, separately from Playwright polling.
      await chat.evaluate(input=>{
        (input as HTMLInputElement).form!.addEventListener("submit",()=>{
          const start=performance.now();
          const log=document.querySelector(".ruby-chat-log")!;
          const last=()=>Array.from(log.querySelectorAll("p:has(.ruby-chat-ruby-label)")).at(-1)?.textContent;
          const before=last();
          const monitor=new MutationObserver(()=>{
            const line=last();
            if (!line || line===before) return;
            monitor.disconnect();
            performance.measure("court-dom",{start,end:performance.now()});
          });
          monitor.observe(log,{childList:true,subtree:true,characterData:true});
        },{once:true});
      });
      const start=Date.now();
      await chat.press("Enter");
      await expect(latest).not.toHaveText(before,{timeout:8000});
      const wall=Date.now()-start;
      const elapsed=await page.evaluate(()=>{
        const sample=performance.getEntriesByName("court-dom").at(-1);
        performance.clearMeasures("court-dom");
        return sample ? Math.round(sample.duration) : null;
      });
      expect(elapsed).not.toBeNull();
      console.log("LATENCY",elapsed,wall,ruler,question);
      console.log("REPLY",wall,question,await latest.innerText());
      await expect(latest).toContainText(answer,{timeout:8000});
      ledger(question,await latest.innerText());
    };
    if (process.env.SKIRMISH_TEST_QWEN) {
      for (const [message,reply] of [
        ["wow what a genius move",voice.movePraise],
        ["wow what a genius move 🙄",voice.takeBack],
        ["was every other candidate dead when they picked you",voice.lastChoice],
        ["i still miss my boy","What do you miss most about them?"],
        ["the only throne you deserve is a toilet",voice.cut],
        ["did that sting?",opponentProfile(ruler).fixedTraits.pride>=.68 ? voice.stung : voice.shrug],
        ["i spoke in anger",voice.forgiveInsult],
        ["come have a beer with me",voice.friend],
        ["that was hilarious",voice.laugh],
        ["im shaking in my boots",voice.afraid],
        ["im literally unbeatable",voice.bravado],
        ["this is putting me to sleep",voice.impatient],
        ["are you ashamed of yourself?",voice.shame],
        ["you retard",voice.wit],
        ["are you ashamed of yourself?",voice.shameJab],
        ["did you just call me stupid?",voice.accused],
        ["he said you were a moron",voice.hearsay],
        ["i feel dumb asking this",voice.selfDoubt],
        ["would you still love me if i was a worm",voice.worm],
        ["how many ducks fit in a castle",voice.ducks],
        ["can you do a backflip",voice.stunt],
        ["do you think dragons sneeze",voice.absurd],
        ["could a goose run this kingdom",voice.oddAgain],
        ["slow clap your majesty",voice.dry],
      ]) {
        await ask(message,reply);
        await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
        await expect(page.getByLabel("Proposed deal terms")).toBeHidden();
      }
    }
    await chat.fill("I surrender" + " ".repeat(300) + "unless you withdraw");
    await expect(court.getByRole("button",{name:"Send message"})).toBeDisabled();
    await expect(chat).toHaveValue(/unless you withdraw$/);
    await chat.fill("I surrender but");
    await chat.press("Enter");
    await expect(court).toContainText("rest of your terms");
    await expect(chat).toHaveValue("I surrender but");
    await expect(page.getByLabel("Proposed deal terms")).toBeHidden();
    for (const [question, answer] of [
      [ruler.split(" ")[1]+", I will beat your stupid ass to the ground. I know hwo you fight and I have spies in your kingdom. Watch out..",voice.spyInsult],
      ["you think im bluffing?",voice.bluffCheck],
      ["your captain works for me",voice.insider],
      ["why would i tell you his name",voice.source],
      ["ok i made it up",voice.confess],
      ["so what now?",voice.afterBluff],
      ["you fight well. i will destroy you",voice.mixedPraise],
      ["did i hurt your pride?",process.env.SKIRMISH_TEST_QWEN ? voice.askedAgain : opponentProfile(ruler).fixedTraits.pride >= .68 ? voice.stung : voice.shrug],
      ["i went too far",process.env.SKIRMISH_TEST_QWEN ? voice.secondApology : voice.forgiveInsult],
      ["are you still mad?", "You apologized"],
      ["youre an idiot",voice.renewal],
      ["too many men have died",voice.weary],
      ["are you ashamed of yourself?",voice.conscience],
      ["wait so when does the truce end?", "No active treaty"],
      ["ok but whose turn is it rn", "It’s your turn"],
      ["whats ur endgme here tho", voice.aim],
      ["why tho", voice.counter],
      ["got advce for a rookie like me",voice.advice],
      ["u laying a trapp for me",voice.bait],
      ["whats your price for peace", "How many rounds do you need?"],
      ["how about two rounds instead", "For two rounds, send a truce proposal"],
      ["bro r u scared of me lol", voice.fear],
      ["nah seriously, are you scared?", voice.admit],
      ["you bluffing?", voice.bluff],
      ["you're dodging the question", voice.deflect],
      ["why should i trust you?", voice.assurance],
      ["i think you're baiting me",voice.strategy],
      ["are you saying you won't hit me","I may still attack"],
      ["you already broke your word once","Which promise"],
      ["when was that","no breach"],
      ["i need a breather",voice.mercy],
      ["how long?","Nothing’s signed"],
      ["two","two rounds"],
      ["does that mean we're safe?","neither of us has agreed"],
      ["which one did i reinforce","no reinforcement"],
      ["what does protection for Outpost A cost for 3 turns?", "Outpost A costs"],
      ["what's in it for you?", voice.priceReason],
      ["what about two troops?", "for one turn"],
    ]) {
      await ask(question,answer);
      await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
      await expect(page.getByLabel("Proposed deal terms")).toBeHidden();
    }
    await back.click();
    await click("Propose a truce");
    await court.locator("select").selectOption("2");
    await click("Send terms");
    const accept=page.getByRole("button",{name:"ACCEPT TRUCE"});
    await expect(accept).toBeVisible({timeout:6000});
    const sheet = page.getByLabel("Proposed deal terms");
    await sheet.getByText("Ask about these terms").click({timeout:5000});
    const question = sheet.getByRole("textbox");
    for (const [text,expected] of [
      ["sure, if you give me 2 turns instead","already in the offer"],
      ["throw in one more round","3 rounds"],
      ["why not?",voice.pauseReason],
      ["I accept but","rest of your terms"],
      ["yes","Nothing changed"],
    ]) {
      await question.fill(text);
      await question.press("Enter");
      await expect(sheet.getByRole("status")).toContainText(expected);
      ledger(text,await sheet.getByRole("status").innerText());
      await expect(accept).toBeVisible();
      await expect(page.locator(".ruby-turn-limit")).toHaveText("25/25 turns left");
    }
    await accept.click();
    await expect(accept).toBeHidden();
    if (!await court.locator(".ruby-chat-title[aria-expanded=true]").isVisible()) await court.locator(".ruby-chat-title").click();
    if (!await chat.isVisible()) {
      if (await back.isVisible()) await back.click();
      await click("Field chat");
    }
    if (process.env.SKIRMISH_WRITER_MIRROR) await ask("you retard",voice.truceJab);
    await chat.fill("Move 1 from my Castle to E");
    await chat.press("Enter");
    await expect(court.locator(".ruby-chat-log")).toContainText(/moving 1 from (?:Your )?Castle to (Outpost )?E/i);
    await court.locator(".ruby-chat-title").click();
    const alert = page.locator(".ruby-letter-alert");
    await expect(alert).toContainText(voice.expiry,{timeout:16000});
    await expect(court.locator(".ruby-chat-title")).toHaveAttribute("aria-expanded","false");
    const alertText = await alert.innerText();
    await alert.getByRole("button",{name:/Review/}).click();
    await expect(court).toContainText(voice.expiry);
    ledger("Review after moving one soldier from Castle to E",alertText);
    if (process.env.SKIRMISH_WRITER_MIRROR) {
      const locate=court.getByRole("button",{name:"Locate Outpost E",exact:true});
      await expect(locate).toBeVisible({timeout:7000});
      ledger("After reinforcement",await locate.locator("..").locator("p").innerText());
      await locate.click();
      await expect(page.locator(".ruby-turn-limit")).toHaveText("24/25 turns left");
    }
    await click("What should I do next?");
    await expect(court.locator(".ruby-chat-log")).toContainText("before attacks resume");
    ledger("What should I do next?",await latest.innerText());
    await expect(page.getByLabel("Proposed deal terms")).toBeHidden();
    if (!await chat.isVisible()) {
      if (await back.isVisible()) await back.click();
      await click("Field chat");
    }
    for (const [question, answer] of [
      ["i will crush you","Our truce still holds"],
      ["wait so when does the truce end?", "Neither of us may attack for this last turn."],
      ["are you saying you won't hit me","truce is active"],
      ["which one did i reinforce","reinforced Outpost E"],
      ["how many are there now","Outpost E has"],
      ["whose is it","You hold Outpost E"],
      ["how many guys are at Castle","Castle has 8 soldiers"],
      ["no i meant E","Outpost E has 1 soldier"],
      ["who owns E","You hold Outpost E"],
      ["can i trust u to leave E alone","Our truce protects Outpost E"],
      ["what if i attack anyway","You can’t attack until the truce ends"],
      ["what would u have done differently",voice.reinforcement+" Outpost E"],
      ["i dont buy it",voice.tradeoff],
      ["can you even hit my castle rn?", "Our truce blocks attacks for now."],
      ["i was bluffing",voice.suspicion],
      ["you dont get it","What did I get wrong"],
      ["can we call it a day","Nothing’s changed"],
      ["nah i wanna keep playing",voice.resume],
      ["who is winning","Each gold stronghold"],
      ["u think im cooked?","before attacks resume"],
      ["my last move","You added"],
    ]) {
      await ask(question,answer);
      await expect(page.getByLabel("Proposed deal terms")).toBeHidden();
    }
    await expect(page.locator(".ruby-turn-limit")).toHaveText("24/25 turns left");
    await court.locator(".ruby-chat-title").click();
    await expect(alert).toBeHidden();
    await click("END TURN");
    await expect(page.locator(".ruby-turn-limit")).toHaveText("23/25 turns left",{timeout:16000});
    await expect(page.locator(".ruby-end-turn-early")).toBeVisible({timeout:16000});
    await court.locator(".ruby-chat-title[aria-expanded=false]").click();
    if (!await chat.isVisible()) {
      if (await back.isVisible()) await back.click();
      await click("Field chat");
    }
    await ask("are you saying you won't hit me","Our truce ended");
    await expect(latest).not.toContainText("truce is active");
    await ask("who owns E","You hold Outpost E");
    if (process.env.SKIRMISH_TEST_QWEN) {
      for (const [question,line] of [
        ["im literally unbeatable","Outpost E"],
        ["im completely clueless about this game",voice.learn],
        ["you fight well",voice.compliment],
        ["you really missed my sarcasm",voice.irony],
        ["my son never returned from the war",voice.missing],
        ["he was only 19","19"],
        ["do you even care?",voice.care],
        ["what was his age?","19"],
        ["i want revenge",voice.revenge],
        ["i had to bury my father",voice.grief],
        ["who owns E","You hold Outpost E"],
      ]) {
        await ask(question,line);
        await expect(page.getByLabel("Proposed deal terms")).toBeHidden();
      }
    }
    await expect(page.locator(".ruby-turn-limit")).toHaveText("23/25 turns left");
  });
}
