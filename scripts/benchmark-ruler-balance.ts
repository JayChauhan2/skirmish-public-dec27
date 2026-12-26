// node_modules/.bin/tsx scripts/benchmark-ruler-balance.ts replay.json states.json [seeds=6] [ruler short name]
// Supply one real opening and its recorded queen request array for role assignments.
// Controlled 25-turn march study. No overtime, auto-fire, bridge closures, powers, accepted deals or supplies.
// Resolve rival volleys with full reloads between rounds. Blue uses marches only.
// Give both sides a pikeman per home per round. Report regulation leads, not live win rates.
import { MATCH_TURN_LIMIT, PLAYER_TURNS } from "../server/battle-clock";
import { archerTroops } from "../server/troop-rules";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { produceHomeTroop, HOME_TROOP_CAP, OUTPOST_TROOP_CAP } from "../server/battle-production";
import { playerRouteOpen } from "../server/battle-rules";
import { advanceDiplomacyTurn, readDiplomacyState, standingRubyOffer } from "../server/diplomacy-engine";
import { openForecast, resolveForecast, type ForecastAttempt } from "../server/forecast-record";
import { RIVER_BRIDGES } from "../server/hex-board";
import { applyHeadlessMarch } from "../server/headless-match";
import type { MatchMonumentRow } from "../server/match-trajectory";
import { localDecision } from "../src/localDecision";
import { forecastPlayer, type MarchEvent } from "../server/player-trajectory";
import { initialCognitionFor, OPPONENT_PROFILES } from "../server/rival-profiles";
import { roomForMarch } from "../server/sovereign-engine";
import { STRONGHOLD_SCORE_BONUS } from "../server/stronghold-roles";
import { rivalLearning } from "../src/playerLearning";

type Site = MatchMonumentRow & { troopCap: number };
type Reply = { action: string; from?: string; to?: string; amount?: number; tactical?: boolean;
  mind: unknown; nextTarget?: string; diplomacy?: unknown; cognition: unknown; preference?: unknown };
const [, , replay, states, count = "6"] = process.argv;
const seeds = Number(count);
assert(Number.isInteger(seeds) && seeds > 0 && seeds <= 24);
const opening: MatchMonumentRow[] = JSON.parse(readFileSync(replay, "utf8")).opening;
const roles: Record<string,string> = JSON.parse(readFileSync(states, "utf8"))[0].strongholdRoles;
assert(opening.length === 26 && opening.every(site => site.position && site.kind));
assert(Object.keys(roles).every(id => opening.some(site => site.name === id)));
const value = (site: Site) => 1 + (roles[site.name] ? STRONGHOLD_SCORE_BONUS : 0);
const bridgeClosures = RIVER_BRIDGES.map(()=>({closedUntilTurn:-1,cooldownUntilTurn:99}));
// Replay rows omit role bonuses. Add the bridge's virtual pikeman for this clash only.
function march(board:Site[], action:Parameters<typeof applyHeadlessMarch>[1]) {
  const index = board.findIndex(site=>site.name===action.to);
  const site = board[index];
  if (roles[action.to] !== "bridge_head" || site.owner===action.actor) return applyHeadlessMarch(board,action);
  const guarded = board.slice();
  guarded[index] = {...site,troops:site.troops+1,roster:Array(site.troops+1).fill("pikeman")};
  const result = applyHeadlessMarch(guarded,action);
  const target = result.board[index];
  if (!result.captured && target.troops) {
    target.troops--;
    target.roster = target.roster?.slice(0,target.troops);
  }
  return result;
}
const styles = ["raid", "strongholds", "cautious", "switch"] as const;
const order = (r: Reply) => JSON.stringify([r.action,r.from,r.to,r.amount]);

function pick(board: Site[], style: typeof styles[number], round: number, random: () => number) {
  const plan = style === "switch" ? round <= 6 ? "raid" : "strongholds" : style;
  const moves = [];
  for (const from of board) {
    if (from.owner !== "player" || !from.troops) continue;
    for (const to of board) {
      if (!roomForMarch(from,to) || !playerRouteOpen(from,to)) continue;
      const attack = to.owner === "ruby";
      const cap = Math.min(from.troops, roomForMarch(from,to));
      const guards = to.troops + Number(roles[to.name]==="bridge_head");
      if (attack && cap <= guards) continue;
      const amount = attack && plan === "raid" ? guards + 1 : Math.max(
        attack ? guards + 1 : 1, Math.min(cap,from.troops - 1));
      const priority = attack
        ? 10 + (plan === "strongholds" ? value(to)*4 : plan === "raid" ? -to.troops : -Number(amount === from.troops)*5)
        : (to.kind === "outpost" ? 3 : 0) + (plan === "cautious" ? value(to) : 0);
      moves.push({from,to,amount,priority:priority + random()});
    }
  }
  return moves.sort((a,b)=>b.priority-a.priority)[0];
}

async function decide(request: Record<string,unknown>) {
  const response = await localDecision(structuredClone(request));
  assert(response);
  return response as Reply;
}

