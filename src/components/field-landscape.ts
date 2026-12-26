import * as THREE from "three";
import {riverCenterX,riverHalfWidth} from "../../server/hex-board";
import type {FieldKind} from "../../server/soverin/field-events";
import {createAmbientBird} from "./AmbientBird";
import {fieldKit} from "./field-kit";
import {kingdomRoadX,type KingdomSite} from "./kingdom-roads";

export type FrontGround={
  formation?:number;
  sites?:readonly KingdomSite[];
  heightAt?:(x:number,z:number)=>number;
  realm?:number;
  link?:THREE.Vector3;
  color?:number;
  walker?:import("./kingdom-troops").KingdomTroops["walker"];
};

// Share the battlefield walker's geometry and sample its gait once per column.
// Independent strides need only matrix copies, with one draw per body part.
function fieldColumn(parent:THREE.Object3D, walker:NonNullable<FrontGround["walker"]>, coat:number, count:number,kind:FieldKind){
  const kit=fieldKit(parent,kind,coat,count);
  const rig=walker.scene.clone(true);
  const mixer=new THREE.AnimationMixer(rig);
  const clip=walker.animations[0];
  if(clip) mixer.clipAction(clip).play();
  const parts:{node:THREE.Mesh; mesh:THREE.InstancedMesh; cycle:THREE.Matrix4[]}[]=[];
  const cloth=new THREE.MeshStandardMaterial({color:coat,vertexColors:true,roughness:.94,side:THREE.DoubleSide});
  rig.traverse(node=>{
    if(!(node instanceof THREE.Mesh)) return;
    const mesh=new THREE.InstancedMesh(node.geometry,node.name==="Tunic"?cloth:node.material,count);
    mesh.name="field-walker-"+node.name;
    mesh.frustumCulled=false;
    mesh.raycast=()=>{};
    mesh.receiveShadow=true;
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const tint=new THREE.Color();
    for(let i=0;i<count;i++){
      if(node.name==="Tunic") tint.setHSL(.08+.52*(i%2),.21,.74+.25*((i*7)%11)/10);
      else tint.setHex([0xfffdfa,0xb58365,0xf6dfcc,0xd5b6a3,0xffefdd][i%5]);
      mesh.setColorAt(i,tint);
    }
    parent.add(mesh);
    parts.push({node,mesh,cycle:[]});
  });
  for(let i=0;i<32;i++){
    if(clip) mixer.setTime(i*clip.duration/32);
    rig.updateMatrixWorld(true);
    for(const part of parts) part.cycle.push(part.node.matrixWorld.clone());
  }
  mixer.stopAllAction();
  const root=new THREE.Object3D(), matrix=new THREE.Matrix4();
  const torso=parts.find(p=>p.node.name==="Tunic");
  return {
    place(i:number,x:number,y:number,z:number,yaw:number,scale:number,time:number,idle=false){
      root.position.set(x,y,z);
      root.rotation.y=yaw-Math.PI/2;
      root.scale.setScalar(Math.max(.0001,scale));
      root.scale.z*=1+.103*Math.sin(i*3.5);
      root.updateMatrix();
      const frame=idle?0:Math.floor(time*42+i*13)%32;
      kit.place(i,root.matrix,torso?matrix.multiplyMatrices(root.matrix,torso.cycle[frame]):root.matrix);
      for(const part of parts) part.mesh.setMatrixAt(i,matrix.multiplyMatrices(root.matrix,part.cycle[frame]));
    },
    flush(time:number){kit.flush(time);for(const {mesh} of parts) mesh.instanceMatrix.needsUpdate=true;},
    dispose(){kit.dispose();cloth.dispose();for(const {mesh} of parts) mesh.dispose();}
  };
}

