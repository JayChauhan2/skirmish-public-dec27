import {expect,it} from "vitest";
import {readFileSync} from "node:fs";
import {tuneWriter} from "../src/courtTuning";
import {writerBytes} from "../src/courtWeights";

it("only changes the five trained tensors in each of the last sixteen Qwen blocks",async()=>{
  const patch=new Uint8Array(readFileSync("src/court-tuning.bin"));
  const buffer=new ArrayBuffer(writerBytes);
  await tuneWriter(buffer,patch);
  const view=new DataView(patch.buffer);
  let i=0,end=0;
  for(let block=12;block<28;block++) {
    for(const floats of [1536,1536,256,1536,256]) {
      const offset=view.getUint32(i,true),size=view.getUint32(i+4,true);
      expect(offset).toBeGreaterThanOrEqual(end);
      expect(size).toBe(floats*4);
      expect(new Float32Array(buffer,offset,floats).every(Number.isFinite)).toBe(true);
      expect(new Uint8Array(buffer,offset,size)).toEqual(patch.subarray(i+8,i+8+size));
      end=offset+size;
      i+=size+8;
    }
  }
  expect(i).toBe(patch.length);
  patch[patch.length-1]^=1;
  await expect(tuneWriter(buffer,patch)).rejects.toThrow("weights do not match");
});

it("rejects circular taunts and reversed interception claims",async()=>{
  const {soundReply}=await import("../src/courtWriter");
  expect(soundReply("Your horse's a horse.","My horse plays better.",[])).toBe(false);
  const letter="My spies intercept your dispatches.";
  expect(soundReply("Do they read your dispatches too?",letter,[])).toBe(false);
  expect(soundReply("Which of my dispatches did they read?",letter,[])).toBe(true);
});

it("keeps the player's insult and the ruler's tactics with their respective speakers",async()=>{
  const {orientPraise}=await import("../src/courtWriter");
  expect(orientPraise("What made you reconsider my insults?","insult")).toBe("What made you reconsider your insults?");
  expect(orientPraise("How much of that praise is for your tactics?","insult","Your tactics are brilliant."))
    .toBe("How much of that praise is for my tactics?");
  expect(orientPraise("What made you praise?")).toBe("What made you praise me?");
});

it("rejects stolen agents and unsanctioned concessions",async()=>{
  const {soundReply}=await import("../src/courtWriter");
  expect(soundReply("What did your spies learn about my Hawk?","My spy goes by Hawk.",[])).toBe(false);
  expect(soundReply("I’ll protect the village if you withdraw.","Can you protect the village?",[])).toBe(false);
});

it("rejects unsigned concessions and near-verbatim repetitions",async()=>{
  const {soundReply}=await import("../src/courtWriter");
  expect(soundReply("You're right, I'll let you win this round.","You fought well.",[])).toBe(false);
  expect(soundReply("I'll be sure to keep you guessing again.","My bad.",["I'll be sure to keep you guessing."])).toBe(false);
});
