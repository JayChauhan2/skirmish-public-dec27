import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createBattleObserver } from '../server/battle-observation';
import { readBattleState, decideRubyMove, afterAttack, type BattleState } from '../server/sovereign-engine';
import { healingRecruits, marchingTroops, archerTroops, readyArrows, canFireArrows } from '../server/troop-rules';
import { validateRubyBrainPlan, rubyBrainBriefing } from '../server/ruby-brain';
import { rankCandidates } from '../server/ruby-candidates';
import { parseChatMarch, explainChatMarchFailure } from '../server/chat-march';
import { readMatchMonumentBoard } from '../server/match-trajectory';
import { applyHeadlessMarch } from '../server/headless-match';
import { proposeRubyDealFromBrain, validateDeal, readDiplomacyState, negotiateDiplomacy, canonicalDiplomacyMessage } from '../server/diplomacy-engine';
import type { Deal } from '../server/diplomacy-types';
import { spawnArcherVolley, spawnArrowFlight } from '../src/components/battle-combat-fx';
import { addSpearScout } from '../src/components/KingdomModels';
import { animateArcherShot } from '../src/components/ArcherAnimation';

const field = (): BattleState => ({ monuments: [
  { name:'S7', owner:'ruby', kind:'outpost', troops:3, roster:['archer','archer','archer'] },
  { name:'Palace', owner:'ruby', kind:'castle', troops:6, roster:Array(6).fill('pikeman') },
  { name:'S1', owner:'player', kind:'outpost', troops:5, roster:['archer','pikeman','pikeman','archer','pikeman'] },
  { name:'H1', owner:'player', kind:'home', troops:3, roster:Array(3).fill('pikeman') },
] });
const deal = (troops:number): Deal => ({ id:'live', proposedBy:'ruby', proposedOnTurn:1, status:'proposed', expiry:{endsAfterTurn:2}, clauses:[{kind:'tribute',from:'player',source:'S1',to:'Palace',troops},{kind:'spare',from:'ruby',monument:'H1'}] });

describe('stationary archer rules',()=>{
 it('counts only unspent arrows until reload without removing defenders',()=>{
  const raw=field();
  Object.assign(raw.monuments![0],{archerCooldownMs:1200,arrowsSpent:2});
  const board=readBattleState(raw), site=board.monuments![0];
  expect(archerTroops(site)).toBe(3);
  expect(readyArrows(site)).toBe(1);
  expect(canFireArrows({...site,frozenMs:100})).toBe(false);
  expect(validateRubyBrainPlan(board,{action:'arrow_attack',from:'S7',to:'H1'},false)).toMatchObject({amount:1});
  site.arrowsSpent=3;
  expect(readyArrows(site)).toBe(0);
  expect(canFireArrows(site)).toBe(false);
  site.archerCooldownMs=0;
  expect(readyArrows(site)).toBe(3);
  expect(readyArrows({...site,troops:0})).toBe(0);
 });
 it('preserves actual rosters and readiness through the Queen API reader',()=>{
  const raw=field();Object.assign(raw.monuments![0],{archerCooldownMs:1200,frozenMs:600,troopCap:6,spawnTroopKind:'archer'});
  const parsed=readBattleState(raw).monuments![0];expect(parsed).toMatchObject(raw.monuments![0]);expect(canFireArrows(parsed)).toBe(false);
  expect(marchingTroops(raw.monuments![2])).toBe(3);expect(archerTroops(raw.monuments![2])).toBe(2);
 });
 it('does not mistake an archer-producing house filled with pikemen for archers',()=>{
  expect(archerTroops({troops:2,roster:['pikeman','pikeman'],spawnTroopKind:'archer',hasArchers:true})).toBe(0);
 });
 it('rejects Queen archer marches but permits their arrow attack',()=>{
  const board=field();expect(validateRubyBrainPlan(board,{action:'move_troops',from:'S7',to:'H1',amount:2},false)).toBeUndefined();
  expect(validateRubyBrainPlan(board,{action:'arrow_attack',from:'S7',to:'H1'},false)).toMatchObject({action:'arrow_attack',amount:3});
  expect(rankCandidates(board,{},false).some(c=>c.from==='S7')).toBe(false);
  expect(decideRubyMove(board,false,{})).toMatchObject({action:'arrow_attack',from:'S7'});
 });
 it.each(['archerCooldownMs','frozenMs'])('rejects a Queen volley during %s',key=>{
  const board=field();Object.assign(board.monuments![0],{[key]:1});expect(validateRubyBrainPlan(board,{action:'arrow_attack',from:'S7',to:'H1'},false)).toBeUndefined();
 });
 it('rejects arrows from pikemen and arrows during a truce',()=>{
  expect(validateRubyBrainPlan(field(),{action:'arrow_attack',from:'Palace',to:'H1'},false)).toBeUndefined();
  expect(validateRubyBrainPlan(field(),{action:'arrow_attack',from:'S7',to:'H1'},true)).toBeUndefined();
 });
 it('moves only pikemen out of a mixed roster in replay',()=>{
  const board=readMatchMonumentBoard(field().monuments);const result=applyHeadlessMarch(board,{actor:'player',from:'S1',to:'S7',amount:5});
  expect(result.ok).toBe(true);expect(result.board.find(s=>s.name==='S1')).toMatchObject({troops:2,roster:['archer','archer']});
 });
 it('chat cannot turn an archer order into a pikeman order',()=>{
  expect(parseChatMarch('move 2 archers from S1 to S7',field())).toBeUndefined();
  expect(explainChatMarchFailure('move 2 archers from S1 to S7',field())).toContain('Only pikemen');
  expect(parseChatMarch('move 5 from S1 to S7',field())).toBeUndefined();
  expect(explainChatMarchFailure('move 5 from S1 to S7',field())).toContain('at most 3');
  expect(parseChatMarch('move 3 from S1 to S7',field())?.amount).toBe(3);
 });
 it('hypothetical pikeman marches keep the stationary archer roster',()=>{
  expect(afterAttack(field().monuments!,'player','S1','S7',3).find(s=>s.name==='S1')).toMatchObject({troops:2,roster:['archer','archer']});
 });
});