// Pose one articulated bird per flock, batching the body, wrists, wings and tail.
function startledBirds(parent:THREE.Object3D,seed:number,coast:boolean){
  const bird=createAmbientBird(0,coast?"gull":"crow");
  const size=12+seed%13, direction=(seed&1)?1:-1;
  const parts:{node:THREE.Mesh;mesh:THREE.InstancedMesh;mirror:boolean}[]=[];
  bird.group.updateMatrixWorld(true);
  bird.group.traverse(node=>{
    if(!(node instanceof THREE.Mesh)) return;
    const mirror=node.matrixWorld.determinant()<0;
    if(mirror) node.geometry.scale(1,1,-1);
    const mesh=new THREE.InstancedMesh(node.geometry,node.material,size);
    mesh.name=parts.length?"flock-feathers":"startled-flock";
    mesh.frustumCulled=false;
    mesh.raycast=()=>{};
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(mesh);
    parts.push({node,mesh,mirror});
  });
  const flip=new THREE.Vector3(1,1,-1), matrix=new THREE.Matrix4();
  return {
    tick(time:number,flyer?:THREE.Vector3){
      for(let i=0;i<size;i++){
        const lane=i%3, phase=(time*.114+lane/3+.004*i)%1;
        const spread=1+phase*2;
        const x=direction*(phase-.5)*62+Math.sin(i*3.8)*spread;
        const z=lane*8-9+Math.cos(i*4.6)*spread;
        const flee=flyer?Math.max(0,1-Math.hypot(x-flyer.x,z-flyer.z)/16):0;
        bird.group.position.set(x,4+phase*7+Math.sin(i*8)+flee*6,z+(lane-1)*flee*7);
        bird.group.scale.setScalar((.51+.09*Math.sin(i))*Math.min(1,Math.sin(phase*Math.PI)*4));
        bird.group.rotation.order="YXZ";
        bird.group.rotation.y=(direction<0?Math.PI:0)-direction*(lane-1)*flee*.45;
        bird.update(time*1.42+i*.634,.21*Math.sin(time+i),.12+flee*.26);
        bird.group.updateMatrixWorld();
        for(const {node,mesh,mirror} of parts){
          mesh.setMatrixAt(i,mirror?matrix.copy(node.matrixWorld).scale(flip):node.matrixWorld);
        }
      }
      for(const {mesh} of parts) mesh.instanceMatrix.needsUpdate=true;
    },
    dispose(){for(const {mesh} of parts) mesh.dispose();bird.dispose();}
  };
}

