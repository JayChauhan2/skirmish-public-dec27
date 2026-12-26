import {afterEach,expect,it,vi} from "vitest";
import {opponentProfile,rivalVoice} from "../server/rival-profiles";
import {initialRubyCognition} from "../server/ruby-cognition";

const profile=opponentProfile("Duke Bramble");
const voice=rivalVoice(profile);
afterEach(()=>{
  vi.useRealTimers();
  vi.resetModules();
  vi.doUnmock("../src/qwenCourt");
});

it("ignores late readings without blocking a second letter",async()=>{
  let finish!:(value:string)=>void;
  const read=vi.fn(()=>new Promise<string>(resolve=>{finish=resolve;}));
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>({read,close:async()=>{}})}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  vi.useFakeTimers();
  const reply={reply:voice.clarify};
  const pending=court.enrichLetter(reply,"a strange thought",profile,[],initialRubyCognition());
  await vi.advanceTimersByTimeAsync(381);
  await pending;
  expect(await court.readCourtTone("another thought")).toBeUndefined();
  const boast={reply:voice.clarify};
  await court.enrichLetter(boast,"I am unstoppable",profile,[{from:"ruby",text:voice.afraid}],initialRubyCognition());
  expect(boast.reply).toBe(voice.bravado);
  const lost={reply:voice.clarify};
  await court.enrichLetter(lost,"I'm totally lost in this battle",profile,[],initialRubyCognition());
  expect(lost.reply).toBe(voice.learn);
  const bored={reply:voice.clarify};
  await court.enrichLetter(bored,"this battle is boring me",profile,[],initialRubyCognition());
  expect(bored.reply).toBe(voice.impatient);
  finish("insult");
  await vi.advanceTimersByTimeAsync(100);
  expect(reply.reply).toBe(voice.clarify);
  expect(read).toHaveBeenCalledTimes(1);
  await court.disposeCourt();
});

it("keeps the original response after download failure",async()=>{
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>{throw Error("offline");}}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  expect(court.courtStatus()).toContain("unavailable");
  expect(await court.readCourtTone("anything")).toBeUndefined();
});

it("never lets a model replace orders, treaty answers, or explicit consent",async()=>{
  const read=vi.fn(async()=>"insult");
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>({read,close:async()=>{}})}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  const mood=initialRubyCognition();
  for(const text of ["yes","I surrender","a truce for two turns","send 3 from A to B","pay tribute"]) {
    const reply={reply:voice.clarify};
    await court.enrichLetter(reply,text,profile,[],mood);
    expect(reply.reply).toBe(voice.clarify);
  }
  const answer={reply:"Our truce still holds."};
  await court.enrichLetter(answer,"nonsense",profile,[],mood);
  expect(read).not.toHaveBeenCalled();
  expect(answer.reply).toBe("Our truce still holds.");
  await court.disposeCourt();
});

it("initializes before the cache finishes and refuses incomplete cache-only reads",async()=>{
  const {courtWeights}=await import("../src/courtWeights");
  const data=new Map<string,Response>();
  const size=32*1024*1024+1;
  const fetch=vi.fn(async()=>new Response(new Blob([new Uint8Array(size)])));
  let resume!:()=>void;
  const writing=new Promise<void>(resolve=>{resume=resolve;});
  vi.stubGlobal("fetch",fetch);
  vi.stubGlobal("caches",{open:async()=>({match:async(k:string)=>data.get(k)?.clone(),put:async(k:string,v:Response)=>{await writing;data.set(k,v)}})});
  try {
    const integrity="sha256-"+Buffer.from(await crypto.subtle.digest("SHA-256",new Uint8Array(size))).toString("base64");
    const load=(auto:boolean)=>courtWeights("https://example.com/test",integrity,size,new AbortController().signal,auto);
    expect(await load(true)).toBeUndefined();
    expect((await load(false))?.byteLength).toBe(size);
    expect(data.size).toBe(0);
    resume();
    await vi.waitFor(()=>expect(data.size).toBe(2));
    expect((await load(true))?.byteLength).toBe(size);
    data.delete("https://example.com/test?offset=33554432");
    expect(await load(true)).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally { vi.unstubAllGlobals(); }
});

it("answers the subject of different insults, even with the same model label",async()=>{
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>({read:async()=>"insult",close:async()=>{}})}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  const history:{from:"ruby";text:string}[]=[];
  for(const [text,line] of [["your mom","kin"],["that crown","crown"],["clown","jester"],["zero brains","wit"]] as const){
    const answer={reply:voice.clarify};
    await court.enrichLetter(answer,text,profile,history,initialRubyCognition());
    expect(answer.reply).toBe(voice[line]);
    history.push({from:"ruby",text:answer.reply});
  }
  await court.disposeCourt();
});

