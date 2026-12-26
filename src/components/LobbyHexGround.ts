import * as THREE from 'three';
import { HEX_SIZE, hexCenter, hexDistance } from '../../server/hex-board';

/** Individually animated terrain cells rendered in two instanced draw calls. */
export function createLobbyHexGround(parent: THREE.Object3D, grass: THREE.Texture, heightAt: (x:number,z:number)=>number, width: number, depth: number) {
  const shape=new THREE.Shape();
  for(let i=0;i<6;i++) {
    const angle=(30+i*60)*Math.PI/180;
    const x=Math.cos(angle)*(HEX_SIZE-.04),y=Math.sin(angle)*(HEX_SIZE-.04);
    if(i===0)shape.moveTo(x,y);else shape.lineTo(x,y);
  }
  shape.closePath();
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:.22,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.025})
    .rotateX(-Math.PI/2).translate(0,-.22,0);
  // Share the countryside texture and keep its texel density as the tiles land.
  const { position, uv } = geometry.attributes;
  for (let i=0; i<position.count; i++) {
    uv.setXY(i, .5 + position.getX(i)/width, .5 - position.getZ(i)/depth);
  }
  const materials=[
    new THREE.MeshStandardMaterial({map:grass,transparent:true,roughness:.88}),
    new THREE.MeshStandardMaterial({color:0x65543a,transparent:true,roughness:1}),
  ];
  const cells: {q:number;r:number;x:number;y:number;z:number}[]=[];
  for(let q=-15;q<=15;q++)for(let r=-11;r<=11;r++) {
    const point=hexCenter({q,r});
    if((point.x/43)**2+(point.z/34)**2>1)continue;
    cells.push({q,r,...point,y:heightAt(point.x,point.z)});
  }
  cells.sort((a,b)=>hexDistance(a,{q:0,r:0})-hexDistance(b,{q:0,r:0})||Math.atan2(a.z,a.x)-Math.atan2(b.z,b.x));
  const mesh=new THREE.InstancedMesh(geometry,materials,cells.length);
  mesh.name='lobby-hex-ground';mesh.renderOrder=1;mesh.receiveShadow=true;mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const dummy=new THREE.Object3D();
  cells.forEach((cell,index)=>{
    const color=new THREE.Color(0xb5db93).multiplyScalar(.94+Math.sin(index*2.17)*.06);
    mesh.setColorAt(index,color);
  });
  parent.add(mesh);
  let landed=0,shown=0;
  const update=(seconds:number)=>{
    const opacity=1-THREE.MathUtils.smoothstep(seconds,1.36,1.72);
    mesh.visible=opacity>0;
    for (const material of materials) material.opacity=opacity;
    if (landed===cells.length && seconds>=1.06) return;
    landed=0;shown=0;
    cells.forEach((cell,index)=>{
      const delay=index/Math.max(1,cells.length-1)*.72;
      const t=THREE.MathUtils.clamp((seconds-delay)/.34,0,1);
      const ease=1-(1-t)**3;
      if(t>0)shown++;if(t===1)landed++;
      const radius=Math.hypot(cell.x,cell.z)||1;
      dummy.position.set(cell.x+(1-ease)*cell.x/radius*2.2,cell.y-(1-ease)*1.7,cell.z+(1-ease)*cell.z/radius*2.2);
      dummy.rotation.set(0,(1-ease)*Math.sin(index*3.7)*.38,0);
      dummy.scale.setScalar(t===0?0:.68+.32*ease);
      dummy.updateMatrix();mesh.setMatrixAt(index,dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;
    mesh.userData.landed=landed;mesh.userData.shown=shown;
  };
  update(2);
  return {mesh,count:cells.length,update,dispose(){parent.remove(mesh);geometry.dispose();materials.forEach(material=>material.dispose());mesh.dispose();}};
}
