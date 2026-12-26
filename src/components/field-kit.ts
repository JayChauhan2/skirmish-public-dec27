import * as THREE from "three";
import {mergeGeometries} from "three/addons/utils/BufferGeometryUtils.js";
import type {FieldKind} from "../../server/soverin/field-events";
import {travelerShade} from "./kingdom-life";

// Bake the equipment into one rigid batch. Only the cloth changes shape.
export function fieldKit(parent:THREE.Object3D,kind:FieldKind,coat:number,count:number){
  const brass=0xdca657, iron=0x576477, hide=0x593327;
  const pieces:THREE.BufferGeometry[]=[];
  function add(g:THREE.BufferGeometry,tint:number,x:number,y:number,z:number){
    const c=new THREE.Color(tint), n=g.attributes.position.count;
    const colors=new THREE.Float32BufferAttribute(new Float32Array(n*3),3);
    for(let i=0;i<n;i++) colors.setXYZ(i,c.r,c.g,c.b);
    pieces.push(g.translate(x,y,z).setAttribute("color",colors));
  }
  const helmet=kind==="Escort", raid=kind==="Raiders", spy=kind==="Saboteurs";
  if(helmet || raid){
    const trim=helmet?brass:iron;
    add(new THREE.CylinderGeometry(.073,.216,.175,10),helmet?iron:hide,0,1.714,0);
    add(new THREE.CylinderGeometry(.217,helmet?.252:.221,.045,12),trim,0,1.64,0);
    add(new THREE.SphereGeometry(.057,8,4),trim,0,1.79,0);
    const r=raid?.31:.36;
    add(new THREE.CylinderGeometry(r,r,.062,14).rotateX(Math.PI/2),trim,.05,1,.355);
    add(new THREE.CylinderGeometry(r-.032,r-.032,.074,14).rotateX(Math.PI/2),raid?0x7b3025:coat,.05,1,.355);
    add(new THREE.BoxGeometry(.043,.51,.019).rotateZ(raid?-.67:0),trim,.05,1,.397);
    add(new THREE.SphereGeometry(.093,8,5).scale(1,1,.64),trim,.05,1,.41);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      add(new THREE.SphereGeometry(.016,5,3),brass,.05+(r-.059)*Math.cos(a),1+(r-.059)*Math.sin(a),.4);
    }
  }else if(spy){
    add(new THREE.SphereGeometry(.2,10,6).scale(.96,1.13,1),coat,-.055,1.57,0);
    add(new THREE.CylinderGeometry(.156,.206,.13,10),0x48374a,.014,1.461,0);
  }else{
    const rescue=kind==="Rescue";
    add(new THREE.CylinderGeometry(.153,.211,.135,12),rescue?0x9e3725:hide,.015,1.676,0);
    add(new THREE.CylinderGeometry(.211,rescue?.219:.29,.042,14),rescue?0xffe8b3:0xca9251,.015,1.625,0);
    add(new THREE.BoxGeometry(.085,.386,.07).rotateX(.54),rescue?0x9e3725:hide,.166,1.22,0);
  }
  const gear=mergeGeometries(pieces);
  for(const piece of pieces) piece.dispose();
  const shade=travelerShade(count);
  shade.name="field-contact";
  const metal=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.64,metalness:.18});
  const kit=new THREE.InstancedMesh(gear,metal,count);
  kit.name="field-kit";
  const tints=[0xffffff,0xc6b49f,0xd1d9e8,0xeadac2].map(c=>new THREE.Color(c));
  for(let i=0;i<count;i++) kit.setColorAt(i,tints[i%4]);
  const cloth=new THREE.PlaneGeometry(1,1,12,8);
  const pos=cloth.attributes.position;
  const colors=new THREE.Float32BufferAttribute(new Float32Array(pos.count*3),3);
  for(let i=0;i<pos.count;i++){
    const u=i%13/12,v=Math.floor(i/13)/8;
    const edge=v===0 || v===1 || u===1;
    const crest=Math.abs(u-.34)+Math.abs(v-.5)*.63<.17;
    const c=new THREE.Color(edge||crest?brass:raid?0x85291c:kind==="Rescue"?0xffefd1:coat);
    colors.setXYZ(i,c.r,c.g,c.b);
  }
  cloth.setAttribute("color",colors);
  // Rigid staff and wind-blown fabric share a transform on each bearer.
  pieces.length=0;
  add(new THREE.CylinderGeometry(.022,.026,1.99,7),hide,-.214,1.84,.18);
  add(new THREE.ConeGeometry(.064,.17,7),brass,-.214,2.91,.18);
  const pole=mergeGeometries(pieces);
  for(const piece of pieces) piece.dispose();
  const poles=new THREE.InstancedMesh(pole,metal,Math.ceil(count/6));
  const silk=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.87});
  const flags=new THREE.InstancedMesh(cloth,silk,poles.count);
  flags.name="field-standard";
  const batches=spy?[shade,kit]:[shade,kit,poles,flags];
  for(const m of batches){
    m.frustumCulled=false;
    m.raycast=()=>{};
    m.receiveShadow=m!==shade;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(m);
  }
  const contact=new THREE.Matrix4(),foot=new THREE.Vector3(.61,1,.43);
  return {
    place(i:number,root:THREE.Matrix4,torso:THREE.Matrix4){
      kit.setMatrixAt(i,torso);
      contact.copy(root).scale(foot);
      contact.elements[13]+=.043;
      shade.setMatrixAt(i,contact);
      if(!spy && i%6===0){
        poles.setMatrixAt(i/6,torso);
        flags.setMatrixAt(i/6,torso);
      }
    },
    flush(time:number){
      if(!spy){
        for(let i=0;i<pos.count;i++){
          const u=i%13/12,v=Math.floor(i/13)/8;
          const length=u*(1.01-.29*(1-Math.abs(v*2-1))*u**4);
          const wave=7*u-5*time+v*.75;
          pos.setXYZ(i,-.214-length,2.762-v*.58+u*(.064*Math.sin(wave)-.104),
            .18+u*(.15*Math.cos(wave)+.042*Math.sin(13*u-7*time)));
        }
        pos.needsUpdate=true;
        cloth.computeVertexNormals();
      }
      for(const m of batches) m.instanceMatrix.needsUpdate=true;
    },
    dispose(){
      for(const m of [shade,kit,poles,flags]){m.dispose();m.geometry.dispose();}
      shade.material.dispose();metal.dispose();silk.dispose();
    }
  };
}