// One front per incident. World coordinates keep wind, routes and river currents
// anchored when the camera pans. Only the marked garrison resolves casualties.
export function fieldLandscape(parent:THREE.Object3D,kind:FieldKind,map:THREE.DataTexture,ground:FrontGround){
  const {x,z}=parent.position;
  const river=kind==="Flash flood", ice=kind==="Blizzard", sand=kind==="Sandstorm";
  const dragon=kind==="Dragon", smoke=dragon || kind==="Wildfire";
  const signal=kind==="Signal fires", spies=kind==="Saboteurs";
  const seed=ground.formation??0;
  const raid=kind==="Raiders";
  const birds=smoke || river || raid ? startledBirds(parent,seed,river) : undefined;
  const march=raid || kind==="Escort" || spies || kind==="Rescue" || kind==="Volunteers";
  const side=x>riverCenterX(z)?1:-1;
  const link=ground.link;
  const count=spies && ground.walker?4+seed%3:march?16+seed%9:signal?16:river?96:88;
  // Break up the edges of clouds without a screen-space filter or texture fetch.
  const soft=map.image.data as Uint8Array;
  const pixels=soft.slice();
  for(let i=0;i<4096;i++){
    const a=i%64,b=i>>6;
    const billow=Math.sin(a*.22+Math.cos(b*.18)*2)+Math.sin(b*.29+a*.18)+.5*Math.cos(a*.58-b*.4);
    const grit=Math.sin(a*13.82+b*75.26);
    pixels[4*i+3]*=.62+billow*.12+grit*.07;
  }
  const texture=new THREE.DataTexture(pixels,64,64);
  texture.magFilter=texture.minFilter=THREE.LinearFilter;
  texture.needsUpdate=true;
  const veilGeo=new THREE.PlaneGeometry();
  const veilMat=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,side:THREE.DoubleSide,
    blending:signal?THREE.AdditiveBlending:THREE.NormalBlending});
  veilMat.forceSinglePass=true;
  const mist=new THREE.InstancedMesh(veilGeo,veilMat,count);
  const geo=march?new THREE.IcosahedronGeometry(1,0):new THREE.PlaneGeometry(2,2);
  const mat=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,map:march?null:map,side:THREE.DoubleSide});
  mat.forceSinglePass=true;
  const motes=new THREE.InstancedMesh(geo,mat,march?count*4:count*2);
  for(const m of [mist,motes]){
    m.name=m===mist?"valley-front":"valley-trace";
    m.frustumCulled=false;
    m.raycast=()=>{};
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(m);
  }
  const cloud=river?0x72d8ee:ice?0xe8f7ff:sand?0xf2bc74:smoke?0x382e32:signal?0xff8a29:spies?0x40283e:0xe6c990;
  const spark=river?0xcaf6ff:ice?0xffffff:sand?0xf0c285:smoke?0xff8225:0xffda70;
  const coat=raid?(ground.color??0x962922):spies?0x271d32:kind==="Rescue"?0xfff2d8:ground.color??0x2cbb83;
  const column=march && ground.walker ? fieldColumn(parent,ground.walker,coat,count+(spies?3:8),kind) : undefined;
  motes.visible=!column;
  const point=new THREE.Object3D();
  const samples=Array.from({length:count},(_,i)=>{
    mist.setColorAt(i,new THREE.Color(dragon && i===0?0x190e1c:sand && i<24?0xb27543:cloud));
    const parts=march?4:2;
    for(let j=0;j<parts;j++) motes.setColorAt(i*parts+j,new THREE.Color(
      march ? j===0?coat:j===1?(spies?0x625072:0xffde91):j===2?0x432c21:spies?0xff9633:coat : spark));
    const jitter=Math.sin(i*44.31+seed)*3127;
    const cross=jitter-Math.floor(jitter);
    const spacing=march?(i+cross*(spies?.6:.29))/count:i*.618034;
    return {seed:(spacing+seed*.000137)%1,cross,offset:Math.sin(i*13.1)};
  });
  // A return lane keeps full-size actors on the ground through both turns.
  const speed=raid?2.5:spies?1.85:1.45;
  const path:THREE.Vector3[]=[];
  const sites=ground.sites??[];
  const clearance=column ? sites.find(s=>Math.hypot(s.x-x,s.z-z)<.2)?.radius??2.75 : 2.75;
  const neighbors=column ? sites.filter(s=>Math.hypot(s.x-x,s.z-z)<s.radius+18) : [];
  function clearSite(p:THREE.Vector3,nearby:readonly KingdomSite[]){
    for(const site of nearby){
      const dx=p.x-site.x,dz=p.z-site.z,r=site.radius+.52;
      if(dx*dx+dz*dz>=r*r) continue;
      const length=Math.hypot(dx,dz);
      p.x=site.x+(length?dx/length:1)*r;
      p.z=site.z+(length?dz/length:0)*r;
    }
  }
  let pace=0;
  if(march){
    const points:THREE.Vector3[]=[];
    const radius=spies?1.72:1.34, sign=z>0?1:-1;
    const length=Math.min(75,Math.abs(z)+39);
    for(const lane of [-1,1]){
      for(let i=0;i<=40;i++){
        const pz=z-sign*length*(lane<0?1-i/40:i/40);
        points.push(new THREE.Vector3(kingdomRoadX(pz,side,ground.realm)+lane*radius,0,pz));
      }
      const end=points[points.length-1];
      for(let j=1;j<6;j++){
        const a=j*Math.PI/6;
        points.push(new THREE.Vector3(end.x+lane*radius*(Math.cos(a)-1),0,end.z-lane*sign*radius*Math.sin(a)));
      }
    }
    const road=new THREE.CatmullRomCurve3(points,true);
    road.arcLengthDivisions=512;
    pace=speed/road.getLength();
    path.push(...road.getSpacedPoints(320));
    for(const point of path) clearSite(point,sites);
  }
  const heights=[.49,1.09,1.2,2.14];
  const pos=new THREE.Vector3();
  return {
    tick(time:number,alpha:number,flyer?:THREE.Vector3){
      birds?.tick(time,flyer);
      veilMat.opacity=alpha*(column?.13:river?.84:signal?.68:smoke?.65:.46);
      mat.opacity=alpha*(march?.98:signal?.95:.74);
      for(let i=0;i<count;i++){
        const {seed,cross,offset}=samples[i];
        const phase=(seed+time*(march?pace:river?.105:signal?.27:.064+cross*.028))%1;
        const funnel=sand && i<24;
        const rise=funnel?(i/24+time*.18)%1:phase;
        const fade=Math.min(1,Math.sin(rise*Math.PI)*4);
        let px:number,py:number,pz:number,w:number,h:number;
        if(march){
          const u=phase*320, k=Math.floor(u);
          pos.lerpVectors(path[k],path[k+1],u-k);
          px=pos.x+offset*.078;pz=pos.z;
          py=(ground.heightAt?.(px,pz)??.12)+.21;
          w=column?1.6:3.7;h=column?2.2:4.6;
        }else if(funnel){
          // Lift part of the same dust sheet into a drifting, widening vortex.
          const angle=time*3.4+i*2.4, radius=.55+rise*rise*4;
          px=x-side*11+Math.sin(time*.38)*4+rise*3+Math.cos(angle)*radius;
          pz=z-7+Math.sin(angle)*radius;
          py=.3+rise*13;
          w=4+rise*9;h=4+rise*5;
        }else if(signal){
          const endX=link?.x??x-side*38,endZ=link?.z??z-25;
          px=x+(endX-x)*phase; pz=z+(endZ-z)*phase;
          py=4+Math.sin(phase*Math.PI)*7+offset*.6;
          w=3.6;h=3.6;
        }else if(river){
          pz=(phase-.5)*98;
          const reach=1+Math.exp(-(((pz-z)/15)**2))*Math.min(20,Math.abs(x-riverCenterX(z)));
          const spread=i%3===0?side*reach*cross:offset*riverHalfWidth(pz);
          px=riverCenterX(pz)+spread;
          py=.32+.11*Math.sin(time*3+i); w=6+cross*5; h=9;
        }else{
          // Two broad, staggered gusts crossing the whole valley.
          px=-92+phase*139;
          pz=(cross-.5)*87+Math.sin(phase*6+cross*3)*5;
          py=1.3+cross*3+offset*.8;
          if(smoke){
            px=x+(phase-.28)*86;
            pz=z+offset*(6+phase*21)+phase*11;
            py=1.3+phase*9;
          }
          w=(ice?24:28)+offset*8; h=(smoke?17:14)+offset*6;
        }
        point.position.set(px-x,py-parent.position.y,pz-z);
        if(funnel) point.rotation.set(-.45,.72+offset*.45,.28+offset*.35);
        else point.rotation.set(-Math.PI/2+(signal?.55:smoke?.46:0),0,ice||sand?.25+offset*.27:0);
        point.scale.set(w*fade,h*fade,1);
        if(dragon && i===0 && flyer){
          point.position.set(flyer.x+2,.34-parent.position.y,flyer.z+.9);
          point.scale.set(12,7,1);
        }
        point.updateMatrix();
        mist.setMatrixAt(i,point.matrix);
        point.rotation.set(0,0,0);
        if(march){
          if(column){
            const k=Math.floor(phase*320);
            const yaw=Math.atan2(path[k+1].x-path[k].x,path[k+1].z-path[k].z);
            column.place(i,px-x,py-.18-parent.position.y,pz-z,yaw,.94+offset*.043,time*speed*.68);
            continue;
          }
          const bob=.1*Math.sin(time*9+i);
          for(let j=0;j<4;j++){
            point.position.set(px-x+(j>=2?.32*fade:0),py-parent.position.y+(bob+heights[j])*fade,pz-z);
            if(j===0) point.scale.set(.42,.7,.4);
            if(j===1) point.scale.setScalar(.31);
            if(j===2) point.scale.set(.072,1.26,.072);
            if(j===3) point.scale.set(spies?.15:.5,spies?.16:.36,.18);
            point.scale.multiplyScalar(fade);
            point.updateMatrix();motes.setMatrixAt(i*4+j,point.matrix);
          }
        }else{
          for(let j=0;j<2;j++){
            point.position.set(px-x+j*offset*1.8,py-parent.position.y+.19+(river?0:j*1.4),pz-z+j*offset*2);
            point.rotation.set(-Math.PI/2+(river?0:.45),0,river?offset*.65:offset*.2);
            if(river) point.scale.set(.77,.28,1);
            else if(sand) point.scale.set(1.9,.13,1);
            else point.scale.setScalar(signal?.24:ice?.19:.21);
            point.scale.multiplyScalar(fade);
            point.updateMatrix();motes.setMatrixAt(i*2+j,point.matrix);
          }
        }
      }
      if(column){
        for(let i=0;i<(spies?3:8);i++){
          const side=i%2?1:-1, rank=Math.floor(i/2);
          const travel=3.4+rank*.43, elapsed=Math.max(0,time-rank*.25);
          const step=Math.min(1,elapsed*speed/travel);
          const radius=clearance+.95+i*.46;
          const a=i*2.094+(time*1.85+.42*Math.sin(time*1.3+i))/radius;
          const dx=spies?Math.cos(a)*radius:side*(.82+rank*.13+step*step*1.28);
          const dz=spies?Math.sin(a)*radius:clearance+.46+rank*1.3+travel*(1-step);
          const turn=THREE.MathUtils.smoothstep(elapsed-travel/speed,0,.86);
          const yaw=spies?-a:Math.PI-side*(.4*step+turn*(2.35+.14*Math.sin(time*.8+i)));
          pos.set(x+dx,0,z+dz);
          clearSite(pos,neighbors);
          column.place(count+i,pos.x-x,(ground.heightAt?.(pos.x,pos.z)??parent.position.y)-parent.position.y+.03,pos.z-z,
            yaw,.98+.041*Math.sin(i*5),time*speed*.68,!spies && (step===1 || step===0));
        }
        column.flush(time);

      }
      mist.instanceMatrix.needsUpdate=motes.instanceMatrix.needsUpdate=true;
    },
    dispose(){
      birds?.dispose();column?.dispose();texture.dispose();mist.dispose();motes.dispose();veilGeo.dispose();veilMat.dispose();geo.dispose();mat.dispose();
    }
  };
}
