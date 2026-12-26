import type {IncomingMessage,ServerResponse} from "node:http";
import {courtGrammar} from "../server/court-models.js";

let until=0;
const counts=new Map<string,number>();
let healthyUntil=0;
let checking:Promise<boolean>|undefined;

export default async function court(req:IncomingMessage & {body?:unknown},res:ServerResponse) {
  const send=(status:number,result:unknown=null)=>{
    res.writeHead(status,{"Content-Type":"application/json","Cache-Control":"no-store"});
    res.end(JSON.stringify({result}));
  };
  const {COURT_URL:url,COURT_SECRET:key,COURT_UNTIL:expires}=process.env;
  const check=req.method==="GET";
  if (!check && req.method!=="POST") return send(405);
  if (!url || !key || key.length<32 || !(url.startsWith("https://") || url==="http://127.0.0.1:5310")
      || (expires!==undefined && !(Number(expires)>Date.now()))) return send(check?200:503,false);
  const forward=async(ms:number,body?:string)=>{
    const reply=await fetch(url,{method:body?"POST":"GET",headers:{"Content-Type":"application/json",Authorization:"Bearer "+key},
      body,signal:AbortSignal.timeout(ms),redirect:"error",cache:"no-store"});
    if(!reply.ok) throw Error("Court busy");
    return (await reply.json()).result;
  };
  if(check) {
    if(Date.now()<healthyUntil) return send(200,true);
    checking??=forward(2300).then(result=>result===true).catch(()=>false).finally(()=>{checking=undefined;});
    const ready=await checking;
    if(ready) healthyUntil=Date.now()+10000;
    return send(200,ready);
  }
  if(req.headers["sec-fetch-site"]!=="same-origin" || req.headers["content-type"]?.split(";")[0]!=="application/json") return send(403);
  if(Date.now()>until){counts.clear();until=Date.now()+60000;}
  const ip=String(req.headers["x-vercel-forwarded-for"]||req.socket.remoteAddress);
  const count=counts.get(ip)??0;
  if(count>=45 || counts.size>5000) return send(429);
  counts.set(ip,count+1);
  try {
    if(Number(req.headers["content-length"])>8192) return send(413);
    let raw="";
    if(req.body===undefined) {
      req.setEncoding("utf8");
      for await(const part of req) {
        raw+=part;
        if(raw.length>4096) return send(413);
      }
    }
    const {op,input,grammar}=req.body??JSON.parse(raw);
    if(typeof input!=="string" || !input.trim() || (op==="read" ? input.length>240 :
      op!=="write" || input.length>1800 || !Number.isInteger(grammar) || !courtGrammar[grammar] ||
      !/^(?:(?:Rewrite direct speech\.|You are at war with the speaker\.) You are |You are (?:Empress Ruby|Queen Marigold|Duke Bramble|Lord Cinder), )/.test(input) || input.split("\n\n").length!==2)) return send(400);
    const result=await forward(op==="read"?800:8000,JSON.stringify({op,input,grammar:op==="write"?grammar:undefined}));
    if(result!==null && (typeof result!=="string" || result.length>500)) return send(502);
    return send(200,result);
  } catch(error) {return send(error instanceof SyntaxError?400:503);}
}
