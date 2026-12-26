/**
 * Battle combat visuals: archer arrows and thrown potions.
 * RubyBattleMap owns the scene; this module only builds short-lived meshes.
 */

import * as THREE from "three";
import { dragonPatrol } from "../dragonStrike";
import { fieldLandscape, type FrontGround } from "./field-landscape";
import { footprintGeometry } from "./HexGeometry";
import { hexOutline, siteFootprint } from "../../server/hex-layout";

export type FxHandle = {
  /** Call each frame with dt seconds. Returns false when finished. */
  tick: (dt: number) => boolean;
  dispose: () => void;
};

export const ARROW_DRAW_SECONDS=.65;
export const arrowFlightSeconds=(distance:number)=>THREE.MathUtils.clamp(distance/24,1.05,2.25);

/** A readable shaft, head and fletching following a ballistic arc. */
export const spawnArrowFlight=(scene:THREE.Scene,from:THREE.Vector3,to:THREE.Vector3,duration=1.2,color=0xf0e6c8,options?:{delay?:number;release?:()=>THREE.Vector3;impact?:()=>void}):FxHandle=>{
  const group=new THREE.Group();group.name='flying-arrow';group.scale.setScalar(1.25);group.visible=false;scene.add(group);
  const shaftMat=new THREE.MeshBasicMaterial({color:0xd7b477,toneMapped:false});
  const bright=new THREE.MeshBasicMaterial({color,toneMapped:false});
  const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1.45,6),shaftMat);group.add(shaft);
  const head=new THREE.Mesh(new THREE.ConeGeometry(.13,.33,4),bright);head.position.y=.88;group.add(head);
  for(const angle of [0,Math.PI/2]) {
    const vane=new THREE.Mesh(new THREE.BoxGeometry(.30,.35,.025),bright);vane.position.y=-.60;vane.rotation.y=angle;group.add(vane);
  }
  const trail=new THREE.Mesh(new THREE.CylinderGeometry(.016,.055,1.15,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.40,depthWrite:false,toneMapped:false}));trail.position.y=-1.30;group.add(trail);
  group.traverse(o=>{o.raycast=()=>{};});
  const start=from.clone(),end=to.clone(),mid=from.clone().lerp(to,.5),look=new THREE.Vector3();
  let age=0,released=false,impacted=false,disposed=false;
  const delay=options?.delay??0;
  let spark:THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>|undefined;
  const dispose=()=>{
    if(disposed)return;disposed=true;scene.remove(group);
    group.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});shaftMat.dispose();bright.dispose();trail.material.dispose();
    if(spark){scene.remove(spark);spark.geometry.dispose();spark.material.dispose();}
  };
  return {tick(dt){
    if(disposed)return false;age+=dt;
    if(age<delay)return true;
    if(!released){released=true;if(options?.release)start.copy(options.release());mid.copy(start).lerp(end,.5);mid.y+=Math.max(18,start.distanceTo(end)*.50);}
    const u=Math.min(1,(age-delay)/duration),a=1-u;
    if(!impacted){
      group.visible=true;group.position.set(a*a*start.x+2*a*u*mid.x+u*u*end.x,a*a*start.y+2*a*u*mid.y+u*u*end.y,a*a*start.z+2*a*u*mid.z+u*u*end.z);
      look.copy(mid).sub(start).multiplyScalar(2*a).addScaledVector(end.clone().sub(mid),2*u).normalize();
      group.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),look);
      if(u<1)return true;
      impacted=true;group.visible=false;options?.impact?.();
      spark=new THREE.Mesh(new THREE.SphereGeometry(.21,8,6),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.9,toneMapped:false}));spark.position.copy(end);scene.add(spark);
    }
    const fade=(age-delay-duration)/.35;
    if(spark){spark.scale.setScalar(1+fade*2);spark.material.opacity=Math.max(0,.9*(1-fade));}
    if(fade<1)return true;dispose();return false;
  },dispose};
};

