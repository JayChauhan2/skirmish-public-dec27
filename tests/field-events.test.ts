import {recruitmentStep} from "../server/battle-production";
import {it,expect} from "vitest";
import {fieldReaction,fieldCover,fieldTerms,fieldMarch,resolveField,rescueAfter,relayValue,type FieldWarning,localHazard,fieldAdvice,fieldDelta,fieldResult,fieldWarning,fieldValue,type FieldHistory,type FieldKind} from "../server/soverin/field-events";
import {OPPONENT_PROFILES} from "../server/rival-profiles";

const sites=[2,3,4,5,6].map((troops,i)=>({id:String(i),kind:"outpost",owner:i%2?"player":"ruby",troops}));
it("gives all courts varied, reproducible warnings with room between them",()=>{
  const seen=new Set<string>();
  for(const ruler of Object.keys(OPPONENT_PROFILES)){
    const openers=new Set<string>();
    for(let seed=0;seed<24;seed++){
      let history:FieldHistory={};
      for(let turn=1;turn<=21;turn++){
        const run=()=>fieldWarning(String(seed),ruler,turn,turn%3/2,history,sites);
        const event=run();
        if (!event) continue;
        expect(run()).toEqual(event);
        expect(turn-(history.last?.turn??0)).toBeGreaterThanOrEqual(3);
        expect(event.kind).not.toBe(history.last?.kind);
        expect(event.target).not.toBe(history.last?.target);
        if (!history.last) openers.add(event.kind+turn);
        seen.add(event.kind);
        history={last:event,previous:history.last?.kind};
      }
    }
    expect(openers.size).toBeGreaterThan(3);
  }
  expect([...seen].sort()).toEqual(["Blizzard","Dragon","Flash flood","Sandstorm","Volunteers","Wildfire"]);
});
it("spares castles, wards, neutral settlements and homes",()=>{
  expect(fieldWarning("a","Empress Ruby",7,1,{},sites.flatMap(s=>[
    {...s,kind:"castle"},{...s,ward:true},{...s,owner:"neutral"},{...s,kind:"home"}
  ]))).toBeUndefined();
});
it("keeps the last defender, caps volunteers and reconciles partial rosters",()=>{
  for(const kind of Object.keys(fieldAdvice) as FieldKind[]) for(let troops=0;troops<=6;troops++){
    const next=fieldResult(kind,troops,["archer"]);
    expect(next.roster).toHaveLength(next.troops);
    expect(next.troops).toBeGreaterThanOrEqual(Math.min(1,troops));
    expect(next.troops).toBeLessThanOrEqual(6);
  }
  expect(fieldDelta("Dragon",4)).toBe(-2);
  expect(fieldDelta("Volunteers",5)).toBe(1);
});
it("scores evacuation, rescue and interception without rewarding unrelated moves",()=>{
  expect(fieldValue({kind:"Dragon",target:"A"},"A",5,3)).toBeGreaterThan(0);
  expect(fieldValue({kind:"Blizzard",target:"B"},"B",2,3)).toBeGreaterThan(0);
  expect(fieldValue({kind:"Volunteers",target:"B"},"B",4,2,true)).toBeGreaterThan(0);
  expect(fieldValue({kind:"Wildfire",target:"B"},"B",2,4)).toBeLessThan(0);
  expect(fieldValue({kind:"Wildfire",target:"A"},"B",2,4)).toBe(0);
});

it("uses a single local draw and releases each weather effect",async()=>{
  const {Scene,Vector3}=await import("three");
  const {spawnFieldFront,tickCombatFx}=await import("../src/components/battle-combat-fx");
  const scene=new Scene();
  for(const reduced of [false,true]) for(const kind of Object.keys(fieldAdvice) as FieldKind[]){
    if (kind==="Volunteers") continue;
    const handles=[spawnFieldFront(scene,new Vector3(2,0,4),kind,reduced)];
    tickCombatFx(handles,.04);
    expect(scene.children).toHaveLength(1);
    tickCombatFx(handles,2.2);
    expect(scene.children).toHaveLength(0);
    expect(handles).toHaveLength(0);
  }
});

it("uses local weather even when coasts share desert or alpine terrain",()=>{
  expect(localHazard("Queen Nalia",9)).toBe("Flash flood");
  expect(localHazard("King Rorik",9)).toBe("Flash flood");
  expect(localHazard("Queen Astrid",9)).toBe("Blizzard");
  expect(localHazard("Sultan Azran",9)).toBe("Sandstorm");
  expect(localHazard("Lord Cinder",9)).toBe("Wildfire");
});

