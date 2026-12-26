import * as THREE from 'three';
import { BATTLE_BOUNDS, HEX_SIZE, hexCenter, inBounds, isLand, pointHex } from '../../server/hex-board';

export const createHexGrid = () => {
  const points: number[]=[];
  const corners = [BATTLE_BOUNDS.minX, BATTLE_BOUNDS.maxX].flatMap(x =>
    [BATTLE_BOUNDS.minZ, BATTLE_BOUNDS.maxZ].map(z => pointHex({x,z})),
  );
  const minQ = Math.min(...corners.map(h => h.q)) - 1;
  const maxQ = Math.max(...corners.map(h => h.q)) + 1;
  const minR = Math.min(...corners.map(h => h.r)) - 1;
  const maxR = Math.max(...corners.map(h => h.r)) + 1;
  for(let q=minQ;q<=maxQ;q++) for(let r=minR;r<=maxR;r++) {
    const center=hexCenter({q,r});
    if(!inBounds(center)||!isLand(center)) continue;
    for(let i=0;i<6;i++) for(const j of [i,i+1]) {
      const angle=(60*j-30)*Math.PI/180;
      points.push(center.x+HEX_SIZE*Math.cos(angle),.12,center.z+HEX_SIZE*Math.sin(angle));
    }
  }
  const grid=new THREE.LineSegments(
    new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(points,3)),
    new THREE.LineBasicMaterial({color:0xf5dda1,transparent:true,opacity:.18,depthTest:true,depthWrite:false}),
  );
  grid.renderOrder=2;
  grid.raycast=()=>{};
  return grid;
};