export const spawnArcherVolley=(scene:THREE.Scene,origins:THREE.Vector3[],target:THREE.Vector3,color=0xf0e6c8,options?:{release?:(index:number)=>THREE.Vector3;impact?:(index:number)=>void;complete?:()=>void}):FxHandle=>{
  const duration=arrowFlightSeconds(Math.max(0,...origins.map(origin=>origin.distanceTo(target))));
  const flights=origins.map((origin,index)=>spawnArrowFlight(scene,origin,target.clone().add(new THREE.Vector3((index%3-1)*.45,.15,(index%2)*.30)),duration,color,{
    delay:ARROW_DRAW_SECONDS+index*.06,
    release:options?.release?()=>options.release!(index):undefined,
    impact:()=>options?.impact?.(index),
  }));
  let completed=false;
  return {tick(dt){
    let alive=false;for(const flight of flights)if(flight.tick(dt))alive=true;
    if(!alive&&!completed){completed=true;options?.complete?.();}return alive;
  },dispose(){flights.forEach(f=>f.dispose());}};
};

/**
 * A spear-flash charge for lancers: longer, brighter streaks that rush the
 * target, plus a brief tip spark at the far end.
 */
export const spawnLancerCharge = (
  scene: THREE.Scene,
  origins: THREE.Vector3[],
  target: THREE.Vector3,
  color = 0xc9a0ff,
): FxHandle => {
  const spears = origins.slice(0, 6).map((origin, index) => {
    const dir = target.clone().sub(origin);
    const length = Math.min(5.5, Math.max(2.2, dir.length() * 0.32));
    if (dir.lengthSq() < 0.0001) dir.set(0, 0, 1);
    else dir.normalize();
    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.11, length, 5),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.95,
      }),
    );
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.16, 0.42, 5),
      new THREE.MeshBasicMaterial({ color: 0xfff4d6 }),
    );
    tip.position.y = length * 0.5 + 0.18;
    shaft.add(tip);
    shaft.position.copy(origin).addScaledVector(dir, length * 0.2);
    shaft.position.y += 0.55 + index * 0.06;
    shaft.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    scene.add(shaft);
    return {
      shaft,
      dir: dir.clone(),
      born: index * 0.05,
      travel: 0,
    };
  });
  let age = 0;
  return {
    tick: (dt) => {
      age += dt;
      let alive = false;
      for (const spear of spears) {
        const local = age - spear.born;
        if (local < 0) {
          alive = true;
          spear.shaft.visible = false;
          continue;
        }
        spear.shaft.visible = true;
        spear.travel += dt * 9;
        spear.shaft.position.addScaledVector(spear.dir, dt * 9);
        const mat = spear.shaft.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, 0.95 - local * 1.8);
        if (local < 0.48) alive = true;
      }
      return alive;
    },
    dispose: () => {
      for (const spear of spears) {
        scene.remove(spear.shaft);
        spear.shaft.traverse((child) => {
          if (child instanceof THREE.Mesh) {
            child.geometry.dispose();
            (child.material as THREE.Material).dispose();
          }
        });
      }
    },
  };
};

/** A short forward dash streak for scouts. Origins near the marching bodies. */
export const spawnScoutDash = (
  scene: THREE.Scene,
  origins: THREE.Vector3[],
  target: THREE.Vector3,
  color = 0x7ec8e3,
): FxHandle => {
  const streaks = origins.slice(0, 6).map((origin, index) => {
    const dir = target.clone().sub(origin);
    const length = Math.min(4.2, Math.max(1.4, dir.length() * 0.22));
    if (dir.lengthSq() < 0.0001) dir.set(0, 0, 1);
    else dir.normalize();
    const mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.14, length, 5),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.9,
      }),
    );
    mesh.position.copy(origin).addScaledVector(dir, length * 0.35);
    mesh.position.y += 0.3 + index * 0.05;
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    scene.add(mesh);
    return { mesh, born: index * 0.04 };
  });
  let age = 0;
  return {
    tick: (dt) => {
      age += dt;
      let alive = false;
      for (const streak of streaks) {
        const local = age - streak.born;
        if (local < 0) {
          alive = true;
          streak.mesh.visible = false;
          continue;
        }
        streak.mesh.visible = true;
        const mat = streak.mesh.material as THREE.MeshBasicMaterial;
        mat.opacity = Math.max(0, 0.9 - local * 2.4);
        streak.mesh.scale.y = 1 + local * 1.8;
        if (local < 0.38) alive = true;
      }
      return alive;
    },
    dispose: () => {
      for (const streak of streaks) {
        scene.remove(streak.mesh);
        streak.mesh.geometry.dispose();
        (streak.mesh.material as THREE.Material).dispose();
      }
    },
  };
};