const fieldSites=[
  ...sites.map((s,i)=>({...s,position:{x:i*4,z:2}})),
  {id:"H",kind:"home",owner:"player",troops:1,position:{x:0,z:0}},
];
const calm={mind:{suspicion:0,trust:.7,grievance:0,desperation:0,sealedWord:1},marches:[],truce:false};
const hostile={...calm,mind:{suspicion:.6,trust:-.5,grievance:.4,desperation:.3,sealedWord:-1},
  tone:"spies",marches:[{kind:"attack",target:"1"},{kind:"attack",target:"2"}]};

it("changes interventions on identical boards with history, without recruiting the opponent",()=>{
  for(const ruler of Object.keys(OPPONENT_PROFILES)){
    let suspicion=0,calmSpies=0,relays=0;
    for(let n=0;n<100;n++){
      const pick=(context:typeof calm|typeof hostile)=>fieldWarning(String(n),ruler,8,.3,{},fieldSites,context);
      const event=pick(hostile)!;
      expect(pick(hostile)).toEqual(event);
      expect(event.sponsor).not.toBe(ruler);
      expect(pick({...hostile,truce:true})?.kind).not.toBe("Saboteurs");
      if (event.kind==="Saboteurs") {
        expect(event.sponsor).toBeTruthy();
        expect(event.target).toBe("H");
        suspicion++;
      }
      if (event.kind==="Signal fires") {
        expect(event.link).toBeTruthy();
        expect(event.link).not.toBe(event.target);
        relays++;
      }
      if(pick(calm)?.kind==="Saboteurs") calmSpies++;
    }
    expect(relays).toBeGreaterThan(0);
    expect(suspicion).toBeGreaterThan(calmSpies);
  }
});

it("intercepts a relay, reverses its beneficiary on capture and keeps the cap",()=>{
  const e:FieldWarning={kind:"Signal fires",target:"0",link:"1",turn:4};
  const [a,b]=fieldSites;
  expect(resolveField(e,a,b).delta).toBe(0);
  expect(resolveField(e,{...a,owner:b.owner},b).delta).toBe(2);
  expect(resolveField(e,{...a,troops:5},{...b,owner:a.owner}).delta).toBe(1);
  // Vacant posts stay owned until captured.
  expect(resolveField(e,a,{...b,troops:0,owner:a.owner}).delta).toBe(2);
  expect(resolveField(e,a).delta).toBe(0);
  const board=sites.map(s=>({...s,name:s.id}));
  expect(relayValue(e,board,"2","1",1,1)).toBe(10);
  expect(relayValue(e,board,"2","4",1,3)).toBe(0);
});
it("stops sabotage through reinforcement or protection, and actually delays training",()=>{
  const e:FieldWarning={kind:"Saboteurs",target:"H",turn:6};
  const home=fieldSites.at(-1)!;
  for (const [site,stalled] of [[home,true],[{...home,ward:true},false],[{...home,troops:2},false]] as const){
    const outcome=resolveField(e,site);
    expect(outcome.stalled).toBe(stalled);
    expect(recruitmentStep(.8,12,outcome.stalled,false).recruited).toBe(!stalled);
    expect(outcome.delta).toBe(0);
  }
  expect(fieldValue(e,"H",1,2)).toBeGreaterThan(0);
});
it("a disaster opens one nearby rescue only after losses and requires an escort",()=>{
  const e:FieldWarning={kind:"Dragon",target:"2",turn:4};
  const rescue=(loss:number)=>rescueAfter("seed","Empress Ruby",5,e,loss,fieldSites);
  expect(rescue(0)).toBeUndefined();
  const follow=rescue(-2)!;
  expect(follow).toMatchObject({kind:"Rescue",cause:"Dragon",target:"0"});
  expect(follow.sponsor).not.toBe("Empress Ruby");
  expect(resolveField(follow,fieldSites[0]).delta).toBe(1);
  expect(resolveField(follow,{...fieldSites[0],troops:1}).delta).toBe(0);
  expect(rescueAfter("seed","Empress Ruby",6,follow,-1,fieldSites)).toBeUndefined();
});
it("keeps warnings visible until resolved without leaking a frame or a mesh",async()=>{
  const {Scene,Vector3}=await import("three");
  const {spawnFieldFront,tickCombatFx}=await import("../src/components/battle-combat-fx");
  for(const reduced of [true,false]) for(const kind of Object.keys(fieldAdvice) as FieldKind[]){
    const scene=new Scene();
    let active=true;
    const handles=[spawnFieldFront(scene,new Vector3(),kind,reduced,{active:()=>active})];
    for(const dt of [.04,3.1,20]) tickCombatFx(handles,dt);
    expect(scene.children[0].visible).toBe(true);
    active=false;
    tickCombatFx(handles,.04);
    expect(scene.children).toHaveLength(0);
    expect(handles).toHaveLength(0);
  }
});
it("a former court can honor a seal or retaliate, without transferring its allegiance on capture",()=>{
  for(const kept of [true,false]){
    const reputation={source:"Duke Bramble" as const,kept};
    const event=Array.from({length:80},(_,i)=>fieldWarning(String(i),"Empress Ruby",8,.5,{},fieldSites,
      {...(kept?calm:hostile),reputation})).find(e=>e?.oath);
    expect(event).toMatchObject({kind:kept?"Volunteers":"Saboteurs",sponsor:"Duke Bramble",oath:kept?"kept":"broken"});
    const site=fieldSites.find(s=>s.id===event!.target)!;
    expect(site.owner).toBe("player");
    expect(resolveField(event!,{...site,owner:"ruby"})).toMatchObject({delta:0,stalled:false});
    expect(resolveField(event!,site)).toMatchObject(kept?{delta:2}:{stalled:true});
  }
});
it("calculates the smallest useful march on guard, evacuation and escort thresholds",()=>{
  expect(fieldMarch({kind:"Saboteurs",guards:3,target:"B"},"A","B",5,2)).toBe(1);
  expect(fieldMarch({kind:"Dragon",target:"A"},"A","B",5,2)).toBe(2);
  expect(fieldMarch({kind:"Rescue",target:"B"},"A","B",4,1)).toBe(1);
});

