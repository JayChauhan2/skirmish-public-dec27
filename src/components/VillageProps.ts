import * as THREE from 'three';
import { getSurfaceMat } from './civ-buildings';

// Props own their materials and share the village surface textures.
const timber = (color:number) => getSurfaceMat(color, 'plank', 1, 1).clone();

const mat=(color:number,roughness=.86)=>new THREE.MeshStandardMaterial({color,roughness});
const add=(parent:THREE.Object3D,geometry:THREE.BufferGeometry,material:THREE.Material,x:number,y:number,z:number)=>{
  const mesh=new THREE.Mesh(geometry,material);mesh.position.set(x,y,z);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
};

export function disposeVillageProp(root:THREE.Object3D) {
  const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>();
  root.traverse(object=>{if(object instanceof THREE.Mesh){geometries.add(object.geometry);(Array.isArray(object.material)?object.material:[object.material]).forEach(material=>materials.add(material));}});
  geometries.forEach(geometry=>geometry.dispose());materials.forEach(material=>material.dispose());root.parent?.remove(root);
}

export function buildVillageWell(parent:THREE.Object3D,x:number,z:number) {
  const group=new THREE.Group();group.name='lobby-stone-well';group.position.set(x,.03,z);parent.add(group);
  const stone=mat(0xa9a28e),lightStone=mat(0xc7bea6),wood=timber(0x725339),iron=mat(0x4c514f,.55);
  add(group,new THREE.CylinderGeometry(1.17,1.25,.16,16),stone,0,.08,0);
  for(let row=0;row<3;row++)for(let i=0;i<12;i++) {
    const a=(i+(row%2)*.5)/12*Math.PI*2;
    const block=add(group,new THREE.BoxGeometry(.43,.24,.26),i%4?stone:lightStone,Math.cos(a)*.89,.28+row*.245,Math.sin(a)*.89);
    block.rotation.y=-a-Math.PI/2;
  }
  const water=add(group,new THREE.CircleGeometry(.75,32),new THREE.MeshStandardMaterial({color:0x408e9b,roughness:.18,metalness:.32}),0,.31,0);water.rotation.x=-Math.PI/2;
  for(const side of [-1,1]) {
    add(group,new THREE.BoxGeometry(.14,2.28,.16),wood,side*.83,1.25,0);
    const roof=add(group,new THREE.BoxGeometry(2.46,.10,.95),getSurfaceMat(0x526f7b,'shingle',2,1).clone(),0,2.54,side*.35);roof.rotation.x=side*.55;
    for(let i=0;i<7;i++) {
      const seam=add(group,new THREE.BoxGeometry(.025,.035,.94),iron,-1.12+i*.37,2.6,side*.35);seam.rotation.x=side*.55;
    }
  }
  add(group,new THREE.BoxGeometry(2.54,.12,.14),wood,0,2.82,0);
  const spindle=add(group,new THREE.CylinderGeometry(.075,.075,1.95,12),wood,0,1.84,0);spindle.rotation.z=Math.PI/2;
  const rope=mat(0xbda37b);
  for(let i=0;i<6;i++){const coil=add(group,new THREE.TorusGeometry(.084,.012,5,12),rope,-.07+i*.027,1.84,0);coil.rotation.y=Math.PI/2;}
  add(group,new THREE.CylinderGeometry(.012,.012,.72,6),rope,.01,1.48,.08);
  const bucket=add(group,new THREE.CylinderGeometry(.14,.11,.24,10,1,true),wood,.01,1.03,.08);
  for(const y of [.94,1.12]){const band=add(group,new THREE.TorusGeometry(.138,.013,5,12),iron,.01,y,.08);band.rotation.x=Math.PI/2;}
  const crank=add(group,new THREE.BoxGeometry(.08,.30,.08),iron,1.02,1.70,0);
  const grip=add(group,new THREE.CylinderGeometry(.04,.04,.23,8),wood,1.11,1.55,0);grip.rotation.z=Math.PI/2;
  return group;
}