async function run() {
  const rows = [];
  for (const style of styles) for (const {id: opponent,shortName} of Object.values(OPPONENT_PROFILES)) {
    if (process.argv[5] && process.argv[5] !== shortName) continue;
    const row = {style, ruler:shortName, blue:0, tied:0, rival:0, blueMargin:0,
      replies:0, tactical:0, nonMarch:0, declined:0, changed:0, attacks:0, strongholdAttacks:0, captures:0, recaptured:0, originLost:0, uniqueGames:0};
    const histories = new Set<string>();
    for (let seed = 1; seed <= seeds; seed++) {
      let s = seed;
      const random = () => (s = (Math.imul(1664525,s)+1013904223)>>>0) / 4294967296;
      let board: Site[] = opening.map(site => ({...site, spawnTroopKind:"pikeman",
        troopCap: site.kind === "castle" ? 99 : site.kind === "home" ? HOME_TROOP_CAP : OUTPOST_TROOP_CAP}));
      let nextTarget: string | undefined, lastCapture: Reply | undefined;
      const history: string[] = [];
      const memory = rivalLearning(opponent,style+"-"+opponent+"-"+seed);
      const events: MarchEvent[] = [];
      let record: ForecastAttempt[] = [], preference: unknown;
      let diplomacy = readDiplomacyState({turn:1});
      let mind: unknown, cognition: unknown = initialCognitionFor(opponent);
      for (let round=1; round<=PLAYER_TURNS; round++) {
        // Score the board the player actually saw after the previous reply and production.
        const forecast = forecastPlayer({monuments:board, strongholdRoles:roles}, events, false, undefined, preference);
        const move = pick(board,style,round,random);
        if (move) {
          const {from,to,amount} = move;
          const action = {actor:"player" as const,from:from.name,to:to.name,amount};
          const result = march(board,action);
          assert(result.ok,result.reason);
          if (result.captured && lastCapture) {
            row.recaptured += Number(to.name===lastCapture.to);
            row.originLost += Number(to.name===lastCapture.from);
          }
          const contested = forecast.targets.find(site => site.name === lastCapture?.to)?.name;
          const event: MarchEvent = {seq:round,contested,source:from.name,target:to.name,kind:to.owner==="ruby"?"attack":"reinforce",
            targetKind:to.kind as MarchEvent["targetKind"],commitment:amount/from.troops,resistance:to.troops/(amount+to.troops)};
          events.push(event);
          memory.observe(event,forecast.targets);
          record = resolveForecast(record,openForecast(forecast),event);
          history.push(JSON.stringify(action));
          board = result.board as Site[];
        }
        if (round===PLAYER_TURNS) break;
        const state = {mode:"turn", opponent, mind, cognition, monuments:board, playerTurnsLeft:MATCH_TURN_LIMIT+1-round*2,
          strongholdRoles:roles, bridgeClosures, liveContext:{tacticalSearch:true,nextTarget}, diplomacy};
        const r = await decide({...state,playerEvents:events,forecastRecord:record,learning:memory.snapshot()});
        // Same board, cognition and mind. Isolate the incremental effect of explicit
        // march history, calibration and the player network. Never apply this shadow.
        const shadow = await decide(state);
        row.replies++;
        row.changed += Number(order(r)!==order(shadow));
        row.tactical += Number(!!r.tactical);
        nextTarget = r.nextTarget;
        lastCapture = undefined;
        mind = r.mind;
        cognition = r.cognition;
        preference = r.preference;
        history.push(order(r));
        if (r.action === "move_troops") {
          const target = board.find(site=>site.name===r.to)!;
          if (target.owner === "player") {
            row.attacks++;
            if (roles[target.name]) row.strongholdAttacks++;
          }
          const result = march(board,{actor:"ruby",from:r.from!,to:r.to!,amount:r.amount!});
          if (result.captured) { row.captures++; lastCapture = r; }
          assert(result.ok,JSON.stringify({opponent,style,seed,round,order:order(r),reason:result.reason}));
          board = result.board as Site[];
        } else {
          row.nonMarch++;
          if (r.action === "arrow_attack") {
            const from = board.find(site=>site.name===r.from);
            const to = board.find(site=>site.name===r.to);
            assert(from?.owner === "ruby" && to?.owner === "player");
            const hits = Math.min(archerTroops(from), to.troops);
            const damage = hits - Number(hits > 1 && roles[to.name] === "bridge_head");
            assert(damage > 0);
            to.troops -= damage;
            to.roster = to.roster?.slice(damage);
          }
        }
        const advanced = advanceDiplomacyTurn(r.diplomacy ?? diplomacy,cognition);
        diplomacy = advanced.state;
        cognition = advanced.cognition;
        const offer = standingRubyOffer(diplomacy);
        if (offer) {
          row.declined++;
          const reply = await decide({...state,mode:"chat",mind,cognition,diplomacy,message:"__deal:"+offer.id+":reject"});
          diplomacy = readDiplomacyState(reply.diplomacy);
          assert(!standingRubyOffer(diplomacy) && reply.diplomacy);
          cognition = reply.cognition;
          mind = reply.mind;
        }
        for (const site of board) if (site.kind==="home" && site.owner!=="neutral") {
          const birth = produceHomeTroop({...site,monumentKind:"home"},site.owner);
          if (birth) Object.assign(site,{troops:birth.troops,roster:birth.roster});
        }
      }
      histories.add(history.join("|"));
      const lead = board.reduce((sum,site)=>sum+value(site)*(site.owner==="player"?1:-1),0);
      row.blueMargin += lead;
      if (lead>0) row.blue++; else if (lead<0) row.rival++; else row.tied++;
    }
    row.uniqueGames = histories.size;
    row.blueMargin = +(row.blueMargin/seeds).toFixed(2);
    rows.push(row);
  }
  assert(rows.length, "Unknown ruler");
  console.table(rows);
}
run().catch(error=>{console.error(error);process.exitCode=1});