it("shows the guard threshold on either side and respects Marigold's dry climate",()=>{
  expect(localHazard("Queen Marigold",5)).toBe("Sandstorm");
  for (const guards of [2,3] as const) {
    const e:FieldWarning={kind:"Saboteurs",target:"2",turn:5,guards};
    expect(fieldTerms(e)).toContain(guards+" guards");
    for(const owner of ["ruby","player"]) for(let troops=1;troops<=4;troops++)
      expect(resolveField(e,{...sites[2],owner,troops}).stalled).toBe(troops<guards);
  }
});

it("directs personal retaliation and goodwill toward the player when either side qualifies",()=>{
  const both=[...fieldSites,{id:"K",kind:"home",owner:"ruby",troops:1,position:{x:6,z:2}}];
  for(const ruler of Object.keys(OPPONENT_PROFILES)){
    let punished=0,rewarded=0;
    for(let n=0;n<100;n++){
      const spies=fieldWarning(String(n),ruler,8,.3,{},both,hostile);
      const aid=fieldWarning(String(n),ruler,8,.3,{},both,{...calm,tone:"praise"});
      if(spies?.kind==="Saboteurs"){
        expect(spies.target).toBe("H");
        punished++;
      }
      if(aid?.kind==="Volunteers"){
        expect(both.find(s=>s.id===aid.target)?.owner).toBe("player");
        rewarded++;
      }
    }
    expect(Math.min(punished,rewarded)).toBeGreaterThan(0);
  }
});

it("keeps the dragon still in reduced motion and releases its wings and mist on dismissal",async()=>{
  const {Scene,Vector3,Mesh,InstancedMesh}=await import("three");
  const {spawnFieldFront}=await import("../src/components/battle-combat-fx");
  for(const reduced of [true,false]){
    const scene=new Scene();
    const effect=spawnFieldFront(scene,new Vector3(),"Dragon",reduced,{active:()=>true});
    effect.tick(.4);
    const [mist,wings]=scene.children[0].children;
    if(!(mist instanceof InstancedMesh) || !(wings instanceof Mesh)) throw Error("missing field layer");
    let disposed=0;
    for(const layer of [mist,wings]) layer.geometry.addEventListener("dispose",()=>disposed++);
    const positions=()=>Array.from(wings.geometry.getAttribute("position").array);
    const initial=positions();
    effect.tick(.28);
    expect(positions().every(Number.isFinite)).toBe(true);
    expect(mist.instanceMatrix.array.every(Number.isFinite)).toBe(true);
    expect(positions().some((v,i)=>v!==initial[i])).toBe(!reduced);
    effect.dispose();
    expect(disposed).toBe(2);
    expect(scene.children).toHaveLength(0);
  }
});

