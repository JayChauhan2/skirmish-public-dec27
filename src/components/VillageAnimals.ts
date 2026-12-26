import { batchKeep } from './kingdom-keep-details';
import * as THREE from 'three';

const material=(color:number,roughness=.9)=>new THREE.MeshStandardMaterial({color,roughness});

/** Small, articulated pasture animals, with +X as their forward direction. */
export function createVillageAnimal(type:'sheep'|'deer',phase:number) {
  const root=new THREE.Group();root.name=`lobby-${type}`;
  const sheep=type==='sheep';
  const coat=material(sheep?0xeee5cf:0xa87648),skin=material(sheep?0x454039:0x865633);
  const cream=material(0xf5e6cb),hoof=material(0x302c28,.6),nose=material(0x211f20,.48),innerEar=material(0xc99783);
  const sphere=new THREE.SphereGeometry(1,12,9);
  const ellipsoid=(parent:THREE.Object3D,mat:THREE.Material,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
    const mesh=new THREE.Mesh(sphere,mat);mesh.position.set(x,y,z);mesh.scale.set(sx,sy,sz);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const body=ellipsoid(root,coat,0,sheep ? .73 : 1.0,0,sheep ? .61 : .65,sheep ? .39 : .34,sheep ? .37 : .28);
  if(sheep) {
    // One continuous coat follows the breathing rig. Vary curl size and shade at the belly.
    const fleece=new THREE.SphereGeometry(1,48,28);
    const points=fleece.attributes.position;
    const colors=[];
    for(let i=0;i<points.count;i++) {
      const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
      const curl=Math.sin(x*23+z*4)*Math.cos(z*15+y*8)*Math.sin(y*17+x*5);
      const scale=1+.065*curl;
      points.setXYZ(i,x*1.14*scale,y*1.18*scale,z*1.2*scale);
      const shade=.86+.14*y+.12*curl;
      colors.push(shade,shade,shade*.96);
    }
    fleece.computeVertexNormals();
    fleece.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
    body.geometry=fleece;
    body.material=coat.clone();
    body.material.vertexColors=true;
  } else {
    ellipsoid(root,cream,-.06,.81,0,.47,.16,.25);
    for(const side of [-1,1])for(let i=0;i<7;i++)ellipsoid(root,cream,-.4+(i%4)*.2,1.08+Math.floor(i/4)*.11,side*.265,.035,.027,.012);
  }
  const legs:THREE.Group[]=[];
  for(const [x,z] of [[-.36,-.23],[-.36,.23],[.35,-.23],[.35,.23]]) {
    const leg=new THREE.Group();leg.position.set(x,sheep ? .51 : .92,z*(sheep?1:.85));root.add(leg);legs.push(leg);
    const length=sheep ? .46 : .87;
    const shin=new THREE.Mesh(new THREE.CylinderGeometry(sheep ? .055 : .045,.042,length,8),skin);
    shin.position.y=-length/2;shin.castShadow=true;leg.add(shin);
    ellipsoid(leg,hoof,.018,-length,.004,.072,.055,.062);
    if(sheep)ellipsoid(leg,coat,0,-.04,0,.10,.15,.10);
  }
  const neck=new THREE.Group();neck.position.set(sheep ? .44 : .43,sheep ? .83 : 1.13,0);root.add(neck);
  if(!sheep)ellipsoid(neck,coat,.1,.2,0,.18,.4,.18).rotation.z=-.35;
  const head=new THREE.Group();head.position.set(sheep ? .12 : .23,sheep?0:.43,0);neck.add(head);
  ellipsoid(head,skin,.08,0,0,sheep ? .23 : .25,.20,sheep ? .18 : .145);
  ellipsoid(head,sheep?skin:cream,.24,-.105,0,.19,.115,sheep ? .14 : .10);
  ellipsoid(head,nose,.385,-.085,0,.035,.065,.09);
  for(const side of [-1,1]) {
    ellipsoid(head,cream,.12,.065,side*(sheep ? .173 : .14),.052,.05,.019);
    ellipsoid(head,nose,.14,.065,side*(sheep ? .189 : .155),.029,.034,.012);
    ellipsoid(head,cream,.15,.08,side*(sheep ? .20 : .164),.009,.011,.006);
  }
  const ears:THREE.Group[]=[];
  for(const side of [-1,1]) {
    const ear=new THREE.Group();ear.position.set(-.015,.12,side*.14);ear.rotation.x=side*(sheep ? .75 : .42);head.add(ear);ears.push(ear);
    ellipsoid(ear,skin,0,.1,side*.08,.075,sheep ? .15 : .22,.065);
    ellipsoid(ear,innerEar,.043,.11,side*.08,.025,sheep ? .10 : .16,.043);
  }
  if(sheep) {
    for(let i=0;i<4;i++)ellipsoid(head,coat,-.03+(i%2)*.14,.17+(i%2)*.025,(Math.floor(i/2)-.5)*.17,.13,.11,.115);
    const collar=new THREE.Mesh(new THREE.TorusGeometry(.16,.025,6,16),material(0x8e3c35));collar.rotation.y=Math.PI/2;collar.position.set(.015,-.11,0);neck.add(collar);
    const bell=new THREE.Mesh(new THREE.CylinderGeometry(.04,.07,.09,10),material(0xc79b48,.45));bell.position.set(.015,-.3,0);neck.add(bell);
  } else if(phase>2) {
    const antlerMaterial=material(0xc5a77b);
    const branch=(a:THREE.Vector3,b:THREE.Vector3,r:number)=>{
      const direction=b.clone().sub(a);const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r*.45,r,direction.length(),7),antlerMaterial);
      mesh.position.copy(a).add(b).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),direction.normalize());mesh.castShadow=true;head.add(mesh);
    };
    for(const side of [-1,1]) {
      branch(new THREE.Vector3(-.07,.13,side*.1),new THREE.Vector3(-.2,.66,side*.3),.035);
      branch(new THREE.Vector3(-.14,.4,side*.2),new THREE.Vector3(.02,.57,side*.35),.025);
      branch(new THREE.Vector3(-.2,.55,side*.27),new THREE.Vector3(-.37,.73,side*.38),.022);
    }
  }
  // Merge face details and spots before attaching the independently animated tail.
  batchKeep(root);
  const tail=ellipsoid(root,sheep?coat:cream,-.66,sheep ? .77 : 1.05,0,sheep ? .16 : .13,.1,.11);
  let walkClock=phase*2,grazing=0;
  return {
    root,
    update(dt:number,time:number,cx:number,cz:number,radius:number) {
      const pause=Math.sin(time*.47+phase)> .35;
      grazing=THREE.MathUtils.damp(grazing,pause?1:0,4,dt);
      walkClock+=dt*(1-grazing)*(sheep ? .21 : .25);
      const a=walkClock+phase,dx=-Math.sin(a),dz=Math.cos(a)*.65;
      root.position.set(cx+Math.cos(a)*radius,.055+Math.abs(Math.sin(walkClock*25))*.025*(1-grazing),cz+Math.sin(a)*radius*.65);
      root.rotation.y=Math.atan2(-dz,dx);
      neck.rotation.z=-grazing*(sheep ? .85 : 1.15)+Math.sin(time*2.2+phase)*.035;
      head.rotation.y=Math.sin(time*.65+phase)*.1*(1-grazing);
      ears.forEach((ear,index)=>{ear.rotation.z=Math.sin(time*13+index)*Math.pow(Math.max(0,Math.sin(time*.7+phase)),16)*.22;});
      tail.rotation.x=Math.sin(time*3+phase)*.2;
      body.scale.y=(sheep ? .39 : .34)*(1+Math.sin(time*2+phase)*.018);
      legs.forEach((leg,index)=>{leg.rotation.z=Math.sin(walkClock*24+(index===0||index===3?0:Math.PI))*.32*(1-grazing);});
    },
    dispose(){
      const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
      root.traverse(object=>{if(object instanceof THREE.Mesh){geometries.add(object.geometry);(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>materials.add(material));}});
      geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());root.parent?.remove(root);
    },
  };
}
