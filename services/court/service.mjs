import {createServer} from "node:http";
import {createReadStream} from "node:fs";
import {createHash} from "node:crypto";
import {getLlama,LlamaChatSession} from "node-llama-cpp";
import {readerModel,writerModel,classify,courtGrammar} from "../../server/court-models.ts";
import head from "../../src/court-head.json" with {type:"json"};

const {COURT_SECRET,READER_PATH,WRITER_PATH,PORT=5310,HOST="127.0.0.1"}=process.env;
if (!COURT_SECRET || COURT_SECRET.length<32) throw Error("Set a private COURT_SECRET of at least 32 characters");
const llama=await getLlama();
async function load(modelPath,model) {
  const digest=createHash("sha256");
  for await (const chunk of createReadStream(modelPath)) digest.update(chunk);
  if ("sha256-"+digest.digest("base64")!==model.integrity) throw Error("Wrong model file");
  return llama.loadModel({modelPath});
}
const reader=await (await load(READER_PATH,readerModel)).createEmbeddingContext({contextSize:512});
const writer=await (await load(WRITER_PATH,writerModel)).createContext({contextSize:512,sequences:8});
const grammars=await Promise.all(courtGrammar.map(grammar=>llama.createGrammar({grammar})));
async function read(input) {
  const {vector}=await reader.getEmbeddingFor(input);
  if(vector.length!==1024) throw Error("Wrong embedding width");
  // Match the browser's L2-normalized embedding before applying the shared head.
  const norm=Math.hypot(...vector);
  return classify(head,vector.map(x=>x/norm)) ?? null;
}
async function write(prompt,grammar,signal) {
  const [systemPrompt,message]=prompt.split("\n\n");
  const session=new LlamaChatSession({contextSequence:writer.getSequence(),systemPrompt});
  try {
    return await session.prompt(message,{maxTokens:44,temperature:.32,grammar:grammars[grammar],signal});
  } finally { session.dispose({disposeSequence:true}); }
}
await read("how do you plan to guard your kingdom");
await write("You are Empress Ruby.\n\nWelcome your guest.",6,AbortSignal.timeout(30000));

// Reject overload instead of mixing histories or queuing past the player's deadline.
const busy={read:0,write:0};
createServer(async(req,res)=>{
  const send=(status,result=null)=>{
    res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});
    res.end(JSON.stringify({result}));
  };
  if(req.headers.authorization!=="Bearer "+COURT_SECRET) return send(401);
  if(req.method==="GET") return send(200,true);
  if(req.method!=="POST") return send(405);
  try {
    let body="";
    req.setEncoding("utf8");
    for await (const part of req) {
      body+=part;
      if(body.length>4096) return send(413);
    }
    const {op,input,grammar}=JSON.parse(body);
    if(!["read","write"].includes(op)||typeof input!=="string" || !input ||
      input.length>(op==="read"?240:1800) || (op==="write" &&
      (!Number.isInteger(grammar)||!grammars[grammar]||input.split("\n\n").length!==2))) return send(400);
    if(busy[op]>=(op==="read"?1:8)) return send(503);
    busy[op]++;
    const controller=new AbortController();
    res.once("close",()=>controller.abort());
    try {
      const result=op==="read"?await read(input):await write(input,grammar,AbortSignal.any([controller.signal,AbortSignal.timeout(8500)]));
      send(200,result);
    } finally { busy[op]--; }
  } catch { if(!res.destroyed) send(503); }
}).listen(Number(PORT),HOST,()=>console.log("Court ready"));