export function buildVillageMarket(parent:THREE.Object3D,x:number,z:number) {
  const group=new THREE.Group();group.name='lobby-market';group.position.set(x,.04,z);parent.add(group);
  const wood=timber(0x8b603c),darkWood=timber(0x58412e),cream=mat(0xeadcbb),blue=mat(0x476f89);
  for(const px of [-1.38,1.38])for(const pz of [-.72,.72])add(group,new THREE.CylinderGeometry(.055,.075,2.42,8),darkWood,px,1.21,pz);
  for(let i=0;i<8;i++) {
    const left=-1.55+i*.388,right=left+.388;
    const geometry=new THREE.BufferGeometry();
    const positions=[];
    for(let band=0;band<4;band++) {
      const z1=-1+band*.5,z2=z1+.5;
      const y1=2.35+Math.cos(z1*Math.PI/2)*.3,y2=2.35+Math.cos(z2*Math.PI/2)*.3;
      positions.push(left,y1,z1,right,y1,z1,left,y2,z2,right,y1,z1,right,y2,z2,left,y2,z2);
    }
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.computeVertexNormals();
    const cloth=i%2?cream:blue;cloth.side=THREE.DoubleSide;add(group,geometry,cloth,0,0,0);
    for(const side of [-1,1])add(group,new THREE.BoxGeometry(.38,.19,.025),cloth,(left+right)/2,2.25,side);
  }
  for(const z of [-.73,.73])add(group,new THREE.BoxGeometry(2.95,.08,.10),darkWood,0,2.32,z);
  for(const x of [-1.05,1.05])for(const z of [-.45,.45])add(group,new THREE.BoxGeometry(.11,.95,.11),darkWood,x,.48,z);
  for(let i=0;i<6;i++)add(group,new THREE.BoxGeometry(2.68,.11,.19),wood,0,1.0,-.52+i*.205);
  const fruitColors=[mat(0xb94f3d),mat(0xd8b34d),mat(0x779747)];
  for(let basket=0;basket<3;basket++) {
    const bx=-.86+basket*.86;
    add(group,new THREE.CylinderGeometry(.34,.26,.22,12),wood,bx,1.14,0);
    const rim=add(group,new THREE.TorusGeometry(.33,.025,6,16),cream,bx,1.25,0);rim.rotation.x=Math.PI/2;
    for(let i=0;i<7;i++) {
      const a=i*2.4;add(group,new THREE.SphereGeometry(.09,8,6),fruitColors[basket],bx+Math.cos(a)*.20,1.27+(i%2)*.055,Math.sin(a)*.20);
    }
  }
  for(let i=0;i<2;i++) {
    const crate=new THREE.Group();crate.position.set(-1.62,.23,i*.61-.25);crate.rotation.y=.1-i*.3;group.add(crate);
    add(crate,new THREE.BoxGeometry(.48,.44,.48),wood,0,0,0);
    for(const y of [-.17,.17])for(const z of [-.25,.25])add(crate,new THREE.BoxGeometry(.52,.06,.025),cream,0,y,z);
  }
  const sign=add(group,new THREE.BoxGeometry(.75,.36,.055),darkWood,.63,1.87,1.02);
  add(group,new THREE.SphereGeometry(.09,10,8),fruitColors[0],.51,1.87,1.06);
  add(group,new THREE.SphereGeometry(.075,10,8),fruitColors[1],.73,1.86,1.06);
  return group;
}

export function buildVillageLantern(parent:THREE.Object3D,x:number,z:number) {
  const group=new THREE.Group();group.name='lobby-lantern';group.position.set(x,.04,z);parent.add(group);
  const metal=mat(0x3c4548,.5),gold=mat(0xb89a52,.5);
  add(group,new THREE.CylinderGeometry(.045,.07,1.55,8),metal,0,.78,0);
  const hook=add(group,new THREE.TorusGeometry(.18,.025,6,12,Math.PI),metal,.17,1.55,0);hook.rotation.z=0;
  const glass=new THREE.MeshStandardMaterial({color:0xffda7d,emissive:0xffb848,emissiveIntensity:.65,roughness:.3});
  add(group,new THREE.BoxGeometry(.18,.27,.18),glass,.35,1.31,0);
  for(const y of [1.15,1.48])add(group,new THREE.BoxGeometry(.26,.055,.26),gold,.35,y,0);
  for(const dx of [-.11,.11])for(const z of [-.11,.11])add(group,new THREE.BoxGeometry(.025,.29,.025),metal,.35+dx,1.32,z);
  add(group,new THREE.ConeGeometry(.19,.14,4),metal,.35,1.57,0).rotation.y=Math.PI/4;
  return group;
}

