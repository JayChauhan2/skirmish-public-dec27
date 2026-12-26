import tuning from "./court-tuning.bin?url&inline";
import {tuneWriter} from "./courtTuning";
import {readerModel,writerModel,classify,localOpenings} from "../server/court-models";
import { courtWeights, readerBytes, writerBytes, type ModelStage } from "./courtWeights";
import { Wllama } from "@wllama/wllama";
import wasm from "@wllama/wllama/esm/wasm/wllama.wasm?url";
import head from "./court-head.json";

async function loadLocal(model:Wllama,buffer:ArrayBuffer,signal:AbortSignal,options:Parameters<Wllama["loadModel"]>[1]={}) {
    // With JSPI, Wllama reads ranges on this thread via size and slice().arrayBuffer().
    // A second gigabyte in Chromium's Blob store can starve battlefield texture loads.
    // Workers without JSPI may receive a structured clone, which needs the actual bytes.
    const ranges=!!Reflect.get(WebAssembly,"Suspending");
    const local=ranges ? new Blob() : new Blob([buffer]);
    if (ranges) Object.defineProperty(local,"size",{value:buffer.byteLength});
    signal.throwIfAborted();
    local.slice=(start,end,type)=>{
      const part=Blob.prototype.slice.call(local,start,end,type);
      part.arrayBuffer=async()=>buffer.slice(start,end);
      return part;
    };
    try { await model.loadModel([local],{...options,n_ctx:512,n_threads:1,n_gpu_layers:0}); }
    finally { Reflect.deleteProperty(local,"slice"); }
}


export async function loadCourt(signal: AbortSignal, cachedOnly=false, stage?:ModelStage) {
  const blob=await courtWeights(readerModel.url,readerModel.integrity,readerBytes,signal,cachedOnly,stage);
  if(!blob) return;
  signal.throwIfAborted();
  stage?.("Starting opponent model…");
  const model = new Wllama({default:wasm},{suppressNativeLog:true});
  try {
    await loadLocal(model,blob,signal,{embeddings:true,pooling_type:"last"});
    signal.throwIfAborted();
    // Pay first-inference setup before the first player's letter starts its deadline.
    await model.createEmbedding({input:"how do you plan to guard your kingdom"});
    signal.throwIfAborted();
  } catch (error) {
    await model.exit().catch(()=>undefined);
    throw error;
  }
  return {
    close: () => model.exit(),
    async read(input:string) {
      const result = await model.createEmbedding({input});
      const vector = result.data[0].embedding;
      if (typeof vector === "string" || vector.length !== 1024) return;
      return classify(head,vector);
    },
  };
}

// Separate worker so a field remark never queues a letter behind generation.
export async function loadWriter(signal:AbortSignal, stage:ModelStage) {
  const blob=await courtWeights(writerModel.url,writerModel.integrity,writerBytes,signal,false,stage,"dialogue model");
  if (!blob) throw Error("Dialogue unavailable");
  signal.throwIfAborted();
  stage("Starting dialogue…");
  const patch=Uint8Array.from(atob(tuning.slice(tuning.indexOf(",")+1)),c=>c.charCodeAt(0));
  await tuneWriter(blob,patch);
  signal.throwIfAborted();
  const model=new Wllama({default:wasm},{suppressNativeLog:true});
  try {
    await loadLocal(model,blob,signal);
    signal.throwIfAborted();
  } catch (error) {
    await model.exit().catch(()=>undefined);
    throw error;
  }
  return {
    tuned:true,
    close:()=>model.exit(),
    async write(prompt:string,grammar:string,abortSignal:AbortSignal) {
      const [system,user]=prompt.split("\n\n");
      const opening=localOpenings.get(grammar);
      if(opening && user) {
        // The pinned Qwen2.5 writer uses ChatML. Only engine-owned text starts the assistant turn.
        const safe=(s:string)=>s.replace(/[<>]/g," ");
        const input="<|im_start|>system\n"+safe(system)+"<|im_end|>\n<|im_start|>user\n"+safe(user)+
          "<|im_end|>\n<|im_start|>assistant\n"+opening.prefix;
        const result=await model.createCompletion({prompt:input,grammar:opening.grammar,abortSignal,max_tokens:32,temperature:.25});
        const choice=result.choices[0];
        if(!choice?.text?.trim() || choice.finish_reason==="length") return;
        return opening.prefix+" "+choice.text.trim();
      }
      const response=await model.createChatCompletion({
        messages:user?[{role:"system",content:system},{role:"user",content:user}]:[{role:"user",content:prompt}],grammar,abortSignal,max_tokens:44,temperature:.32,
      });
      return response.choices[0]?.message.content;
    },
  };
}