/**
 * A brief ground clash ring when pikemen trade blows — fills the infantry
 * attack beat that archers, lancers, and scouts already have.
 */
export const spawnPikemanClash = (
  scene: THREE.Scene,
  at: THREE.Vector3,
  color = 0x4d80b8,
): FxHandle => {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.35, 0.55, 20),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.position.copy(at);
  ring.position.y += 0.35;
  ring.rotation.x = -Math.PI / 2;
  scene.add(ring);
  const sparks = [0, 1, 2].map((i) => {
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 5, 5),
      new THREE.MeshBasicMaterial({
        color: 0xf0e6c8,
        transparent: true,
        opacity: 0.95,
      }),
    );
    const angle = (i / 3) * Math.PI * 2;
    spark.position.set(
      at.x + Math.cos(angle) * 0.4,
      at.y + 0.8,
      at.z + Math.sin(angle) * 0.4,
    );
    scene.add(spark);
    return { spark, angle };
  });
  let age = 0;
  return {
    tick: (dt) => {
      age += dt;
      ring.scale.setScalar(1 + age * 4.5);
      const mat = ring.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, 0.9 - age * 2.2);
      for (const { spark, angle } of sparks) {
        spark.position.x = at.x + Math.cos(angle) * (0.4 + age * 1.8);
        spark.position.z = at.z + Math.sin(angle) * (0.4 + age * 1.8);
        spark.position.y = at.y + 0.8 + age * 1.2;
        (spark.material as THREE.MeshBasicMaterial).opacity = Math.max(
          0,
          0.95 - age * 2.5,
        );
      }
      return age < 0.42;
    },
    dispose: () => {
      scene.remove(ring);
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      for (const { spark } of sparks) {
        scene.remove(spark);
        spark.geometry.dispose();
        (spark.material as THREE.Material).dispose();
      }
    },
  };
};

export type PotionKind = "rage" | "heal" | "smoke" | "haste" | "ward" | "fire" | "freeze";

/** Frost hugs the ground so it can't be mistaken for a protective ward. */
export const createIceEnclosure = (building: THREE.Object3D): THREE.Group => {
  const castle = building.userData.monumentKind === "castle";
  const kind = castle ? "castle" : "node";
  const edge = hexOutline(siteFootprint({q:0,r:0}, kind));
  const count = castle ? 22 : 11;
  const group = new THREE.Group();
  group.name = "Potion frost";
  // Keep ice aligned with the board even when a realm rotates or shrinks its model.
  group.quaternion.copy(building.getWorldQuaternion(new THREE.Quaternion())).invert();
  group.scale.setScalar(1 / building.getWorldScale(new THREE.Vector3()).x);
  group.position.y = ((castle ? Number(building.userData.hexBaseHeight) || .85 : .12) + .03) * group.scale.y;
  const frost = new THREE.Mesh(footprintGeometry(kind, true, castle ? .9 : .77), new THREE.MeshBasicMaterial({
    color: 0x96eaff, transparent: true, depthWrite: false, opacity: .83, toneMapped: false,
  }));
  frost.raycast = () => {};
  group.add(frost);

  const shards = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1, 1, 5),
    new THREE.MeshStandardMaterial({
      color: 0xffffff, emissive: 0x286490, emissiveIntensity: .25, roughness: .32,
    }),
    count,
  );
  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  for (let i = 0; i < count; i++) {
    const t = i * edge.length / count;
    const a = edge[Math.floor(t)], b = edge[(Math.floor(t) + 1) % edge.length];
    const x = THREE.MathUtils.lerp(a.x, b.x, t % 1), z = THREE.MathUtils.lerp(a.z, b.z, t % 1);
    const angle = Math.atan2(z, x);
    const distance = Math.hypot(x,z) * (castle ? .95 : .88);
    const height = .58 + ((i * 11) % 9) * (castle ? .19 : .13);
    pose.position.set(Math.cos(angle) * distance, height * .5, Math.sin(angle) * distance);
    pose.rotation.set(Math.sin(angle) * .28, angle, -Math.cos(angle) * .28);
    pose.scale.set(.22 + height * .12, height, .26 + height * .1);
    pose.updateMatrix();
    shards.setMatrixAt(i, pose.matrix);
    shards.setColorAt(i, tint.setHex(i % 3 ? 0xaee4fb : 0xe1f5ff));
  }
  shards.raycast = () => {};
  group.add(shards);
  building.add(group);
  return group;
};

