import { describe, expect, it, vi, afterEach } from 'vitest';
import * as THREE from 'three';
import { buildableHex, resolveHexLayout, hexOutline, siteFootprint, type HexSite } from '../server/hex-layout';
import { HEX_SIZE, hexCenter, hexKey, pointHex } from '../server/hex-board';
import { BATTLE_HEX_LAYOUT_KEY, loadBattleHexLayout } from '../src/battleHexLayout';
import { fitMonumentToHex } from '../src/components/HexMonument';
import { readBattleState } from '../server/sovereign-engine';

const sites: HexSite[] = [
  {key:'ruby:castle',owner:'ruby',kind:'castle',position:{x:-47,z:0}},
  {key:'player:castle',owner:'player',kind:'castle',position:{x:0,z:1}},
  ...Array.from({length:12}, (_,i) => ({key:`ruby:${i}`,owner:'ruby' as const,kind:i<6?'home':'outpost',position:{x:i<6?-60:-31,z:(i%6-3)*5}})),
  ...Array.from({length:12}, (_,i) => ({key:`player:${i}`,owner:'player' as const,kind:i<6?'home':'outpost',position:{x:i<6?15:-19,z:(i%6-3)*5}})),
  ...(['ruby','player'] as const).flatMap(owner => [-11.2,11.2].map((z,i) => ({key:`${owner}:wing:${i}`,owner,kind:'wing',position:{x:owner === 'ruby' ? -47 : 0,z}}))),
];

describe('canonical saved hex layout', () => {
  it('reserves seven cells per castle and separate dry cells for buildings and side plots', () => {
    const layout = resolveHexLayout(sites);
    expect(new Set(layout.sites.map(site => hexKey(site.hex))).size).toBe(30);
    const cells = layout.sites.flatMap(site => site.footprint);
    expect(cells).toHaveLength(42);
    expect(new Set(cells.map(hexKey)).size).toBe(42);
    for (const site of layout.sites) {
      expect(site.position).toEqual(hexCenter(site.hex));
      expect(buildableHex(site.hex, site.owner)).toBe(true);
      expect(site.footprint).toHaveLength(site.kind === 'castle' ? 7 : 1);
      site.footprint.forEach(hex => expect(buildableHex(hex,site.owner)).toBe(true));
    }
  });
  it('resolves overlapping and river placements without moving castles off their reserved cells', () => {
    const input = sites.map(site => ({...site, position:{x:site.owner === 'ruby' ? -25 : -23,z:0}}));
    const layout = resolveHexLayout(input);
    expect(new Set(layout.sites.flatMap(site => site.footprint.map(hexKey))).size).toBe(42);
    expect(resolveHexLayout(input)).toEqual(layout);
    layout.sites.forEach(site => expect(buildableHex(site.hex, site.owner)).toBe(true));
  });
  it('round-trips through storage and regenerates corrupted or obsolete saves', () => {
    const data = new Map<string,string>();
    const storage = {getItem:(key:string)=>data.get(key) ?? null,setItem:(key:string,value:string)=>{data.set(key,value);}};
    const first = loadBattleHexLayout(sites, storage);
    expect(loadBattleHexLayout(sites, storage)).toEqual(first);
    data.set(BATTLE_HEX_LAYOUT_KEY,JSON.stringify({...first,version:1}));
    expect(loadBattleHexLayout(sites, storage)).toEqual(first);
    const corrupt = JSON.parse(data.get(BATTLE_HEX_LAYOUT_KEY)!);
    corrupt.sites[1] = {...corrupt.sites[1],hex:corrupt.sites[0].hex};
    data.set(BATTLE_HEX_LAYOUT_KEY,JSON.stringify(corrupt));
    expect(loadBattleHexLayout(sites, storage)).toEqual(first);
    const edited = sites.map(site => site.key === 'player:0' ? {...site,position:{x:30,z:20}} : site);
    expect(loadBattleHexLayout(edited, storage).source).not.toBe(first.source);
  });
  it('sends Ruby the same hex coordinates, ignoring inconsistent supplied hex metadata', () => {
    const layout = resolveHexLayout(sites);
    const battle = readBattleState({monuments:layout.sites.map(site=>({...site,name:site.key,troops:3,hex:{q:999,r:999}}))});
    battle.monuments!.forEach((site,i) => {
      expect(site.position).toEqual(layout.sites[i].position);
      expect(site.hex).toEqual(layout.sites[i].hex);
      expect(site.footprint).toEqual(layout.sites[i].footprint);
    });
  });
});