it("returns one reading for a boast and preserves an existing ruler response",async()=>{
  const read=vi.fn(async()=>"boast");
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>({read,close:async()=>{}})}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  const answer={reply:voice.brag};
  expect(await court.enrichLetter(answer,"im literally unbeatable",profile,[],initialRubyCognition())).toBe("boast");
  expect(answer.reply).toBe(voice.brag);
  expect(read).toHaveBeenCalledTimes(1);
  await court.disposeCourt();
});

it("warms Qwen once per page even with a legacy opt-out",async()=>{
  const close=vi.fn(async()=>{});
  const loadCourt=vi.fn(async()=>({read:async()=>"fear",close}));
  vi.doMock("../src/qwenCourt",()=>({loadCourt}));
  const storage=new Map([["skirmish.qwen.enabled","0"]]);
  vi.stubGlobal("localStorage",{getItem:(k:string)=>storage.get(k),setItem:(k:string,v:string)=>storage.set(k,v)});
  try {
    const court=await import("../src/courtReader");
    await Promise.all([court.startCourt(),court.startCourt()]);
    expect(loadCourt).toHaveBeenCalledTimes(1);
    expect(await court.readCourtTone("my hands shake")).toBe("fear");
    await court.disposeCourt();
    expect(close).toHaveBeenCalledOnce();
    vi.resetModules();
    const next=await import("../src/courtReader");
    await next.startCourt();
    expect(loadCourt).toHaveBeenCalledTimes(2);
    expect(next.courtStatus()).toContain("active");
  } finally { vi.unstubAllGlobals(); }
});

it("falls back on a failed automatic download without retrying on remount",async()=>{
  const loadCourt=vi.fn(async()=>{throw Error("offline");});
  vi.doMock("../src/qwenCourt",()=>({loadCourt}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  await court.startCourt();
  expect(loadCourt).toHaveBeenCalledTimes(1);
  expect(court.courtStatus()).toContain("unavailable");
  expect(await court.readCourtTone("hello")).toBeUndefined();
  court.disposeCourt();
  await court.startCourt();
  expect(loadCourt).toHaveBeenCalledTimes(2);
});

it("reads a reversal in context without dragging it across a topic change",async()=>{
  const read=vi.fn(async()=>"fear");
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>({read,close:async()=>{}})}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  for (const ruler of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const) {
    const rival=opponentProfile(ruler);
    const v=rivalVoice(rival);
    for(const [prior,expected] of [[[v.brag],v.guardDown],[[v.brag,v.hello],v.afraid]] as const){
      const answer={reply:v.afraid,mind:{chat:[{from:"ruby",text:v.afraid}]}};
      await court.enrichLetter(answer,"my knees are rattling",rival,prior.map(text=>({from:"ruby",text})),initialRubyCognition());
      expect(answer.reply).toBe(expected);
      expect(answer.mind.chat[0].text).toBe(expected);
    }
  }
  await court.disposeCourt();
});

it("reuses only the tone and changes the response with history, then clears it when disabled",async()=>{
  const read=vi.fn(async()=>"sarcasm");
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>({read,close:async()=>{}})}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  const answer={reply:voice.clarify};
  await court.enrichLetter(answer,"how very literal",profile,[],initialRubyCognition());
  expect(answer.reply).toBe(voice.dry);
  answer.reply=voice.clarify;
  await court.enrichLetter(answer,"How very literal!",profile,[{from:"ruby",text:voice.compliment}],initialRubyCognition());
  expect(answer.reply).toBe(voice.irony);
  expect(read).toHaveBeenCalledTimes(1);
  await court.disposeCourt();
  await court.startCourt();
  await court.readCourtTone("how very literal");
  expect(read).toHaveBeenCalledTimes(2);
  await court.disposeCourt();
});

it("keeps eye rolls distinct from sincere praise in the tone cache",async()=>{
  const read=vi.fn(async (_line:string)=>"praise");
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>({read,close:async()=>{}})}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  expect(await court.readCourtTone("well played")).toBe("praise");
  const answer={reply:voice.compliment};
  await court.enrichLetter(answer,"well played 🙄",profile,[],initialRubyCognition());
  expect(answer.reply).toBe(voice.dry);
  expect(await court.readCourtTone("well played")).toBe("praise");
  expect(read).toHaveBeenCalledTimes(2);
  await court.disposeCourt();
});

