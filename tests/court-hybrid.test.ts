import {afterEach,expect,it,vi} from "vitest";
import {courtGrammar} from "../server/court-models";

afterEach(()=>{
  vi.unstubAllGlobals();
  vi.doUnmock("../src/qwenCourt");
  vi.resetModules();
});

for (const dispose of [false,true]) it(dispose?"discards a server answer after disposal":"finishes an in-flight seal once as the local writer takes over",async()=>{
  let finish!:(r:Response)=>void;
  let ready!:()=>void;
  const local=new Promise<void>(resolve=>{ready=resolve;});
  const fetch=vi.fn(async(_url:string,init:RequestInit)=>init.method==="POST"
    ?new Promise<Response>(resolve=>{finish=resolve;})
    :Response.json({result:true}));
  vi.stubGlobal("window",{}).stubGlobal("fetch",fetch);
  vi.doMock("../src/qwenCourt",()=>({
    loadCourt:async()=>({read:async()=>"fear",close:async()=>{}}),
    loadWriter:async()=>{await local;return {write:async()=>"Local reply.",close:async()=>{}};},
  }));
  const court=await import("../src/courtReader");
  const loading=court.startCourt();
  await vi.waitFor(()=>expect(court.courtProgress().online).toBe(true));
  const pending=court.writeCourtLine("first",courtGrammar[6]);
  ready();
  await loading;
  expect(court.courtProgress().online).toBe(false);
  if(dispose) court.disposeCourt();
  finish(Response.json({result:"Server reply."}));
  expect(await pending).toBe(dispose?undefined:"Server reply.");
  expect(await court.writeCourtLine("second",courtGrammar[6])).toBe(dispose?undefined:"Local reply.");
  expect(fetch).toHaveBeenCalledTimes(2);
  court.disposeCourt();
});

it("backs off after overload and restores the hosted writer while downloads continue",async()=>{
  vi.useFakeTimers();
  try {
    const fetch=vi.fn(async(_url:string,init:RequestInit)=>init.method==="POST"
      ?new Response("",{status:503}):Response.json({result:true}));
    vi.stubGlobal("window",{}).stubGlobal("fetch",fetch);
    vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>new Promise(()=>{})}));
    const court=await import("../src/courtReader");
    void court.startCourt();
    await vi.advanceTimersByTimeAsync(0);
    expect(court.hasCourtWriter()).toBe(true);
    expect(await court.writeCourtLine("first",courtGrammar[6])).toBeUndefined();
    expect(court.hasCourtWriter()).toBe(false);
    await vi.advanceTimersByTimeAsync(15001);
    expect(court.hasCourtWriter()).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(3);
    court.disposeCourt();
  } finally {vi.useRealTimers();}
});