describe('hex foundation fitting', () => {
  it('fits single-cell buildings within their world-space cell after realm rotation', () => {
    for (const angle of [-Math.PI/2,Math.PI/2,0]) {
      const realm = new THREE.Group();
      realm.position.set(-47,0,0);
      realm.rotation.y = angle;
      const castle = new THREE.Group();
      castle.userData.monumentKind = 'outpost';
      realm.add(castle);
      castle.add(new THREE.Mesh(new THREE.BoxGeometry(12,10,14),new THREE.MeshBasicMaterial()));
      fitMonumentToHex(castle);
      realm.updateMatrixWorld(true);
      const center = castle.getWorldPosition(new THREE.Vector3());
      const point = new THREE.Vector3();
      castle.traverse(node=>{
        if (!(node instanceof THREE.Mesh)) return;
        const vertices=node.geometry.getAttribute('position');
        for(let i=0;i<vertices.count;i++) {
          point.fromBufferAttribute(vertices,i).applyMatrix4(node.matrixWorld).sub(center);
          for(let edge=0;edge<6;edge++) expect(point.x*Math.cos(edge*Math.PI/3)+point.z*Math.sin(edge*Math.PI/3)).toBeLessThanOrEqual(HEX_SIZE*Math.sqrt(3)/2+0.00001);
        }
      });
      const size = castle.scale.x;
      fitMonumentToHex(castle);
      expect(castle.scale.x).toBeCloseTo(size);
      expect(castle.children.filter(child=>child.userData.hexFoundation)).toHaveLength(1);
    }
  });
  it('preserves original castle scale and outlines exactly seven cells without internal edges', () => {
    const castle = new THREE.Group();
    castle.userData.monumentKind = 'castle';
    castle.add(new THREE.Mesh(new THREE.BoxGeometry(12,10,12),new THREE.MeshBasicMaterial()));
    fitMonumentToHex(castle);
    expect(castle.scale.toArray()).toEqual([1,1,1]);
    const outline = hexOutline(siteFootprint({q:0,r:0},'castle'));
    expect(outline).toHaveLength(18);
    const area = Math.abs(outline.reduce((sum,p,i)=>{
      const next=outline[(i+1)%outline.length];
      return sum+p.x*next.z-next.x*p.z;
    },0)/2);
    expect(area).toBeCloseTo(7 * 3 * Math.sqrt(3) / 2 * HEX_SIZE ** 2);
    const base = castle.children.find(child=>child.userData.hexFoundation) as THREE.Mesh;
    expect(base.geometry.type).toBe('ExtrudeGeometry');
    fitMonumentToHex(castle);
    expect(castle.scale.toArray()).toEqual([1,1,1]);
  });
});

afterEach(() => vi.unstubAllGlobals());
it('keeps builder changes after a fresh module load', async () => {
  const data = new Map<string,string>();
  vi.stubGlobal('window',{localStorage:{getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>data.set(key,value)}});
  vi.resetModules();
  const first = await import('../src/builderMapSession');
  const edited = [{type:'house',x:3,z:-9},{type:'station4',x:6,z:12}];
  first.saveBuilderMapForSession(edited);
  vi.resetModules();
  expect((await import('../src/builderMapSession')).getBuilderMap()).toEqual(edited);
});
