import {test,expect,chromium} from "@playwright/test";

test("the first seal uses hosted Qwen and the second stays on device",async({baseURL})=>{
  test.skip(!process.env.SKIRMISH_RELAY || !process.env.SKIRMISH_QWEN_MIRROR || !process.env.SKIRMISH_WRITER_MIRROR);
  test.setTimeout(120000);
  const context=await chromium.launchPersistentContext("",{baseURL,channel:process.platform==="darwin"?"chromium":undefined});
  try {
    const page=context.pages()[0];
    const calls:string[]=[];
    await page.route("**/api/court",async route=>{
      const req=route.request();
      if(req.method()==="POST") calls.push(req.postDataJSON().op);
      const response=await route.fetch({url:process.env.SKIRMISH_RELAY,headers:{...req.headers(),"sec-fetch-site":"same-origin"}});
      await route.fulfill({response});
    });
    await page.addInitScript(([reader,writer])=>{
      const fetch=window.fetch.bind(window);
      const held=new Promise<void>(resolve=>Reflect.set(window,"release",resolve));
      window.fetch=async(input,init)=>{
        if(!String(input).endsWith(".gguf")) return fetch(input,init);
        await held;
        return fetch(String(input).endsWith("Q4_K_M.gguf")?reader:writer,init);
      };
    },[process.env.SKIRMISH_QWEN_MIRROR!,process.env.SKIRMISH_WRITER_MIRROR!]);
    await page.goto("/");
    await page.getByRole("button",{name:"Skip opening"}).click();
    await expect(page.getByLabel("Your name")).toBeVisible();
    await expect.poll(()=>page.evaluate(async()=>{
      const path="/src/courtReader.ts";
      return (await import(path)).courtProgress().online;
    })).toBe(true);
    await expect(page.locator("body")).not.toContainText(/Qwen|model data|local court|processed on server/i);
    const seal=(first:boolean)=>page.evaluate(async first=>{
      const load=(name:string)=>import(name);
      const c=await load("/src/courtReader.ts");
      const {answerSeal}=await load("/src/royalLetters.ts");
      const {initialRubyCognition}=await load("/server/ruby-cognition.ts");
      const {opponentProfile}=await load("/server/rival-profiles.ts");
      const prior=Reflect.get(window,"prior");
      const text=first?"Youre a fuckingn dumbass":"I went too far. I am sorry.";
      const tone=await c.readCourtTone(first?"the only throne you deserve is a toilet":"i regret those words",1500);
      const reply=await answerSeal(opponentProfile("Empress Ruby"),text,"personal",1,prior?.mood??initialRubyCognition(),
        prior?[{from:"player",text:prior.letter.text},{from:"ruby",text:prior.letter.reply}]:[],prior?[prior.letter]:[],0);
      Reflect.set(window,"prior",reply);
      return {tone,selected:reply.selected,letter:reply.letter};
    },first);
    const hosted=await seal(true);
    console.log("Hosted",hosted,calls);
    expect(hosted.tone).toBe("insult");
    expect(hosted.selected).toBe(true);
    expect(calls).toContain("write");
    const total=calls.length;
    await page.evaluate(()=>Reflect.get(window,"release")());
    await expect.poll(()=>page.evaluate(()=>performance.getEntriesByName("qwen-dialogue-ready").length),{timeout:65000}).toBe(1);
    const local=await seal(false);
    console.log("Local",local);
    expect(local.selected).toBe(true);
    expect(local.tone).toBe("regret");
    expect(calls.length).toBe(total);
  } finally {await context.close();}
});