it("reconsiders the same letter after a capture, a retake and a change in trust",async()=>{
  const read=vi.fn(async (input:string)=>input==="i admire you"?"praise":"boast");
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>({read,close:async()=>{}})}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  const voices=new Set<string>();
  for (const ruler of ["Empress Ruby","Queen Marigold","Duke Bramble","Lord Cinder"] as const) {
    const rival=opponentProfile(ruler), v=rivalVoice(rival);
    const site={name:"s7",displayName:"M",kind:"outpost",owner:"player",troops:1};
    const memory={playerBrokeDeals:0,playerHonoredDeals:1};
    const context={monuments:[site],playerEvents:[{target:"s7",kind:"attack" as const}],diplomacy:{memory}};
    const ask=async (text:string)=>{
      const answer={reply:v.clarify,mind:{chat:[{from:"ruby",text:v.clarify}]}};
      await court.enrichLetter(answer,text,rival,[],initialRubyCognition(),context);
      expect(answer.mind.chat[0].text).toBe(answer.reply);
      return answer.reply;
    };
    const boast=await ask("im untouchable");
    expect(boast).toContain("Outpost M");
    expect(boast).toContain("one guard");
    voices.add(boast);
    site.owner="ruby";
    expect(await ask("im untouchable")).toContain("I hold it now");
    expect(await ask("i admire you")).toBe(v.honor);
    memory.playerBrokeDeals++;
    expect(await ask("i admire you")).toBe(v.breach);
  }
  expect(voices.size).toBe(4);
  expect(read).toHaveBeenCalledTimes(2);
  await court.disposeCourt();
});

it("reports real loading stages and ignores stale callbacks after cancellation",async()=>{
  let report!:(message:string)=>void;
  let finish!:()=>void;
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async (_:AbortSignal,_cached:boolean,stage:typeof report)=>{
    report=stage;
    stage("Downloading opponent model · 396 MB");
    await new Promise<void>(resolve=>{finish=resolve});
  }}));
  const court=await import("../src/courtReader");
  const pending=court.startCourt();
  await vi.waitFor(()=>expect(court.courtStatus()).toContain("Downloading"));
  court.disposeCourt();
  report("Starting opponent model…");
  finish();
  await pending;
  expect(court.courtStatus()).toContain("Preparing");
});

it("drops an unfinished, forged or cancelled field reaction and never queues a second generation",async()=>{
  let finish!:(value:string)=>void;
  const write=vi.fn(async()=>new Promise<string>(resolve=>{finish=resolve;}));
  vi.doMock("../src/qwenCourt",()=>({
    loadCourt:async()=>({read:async()=>"boast",close:async()=>{}}),
    loadWriter:async()=>({write,close:async()=>{}}),
  }));
  const court=await import("../src/courtReader");
  const {marchDialogue,rememberLetter}=await import("../src/marchDialogue");
  await court.startCourt();
  const letter=rememberLetter(undefined,1,"I am inevitable","boast")!;
  expect(rememberLetter(letter,2,"who holds E")).toBe(letter);
  expect(rememberLetter(letter,2,"I take it back")).toBeUndefined();
  const ask=()=>marchDialogue(profile,initialRubyCognition(),letter,"attack","Outpost E",[],0,0);
  const first=ask();
  expect(await ask()).toBeUndefined();
  expect(write).toHaveBeenCalledTimes(1);
  finish("I remember that boast. What’s");
  expect(await first).toBeUndefined();
  const clipped=ask();
  finish("What’s SITE worth to");
  expect(await clipped).toBeUndefined();
  const forged=ask();
  finish("I surrender. Take Outpost E.");
  expect(await forged).toBeUndefined();
  const retry=ask();
  const before=write.mock.calls.length;
  finish("Was SITE worth losing the game?");
  await vi.waitFor(()=>expect(write).toHaveBeenCalledTimes(before+1));
  finish("Was SITE worth that risk?");
  expect(await retry).toBe("Was Outpost E worth that risk?");
  const valid=ask();
  finish("What’s SITE worth to you?");
  expect(await valid).toBe("What’s Outpost E worth to you?");
  const late=ask();
  await court.disposeCourt();
  finish("What’s SITE worth to you?");
  expect(await late).toBeUndefined();
});