it("spans the landscape during warnings and removes every layer on dismissal",async()=>{
  const {Scene,Vector3,InstancedMesh,Matrix4,Box3}=await import("three");
  const {spawnFieldFront}=await import("../src/components/battle-combat-fx");
  for(const kind of Object.keys(fieldAdvice) as FieldKind[]){
    const scene=new Scene();
    const fx=spawnFieldFront(scene,new Vector3(-16,0,13),kind,false,{active:()=>true,link:new Vector3(12,0,-12)});
    fx.tick(.7);
    const front=scene.getObjectByName("valley-front");
    if(!(front instanceof InstancedMesh)) throw Error(kind);
    const bounds=new Box3();
    const matrix=new Matrix4();
    for(let i=0;i<front.count;i++){
      front.getMatrixAt(i,matrix);
      bounds.expandByPoint(new Vector3().setFromMatrixPosition(matrix));
    }
    const size=bounds.getSize(new Vector3());
    expect(Math.max(size.x,size.z),kind).toBeGreaterThan(20);
    fx.dispose();
    expect(scene.children).toHaveLength(0);
  }
});

import {playerResponse} from "../server/player-response";
import {initialRubyCognition} from "../server/ruby-cognition";
import type {MarchEvent} from "../server/player-trajectory";

it("changes encounters with recent decisions at all courts and forgets old tactics",()=>{
  const board=[...fieldSites,{...fieldSites[1],id:"L",troops:1}];
  for(const profile of Object.values(OPPONENT_PROFILES)){
    const mind={...initialRubyCognition(),...profile.fixedTraits};
    const moves=(kind:MarchEvent["kind"])=>Array.from({length:8},(_,i):MarchEvent=>({
      seq:i+1,kind,target:"1",targetKind:"outpost",commitment:.88,resistance:.55,
    }));
    const attack=moves("attack"), defend=moves("reinforce");
    const run=(marches:MarchEvent[],seed:string)=>{
      const read=playerResponse(mind,marches);
      const context={mind,marches,read,truce:false,diplomacy:read.diplomacy};
      let history:FieldHistory={};
      const log:FieldWarning[]=[];
      for(let t=1;t<=25;t++){
        const pick=()=>fieldWarning(seed,profile.id,t,.53,history,board,context);
        const event=pick();
        if(!event) continue;
        expect(event).toEqual(pick());
        expect(t-(history.last?.turn??0)).toBeGreaterThanOrEqual(2);
        expect(event.target).not.toBe(history.last?.target);
        expect(event.sponsor).not.toBe(profile.id);
        log.push(event);
        history={last:event,previous:history.last?.kind};
      }
      return log;
    };
    let pursuit=0, relief=0;
    for(let i=0;i<12;i++){
      const a=run(attack,String(i)),d=run(defend,String(i));
      const count=(log:FieldWarning[],kind:FieldKind)=>log.filter(e=>e.kind===kind).length;
      pursuit+=count(a,"Raiders")-count(d,"Raiders");
      relief+=count(d,"Escort")-count(a,"Escort");
      if(!i) expect(run([...attack,...defend],String(i))).toEqual(d);
    }
    expect(pursuit,profile.id).toBeGreaterThan(0);
    expect(relief,profile.id).toBeGreaterThan(0);
  }
});

it("respects a closed route, a fresh truce, recovery and both raider counters",()=>{
  const context={...hostile,read:{pressure:1,risk:1,counter:1,loyalty:0}};
  for(let i=0;i<60;i++){
    const blocked=fieldWarning(String(i),"Empress Ruby",9,.7,{},fieldSites,{...context,canRespond:()=>false});
    const recovering=fieldWarning(String(i),"Empress Ruby",9,.7,{lossTurn:7},fieldSites,context);
    for(const e of [blocked,recovering]) expect(["Signal fires","Volunteers"]).toContain(e?.kind);
  }
  const raid:FieldWarning={kind:"Raiders",target:"1",turn:5};
  const site=fieldSites[1];
  expect(resolveField(raid,site).delta).toBe(-1);
  expect(resolveField(raid,site,undefined,true).delta).toBe(0);
  expect(resolveField(raid,{...site,ward:true}).delta).toBe(0);
  for(const n of [1,4]){
    expect(resolveField(raid,{...site,troops:n}).delta).toBe(0);
    expect(fieldValue(raid,"1",3,n)).toBeGreaterThan(0);
  }
  const escort:FieldWarning={...raid,kind:"Escort"};
  expect(resolveField(escort,{...site,troops:1}).delta).toBe(0);
  expect(resolveField(escort,{...site,troops:2}).delta).toBe(2);
  expect(resolveField(escort,{...site,roster:["archer"]}).delta).toBe(0);
});