const potionColor = (kind: PotionKind) =>
  kind === "rage" || kind === "fire"
    ? 0xef4444
    : kind === "heal"
      ? 0x10b981
      : kind === "haste"
        ? 0xfacc15
        : kind === "freeze" || kind === "ward"
          ? 0x38bdf8
          : 0x8a9096;

/** One draw for the projectile, its trail and the impact. No lights or texture uploads. */
export const spawnPotionThrow = (
  scene: THREE.Scene, from: THREE.Vector3, to: THREE.Vector3, kind: PotionKind,
  duration = .7, reducedMotion = false, quality = 1, castle = false,
): FxHandle => {
  const hot = kind === "fire" || kind === "rage";
  const count = reducedMotion ? 8 : quality < .8 ? 28 : 52;
  const icy = kind === "freeze";
  const geometry = new THREE.CircleGeometry(1, icy ? 4 : 12);
  const colors = new Float32Array(geometry.attributes.position.count * 4);
  for (let i = 0; i < colors.length; i += 4) colors.set([1,1,1,i === 0 ? 1 : icy ? .26 : 0], i);
  geometry.setAttribute("color",new THREE.BufferAttribute(colors,4));
  const material = new THREE.MeshBasicMaterial({
    vertexColors:true, transparent:true, depthWrite:false, toneMapped:false,
    blending:THREE.AdditiveBlending,
  });
  const sparks = new THREE.InstancedMesh(geometry,material,count);
  sparks.name = `Potion ${kind}`;
  sparks.frustumCulled = false;
  sparks.raycast = () => {};
  sparks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const core = new THREE.Color(hot ? 0xffe697 : 0xeaffff);
  const edge = new THREE.Color(hot ? 0xff3405 : potionColor(kind));
  for (let i=0;i<count;i++) sparks.setColorAt(i,i%5 < 2 ? core : edge);
  const pose = new THREE.Object3D();
  pose.rotation.x = -.82;
  const height = Math.max(3,from.distanceTo(to)*.18);
  const flight = reducedMotion ? 0 : duration;
  const life = reducedMotion ? .55 : hot ? 1.45 : .95;
  let elapsed = 0;
  sparks.visible = false;
  scene.add(sparks);
  return {
    tick(dt) {
      elapsed += dt;
      const age = elapsed - flight;
      if (age >= life) return false;
      sparks.visible = true;
      const progress = Math.max(0,age/life);
      material.opacity = .94 * (1-progress*progress);
      for (let i=0;i<count;i++) {
        const f = i/count, angle = i*2.399963;
        pose.rotation.set(-.82, 0, 0);
        if (age < 0) {
          const u = Math.max(0,(elapsed - f*.3)/flight);
          pose.position.lerpVectors(from,to,u);
          pose.position.y += u*(4*height*(1-u)+1.6) + .22*Math.sin(angle);
          pose.position.x += .22*Math.cos(angle);
          const size = (i === 0 ? 1.58 : i < count * .23 ? .86 : .4) * (1 - f);
          pose.scale.set(size, size * (hot ? 1.28 : .88), 1);
        } else {
          const column = i < count * .32;
          const rise = reducedMotion ? f : (progress * (column ? 1.45 : .92) + (i * 17 % 31) / 31) % 1;
          const spread = 1 - Math.pow(1 - progress, 3);
          const radius = (castle ? 2.45 : 1) * (hot
            ? column ? .65 + spread * .45 : .95 + spread * (1 + f * .5)
            : icy ? .4 + spread * 1.78 : kind === "heal" ? 1.8 - rise : .5 + spread * 1.7);
          const bearing = kind === "haste" && !reducedMotion ? angle + progress * 4 : angle;
          pose.position.set(to.x + radius * Math.cos(bearing),
            to.y + .32 + (icy ? Math.sin(progress * Math.PI) * (1 + f) : rise * (hot && column ? 3.7 : 2.2)),
            to.z + radius * Math.sin(bearing));
          const size = (castle ? 1.45 : 1) * (hot ? column ? 1.12 : .62 : icy ? .34 : .59) * (1 - rise * .77);
          pose.rotation.z = icy ? angle : column ? Math.sin(angle + progress * 5) * .33 : bearing;
          pose.scale.set(size, size * (hot && column ? 2.3 : icy ? 3 : 1.24), 1);
        }
        pose.updateMatrix();
        sparks.setMatrixAt(i,pose.matrix);
      }
      sparks.instanceMatrix.needsUpdate = true;
      return true;
    },
    dispose() {
      scene.remove(sparks);
      sparks.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
};

/** Drive a list of FX handles; drops finished ones. */
export const tickCombatFx = (fx: FxHandle[], dt: number) => {
  for (let i = fx.length - 1; i >= 0; i--) {
    const handle = fx[i];
    if (!handle.tick(dt)) {
      handle.dispose();
      fx.splice(i, 1);
    }
  }
};

// Soft edges for drifting spray, smoke and the light cast by a flame.
function fieldFalloff(){
  const pixels=new Uint8Array(64*64*4).fill(255);
  for(let i=0;i<4096;i++){
    const r2=((i%64-31.5)**2+((i>>6)-31.5)**2)/1024;
    pixels[4*i+3]=255*Math.max(0,1-r2)**3;
  }
  const map=new THREE.DataTexture(pixels,64,64);
  map.magFilter=map.minFilter=THREE.LinearFilter;
  map.needsUpdate=true;
  return map;
}

// A ribbed, scalloped membrane. Both wings share a single animated vertex buffer.
function dragonWings(){
  const vertices:number[]=[], colors:number[]=[];
  for(const side of [-1,1]){
    const root=[0,0,.64], wrist=[1.56,.6,1.12];
    const edge=[[3.65,.1,.42],[2.94,.14,.08],[2.77,0,-.7],[2.09,.2,-.48],
      [1.74,.03,-1.18],[1.08,.14,-.78],[.66,.06,-1.25],[0,0,-.7]];
    const face=(a:number[],b:number[],c:number[],shade:number)=>{
      const color=new THREE.Color(shade);
      for(const [x,y,z] of [a,b,c]){
        vertices.push(side*x,y,z);
        colors.push(color.r,color.g,color.b);
      }
    };
    for(let i=1;i<edge.length;i++) face(wrist,edge[i-1],edge[i],i%2?0xc83d25:0x872334);
    face(root,wrist,edge[7],0x632137);
    face(root,wrist,[1.82,.68,1.4],0x31152a);
    face(wrist,edge[0],[1.82,.68,1.4],0x471e33);
  }
  const geo=new THREE.BufferGeometry();
  const pos=new THREE.Float32BufferAttribute(vertices,3);
  geo.setAttribute("position",pos);
  geo.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  const mat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,transparent:true,depthWrite:false});
  mat.forceSinglePass=true;
  const wings=new THREE.Mesh(geo,mat);
  wings.raycast=()=>{};
  wings.frustumCulled=false;
  return {wings,flap(beat:number,opacity:number){
    mat.opacity=opacity;
    for(let i=0;i<pos.count;i++){
      const x=vertices[3*i];
      const angle=.54*Math.sin(beat-Math.abs(x)*.27);
      pos.setXY(i,x*Math.cos(angle),vertices[3*i+1]+Math.abs(x)*Math.sin(angle));
    }
    pos.needsUpdate=true;
  },dispose(){geo.dispose();mat.dispose();}};
}

