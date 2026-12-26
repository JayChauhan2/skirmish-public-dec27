import {test,expect} from "@playwright/test";
import {openCourt} from "./openCourt";
import {frontierIds} from "../../server/frontiers";

test("local Qwen remembers three seals across the courts",async ({page})=>{
  test.skip(!process.env.SKIRMISH_TEST_QWEN,"Needs the real local reader and writer");
  await openCourt(page,"King Magnus");
  test.setTimeout(650000);
  const messages=["My spies read your mail before you do, lol.","you absolute idiot, even my horse plays better","actually your tactics are brilliant"];
  const patterns=new Set<string>();
  const openings=new Set<string>();
  for(const id of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder",...frontierIds]){
    const rows=await page.evaluate(async ({id,messages})=>{
      const load=(path:string)=>import(path);
      const {answerSeal}=await load("/src/royalLetters.ts");
      const {initialCognitionFor,opponentProfile}=await load("/server/rival-profiles.ts");
      let mood=initialCognitionFor(id);
      const history:import("../../server/ruby-mind").ChatLine[]=[],letters:import("../../src/royalLetters").RoyalLetter[]=[],rows=[];
      for(const text of messages){
        const start=performance.now();
        const result=await answerSeal(opponentProfile(id),text,"personal",4+letters.length,mood,history,letters,letters.length,undefined,"They reinforced Outpost E.");
        const {letter}=result;
        rows.push({id,ms:Math.round(performance.now()-start),text,line:letter.reply,tone:letter.tone,generated:result.selected,effect:letter.effect,angrier:result.mood.grievance>mood.grievance});
        history.push({from:"player",text,tone:letter.tone},{from:"ruby",text:letter.reply});
        letters.push(letter);
        mood=result.mood;
      }
      return rows;
    },{id,messages});
    for(const row of rows)console.log("LEDGER",JSON.stringify(row));
    expect.soft(rows.map(r=>r.tone)).toEqual(["spies","insult","praise"]);
    expect.soft(rows.every(r=>r.generated)).toBe(true);
    expect.soft(rows[1].line).not.toMatch(/\bmy horse\b/i);
    expect.soft(rows.every(row=>row.line.endsWith("?"))).toBe(false);
    expect.soft(rows[0].angrier).toBe(true);
    expect.soft(rows[0].line).toMatch(/\b(?:spies|spy|guards|informants)\b/i);
    expect.soft(rows[2].line).not.toMatch(/\b(?:horse|spies)\b/i);
    expect.soft(new Set(rows.map(r=>r.line)).size).toBe(3);
    patterns.add(rows.map(row=>row.line.endsWith("?")?"Q":"S").join(""));
    openings.add(rows[0].line);
  }
  expect(patterns.size).toBeGreaterThan(1);
  expect(openings.size).toBeGreaterThan(8);
});