it("grounds each company, keeps scouts unmarked and freezes cloth under reduced motion",async()=>{
  const {Scene,Vector3,InstancedMesh}=await import("three");
  const {GLTFLoader}=await import("three/addons/loaders/GLTFLoader.js");
  const {readFileSync}=await import("node:fs");
  const {spawnFieldFront}=await import("../src/components/battle-combat-fx");
  const bytes=readFileSync("public/models/kingdom/walker.glb");
  const walker=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,"");
  for(const reduced of [false,true]){
    for(const kind of ["Escort","Volunteers","Raiders","Saboteurs","Rescue"] as const){
      const scene=new Scene();
      const effect=spawnFieldFront(scene,new Vector3(-16,1,13),kind,reduced,{
        walker,active:()=>true,formation:205,sites:[{x:-16,z:13,radius:6.7}],heightAt:(x,z)=>1+.01*x+.02*z
      });
      effect.tick(.37);
      const kit=scene.getObjectByName("field-kit");
      const shade=scene.getObjectByName("field-contact");
      const flag=scene.getObjectByName("field-standard");
      if(!(kit instanceof InstancedMesh && shade instanceof InstancedMesh)) throw Error(kind);
      expect(shade.count).toBe(kit.count);
      expect(scene.getObjectByName("valley-trace")?.visible).toBe(false);
      expect(kit.instanceMatrix.array.every(Number.isFinite)).toBe(true);
      for(let i=0;i<shade.count;i++){
        const [x,y,z]=shade.instanceMatrix.array.slice(i*16+12,i*16+15);
        expect(Math.hypot(x,z)).toBeGreaterThan(6.7);
        expect(y).toBeCloseTo(.01*(x-16)+.02*(z+13)+.073,4);
      }
      if(kind==="Saboteurs"){
        expect(flag).toBeUndefined();
        expect(kit.count).toBeLessThan(10);
      }else{
        if(!(flag instanceof InstancedMesh)) throw Error(kind);
        expect(flag.count).toBe(Math.ceil(kit.count/6));
        const fabric=flag.geometry.attributes.position.array as Float32Array;
        const before=fabric.slice();
        effect.tick(.25);
        expect(fabric.every((n,i)=>n===before[i])).toBe(reduced);
      }
      let disposed=false;
      kit.geometry.addEventListener("dispose",()=>disposed=true);
      effect.dispose();
      expect(disposed).toBe(true);
      expect(scene.children).toHaveLength(0);
    }
  }
});

it("reveals a warning after shader failure and drops a cancelled warning while linking",async()=>{
  const {Scene,Vector3}=await import("three");
  const {spawnFieldFront,tickCombatFx}=await import("../src/components/battle-combat-fx");
  for(const cancelled of [false,true]){
    const scene=new Scene();
    let active=true;
    const handles=[spawnFieldFront(scene,new Vector3(),"Raiders",true,{
      active:()=>active,compile:()=>Promise.reject(new Error("link failed")),
    })];
    tickCombatFx(handles,.016);
    expect(scene.children[0].visible).toBe(false);
    active=!cancelled;
    tickCombatFx(handles,.016);
    await Promise.resolve();
    tickCombatFx(handles,.016);
    if(cancelled) expect(scene.children).toHaveLength(0);
    else expect(scene.children[0].visible).toBe(true);
    active=false;
    tickCombatFx(handles,.016);
    expect(scene.children).toHaveLength(0);
  }
});

it("credits only moves that avert a real threat and respects coverage at impact",()=>{
  const raid:FieldWarning={kind:"Raiders",target:"A",turn:2};
  const site={id:"A",owner:"player",troops:2};
  expect(fieldReaction(raid,"B","A",3,2,1)).toBeUndefined();
  expect(fieldReaction(raid,"B","A",3,2,2)).toBe("guard");
  expect(fieldReaction(raid,"A","B",2,2,1)).toBe("withdraw");
  expect(fieldReaction({...raid,kind:"Escort"},"B","A",3,1,1)).toBeUndefined();
  expect(fieldReaction({...raid,kind:"Saboteurs",guards:3},"B","A",3,2,1)).toBe("guard");
  expect(fieldCover(raid,true,[])).toBeTruthy();
  expect(resolveField(raid,site,undefined,true).delta).toBe(0);
  expect(resolveField(raid,site).delta).toBe(-1);
  expect(fieldCover({...raid,kind:"Signal fires",link:"B"},false,["B"])).toBeTruthy();
  expect(fieldCover({...raid,kind:"Blizzard"},true,[])).toBeUndefined();
});
