export const readerBytes=396475040, writerBytes=1117320736;
export type ModelStage=(message:string, loaded?:number)=>void;

async function verify(bytes:Uint8Array<ArrayBuffer>, integrity:string, signal:AbortSignal) {
  let hash:ArrayBuffer;
  if (typeof Worker === "undefined") {
    hash=await crypto.subtle.digest("SHA-256",bytes.buffer);
  } else {
    const worker=new Worker(new URL("./court-integrity.worker.ts",import.meta.url),{type:"module"});
    let cancel:()=>void=()=>{};
    try {
      const result=await new Promise<{buffer:ArrayBuffer,hash?:ArrayBuffer}>((resolve,reject)=>{
        signal.throwIfAborted();
        cancel=()=>reject(signal.reason);
        signal.addEventListener("abort",cancel,{once:true});
        worker.onerror=worker.onmessageerror=()=>reject(Error("Model verification unavailable"));
        worker.onmessage=event=>resolve(event.data);
        worker.postMessage(bytes.buffer,[bytes.buffer]);
      });
      if (!result.hash) throw Error("Model verification unavailable");
      bytes=new Uint8Array(result.buffer);
      hash=result.hash;
    } finally {
      signal.removeEventListener("abort",cancel);
      worker.terminate();
    }
  }
  return {bytes,valid:"sha256-"+btoa(String.fromCharCode(...new Uint8Array(hash)))===integrity};
}

// Chromium can reject a single 396 MB Cache entry even with several GB free.
export async function courtWeights(url:string, integrity:string, bytes:number, signal:AbortSignal, cachedOnly=false, stage?:ModelStage, name="opponent model") {
  let last=-1;
  const progress=(label:string,loaded:number)=>{
    const percent=Math.floor(loaded*100/bytes);
    if (last!==percent) stage?.(label,loaded);
    last=percent;
  };
  const cache=await globalThis.caches?.open("skirmish-court-q8-v1").catch(()=>undefined);
  const chunk=32*1024*1024;
  const key=(offset:number)=>url+"?offset="+offset;
  let data:Uint8Array<ArrayBuffer> | undefined;
  let offset=0;
  if (cache) {
    stage?.("Checking saved "+name+"…");
    // Read each response directly. Chromium can lose backing files for large cached Blobs.
    try {
      for(let i=0;i<bytes;i+=chunk) {
        signal.throwIfAborted();
        const piece=await (await cache.match(key(i)))?.arrayBuffer();
        if(!piece || piece.byteLength!==Math.min(chunk,bytes-i)) break;
        data??=new Uint8Array(bytes);
        data.set(new Uint8Array(piece),i);
        offset=i+piece.byteLength;
        progress("Reading saved "+name+"…",i+piece.byteLength);
        if(i+piece.byteLength===bytes) {
          stage?.("Verifying "+name+"…");
          const checked=await verify(data,integrity,signal);
          if (checked.valid) return checked.bytes.buffer;
          throw Error("Model integrity check failed");
        }
      }
    } catch (error) {
      signal.throwIfAborted();
      offset=0;
      data=undefined;
      if(import.meta.env.DEV) console.warn("Model cache read failed",error);
    }
  }
  if(cachedOnly) return;
  const message="Downloading "+name+" · "+Math.round(bytes/1e6)+" MB";
  let buffer=data??new Uint8Array(bytes);
  let checking:Promise<void>|undefined;
  let saving=!!cache;
  let pending=Promise.resolve();
  function save(start:number) {
    pending=pending.then(async()=>{
      if (!saving) return;
      // The worker owns the backing store until verification returns it.
      if (checking) { try { await checking; } catch { saving=false; return; } }
      try { await cache!.put(key(start),new Response(buffer.subarray(start,start+chunk))); }
      catch { saving=false; } // Storage can be restricted. The current session still works.
    });
  }
  performance.mark("qwen-download-start");
  // Resume only a contiguous prefix. No cached or downloaded bytes reach inference before verification.
  let reconnected=false;
  for (;;) {
    signal.throwIfAborted();
    stage?.(message,offset);
    const options={signal,credentials:"omit",referrerPolicy:"no-referrer"} as const;
    const response=offset ? await fetch(url,{...options,headers:{Range:"bytes="+offset+"-"}})
      .catch(()=>{signal.throwIfAborted();return undefined;}) : await fetch(url,options);
    const range=response?.headers.get("Content-Range");
    if (offset && (!response?.ok || (response.status===206 && range && range!=="bytes "+offset+"-"+(bytes-1)+"/"+bytes))) {
      await response?.body?.cancel().catch(()=>undefined);
      offset=0;
      continue;
    }
    if(!response?.ok || !response.body) throw Error("Model unavailable");
    if(response.status===200) offset=0;
    const resumed=offset>0;
    let saved=offset;
    const stream=response.body.getReader();
    try {
      while(true) {
        const {done,value}=await stream.read();
        if(done) break;
        signal.throwIfAborted();
        if(offset+value.length>bytes) throw Error("Oversized model");
        buffer.set(value,offset);
        offset+=value.length;
        progress(message,offset);
        while(saved+chunk<=offset && saved+chunk<bytes) {
          save(saved);
          saved+=chunk;
        }
      }
    } catch (error) {
      signal.throwIfAborted();
      // A dropped connection can resume immediately from the last full piece in memory.
      if (!(error instanceof TypeError) || !saved || reconnected) throw error;
      reconnected=true;
      offset=saved;
      continue;
    } finally { await stream.cancel().catch(()=>undefined); }
    if(offset!==bytes) throw Error("Incomplete model");
    stage?.("Verifying "+name+"…");
    let valid=false;
    checking=verify(buffer,integrity,signal).then(result=>{
      buffer=result.bytes;
      valid=result.valid;
    });
    try { await checking; }
    finally { checking=undefined; }
    if (!valid) {
      if (!resumed) throw Error("Model integrity check failed");
      offset=0;
      continue;
    }
    signal.throwIfAborted();
    performance.mark("qwen-download-complete");
    if(cache) {
      save(saved);
      // Starting the dialogue worker while writing large chunks can exhaust Chromium Blob storage.
      const finished=pending.then(()=>{if(saving) performance.mark("qwen-cache-finished");});
      if(bytes===writerBytes) {
        stage?.("Saving dialogue model…");
        await Promise.race([finished,new Promise(resolve=>setTimeout(resolve,4000))]);
        // The writer patches its private buffer next. Never cache a patched chunk under the base hash.
        saving=false;
      }
    }
    return buffer.buffer;
  }
}