// Local layers use depth testing so towers occlude the far side of the front.
export function spawnFieldFront(scene:THREE.Scene, at:THREE.Vector3, kind:import("../../server/soverin/field-events").FieldKind, reduced:boolean, warning?:FrontGround & {active:()=>boolean;standDown?:()=>boolean;secondary?:boolean;cpuFlex?:boolean;dragonKey?:string;compile?:(root:THREE.Object3D)=>Promise<unknown>}):FxHandle {
  const water=kind==="Flash flood", ice=kind==="Blizzard", sand=kind==="Sandstorm";
  const covert=kind==="Saboteurs" || kind==="Raiders", beacon=kind==="Signal fires";
  const aid=kind==="Escort" || kind==="Volunteers" || kind==="Rescue";
  const dragon=kind==="Dragon";
  const colors=covert?[0x382434,0x746782,0xb192af]:beacon?[0xffa12a,0xffed9d,0xff6824]:
    aid?[warning?.color??0x2cbb83,0xffdc81,kind==="Rescue"?0xfef5ea:0x705031]:water?[0x338eab,0xe3ffff,0x549499]:ice?[0xffffff,0xb3ddfa,0xdaefff]:
    sand?[0xb77537,0xecd394,0xc88c46]:[0xff6019,0xffbd3e,0x493638];
  const map=fieldFalloff();
  const actors=!!warning?.walker && !warning.secondary;
  const patrol=dragon && warning ? dragonPatrol(warning.dragonKey,warning.cpuFlex) : undefined;
  const soft=!aid && (!dragon || !!patrol || !warning) && (!covert || actors);
  const geo=soft?new THREE.PlaneGeometry(2,2):new THREE.IcosahedronGeometry(1,0);
  const mat=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:soft?map:null,
    side:soft?THREE.DoubleSide:THREE.FrontSide,blending:beacon?THREE.AdditiveBlending:THREE.NormalBlending});
  mat.forceSinglePass=true;
  const mesh=new THREE.InstancedMesh(geo,mat,aid?40:reduced?30:warning?54:78);
  mesh.name="field-front-"+kind;
  mesh.visible=false;
  mesh.position.copy(at);
  mesh.frustumCulled=false;
  mesh.raycast=()=>{};
  const piece=new THREE.Object3D();
  const seeds=Array.from({length:mesh.count},(_,i)=>{
    const standard=kind==="Rescue" ? 0xfff0cd : warning?.color??0x2cbb83;
    const trim=aid && i>=24 ? (i%2===0?0x573627:i%4===1?standard:0xffdb82) : undefined;
    mesh.setColorAt(i,new THREE.Color(trim??(covert && i<9 ? (i%3===2?0xffae39:0x22182e) : dragon && i<8 ? (i===1 || i===2 ? 0xa52b26 : 0x291426) : colors[i%3])));
    return {angle:i*2.4,phase:(i*.618)%1,size:.045+.085*((i*.732)%1)};
  });
  const fire=dragon || beacon || kind==="Wildfire";
  const veilGeo=new THREE.PlaneGeometry();
  const veilMat=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    blending:fire?THREE.AdditiveBlending:THREE.NormalBlending});
  veilMat.forceSinglePass=true;
  const veil=new THREE.InstancedMesh(veilGeo,veilMat,aid?8:16);
  veil.frustumCulled=false;
  veil.raycast=()=>{};
  const haze=actors && covert?0x85674c:fire?0xff7518:water?0x8de5f7:ice?0xe4f7ff:sand?0xe9b468:covert?0x4c335e:0xdbb17c;
  for(let i=0;i<veil.count;i++) veil.setColorAt(i,new THREE.Color(haze));
  mesh.add(veil);
  if(patrol) mesh.add(patrol.root);
  const membrane=dragon && warning && !patrol ? dragonWings():undefined;
  if(membrane) mesh.add(membrane.wings);
  const landscape=warning && !warning.secondary ? fieldLandscape(mesh,kind,map,warning) : undefined;
  if(actors && (aid || covert)) mesh.count=0;
  // Keep input and the warning live while the driver links new effects.
  let ready=!warning?.compile;
  let linking=0;
  if(warning?.compile){
    const reveal=()=>{ready=true;};
    mesh.visible=true;
    try { void warning.compile(mesh).then(reveal,reveal); }
    catch { reveal(); }
    mesh.visible=false;
  }
  scene.add(mesh);
  let age=0;
  return {
    tick(dt){
      if (warning && !warning.active()) return false;
      if (warning?.standDown?.()) {
        mesh.visible=false;
        return true;
      }
      if (!ready && (linking+=dt)<.5) return true;
      age+=dt;
      if (warning && reduced && mesh.visible) return true;
      mesh.visible=true;
      const t=warning ? age*.32 : age/(reduced?.75:2.1);
      if (!warning && t>=1) return false;
      const u=reduced ? .5 : warning ? t%1 : t;
      mat.opacity=warning ? (reduced ? .68 : .88*Math.min(1,age*3)) : .88*Math.sin(Math.PI*t);
      veilMat.opacity=mat.opacity*(beacon?.51:fire?.32:water?.62:actors && (aid || covert)?.12:covert?.68:.46);
      for(let i=0;i<veil.count;i++){
        const {phase,angle}=seeds[i];
        const h=(phase+u)%1;
        const e=Math.sin(h*Math.PI);
        const a=angle+(reduced?0:t)*1.4;
        if(ice || water || sand){
          piece.position.set((h-.5)*11,.55+(water?.1:phase*2),Math.sin(angle)*3.9);
          piece.scale.set(6,water?3:4,1);
        }else if(aid){
          piece.position.set(i%2?1:-1,.32,5.6-4*h);
          piece.scale.set(2.4,3,1);
        }else{
          const radius=3.4+.56*Math.sin(a*2);
          piece.position.set(beacon?(i%2?3:-3):Math.cos(a)*radius, .6+h*(beacon?4:2),beacon?0:Math.sin(a)*radius);
          piece.scale.set(3.4,fire?5:3.8,1);
        }
        piece.rotation.set(-Math.PI/2+(water||aid?0:.6*Math.cos(a)),0,0);
        piece.scale.multiplyScalar(e);
        piece.updateMatrix();
        veil.setMatrixAt(i,piece.matrix);
      }
      veil.instanceMatrix.needsUpdate=true;
      piece.rotation.set(0,0,0);
      const direction=at.x>-24?1:-1;
      const orbit=(reduced?0:age*(patrol?.profile.orbit??.56))+.13+(direction<0?Math.PI:0);
      if(patrol){
        const sin=Math.sin(orbit), cos=Math.cos(orbit);
        patrol.root.position.set(cos*23-direction*17,7+(1-direction*cos)*patrol.profile.lift,sin*18);
        patrol.root.rotation.set(-direction*sin*.15,Math.atan2(-23*sin,18*cos),-patrol.profile.bank-.12*cos,"YXZ");
        patrol.fly(reduced?0:age);
      }
      if(mesh.count) seeds.forEach(({angle,phase,size},i)=>{
        const a=angle+(warning && !reduced ? t:u)*(sand?6:2);
        const radius=2.25+phase*2.1;
        const h=(phase+u)%1;
        const envelope=Math.sin(h*Math.PI);
        if (membrane && i<8) {
          // One banking silhouette, with paired wings and a tapering tail.
          const distance=1-direction*Math.cos(orbit);
          const along=[0,1.06,1.56,1.96,-1,-1.52,-2,-2.47][i];
          const bank=i>3?.12*(i-3)*Math.sin(orbit*4+i*.45):0;
          piece.position.set(Math.cos(orbit)*(23+bank)-direction*17-Math.sin(orbit)*along,5+distance*4+(i===2?.18:0),
            Math.sin(orbit)*(18+bank)+Math.cos(orbit)*along);
          piece.rotation.set(0,-orbit,0,"YXZ");
          if (!i && membrane) {
            membrane.wings.position.copy(piece.position);
            membrane.wings.rotation.copy(piece.rotation);
            membrane.flap(orbit*8,mat.opacity);
            piece.scale.set(.54,.45,1.53);
          } else if(i<4) piece.scale.set(.32,.32,.56);
          else piece.scale.set(.5-i*.055,.5-i*.055,.57);
        } else if (beacon || covert) {
          if(covert && i<9){
            const path=Math.floor(i/3)*2.094+(reduced?0:t)*2.7;
            const hood=i%3===1, lamp=i%3===2;
            piece.position.set(Math.cos(path)*4+(lamp?.4:0),hood?1.42:lamp?.8:.69,Math.sin(path)*4);

            if(lamp) piece.scale.setScalar(.18);
            else if(hood) piece.scale.set(.46,.54,.46);
            else piece.scale.set(.61,.89,.61);
          }else{
            const width=covert ? 3.1+Math.cos(angle)*.8 : .32+h*.45;
            piece.position.set(Math.cos(a)*width+h*h*1.2+(covert?0:i%2?3:-3),.45+h*(covert ? 4.4 : 6),Math.sin(a)*width);
            const w=covert ? (.13+h*.32)*envelope : size*2.55*envelope;
            piece.scale.set(w*1.7,w*(covert?1.25:4.8),1);
            if(soft) piece.rotation.set(-.55,.72,.13*Math.sin(a));
          }
        } else if (aid) {
          // Each three instances share a march cycle (coat, helmet, shield).
          const rank=i<24 ? Math.floor(i/3) : Math.floor((i-24)/2);
          const step=((reduced?0:t)+rank/8)%1;
          const side=(rank%2?1:-1)*(kind==="Rescue"?1.2:.68);
          const bob=.07*Math.sin(step*12*Math.PI);
          const fade=Math.min(1,Math.sin(step*Math.PI)*3);
          if(i<24){
            piece.position.set(side+(i%3===2?.28:0),.65+bob+(i%3===1?.57:0),6.4-4.5*step);
            piece.scale.set(.39,i%3===0?.67:.32,i%3===2?.12:.35);
          }else{
            const bearer=rank===0 || rank===4;
            const tip=i%2===1;
            const reach=bearer?1.66:1.07;
            piece.position.set(side-(.28+(bearer && tip?.55:0))*fade,
              (bob+(tip?2*reach-.12:reach))*fade,6.4-4.5*step);
            if(bearer && tip) piece.scale.set(.86,.48,.09+.04*Math.cos(12*step));
            else piece.scale.set(tip?.075:.046,tip?.22:reach,tip?.075:.046);
          }
          piece.scale.multiplyScalar(fade);
        } else if (water) {
          const wave=(u+phase)%1;
          piece.position.set((wave-.5)*9+Math.cos(angle)*.45,.34+size*3+(i%3===1?.24:0),(phase-.5)*7);
          piece.scale.set(i%3===1?.78:2.2,size*5.3,1).multiplyScalar(Math.sin(Math.PI*wave));
          piece.rotation.set(-Math.PI/2+.28*Math.sin(a),0,.38*Math.cos(angle));
        } else if (ice || sand) {
          piece.position.set((h-.5)*9,.35+(ice?4*(1-h):phase*3)+Math.sin(a)*.47,Math.sin(i*1.73)*3.7);
          piece.scale.set(sand?size*18:size*2.9,size*2.1,1).multiplyScalar(envelope);
          piece.rotation.set(-.55,.72,ice?-.55:.12*Math.cos(a));
        } else {
          const smoke=i%3===2;
          piece.position.set(Math.cos(a)*radius+h*h,.3+h*(smoke?5:2.9),Math.sin(a)*radius);
          if(soft){
            piece.rotation.set(-.32,.72,.16*Math.sin(a)-.24);
            if(smoke) piece.scale.setScalar((.45+h*1.32)*envelope);
            else piece.scale.set(size*5.7,size*17,1).multiplyScalar(envelope);
          }else piece.scale.set(size*.9,size*2.5,size*.9).multiplyScalar(envelope);
        }
        piece.updateMatrix();
        mesh.setMatrixAt(i,piece.matrix);
      });
      landscape?.tick(reduced?0:age,mat.opacity,patrol?.root.position??membrane?.wings.position);
      mesh.instanceMatrix.needsUpdate=true;
      return true;
    },
    dispose(){
      scene.remove(mesh);
      landscape?.dispose();
      patrol?.dispose();
      membrane?.dispose();
      veil.dispose();veilGeo.dispose();veilMat.dispose();map.dispose();
      mesh.dispose();geo.dispose();mat.dispose();
    }
  };
}
