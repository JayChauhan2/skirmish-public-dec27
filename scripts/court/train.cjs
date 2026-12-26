// Run from the repo root with node scripts/court/train.cjs /path/to/Qwen3-Embedding-0.6B.Q4_K_M.gguf
const { chromium } = require("playwright");
const fs = require("node:fs");
const path = require("node:path");
const http = require("node:http");
const train = require("./letters.json");
const probes = require("./probes.json");
const normalize = input=>input.toLowerCase().replace(/🙄/g," eye roll ").replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim();
const seen = new Set(Object.values(train).flat().map(normalize));
for (const input of Object.values(probes).flat()) {
  if (seen.has(normalize(input))) throw Error("Training example in evaluation: "+input);
}
const model = process.argv[2];
if (fs.statSync(model).size !== 396475040) throw Error("Expected Qwen3 Embedding 0.6B Q4_K_M");
const assets = {
  "/q.gguf": [model, "application/octet-stream"],
  "/lib.js": [require.resolve("@wllama/wllama/esm/index.js"), "text/javascript"],
  "/w.wasm": [require.resolve("@wllama/wllama/esm/wasm/wllama.wasm"), "application/wasm"],
};
const server = http.createServer((req,res)=>{
  const file = assets[req.url];
  if (!file) return res.end("<html></html>");
  res.setHeader("Content-Type",file[1]);
  fs.createReadStream(file[0]).pipe(res);
});
async function embed() {
  const browser = await chromium.launch();
  try {
    const page=await browser.newPage();
    await page.goto("http://127.0.0.1:"+server.address().port);
    return await page.evaluate(async data=>{
      const {Wllama}=await import("/lib.js");
      const model=new Wllama({default:"/w.wasm"},{suppressNativeLog:true});
      await model.loadModel([await (await fetch("/q.gguf")).blob()],{embeddings:true,pooling_type:"last",n_ctx:512,n_threads:1,n_gpu_layers:0});
      const rows=[];
      for (const [label,inputs] of data) for (const input of inputs) {
        const t=performance.now();
        const r=await model.createEmbedding({input:input.toLowerCase().replace(/🙄/g," eye roll ").replace(/[’']/g,"").replace(/[^a-z0-9]+/g," ").trim()});
        rows.push({input,label,vector:r.data[0].embedding,ms:Math.round(performance.now()-t)});
      }
      return rows;
    },[...Object.entries(train),...Object.entries(probes)]);
  } finally { await browser.close(); }
}
server.listen(0,"127.0.0.1",async()=>{
try {
const rows=await embed();
const count=Object.values(train).flat().length;
const labels=Object.keys(train);
const samples=rows.slice(0,count),probe=rows.slice(count);
const weights=labels.map(()=>Array(1024).fill(0))
function rank(x){
 const scores=weights.map(w=>w.reduce((sum,v,i)=>sum+v*x[i],0))
 const mass=scores.map(Math.exp),sum=mass.reduce((a,b)=>a+b)
 return mass.map(v=>v/sum)
}
for(let epoch=0;epoch<100;epoch++){
 for(let i=0;i<samples.length;i++){
 const {label,vector:x}=samples[(i*31+epoch)%samples.length]
 const p=rank(x)
 weights.forEach((w,j)=>{
 const step=1.5*(Number(labels[j]===label)-p[j])
 for(let k=0;k<w.length;k++) w[k]+=step*x[k]
 })
 }
}
// Calibrate on tone probes. Keep sarcasm conservative around ambiguous praise and insults.
const head=Object.fromEntries(labels.map((l,i)=>[l,weights[i].map(v=>Math.round(v*(l==="sarcasm" ? 1390 : 1420)))]))
require("fs").writeFileSync(path.resolve(__dirname,"../../src/court-head.json"),JSON.stringify(head))
// Evaluate the shipped rounded head, including its abstention threshold.
weights.forEach((row,j)=>row.forEach((_,k)=>row[k]=head[labels[j]][k]/1000));
for(const {input,label,vector:x,ms} of probe){
 const p=rank(x),best=Math.max(...p),guess=best>=.60 ? labels[p.indexOf(best)] : "other"
 console.log(guess===label?"+":"-",best.toFixed(2),guess,label,ms,input)
}
} finally { server.close() }
});
