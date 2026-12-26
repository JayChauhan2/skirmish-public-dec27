import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createQueenResidence } from '../src/components/RubyQueenResidence';
import type { RubyQueenFigure } from '../src/components/RubyQueenFigure';

const setup=()=>{
  const scene=new THREE.Scene();
  const palace=new THREE.Group();palace.position.set(-47,0,0);palace.rotation.y=Math.PI/2;palace.userData.owner='ruby';scene.add(palace);
  const root=new THREE.Group();root.position.y=12.2;palace.add(root);
  let present=0, facing=false;
  const queen={root,setPresence:(value:number)=>{present=value;},setViewerFacing:(value:boolean)=>{facing=value;}} as RubyQueenFigure;
  const camera=new THREE.OrthographicCamera(-24,24,15,-15,.1,350);
  camera.position.set(24,29,27);camera.lookAt(0,0,0);camera.updateMatrixWorld();
  const host={getBoundingClientRect:()=>({left:0,top:0,right:1440,bottom:1000,width:1440,height:1000})} as HTMLElement;
  const chat={getBoundingClientRect:()=>({left:1040,right:1420,top:620,bottom:980})} as HTMLElement;
  const residence=createQueenResidence(queen,palace,scene);
  const advance=(seconds=2)=>{for(let time=0;time<seconds;time+=.05)residence.update(.05,camera,host,chat,false);};
  return {scene,palace,root,camera,host,chat,residence,advance,present:()=>present,facing:()=>facing};
};

describe('Ruby residence',()=>{
  it('only measures chat layout while targeting the chat dock',()=>{
    const s=setup();
    const measure=vi.spyOn(s.chat,'getBoundingClientRect');
    s.advance();
    expect(measure).not.toHaveBeenCalled();
    s.palace.userData.owner='player';
    s.advance(.3);
    expect(measure).toHaveBeenCalled();
    measure.mockClear();
    s.palace.userData.owner='ruby';
    s.advance();
    expect(measure).not.toHaveBeenCalled();
    s.residence.dispose();
  });
  it('survives castle reconstruction, flies to chat, and returns to the moved palace',()=>{
    const s=setup();s.advance();
    expect(s.root.parent).toBe(s.scene);
    s.palace.userData.owner='player';s.palace.clear();s.advance(.4);
    expect(s.root.userData.residence).toBe('flying-to-chat');
    s.advance();expect(s.root.userData.residence).toBe('chat');
    expect(s.root.parent).toBe(s.scene);
    expect(s.present()).toBe(1);expect(s.facing()).toBe(true);
    expect(s.root.quaternion.angleTo(s.camera.quaternion)).toBeLessThan(1e-6);
    const projected=s.root.position.clone().project(s.camera);
    expect((1-projected.y)*500).toBeCloseTo(612,5);
    s.palace.position.x=-55;s.palace.userData.owner='ruby';s.advance();
    expect(s.root.userData.residence).toBe('castle');
    expect(s.root.position.toArray()).toEqual([-55,12.2,0]);
    expect(s.root.parent).toBe(s.scene);expect(s.root.scale.x).toBe(1);
    expect(s.facing()).toBe(false);s.residence.dispose();
  });
  it('reverses an interrupted flight without teleporting and tracks camera changes while docked',()=>{
    const s=setup();s.advance();s.palace.userData.owner='player';s.advance(.3);
    const before=s.root.position.clone();s.palace.userData.owner='ruby';
    s.residence.update(0,s.camera,s.host,s.chat,false);
    expect(s.root.position.distanceTo(before)).toBeLessThan(1e-6);
    s.advance();s.palace.userData.owner='player';s.advance();
    const projected=s.root.position.clone().project(s.camera);
    s.camera.position.x+=20;s.camera.zoom=1.5;s.camera.updateProjectionMatrix();s.advance();
    const after=s.root.position.clone().project(s.camera);
    expect(after.distanceTo(projected)).toBeLessThan(1e-6);
    s.residence.dispose();
  });
});