describe('visible archer attack lifecycle',()=>{
 it('draws the actual archer arm, releases, and restores its pose',()=>{
  const group=new THREE.Group();const archer=addSpearScout(group,0,0,color=>new THREE.MeshStandardMaterial({color}),0,0x339955,'archer');
  const before=archer.children.map(o=>o.rotation.toArray());const effect=animateArcherShot(archer,new THREE.Vector3(20,0,5),.65);
  effect.tick(.35);expect(archer.userData.firing).toBe(true);expect(archer.children.map(o=>o.rotation.toArray())).not.toEqual(before);expect(archer.position.toArray()).toEqual([0,.03,0]);
  effect.tick(1);expect(archer.userData.firing).toBe(false);expect(archer.children.map(o=>o.rotation.toArray())).toEqual(before);effect.dispose();
 });
 it('flies between endpoints before damage, then hits only once and cleans up',()=>{
  const scene=new THREE.Scene();let hits=0;const effect=spawnArrowFlight(scene,new THREE.Vector3(),new THREE.Vector3(30,0,0),1.5,0xffffff,{delay:.65,impact:()=>hits++});
  effect.tick(.3);expect(scene.getObjectByName('flying-arrow')?.visible).toBe(false);effect.tick(.7);
  const arrow=scene.getObjectByName('flying-arrow')!;expect(arrow.visible).toBe(true);expect(arrow.position.x).toBeGreaterThan(0);expect(arrow.position.x).toBeLessThan(30);expect(arrow.position.y).toBeGreaterThan(0);expect(hits).toBe(0);
  effect.tick(1.5);expect(hits).toBe(1);effect.tick(1);expect(hits).toBe(1);expect(scene.children).toHaveLength(0);
 });
 it('waits for every staggered arrow before completing the turn',()=>{
  const scene=new THREE.Scene();const hits:number[]=[];let completed=0;
  const fx=spawnArcherVolley(scene,[new THREE.Vector3(),new THREE.Vector3(1,0,0)],new THREE.Vector3(40,0,0),0xffffff,{impact:i=>hits.push(i),complete:()=>completed++});
  fx.tick(.7);expect(completed).toBe(0);expect(hits).toHaveLength(0);
  fx.tick(3);fx.tick(1);expect(hits).toEqual([0,1]);expect(completed).toBe(1);expect(scene.children).toHaveLength(0);
 });
});

describe('Queen event continuity',()=>{
 it('retains capture and restoration between decisions without treating countdown ticks as events',()=>{
  const observer=createBattleObserver();const sites=field().monuments!;observer.observe(sites,1,{activeTurn:'player'});
  sites[0].owner='player';observer.observe(sites,1,{activeTurn:'player'});sites[0].owner='ruby';sites[0].archerCooldownMs=1000;
  const restored=observer.observe(sites,2,{activeTurn:'ruby'});sites[0].archerCooldownMs=900;
  expect(observer.observe(sites,2,{activeTurn:'ruby'}).boardRevision).toBe(restored.boardRevision);
  const parsed=readBattleState({...field(),...restored});expect(parsed.recentEvents?.filter(e=>e.kind==='owner')).toHaveLength(2);
  const prompt=rubyBrainBriefing(parsed,{}, {},false);expect(prompt).toContain('Recent events, oldest first');expect(prompt).toContain('"before":"player","after":"ruby"');expect(prompt).toContain('Only pikemen');
 });
 it('records production and turns while bounding its history',()=>{
  const observer=createBattleObserver();const sites=field().monuments!;let snapshot=observer.observe(sites,1,{});
  for(let i=0;i<140;i++){sites[0].troops++;snapshot=observer.observe(sites,i,{activeTurn:i%2?'ruby':'player'});}
  expect(snapshot.recentEvents).toHaveLength(96);expect(snapshot.boardRevision).toBe(141);
 });
});

