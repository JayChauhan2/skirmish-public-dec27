import { describe, it, expect } from 'vitest';
import { resolveHexLayout, type HexSite } from '../server/hex-layout';
import { hexKey } from '../server/hex-board';
import { moveMapSite, validateMapDraft, type MapDraft } from '../src/mapArrangement';

const sites: HexSite[] = (['player','ruby'] as const).flatMap(owner=>[
  {key:`${owner}:castle`,owner,kind:'castle',position:{x:owner==='ruby'?-47:0,z:0}},
  ...Array.from({length:14},(_,i)=>({key:`${owner}:${i}`,owner,kind:i<6?'home':i<12?'outpost':'wing',position:{x:owner==='ruby'?-57:15,z:(i-7)*4}})),
]);
const initial=resolveHexLayout(sites);
const draft=(layout=initial): MapDraft=>({version:1,status:'draft',updatedAt:new Date().toISOString(),layout});

describe('map arrangement draft',()=>{
  it('keeps the starting board unchanged while moving a site and its footprint',()=>{
    const key='player:castle';
    const original=JSON.stringify(initial);
    const moved=moveMapSite(initial,key,{q:5,r:0})!;
    expect(moved).not.toBeNull();
    expect(moved.sites.find(site=>site.key===key)!.footprint).toHaveLength(7);
    expect(new Set(moved.sites.flatMap(site=>site.footprint.map(hexKey))).size).toBe(42);
    expect(JSON.stringify(initial)).toBe(original);
    expect(validateMapDraft(draft(moved),initial)).toBe(true);
  });
  it('rejects occupied cells, the wrong bank, water, and off-map drops',()=>{
    const site=initial.sites.find(site=>site.key==='player:0')!;
    const castle=initial.sites.find(site=>site.key==='player:castle')!;
    expect(moveMapSite(initial,site.key,castle.footprint[1])).toBeNull();
    expect(moveMapSite(initial,site.key,{q:-12,r:0})).toBeNull();
    expect(moveMapSite(initial,site.key,{q:999,r:0})).toBeNull();
    expect(moveMapSite(initial,site.key,{q:NaN,r:0})).toBeNull();
  });
  it('rejects damaged or incompatible drafts rather than silently rearranging them',()=>{
    expect(validateMapDraft(null)).toBe(false);
    expect(validateMapDraft({...draft(),status:'published'})).toBe(false);
    expect(validateMapDraft({...draft(),updatedAt:'invalid'})).toBe(false);
    const damaged=structuredClone(initial);
    damaged.sites[0].footprint=[];
    expect(validateMapDraft(draft(damaged))).toBe(false);
    expect(validateMapDraft(draft(),{...initial,source:'[]'})).toBe(false);
    expect(validateMapDraft({...draft(),status:'ready'},initial)).toBe(true);
  });
});
