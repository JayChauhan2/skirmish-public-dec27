import { frontierIds } from "../../server/frontiers";
import {chromium,expect,test} from "@playwright/test";
import {readerModel,writerModel} from "../../server/court-models";

test("local rulers carry the player's words across three seals",async({baseURL})=>{
  const reader=process.env.SKIRMISH_QWEN_MIRROR,writer=process.env.SKIRMISH_WRITER_MIRROR;
  test.skip(!reader || !writer);
  test.setTimeout(300000);
  const context=await chromium.launchPersistentContext("",{baseURL,channel:process.platform==="darwin"?"chromium":undefined});
  try {
    const page=context.pages()[0];
    await page.route("**/api/court",r=>r.abort());
    await page.addInitScript(urls=>{
      const fetch=window.fetch.bind(window);
      window.fetch=(url,opts)=>fetch(urls[String(url)]??url,opts);
    },{[readerModel.url]:reader!,[writerModel.url]:writer!});
    await page.goto("/");
    await page.getByRole("button",{name:"Skip opening"}).click();
    await expect.poll(()=>page.evaluate(()=>performance.getEntriesByName("qwen-dialogue-ready").length),{timeout:65000}).toBe(1);
    if (process.env.SKIRMISH_SLANG_LEDGER) {
      const probes={
        insult:["ur an actual muppet", "you absolute clown lmfao", "u play like a bot", "you retard", "bro u are so ass at this", "you're a joke of a ruler", "ur dogwater ngl", "you have the brains of a cabbage"],
        threat:["ur cooked lmao", "im gonna fold u", "i'll steamroll you", "you won't last another minute"],
        praise:["gg that was clean", "holy shit ur good", "lowkey impressed by that move", "nah you ate that", "fair play, you outsmarted me"],
        sarcasm:["oh wow, a tactical genius 🙄", "great job losing that one 🙄", "bravo genius /s"],
        spies:["your sentries take my coin", "your own scribe reports to me", "i have a mole in your ranks"],
        regret:["mb that was harsh", "sorry for being a dick", "i shouldn't have mocked you"],
        reported:["did you call me a moron?"],
        personal:["im not calling you stupid", "are your spies watching me?", "why do you think i lied?"],
      };
      const misses=await page.evaluate(async probes=>{
        const path="/src/royalLetters.ts";
        const {sealTone}=await import(path);
        const misses=[];
        for(const [expected,lines] of Object.entries(probes)) for(const text of lines){
          const actual=await sealTone(text);
          if(actual!==expected) misses.push({text,expected,actual});
        }
        return misses;
      },probes);
      console.log("Tone misses",misses);
      expect.soft(misses).toEqual([]);
    }
    const times:number[]=[];
    const frontier=Boolean(process.env.SKIRMISH_FRONTIER_LEDGER);
    const selected=frontierIds.filter(id=>!process.env.SKIRMISH_LEDGER_RULERS || process.env.SKIRMISH_LEDGER_RULERS.split(",").includes(id));
    if (frontier) expect(selected.length).toBeGreaterThan(0);
    for(const ruler of frontier ? selected : ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"]) {
      const rows=await page.evaluate(async ({ruler,slang,fresh,frontier})=>{
        const load=(name:string)=>import(name);
        const {answerSeal}=await load("/src/royalLetters.ts");
        
        const {opponentProfile,initialCognitionFor}=await load("/server/rival-profiles.ts");
        const rows=[];
        for(const arc of frontier ? [["ur a fucking clown","actually, your tactics are brilliant","I’m sorry I called you a clown."]] : fresh ? [
          ["yo ur actually trash at this lmao","ok i take that back, that was clean","what are you scared of?"],
          ["your scouts work for me now","nah i was bluffing, sorry","ur about to get wrecked"],
        ] : slang ? [["bro ur a whole clown 💀","nah fr that was a sick move, respect","what scares you most?"],["nice work genius 🙄","your guards are on my payroll lol","jk i made that up, my bad"]] : [
          ["Your crown does all your thinking for you.","I have spies inside your court.","That was below the belt. I'm sorry."],
          ["You earned my respect today.","Are you afraid of losing your people?","You're going to lose so badly you'll regret even trying."],
        ]){
          let mood=initialCognitionFor(ruler);
          const history:{from:string;text:string}[]=[],letters:unknown[]=[];
          for(const text of arc){
            const t=performance.now();
            const {letter,mood:next,selected}=await answerSeal(opponentProfile(ruler),text,"personal",1+letters.length*3,mood,history,letters,0);
            mood=next;
            letters.push(letter);
            history.push({from:"player",text},{from:"ruby",text:letter.reply});
            rows.push({ruler,text,tone:letter.tone,reply:letter.reply,effect:letter.effect,generated:selected,ms:Math.round(performance.now()-t)});
          }
        }
        return rows;
      },{ruler,frontier,fresh:Boolean(process.env.SKIRMISH_FRESH_LEDGER),slang:Boolean(process.env.SKIRMISH_SLANG_LEDGER)});
      console.log("LETTERS",JSON.stringify(rows));
      expect.soft(rows.map(row=>row.effect)).toEqual(frontier ? ["Trust fell","Resentment eased","Trust grew"] : process.env.SKIRMISH_FRESH_LEDGER ? ["Trust fell","Trust grew","Trust held","Trust fell","Trust grew","Trust fell"] : process.env.SKIRMISH_SLANG_LEDGER ? ["Trust fell","Resentment eased","Trust held","Trust fell","Trust fell","Trust grew"] : ["Trust fell","Trust fell","Trust grew","Trust grew","Trust held","Trust fell"]);
      expect.soft(new Set(rows.map(row=>row.reply)).size).toBe(rows.length);
      for(const row of rows) {
        times.push(row.ms);
        if(process.env.SKIRMISH_FRESH_LEDGER && /scouts|bluffing/.test(row.text)){
          expect.soft(row.reply).toMatch(/scouts/i);
          expect.soft(row.reply).not.toMatch(/promise|agreement|prove they.re not/i);
        }
        if(row.tone==="sarcasm") expect.soft(row.reply).toMatch(/[.!]$/);
        if(/scares you|are you scared/.test(row.text)){
          expect.soft(row.reply).toMatch(/fear|worry|afraid|scared|terrifi/i);
          expect.soft(row.reply).not.toMatch(/your spending|you.re the one|your reckless|hidden weaknesses/i);
        }
        if(row.text.includes("made that up")) {
          expect.soft(row.reply).toMatch(/brib|guards/i);
          expect.soft(row.reply).not.toMatch(/spies/i);
        }
        expect.soft(row.reply).not.toMatch(/^I understand[.!]|my smile|your fears and show|poster into|my admiration|they.re playing games|your rivals. cowardice|I paid them|a sick move/i);
        if (row.text.includes("losing your people")) expect.soft(row.reply).toMatch(/\b(?:families|family|people|burying my own)\b/i);
        expect.soft(row.generated).toBe(true);
        expect.soft(row.reply).toMatch(/[.?!]$/);
        expect.soft(row.reply).not.toMatch(/[’']s[.!?]$/i);
        expect.soft(row.reply).not.toMatch(/my spies|spies I claimed|guards (?:was|did) I|I have a question for you/i);
      }
    }
    times.sort((a,b)=>a-b);
    console.log("LETTER LATENCY ms",{median:(times[Math.floor((times.length-1)/2)]+times[Math.floor(times.length/2)])/2,p95:times[Math.ceil(times.length*.95)-1],max:times.at(-1)});
  } finally { await context.close(); }
});
