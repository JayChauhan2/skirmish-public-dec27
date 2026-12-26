import { describe, it, expect } from 'vitest';
import { hasMarchPath, marchRoute, RIVER_BRIDGES, bridgePoint, bridgeAt, isDryLand, hexCenter, pointHex, hexDistance, hexNeighbors, hexPath, passableEdge, hexKey, riverCenterX, riverHalfWidth } from '../server/hex-board';
import { canPlayerMove, canRubyMove } from '../server/battle-rules';
import { readBattleState, decideRubyMove } from '../server/sovereign-engine';
import { validateRubyBrainPlan } from '../server/ruby-brain';
import { rankCandidates } from '../server/ruby-candidates';
import { readMatchMonumentBoard } from '../server/match-trajectory';
import { applyHeadlessMarch } from '../server/headless-match';

describe('shared hex battlefield', () => {
  it('round trips world coordinates and has six equidistant neighbors', () => {
    for(let q=-12;q<=8;q++) for(let r=-8;r<=8;r++) {
      const h={q,r};
      expect(pointHex(hexCenter(h))).toEqual(h);
      expect(hexNeighbors(h).map(n=>hexDistance(h,n))).toEqual([1,1,1,1,1,1]);
    }
  });
  it('rechecks closures and moved destinations after caching a route', () => {
    const from = hexCenter({q:0,r:0});
    const to = hexCenter({q:5,r:0});
    const blocked = new Set<string>();
    expect(hasMarchPath(from, to, blocked)).toBe(true);
    blocked.add('1,0');
    expect(hasMarchPath(from, to, blocked)).toBe(false);
    blocked.clear();
    expect(hasMarchPath(from, to, blocked)).toBe(true);
    Object.assign(to, hexCenter({q:6,r:0}));
    expect(hasMarchPath(from, to, blocked)).toBe(false);
  });
  it('limits movement by path length', () => {
    expect(hexPath({x:0,z:0},hexCenter({q:5,r:0}))).toHaveLength(6);
    expect(hexPath({x:0,z:0},hexCenter({q:6,r:0}))).toBeNull();
  });
  it('includes the rear Ruby homes inside the actual perimeter walls', () => {
    expect(hexPath({x:-66,z:12},{x:-57,z:6})).not.toBeNull();
    expect(hexPath({x:-66,z:-9},{x:-57,z:-6})).not.toBeNull();
    expect(hexPath({x:-85,z:0},{x:-80,z:0})).toBeNull();
  });
  it('blocks open water and the former central ford', () => {
    expect(passableEdge({x:-30,z:9},{x:-20,z:9})).toBe(false);
    expect(passableEdge({x:-30,z:0},{x:-20,z:0})).toBe(false);
    const route=marchRoute({x:-35,z:0},{x:-17,z:0},100);
    expect(route).not.toBeNull();
    const points = route!.points;
    expect(points.some(p=>Boolean(bridgeAt(p)))).toBe(true);
    points.slice(1).forEach((point,i)=>expect(passableEdge(points[i],point)).toBe(true));
  });
  it('connects both physical bridges', () => {
    for (const z of [-19, 19]) {
      const from = {x: riverCenterX(z) - 6, z};
      const to = {x: riverCenterX(z) + 6, z};
      const route = marchRoute(from, to);
      expect(route).not.toBeNull();
      const points = route!.points;
      points.slice(1).forEach((point, i) => expect(passableEdge(points[i], point)).toBe(true));
    }
  });
  it('validates off-centre river-bank endpoints instead of cutting over water', () => {
    for (let z = -25; z <= 25; z++) {
      const from = {x: riverCenterX(z) - riverHalfWidth(z) - 0.1, z};
      const to = {x: riverCenterX(z) + riverHalfWidth(z) + 0.1, z};
      const route = marchRoute(from, to);
      if (!route) continue;
      const points = route.points;
      points.slice(1).forEach((point, i) => expect(passableEdge(points[i], point)).toBe(true));
    }
  });
  it('rejects water endpoints even when both snap to the same hex', () => {
    const water = {x: riverCenterX(9), z: 9};
    expect(hexPath(water, water)).toBeNull();
  });
  it('routes around occupied cells within the move budget', () => {
    const from = hexCenter({q:0,r:0});
    const to = hexCenter({q:2,r:0});
    const blocked = new Set(['1,0']);
    expect(hexPath(from, to, 2, blocked)).toBeNull();
    const route = hexPath(from, to, 3, blocked);
    expect(route).toHaveLength(4);
    expect(route!.map(hexKey)).not.toContain('1,0');
  });
  it('rejects invalid and out of bounds coordinates', () => {
    expect(hexPath({x:NaN,z:0},{x:0,z:0})).toBeNull();
    expect(hexPath({x:0,z:0},{x:100,z:0})).toBeNull();
    expect(hexPath({x:0,z:0},{x:0,z:0},-1)).toBeNull();
    expect(passableEdge({x:NaN,z:0},{x:0,z:0})).toBe(false);
  });
});

describe('spatial movement across match consumers', () => {
  const source = {name:'R-A', id:'R-A', owner:'ruby' as const, originOwner:'ruby' as const, kind:'outpost' as const, troops:6, position:{x:0,z:0}};
  const target = {name:'P-A', id:'P-A', owner:'player' as const, originOwner:'player' as const, kind:'outpost' as const, troops:1, position:hexCenter({q:6,r:0})};

  it('blocks distant marches for either side and rejects partial coordinates', () => {
    expect(canRubyMove(source, target)).toBe(false);
    expect(canPlayerMove(target, source)).toBe(false);
    expect(canRubyMove(source, {...target, position:undefined})).toBe(false);
    expect(canPlayerMove({...target, position:hexCenter({q:1,r:0})}, source)).toBe(true);
    expect(canPlayerMove({...target, kind:'home', position:hexCenter({q:1,r:0})}, source)).toBe(false);
  });

  it('keeps Ruby candidates and model-plan validation inside movement range', () => {
    const state = readBattleState({monuments:[source, target]});
    expect(state.monuments![0].position).toEqual(source.position);
    expect(validateRubyBrainPlan(state, {action:'move_troops',from:'R-A',to:'P-A',amount:4}, false)).toBeUndefined();
    expect(rankCandidates(state, undefined, false).some(candidate => candidate.to === 'P-A')).toBe(false);
    expect(decideRubyMove(state, false).action).not.toBe('move_troops');
  });

  it('preserves positions in recordings so replay enforces the same range', () => {
    const board = readMatchMonumentBoard([source, target]);
    expect(board[0].position).toEqual(source.position);
    expect(applyHeadlessMarch(board, {actor:'ruby',from:'R-A',to:'P-A',amount:4}).ok).toBe(false);
    const nearby = readMatchMonumentBoard([source, {...target, position:hexCenter({q:1,r:0})}]);
    expect(applyHeadlessMarch(nearby, {actor:'ruby',from:'R-A',to:'P-A',amount:4}).ok).toBe(true);
  });

  it('does not apply land-route requirements to arrow volleys', () => {
    const state = {monuments:[
      {...source, kind:'home', hasArchers:true, position:{x:-30,z:9}},
      {...target, position:{x:-20,z:9}},
    ]};
    expect(decideRubyMove(state, false).action).toBe('arrow_attack');
  });
});
