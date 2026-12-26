import { decideRubyMove } from '../server/sovereign-engine';
import { runQueenTurn } from '../server/queen-turn';
import { HOME_TROOP_CAP, OUTPOST_TROOP_CAP } from '../server/battle-production';

// Create a realistic game opening
interface SimMonument {
  name: string;
  id: string;
  displayName: string;
  owner: 'player' | 'ruby' | 'neutral';
  troops: number;
  kind: 'castle' | 'outpost' | 'home';
  spawnTroopKind?: string;
  hasArchers?: boolean;
  troopCap?: number;
}

const monuments: SimMonument[] = [
  // Player
  { name: 'P-Castle', id: 'P-Castle', displayName: 'Castle', owner: 'player', kind: 'castle', troops: 9, troopCap: 99 },
  { name: 'P-H1', id: 'P-H1', displayName: 'Home 1', owner: 'player', kind: 'home', troops: 2, spawnTroopKind: 'archer', hasArchers: true, troopCap: 4 },
  { name: 'P-H2', id: 'P-H2', displayName: 'Home 2', owner: 'player', kind: 'home', troops: 2, spawnTroopKind: 'pikeman', troopCap: 4 },
  { name: 'P-O1', id: 'P-O1', displayName: 'Outpost 1', owner: 'player', kind: 'outpost', troops: 2, troopCap: 6 },
  { name: 'P-O2', id: 'P-O2', displayName: 'Outpost 2', owner: 'player', kind: 'outpost', troops: 0, troopCap: 6 },
  // Ruby
  { name: 'Palace', id: 'Palace', displayName: 'Palace', owner: 'ruby', kind: 'castle', troops: 9, troopCap: 99 },
  { name: 'R-H1', id: 'R-H1', displayName: 'Ruby Home 1', owner: 'ruby', kind: 'home', troops: 2, spawnTroopKind: 'archer', hasArchers: true, troopCap: 4 },
  { name: 'R-H2', id: 'R-H2', displayName: 'Ruby Home 2', owner: 'ruby', kind: 'home', troops: 2, spawnTroopKind: 'pikeman', troopCap: 4 },
  { name: 'R-O1', id: 'R-O1', displayName: 'Ruby Outpost 1', owner: 'ruby', kind: 'outpost', troops: 0, troopCap: 6 },
  { name: 'R-O2', id: 'R-O2', displayName: 'Ruby Outpost 2', owner: 'ruby', kind: 'outpost', troops: 0, troopCap: 6 },
];

console.log('=== SIMULATING FULL MATCH TURNS ===');

for (let turn = 1; turn <= 8; turn++) {
  console.log(`\n--- TURN ${turn} ---`);
  // Print status
  const pTroops = monuments.filter(m => m.owner === 'player').reduce((sum, m) => sum + m.troops, 0);
  const rTroops = monuments.filter(m => m.owner === 'ruby').reduce((sum, m) => sum + m.troops, 0);
  console.log(`Board State: Player Troops = ${pTroops}, Ruby Troops = ${rTroops}`);

  // Queen decides move
  const battleState = {
    monuments: monuments.map(m => ({ ...m })),
    mode: 'turn',
    playerTurnsLeft: 10 - turn,
  };

  let decision = decideRubyMove(battleState as any, false);
  const outpostsWithTroops = (battleState.monuments ?? []).filter(m => m.owner === 'ruby' && m.kind === 'outpost' && m.troops > 0);
  if (decision.action === 'wait' || (decision.action === 'arrow_attack' && outpostsWithTroops.length === 0)) {
    const reinforce = decideRubyMove(battleState as any, true);
    if (reinforce.action === 'move_troops') decision = reinforce;
  }
  console.log(`Queen Decision:`, decision);

  // Apply Queen Decision
  if (decision.action === 'move_troops' && decision.from && decision.to) {
    const fromM = monuments.find(m => m.name === decision.from);
    const toM = monuments.find(m => m.name === decision.to);
    if (fromM && toM) {
      const amt = Math.min(decision.amount || 1, fromM.troops);
      fromM.troops -= amt;
      if (toM.owner === 'ruby') {
        toM.troops += amt;
        console.log(`-> Ruby reinforced ${toM.name} with ${amt} troops from ${fromM.name}. ${toM.name} now has ${toM.troops} troops.`);
      } else {
        // Attack
        const def = toM.troops;
        if (amt > def) {
          toM.troops = amt - def;
          toM.owner = 'ruby';
          console.log(`-> CAPTURE! Ruby captured ${toM.name} with ${toM.troops} surviving troops!`);
        } else {
          toM.troops = def - amt;
          console.log(`-> Attack on ${toM.name}! Defenders reduced to ${toM.troops}.`);
        }
      }
    }
  } else if (decision.action === 'arrow_attack' && decision.from && decision.to) {
    const fromM = monuments.find(m => m.name === decision.from);
    const toM = monuments.find(m => m.name === decision.to);
    if (fromM && toM) {
      const arrows = decision.amount || fromM.troops;
      const lost = Math.min(arrows, toM.troops);
      toM.troops -= lost;
      console.log(`-> ARROW VOLLEY! ${fromM.name} fired ${arrows} arrows at ${toM.name}, eliminating ${lost} defenders! ${toM.name} defenders: ${toM.troops} (owner unchanged: ${toM.owner}).`);
    }
  } else {
    console.log(`-> Ruby waited: ${decision.reason}`);
  }

  // Production tick: add 1 troop to homes if below cap
  monuments.filter(m => m.kind === 'home').forEach(h => {
    if (h.troops < (h.troopCap || 4)) h.troops += 1;
  });
}