describe('live proposal terms',()=>{
 it('preserves a payable model price even when Ruby is confident',()=>{
  const offer=proposeRubyDealFromBrain(field(),{}, {confidence:1}, {act:'demand_tribute',source:'S1',protect:'H1',troops:1,duration:3});
  expect(offer?.tributeTerms).toMatchObject({troops:1,duration:3,source:'S1',protectedMonument:'H1'});
  expect(offer?.reply).toContain('1 troop once');
 });
 it('rejects an amount larger than the mobile garrison instead of rewriting it',()=>{
  expect(proposeRubyDealFromBrain(field(),{}, {}, {act:'demand_tribute',source:'S1',protect:'H1',troops:4,duration:2})).toBeUndefined();
  expect(validateDeal(deal(4),field(),readDiplomacyState({})).ok).toBe(false);expect(validateDeal(deal(3),field(),readDiplomacyState({})).ok).toBe(true);
 });
 it('rechecks hostage and tribute payments against the board at acceptance',()=>{
  for(const kind of ['tribute','hostage'] as const){
   const proposal=deal(3);proposal.clauses=[{kind,from:'player',source:'S1',to:'Palace',troops:3},{kind:'ceasefire'}];
   const board=field();board.monuments![2].roster=Array(5).fill('archer');
   const result=negotiateDiplomacy(board,'__deal:live:accept',{turn:1,deals:[proposal]},{});
   expect(result.dealAccepted).toBeUndefined();expect(result.reply).toContain('cannot send');
  }
 });
 it('does not invent a two-turn duration when translating unspecific player terms',()=>{
  expect(canonicalDiplomacyMessage('please stop',{kind:'truce'})).not.toMatch(/\d/);
 });
 it('canonical truce speech includes the actual collateral, not a stale model line',()=>{
  const offer=proposeRubyDealFromBrain(field(),{}, {confidence:1}, {act:'propose_truce',duration:3,line:'One turn, no conditions.'});
  expect(offer?.reply).toContain('3 rounds');expect(offer?.reply).not.toContain('One turn');
  if(offer?.truceTerms?.collateral)expect(offer.reply).toContain(String(offer.truceTerms.collateral));
 });
});

it('Ruby respects a protected monument for arrows and marches',()=>{
 const board=field();board.protectedFromRuby=['H1','S1'];
 expect(validateRubyBrainPlan(board,{action:'arrow_attack',from:'S7',to:'H1'},false)).toBeUndefined();
 expect(rankCandidates(board,{},false).filter(c=>c.kind==='attack')).toHaveLength(0);
 expect(decideRubyMove(board,false,{}).action).not.toBe('arrow_attack');
});
it('a pending deal keeps its promised duration when accepted on a later turn',()=>{
 const proposal:Deal={id:'pause',proposedBy:'ruby',proposedOnTurn:1,status:'proposed',expiry:{endsAfterTurn:3},clauses:[{kind:'ceasefire'}]};
 const result=negotiateDiplomacy(field(),'__deal:pause:accept',{turn:3,deals:[proposal]},{});
 expect(result.dealAccepted?.expiry?.endsAfterTurn).toBe(5);
 expect(result.reply).toContain('3 rounds');
});

it('counts only pikemen that fit when healing before a march', () => {
  const site = {troops: 3, roster: ['archer', 'pikeman', 'archer']};
  expect(marchingTroops(site) + healingRecruits(site.troops, 4)).toBe(2);
  expect(healingRecruits(0, 6)).toBe(2);
  expect(healingRecruits(6, 6)).toBe(0);
});

it('uses the same bridge defense and forge vanguard for a projected attack as a live march', () => {
  const bridge = { name:'A', owner:'player' as const, troops:0 };
  const cross = (amount:number, forge=false) => afterAttack([bridge], 'ruby', 'S1', 'A', amount, {
    strongholdRoles:{ A:'bridge_head' }, liveContext:{ rubyArmory:forge }
  })[0];
  expect(cross(1)).toMatchObject({ owner:'player', troops:0 });
  expect(cross(2)).toMatchObject({ owner:'ruby', troops:1 });
  expect(cross(1,true)).toMatchObject({ owner:'ruby', troops:1 });
});
