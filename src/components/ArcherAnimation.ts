import * as THREE from 'three';
import type { FxHandle } from './battle-combat-fx';

type Rig={bow:THREE.Group;rightArm:THREE.Mesh;rightHand:THREE.Mesh;leftArm:THREE.Mesh;string:THREE.Mesh};
const rigs=new WeakMap<THREE.Object3D,Rig>();
export const registerArcherRig=(scout:THREE.Object3D,rig:Rig)=>rigs.set(scout,rig);

/** Draw, release and recover without moving the archer out of its garrison. */
export function animateArcherShot(scout:THREE.Object3D,target:THREE.Vector3,releaseAt=.6):FxHandle {
  const rig=rigs.get(scout);
  if(!rig)return {tick:()=>false,dispose:()=>{}};
  const arm=rig.rightArm.position.clone(),hand=rig.rightHand.position.clone();
  const armRotation=rig.rightArm.rotation.clone(),leftRotation=rig.leftArm.rotation.clone();
  const stringGeometry=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0,-.46,-.06),new THREE.Vector3(0,0,-.06),new THREE.Vector3(0,.46,-.06)]);
  const string=new THREE.Line(stringGeometry,new THREE.LineBasicMaterial({color:0xf5edcf}));rig.bow.add(string);rig.string.visible=false;
  const arrow=new THREE.Mesh(new THREE.CylinderGeometry(.018,.018,.75,6),new THREE.MeshStandardMaterial({color:0xd3b780}));
  arrow.rotation.x=Math.PI/2;arrow.position.set(0,0,.12);rig.bow.add(arrow);
  let age=0,disposed=false;
  scout.userData.firing=true;
  const dispose=()=>{
    if(disposed)return;disposed=true;scout.userData.firing=false;
    rig.rightArm.position.copy(arm);rig.rightHand.position.copy(hand);rig.rightArm.rotation.copy(armRotation);rig.leftArm.rotation.copy(leftRotation);
    rig.string.visible=true;rig.bow.remove(string,arrow);stringGeometry.dispose();string.material.dispose();arrow.geometry.dispose();arrow.material.dispose();
  };
  return {tick(dt){
    if(disposed||!scout.parent)return false;
    age+=dt;const draw=THREE.MathUtils.smoothstep(age,0,releaseAt*.85);
    const recovery=THREE.MathUtils.clamp((age-releaseAt)/.45,0,1);
    const tension=age<releaseAt?draw:Math.exp(-recovery*12)*.25;
    const from=scout.parent.worldToLocal(scout.getWorldPosition(new THREE.Vector3()));
    const to=scout.parent.worldToLocal(target.clone());scout.rotation.y=Math.atan2(to.x-from.x,to.z-from.z);
    rig.rightHand.position.set(hand.x-.30*draw*(1-recovery),hand.y+.19*draw*(1-recovery),hand.z-.26*tension);
    rig.rightArm.rotation.x=armRotation.x-1.05*draw*(1-recovery);rig.rightArm.rotation.z=armRotation.z+.6*draw*(1-recovery);
    rig.leftArm.rotation.x=leftRotation.x+.18*draw*(1-recovery);
    stringGeometry.attributes.position.setZ(1,-.06-.30*tension);stringGeometry.attributes.position.needsUpdate=true;
    arrow.position.z=.12-.3*tension;arrow.visible=age<releaseAt;
    if(age<releaseAt+.5)return true;dispose();return false;
  },dispose};
}

export const archerReleasePoint=(scout:THREE.Object3D)=>{
  const rig=rigs.get(scout);
  return rig?rig.bow.localToWorld(new THREE.Vector3(0,0,.15)):scout.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,1.4,0));
};
