import * as THREE from 'three';
import { mergeSimpleGeometries } from './civ-battlefield';

/** A small hawk, facing +X, with articulated shoulders and feathered wrists. */
export function createAmbientBird(phase:number,species:"hawk"|"gull"|"crow"="hawk") {
  const group=new THREE.Group();group.name='ambient-hawk';
  const gull=species==="gull",crow=species==="crow";
  const coat=gull?0xc1c9cd:crow?0x282638:0x77624b,cream=gull?0xfff8ec:crow?0x393749:0xd9c9aa;
  const gold=crow?0x656068:0xb59454,black=0x171a16;
  const tint=(geometry:THREE.BufferGeometry,hex:number)=>{
    const color=new THREE.Color(hex);
    const colors=new THREE.BufferAttribute(new Float32Array(geometry.attributes.position.count*3),3);
    for(let i=0;i<colors.count;i++)colors.setXYZ(i,color.r,color.g,color.b);
    return geometry.setAttribute('color',colors);
  };
  const feathers=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.95,side:THREE.DoubleSide});
  const tailMaterial=new THREE.MeshStandardMaterial({color:0xb8a68b,vertexColors:true,roughness:.95,side:THREE.DoubleSide});
  const body:THREE.BufferGeometry[]=[];
  const sphere=new THREE.SphereGeometry(1,species==="hawk"?12:7,species==="hawk"?8:4);
  const ellipsoid=(color:number,x:number,y:number,z:number,sx:number,sy:number,sz:number)=>{
    body.push(tint(sphere.clone().scale(sx,sy,sz).translate(x,y,z),color));
  };
  ellipsoid(coat,0,0,0,.34,.15,.13);
  ellipsoid(cream,.07,-.075,0,.27,.095,.112);
  ellipsoid(coat,.32,.055,0,.16,.12,.11);
  ellipsoid(cream,.38,.015,0,.105,.055,.095);
  body.push(tint(new THREE.ConeGeometry(.048,.15,8).rotateZ(-Math.PI/2).translate(.5,.03,0),gold));
  body.push(tint(new THREE.ConeGeometry(.024,.067,8).rotateZ(Math.PI).translate(.552,.005,0),black));
  for(const side of [-1,1]) {
    ellipsoid(gold,.375,.087,side*.095,.035,.032,.012);
    ellipsoid(black,.384,.09,side*.105,.022,.022,.009);
    // Tucked feet rather than dangling legs during flight.
    ellipsoid(gold,-.17,-.13,side*.065,.07,.022,.026);
  }
  const panel=(outline:number[][])=>{
    const shape=new THREE.Shape();outline.forEach(([x,z],i)=>i?shape.lineTo(x,-z):shape.moveTo(x,-z));shape.closePath();
    const geometry=new THREE.ShapeGeometry(shape).rotateX(-Math.PI/2);
    const positions=geometry.getAttribute('position');
    for(let i=0;i<positions.count;i++)positions.setY(i,.025*Math.sin(positions.getZ(i)*Math.PI));
    geometry.computeVertexNormals();return tint(geometry,coat);
  };
  const feather=(width:number,length:number)=>{
    const positions:number[]=[],colors:number[]=[],indices:number[]=[];
    const widths=[.42,.49,.50,.43,.30,.14,.005];
    widths.forEach((w,row)=>{
      const t=row/(widths.length-1);
      for(const side of [-1,0,1]) {
        positions.push(side*w*width,(side===0?.012:0)*Math.sin(t*Math.PI),t*length);
        const color=new THREE.Color(gull?0xe1e2dd:crow?0x353549:0x87745b).lerp(new THREE.Color(crow?0x161523:0x352f29),THREE.MathUtils.smoothstep(t,.3,1));
        color.multiplyScalar(side===0?1.06:.93);colors.push(color.r,color.g,color.b);
      }
      if(row<widths.length-1)for(let col=0;col<2;col++) {
        const a=row*3+col;indices.push(a,a+3,a+1,a+1,a+3,a+4);
      }
    });
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();return geometry;
  };
  const mesh=(parent:THREE.Object3D,geometry:THREE.BufferGeometry,mat:THREE.Material)=>{
    const part=new THREE.Mesh(geometry,mat);part.castShadow=true;part.receiveShadow=true;part.raycast=()=>{};parent.add(part);return part;
  };
  mesh(group,mergeSimpleGeometries(body),feathers);
  sphere.dispose();
  body.forEach(g=>g.dispose());
  const wings:{shoulder:THREE.Group;wrist:THREE.Group;side:number}[]=[];
  for(const side of [-1,1]) {
    const shoulder=new THREE.Group();shoulder.position.set(.025,.035,side*.09);shoulder.scale.z=side;group.add(shoulder);
    const secondaries=[panel([[.16,0],[.19,.23],[.05,.58],[-.16,.68],[-.32,.51],[-.27,.1],[-.16,0]])];
    for(let i=0;i<6;i++)secondaries.push(feather(.105,.29+i*.013).rotateY(-1.05).translate(-.16-i*.018,.007,.14+i*.073));
    mesh(shoulder,mergeSimpleGeometries(secondaries),feathers);secondaries.forEach(g=>g.dispose());
    const wrist=new THREE.Group();wrist.position.set(-.025,.015,.56);shoulder.add(wrist);
    const primaries=[panel([[.08,0],[.02,.27],[-.13,.52],[-.35,.43],[-.29,.02]])];
    for(let i=0;i<7;i++) {
      const length=.47+Math.sin((i+1)/8*Math.PI)*.18;
      primaries.push(feather(.095,length).rotateY(-.18-i*.12).translate(.035-i*.049,.012,.10+i*.012));
    }
    mesh(wrist,mergeSimpleGeometries(primaries),feathers);primaries.forEach(g=>g.dispose());
    wings.push({shoulder,wrist,side});
  }
  const tail=new THREE.Group();tail.position.set(-.25,.015,0);tail.rotation.y=-Math.PI/2;group.add(tail);
  const tailFeathers:THREE.BufferGeometry[]=[];
  for(let i=0;i<7;i++)tailFeathers.push(feather(.08,.31+Math.cos((i-3)*.25)*.10).rotateY((i-3)*.11).translate((i-3)*.028,0,0));
  mesh(tail,mergeSimpleGeometries(tailFeathers),tailMaterial);tailFeathers.forEach(g=>g.dispose());
  group.scale.setScalar(.9+(phase%1)*.12);
  group.traverse(object=>{object.raycast=()=>{};});
  return {
    group,
    update(time:number,bank=0,pitch=0) {
      const cycle=(time*.18+phase*.37)%1;
      // Smooth bursts of flapping followed by sustained, nearly still glides.
      const active=1-THREE.MathUtils.smoothstep(cycle,.34,.52);
      const settle=THREE.MathUtils.smoothstep(cycle,0,.08);
      const effort=active*settle;
      const beat=time*(7.4+(phase%1)*.5)+phase*2;
      const lift=.09+Math.sin(beat)*.52*effort;
      wings.forEach(({shoulder,wrist,side})=>{
        shoulder.rotation.x=-side*lift;
        shoulder.rotation.y=side*(.035+.035*effort*Math.cos(beat));
        wrist.rotation.x=-Math.sin(beat-.7)*.24*effort;
        wrist.rotation.y=-.05-Math.max(0,Math.sin(beat))*.14*effort;
      });
      tail.rotation.x=Math.sin(time*.8+phase)*.05;
      group.rotation.x=THREE.MathUtils.clamp(bank,-.35,.35);
      group.rotation.z=pitch+Math.cos(beat)*.025*effort;
    },
    dispose() {
      const geometries=new Set<THREE.BufferGeometry>();
      group.traverse(object=>{if(object instanceof THREE.Mesh)geometries.add(object.geometry);});
      geometries.forEach(g=>g.dispose());[feathers,tailMaterial].forEach(m=>m.dispose());group.parent?.remove(group);
    },
  };
}