export function buildVillageStorage(parent:THREE.Object3D,x:number,z:number,color:number) {
  const group=new THREE.Group();group.name='lobby-wooden-vat';group.position.set(x,.08,z);parent.add(group);
  const woods=[timber(0x99633e),timber(0xab754b),timber(0x845638)],iron=mat(0x515958,.5);
  add(group,new THREE.CylinderGeometry(1.55,1.7,.20,16),getSurfaceMat(0x8b8270,'stone',8,1).clone(),0,.10,0);
  add(group,new THREE.CylinderGeometry(1.27,1.27,1.46,24,1,true),woods[2],0,.94,0);
  for(let i=0;i<20;i++) {
    const a=i/20*Math.PI*2;
    const stave=add(group,new THREE.BoxGeometry(.38,1.55,.15),woods[i%3],Math.sin(a)*1.27,1.0,Math.cos(a)*1.27);
    stave.rotation.y=a;
  }
  for(const y of [.45,1.36]) {
    const band=add(group,new THREE.TorusGeometry(1.365,.055,6,32),iron,0,y,0);band.rotation.x=Math.PI/2;
    for(let i=0;i<10;i++) {
      const a=i/10*Math.PI*2;
      add(group,new THREE.SphereGeometry(.037,6,4),iron,Math.sin(a)*1.42,y,Math.cos(a)*1.42);
    }
  }
  const water=add(group,new THREE.CircleGeometry(1.18,32),new THREE.MeshStandardMaterial({color,roughness:.22,metalness:.18}),0,1.60,0);water.rotation.x=-Math.PI/2;
  const ripple=add(group,new THREE.TorusGeometry(.73,.012,4,32),mat(color,.32),0,1.61,0);ripple.rotation.x=-Math.PI/2;
  add(group,new THREE.BoxGeometry(.13,1.58,.13),woods[0],-.70,1.50,.57).rotation.z=-.30;
  add(group,new THREE.BoxGeometry(.33,.47,.10),woods[1],-.48,1.01,.57).rotation.z=-.30;
  return group;
}

export function buildVillageSails(rotor:THREE.Group) {
  const wood=timber(0x79563c),cloth=mat(0xe8d9b6),iron=mat(0x4c5356,.55);
  const hub=add(rotor,new THREE.CylinderGeometry(.24,.24,.28,12),iron,0,0,0);hub.rotation.x=Math.PI/2;
  for(let i=0;i<4;i++) {
    const sail=new THREE.Group();sail.rotation.z=i*Math.PI/2;rotor.add(sail);
    add(sail,new THREE.BoxGeometry(.10,2.35,.11),wood,0,1.14,0);
    add(sail,new THREE.BoxGeometry(.57,1.38,.035),cloth,.31,1.52,.015);
    for(const x of [.04,.59])add(sail,new THREE.BoxGeometry(.045,1.55,.065),wood,x,1.52,.055);
    for(let j=0;j<5;j++)add(sail,new THREE.BoxGeometry(.65,.045,.07),wood,.31,.79+j*.365,.06);
  }
}

export function buildVillageHorse(parent:THREE.Object3D,x:number) {
  const horse=new THREE.Group();horse.position.set(x,.18,.12);parent.add(horse);
  const coat=mat(0x916044),dark=mat(0x3e3029),muzzle=mat(0xc2a080),white=mat(0xeadfc9);
  const ellipsoid=(material:THREE.Material,px:number,py:number,pz:number,sx:number,sy:number,sz:number)=>{
    const mesh=add(horse,new THREE.SphereGeometry(1,12,8),material,px,py,pz);mesh.scale.set(sx,sy,sz);return mesh;
  };
  ellipsoid(coat,0,.73,0,.58,.34,.29);
  ellipsoid(coat,.37,1.04,0,.19,.43,.21).rotation.z=-.38;
  ellipsoid(coat,.56,1.37,0,.29,.18,.16).rotation.z=-.3;
  ellipsoid(muzzle,.77,1.26,0,.15,.13,.14);
  ellipsoid(dark,.26,1.20,0,.075,.33,.23).rotation.z=-.38;
  for(const side of [-1,1]) {
    const ear=add(horse,new THREE.ConeGeometry(.065,.22,8),coat,.47,1.60,side*.11);ear.rotation.z=.15;
    ellipsoid(dark,.62,1.42,side*.157,.025,.030,.015);
    ellipsoid(dark,.83,1.29,side*.12,.023,.016,.013);
  }
  ellipsoid(white,.69,1.40,0,.10,.09,.045);
  for(const px of [-.34,.33])for(const pz of [-.2,.2]) {
    add(horse,new THREE.CylinderGeometry(.055,.04,.54,8),coat,px,.35,pz);
    add(horse,new THREE.CylinderGeometry(.045,.055,.14,8),white,px,.15,pz);
    ellipsoid(dark,px+.02,.07,pz,.074,.06,.07);
  }
  ellipsoid(dark,-.61,.55,0,.075,.41,.09).rotation.z=-.32;
  return horse;
}
