import { describe, expect, it, vi } from 'vitest';
import * as THREE from 'three';
import { createLobbyArrival } from '../src/components/LobbyArrival';
import { createLobbyHexGround } from '../src/components/LobbyHexGround';

const setup=(seen=false)=>{
  const island=new THREE.Group();
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(80,80),new THREE.MeshStandardMaterial());island.add(ground);
  const castle=new THREE.Group();castle.position.set(7,.2,-3);castle.scale.setScalar(1.3);island.add(castle);
  const grass=new THREE.Texture();const tiles=createLobbyHexGround(island,grass,()=>0,80,80);
  const done=vi.fn();const arrival=createLobbyArrival(island,ground,tiles,seen,done);
  const advance=(seconds:number,visible=true,reduced=false)=>{for(let t=0;t<seconds;t+=.025)arrival.update(.025,visible,reduced);};
  return {island,ground,castle,tiles,done,arrival,advance};
};

describe('lobby arrival',()=>{
  it('waits for the visible lobby, assembles hexes first, then drops the village',()=>{
    const s=setup();s.advance(3,false);
    expect(s.arrival.state.started).toBe(false);expect(s.tiles.mesh.userData.shown).toBe(0);
    s.advance(.2);const shown=s.tiles.mesh.userData.shown;
    expect(shown).toBeGreaterThan(0);expect(shown).toBeLessThan(s.tiles.count);
    expect(s.castle.parent?.visible).toBe(false);expect(s.ground.visible).toBe(false);
    s.advance(.9);expect(s.tiles.mesh.userData.landed).toBe(s.tiles.count);
    expect(s.castle.parent?.visible).toBe(false);
    s.advance(.15);expect(s.castle.parent?.visible).toBe(true);expect(s.castle.parent!.position.y).toBeGreaterThan(0);
    s.advance(1);expect(s.arrival.complete).toBe(true);expect(s.done).toHaveBeenCalledTimes(1);
    expect(s.castle.parent).toBe(s.island);expect(s.castle.position.toArray()).toEqual([7,.2,-3]);
    expect(s.castle.scale.toArray()).toEqual([1.3,1.3,1.3]);
    expect(s.island.children.some(child=>child.name==='lobby-arrival-piece')).toBe(false);
    s.arrival.finish();expect(s.done).toHaveBeenCalledTimes(1);s.tiles.dispose();
  });
  it('blends settled cells into the countryside without uploading their transforms again',()=>{
    const s=setup();
    s.advance(1.2);
    const {mesh}=s.tiles;
    const version=mesh.instanceMatrix.version;
    expect(mesh.visible).toBe(true);
    s.advance(.32);
    expect(mesh.material[0].opacity).toBeGreaterThan(0);
    expect(mesh.material[0].opacity).toBeLessThan(1);
    expect(s.ground.material.opacity).toBe(1);
    s.advance(.4);
    expect(mesh.visible).toBe(false);
    expect(mesh.instanceMatrix.version).toBe(version);
    const release=vi.spyOn(mesh.material[0].map!, 'dispose');
    s.tiles.dispose();
    expect(release).not.toHaveBeenCalled();
  });
  it('skips immediately for reduced motion and safely finishes during a drop',()=>{
    for(const reduced of [true,false]) {
      const s=setup();s.advance(reduced?.025:1.3,true,reduced);s.arrival.finish();
      expect(s.arrival.complete).toBe(true);expect(s.tiles.mesh.userData.landed).toBe(s.tiles.count);
      expect(s.castle.parent).toBe(s.island);expect(s.ground.visible).toBe(true);
      expect(s.ground.material.opacity).toBe(1);expect(s.ground.material.transparent).toBe(false);
      expect(s.done).toHaveBeenCalledTimes(1);s.tiles.dispose();
    }
  });
  it('does not replay an already seen arrival or consume a cancelled mount',()=>{
    const seen=setup(true);seen.advance(3);
    expect(seen.arrival.complete).toBe(true);expect(seen.castle.parent).toBe(seen.island);
    expect(seen.done).not.toHaveBeenCalled();seen.tiles.dispose();
    const cancelled=setup();cancelled.arrival.dispose();
    expect(cancelled.castle.parent).toBe(cancelled.island);expect(cancelled.done).not.toHaveBeenCalled();cancelled.tiles.dispose();
  });
});

it('keeps the road surface facing up along a bend with continuous ground texture', async () => {
  const { villageRoad } = await import('../src/components/kingdom-roads')
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,0,0), new THREE.Vector3(3,0,2), new THREE.Vector3(4,0,6),
  ])
  const road = villageRoad(curve, .8, .4)
  road.rotateX(-Math.PI/2)
  const { position, uv } = road.attributes
  for (let i = 0; i < road.index!.count; i += 3) {
    const [a,b,c] = [0,1,2].map(k => new THREE.Vector3().fromBufferAttribute(position,road.index!.getX(i+k)))
    expect(b.sub(a).cross(c.sub(a)).y).toBeGreaterThan(0)
  }
  for (let i = 0; i < position.count; i++) {
    expect(uv.getX(i)).toBeCloseTo(position.getX(i))
    expect(uv.getY(i)).toBeCloseTo(-position.getZ(i))
  }
})

it.each(['sheep','deer'] as const)('keeps %s breathing, walking and tail motion after batching', async type => {
  const { createVillageAnimal } = await import('../src/components/VillageAnimals')
  const actor = createVillageAnimal(type, 3)
  const parts: THREE.Mesh[] = []
  actor.root.traverse(node => { if (node instanceof THREE.Mesh) parts.push(node) })
  expect(parts.length).toBeLessThan(30)
  const start = parts.map(mesh => mesh.scale.y)
  actor.update(.1, 1, 3, 4, 1)
  expect(parts.some(mesh => mesh.rotation.x !== 0 && mesh.parent === actor.root)).toBe(true)
  expect(parts.some((mesh, i) => mesh.parent === actor.root && mesh.scale.y !== start[i])).toBe(true)
  expect(actor.root.children.filter(node => node instanceof THREE.Group && node.rotation.z !== 0).length).toBeGreaterThanOrEqual(4)
  actor.dispose()
})
