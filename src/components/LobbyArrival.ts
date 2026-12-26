import * as THREE from 'three';
import type { createLobbyHexGround } from './LobbyHexGround';

export const LOBBY_ARRIVAL_KEY='skirmish.lobby-arrival.v1';
export const LOBBY_ARRIVAL_SECONDS=2.15;

export function createLobbyArrival(island: THREE.Group, ground: THREE.Mesh, tiles: ReturnType<typeof createLobbyHexGround>, seen: boolean, onComplete:()=>void) {
  const pieces=island.children.filter(child=>child!==ground && child!==tiles.mesh && child.visible);
  const entries: {group:THREE.Group;child:THREE.Object3D;delay:number;surface:boolean}[]=[];
  let elapsed=0,started=false,complete=seen;
  const groundMaterial=ground.material as THREE.MeshStandardMaterial;
  const finish=()=>{
    if(complete)return;
    complete=true;tiles.update(2);ground.visible=true;groundMaterial.opacity=1;groundMaterial.transparent=false;
    entries.forEach(({group,child})=>{island.add(child);island.remove(group);});entries.length=0;
    onComplete();
  };
  if(!seen) {
    ground.visible=false;groundMaterial.transparent=true;groundMaterial.opacity=0;tiles.update(-1);
    pieces.sort((a,b)=>Math.hypot(a.position.x,a.position.z)-Math.hypot(b.position.x,b.position.z));
    pieces.forEach((child,index)=>{
      const group=new THREE.Group();group.name='lobby-arrival-piece';island.add(group);group.add(child);group.visible=false;
      const surface=child instanceof THREE.Mesh && (child.geometry.type==='ShapeGeometry'||Math.abs(child.rotation.x+Math.PI/2)<.01);
      entries.push({group,child,surface,delay:surface?1.06:1.13+index/Math.max(1,pieces.length-1)*.47});
    });
  }
  return {
    get complete(){return complete;},
    get running(){return started&&!complete;},
    get state(){return {started,complete,elapsed,stage:complete?'ready':elapsed<1.06?'hexes':'village',landed:tiles.mesh.userData.landed,shown:tiles.mesh.userData.shown};},
    finish,
    update(dt:number,visible:boolean,reducedMotion:boolean) {
      if(complete||!visible)return;
      started=true;
      if(reducedMotion){finish();return;}
      elapsed+=Math.min(dt,.05);
      tiles.update(elapsed);
      ground.visible=elapsed>=1.06;
      groundMaterial.opacity=THREE.MathUtils.clamp((elapsed-1.06)/.3,0,1);
      for(const {group,delay,surface} of entries) {
        const t=THREE.MathUtils.clamp((elapsed-delay)/.5,0,1);
        group.visible=t>0;
        const drop=1-(1-t)**3;
        const settle=t>.72 ? Math.sin((t-.72)/.28*Math.PI)*.13 : 0;
        group.position.y=surface?0:(1-drop)*8-settle;
        const scale=surface?Math.max(.001,drop):.9+.1*drop;
        group.scale.setScalar(scale);
      }
      if(elapsed>=LOBBY_ARRIVAL_SECONDS)finish();
    },
    dispose(){entries.forEach(({group,child})=>{island.add(child);island.remove(group);});entries.length=0;},
  };
}