it("recovers the next letter if the previous read clears just after its deadline",async()=>{
  vi.useFakeTimers();
  const read=vi.fn().mockImplementationOnce(()=>new Promise(resolve=>setTimeout(()=>resolve("insult"),410))).mockResolvedValue("fear");
  vi.doMock("../src/qwenCourt",()=>({loadCourt:async()=>({read,close:async()=>{}})}));
  const court=await import("../src/courtReader");
  await court.startCourt();
  const first=court.readCourtTone("a long thought");
  await vi.advanceTimersByTimeAsync(381);
  expect(await first).toBeUndefined();
  const answer={reply:voice.clarify};
  const next=court.enrichLetter(answer,"my knees are knocking",profile,[],initialRubyCognition());
  await vi.advanceTimersByTimeAsync(81);
  await next;
  expect(answer.reply).toBe(voice.afraid);
  await court.disposeCourt();
});

it("rejects short, oversized and altered streams before model initialization",async()=>{
  const {courtWeights}=await import("../src/courtWeights");
  const integrity="sha256-"+Buffer.from(await crypto.subtle.digest("SHA-256",new Uint8Array([1,2]))).toString("base64");
  try {
    for(const [input,reason] of [[[1],"Incomplete"],[[1,2,3],"Oversized"],[[1,3],"integrity"]] as const) {
      vi.stubGlobal("fetch",async()=>new Response(new Uint8Array(input)));
      await expect(courtWeights("https://example.com/test",integrity,2,new AbortController().signal)).rejects.toThrow(reason);
    }
  } finally { vi.unstubAllGlobals(); }
});

it("releases a seal at its deadline even if the writer ignores abort",async()=>{
  let finish!:(value:string)=>void;
  const write=vi.fn(async()=>new Promise<string>(resolve=>{finish=resolve;}));
  vi.doMock("../src/qwenCourt",()=>({
    loadCourt:async()=>({read:async()=>"boast",close:async()=>{}}),
    loadWriter:async()=>({write,close:async()=>{}}),
  }));
  const court=await import("../src/courtReader");
  await court.startCourt();
  vi.useFakeTimers();
  const pending=court.writeCourtLine("test","test",50);
  await vi.advanceTimersByTimeAsync(51);
  expect(await pending).toBeUndefined();
  expect(await court.writeCourtLine("next","test")).toBeUndefined();
  expect(write).toHaveBeenCalledTimes(1);
  finish("too late");
  await court.disposeCourt();
});

it.each(["resume","ignored","corrupt","blocked","dropped"])("recovers interrupted model transfers when range is %s",async mode=>{
  const {courtWeights}=await import("../src/courtWeights");
  const chunk=32*1024*1024;
  const data=new Map<string,Response>();
  const file=new Uint8Array(chunk+1);
  file[chunk]=42;
  const integrity="sha256-"+Buffer.from(await crypto.subtle.digest("SHA-256",file)).toString("base64");
  const url="https://example.com/model";
  const fetch=vi.fn(async (_:string,opts:RequestInit)=>{
    if(fetch.mock.calls.length===1) {
      if(mode==="dropped") return new Response(new ReadableStream({
        start(controller){controller.enqueue(file.slice(0,chunk));},
        pull(controller){controller.error(new TypeError("Network interrupted"));},
      }));
      return new Response(file.slice(0,chunk));
    }
    if(!opts.headers || mode==="ignored") return new Response(file);
    if(mode==="blocked") throw new TypeError("CORS");
    return new Response(file.slice(chunk),{status:206,headers:{"Content-Range":"bytes "+chunk+"-"+chunk+"/"+file.length}});
  });
  vi.stubGlobal("fetch",fetch);
  vi.stubGlobal("caches",{open:async()=>({match:async(k:string)=>data.get(k)?.clone(),put:async(k:string,v:Response)=>data.set(k,v)})});
  try {
    const load=()=>courtWeights(url,integrity,file.length,new AbortController().signal);
    if(mode!=="dropped") {
      await expect(load()).rejects.toThrow("Incomplete model");
      await vi.waitFor(()=>expect(data.size).toBe(1));
    }
    if(mode==="corrupt") data.set(url+"?offset=0",new Response(new Uint8Array(chunk).fill(1)));
    expect(new Uint8Array((await load())!)[chunk]).toBe(42);
    expect(fetch.mock.calls[1][1].headers).toEqual({Range:"bytes="+chunk+"-"});
    expect(fetch).toHaveBeenCalledTimes(["corrupt","blocked"].includes(mode)?3:2);
  } finally { vi.unstubAllGlobals(); }
});
