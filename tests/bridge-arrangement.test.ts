import { describe, expect, it } from 'vitest';
import approved from '../server/battle-map-arrangement.json';
import { marchRoute, passableEdge, bridgeAt, isDryLand, RIVER_BRIDGES, bridgePoint, hexKey } from '../server/hex-board';
import { resolveHexLayout, type HexSite } from '../server/hex-layout';
import { loadBattleHexLayout, BATTLE_HEX_LAYOUT_KEY } from '../src/battleHexLayout';
import { validateMapDraft } from '../src/mapArrangement';
import { canRubyMove,canPlayerMove } from '../server/battle-rules';

describe('approved arrangement and physical crossings',()=>{
  const source:HexSite[]=JSON.parse(approved.layout.source);
  it('ships the saved 30-site arrangement and replaces stale browser placement across reloads',()=>{
    expect(validateMapDraft(approved)).toBe(true);
    const data=new Map([[BATTLE_HEX_LAYOUT_KEY,JSON.stringify(resolveHexLayout(source))]]);
    const storage={getItem:(key:string)=>data.get(key)??null,setItem:(key:string,value:string)=>{data.set(key,value);}};
    expect(loadBattleHexLayout(source,storage)).toEqual(approved.layout);
    expect(loadBattleHexLayout(source,storage)).toEqual(approved.layout);
    expect(loadBattleHexLayout(source,{getItem:()=>null,setItem:()=>{}})).toEqual(approved.layout);
    expect(new Set(approved.layout.sites.flatMap(site=>site.footprint.map(hexKey))).size).toBe(42);
  });
  it('keeps all saved sites connected and every water-crossing route inside a real bridge',()=>{
    const sites=approved.layout.sites.filter(site=>site.kind!=='wing');
    let crossRiver=0;
    for(const from of sites) {
      let reachable=0;
      for(const to of sites.filter(s=>s!==from)) {
        const route=marchRoute(from.position,to.position);
        if(!route)continue;
        reachable++;
        expect(route.steps).toBeLessThanOrEqual(5);
        if(from.owner!==to.owner)crossRiver++;
        route.points.slice(1).forEach((p,i)=>expect(passableEdge(route.points[i],p)).toBe(true));
        route.points.filter(p=>!isDryLand(p)).forEach(p=>expect(bridgeAt(p)).toBeDefined());
      }
      expect(reachable,from.key).toBeGreaterThan(0);
    }
    expect(crossRiver).toBeGreaterThan(0);
  });
  it('rejects near-bridge water shortcuts and the ford equally for both factions',()=>{
    for(const z of [0,9,-9,16,22]) {
      const from={id:'a',kind:'outpost' as const,owner:'player' as const,originOwner:'player' as const,position:{x:-32,z}};
      const to={id:'b',kind:'outpost' as const,owner:'ruby' as const,originOwner:'ruby' as const,position:{x:-17,z}};
      expect(passableEdge(from.position,to.position)).toBe(false);
      expect(canPlayerMove(from,to)).toBe(canRubyMove(to,from));
    }
    expect(marchRoute({x:-30,z:0},{x:-20,z:0})).toBeNull();
    for(const bridge of RIVER_BRIDGES)expect(passableEdge(bridgePoint(bridge,-bridge.span/2),bridgePoint(bridge,bridge.span/2))).toBe(true);
  });
});
