import { opponentProfile, type OpponentId } from "../server/rival-profiles";
import { playerRouteOpen } from "../server/battle-rules";
import { resolveMarch } from "../server/battle-army";
import { attackSizes, forecastPlayer, readMarchEvents, retakeEstimate } from "../server/player-trajectory";
import { battleSiteName as label, spatiallyReachable, type BattleState, type Monument } from "../server/sovereign-engine";
import { archerTroops, marchingTroops } from "../server/troop-rules";
import { sitePoints } from "../server/stronghold-roles";
import type { PotionKind } from "./components/battle-combat-fx";

// A potion precedes the normal move. Re-evaluate routes after the player's
// last order and leave the normal move planner to choose on the changed board.
export function planRivalPotion(
  state: BattleState & { monuments: Monument[]; strongholdRoles: Record<string,string> },
  stock: PotionKind[], events: unknown, preference: unknown, truce: boolean, rapid: boolean, opponent: OpponentId = "Empress Ruby",
) {
  const archetype = opponentProfile(opponent).archetype;
  const routes = new Map<string, Set<string>>();
  const prediction = forecastPlayer(state, events, truce, routes, preference);
  const moves = readMarchEvents(events);
  const recent = moves.filter(m => m.kind === "attack").slice(-6);
  const forces = attackSizes(recent, prediction.commitment, prediction.preferred?.kind, prediction.preferred?.force);
  const risk = new Map(prediction.targets.map(t => [t.name, t.probability * prediction.attackProbability]));
  const ours = state.monuments.filter(m => m.owner === "ruby");
  const theirs = state.monuments.filter(m => m.owner === "player");
  const points = (m: Monument) => sitePoints(m.kind,state.strongholdRoles[m.name]);
  const guards = (m: Monument) => Array.from({length:m.troops}, (_,i) => m.roster?.[i] ?? m.troopKind ?? "pikeman");
  const fight = (count: number, target: Monument, roster: string[]) => resolveMarch(
    Array(count).fill("pikeman"), roster, state.liveContext?.[target.owner === "ruby" ? "playerArmory" : "rubyArmory"] ? ["pikeman"] : [],
    {defenderBonus: Number(state.strongholdRoles[target.name] === "bridge_head")},
  );
  const wins = (count: number, target: Monument, roster: string[]) =>
    count > 0 && fight(count, target, roster).captured;
  const attackable = (site: Monument) => !state.protectedFromRuby?.includes(site.name);
  let best: { index: number; target: Monument; value: number; reason: string } | undefined;
  const consider = (kind: PotionKind, target: Monument, value: number, reason: string) => {
    if (target.blocksFireAndFreeze && (kind === "fire" || kind === "freeze")) return;
    const index = stock.indexOf(kind);
    if (index >= 0 && value > (best?.value ?? 0)) best = { index, target, value, reason };
  };
  // On the ruler’s last move, compare captures before and after each
  // potion. Adding guards to an isolated post cannot close a score gap.
  if (!truce && state.playerTurnsLeft === 2) {
    let unaided = 0;
    for (const post of ours) {
      if (post.kind !== "outpost" || post.frozenMs) continue;
      const ready = marchingTroops(post);
      const extra = Math.min(2, (post.troopCap ?? 99) - post.troops);
      for (const target of theirs) {
        if (!attackable(target) || !spatiallyReachable(post,target,state.blockedHexes)) continue;
        const defenders = guards(target);
        const gain = points(target);
        if (wins(ready,target,defenders)) {
          unaided = Math.max(unaided,gain);
          continue;
        }
        if (extra > 0 && wins(ready + extra,target,defenders)) consider("heal",post,gain,`I needed more troops at ${label(post)} to take ${label(target)} on my last move.`);
        if (target.troops && wins(ready,target,defenders.slice(0,-2))) consider("fire",target,gain,`I needed fewer guards at ${label(target)} to take it from ${label(post)} on my last move.`);
      }
    }
    if (best && best.value > unaided) return best;
    best = undefined;
  }
  const danger = new Map<Monument, {value:number; site:Monument; weight:number}>();
  for (const site of ours) {
    const archers = archerTroops(site);
    if (archers && !site.frozenMs && (!rapid || site.archerCooldownMs! > 0) && !truce)
      consider("haste", site, Math.min(3,archers) + (site.archerCooldownMs! > 0 ? 3 : 0), `I wanted my archers at ${label(site)} to reload faster.`);
    const defenders = guards(site);
    const extra = Math.min(2, (site.troopCap ?? 99) - site.troops);
    const exposed = theirs.filter(s => routes.get(site.name)?.has(s.name) && wins(marchingTroops(s), site, defenders));
    const value = points(site) * (1 + 4 * (risk.get(site.name) ?? 0));
    const reinforced = extra > 0 ? defenders.concat(Array(extra).fill("pikeman")) : defenders;
    // Keep one full-force scenario alongside the player's recent attacks.
    // Healing only saves a site if the extra guards change the outcome.
    const samples = recent.filter(m => m.targetKind === site.kind && m.commitment > 0).length;
    let before = 0, after = 0;
    for (const source of exposed) {
      const size = marchingTroops(source);
      let loss = 1, remaining = Number(wins(size, site, reinforced));
      if (samples >= 2) {
        for (const [sent, weight] of forces(site, size)) {
          if (wins(sent, site, defenders)) loss += samples * weight;
          if (wins(sent, site, reinforced)) remaining += samples * weight;
        }
        loss /= 1 + samples;
        remaining /= 1 + samples;
      }
      before = Math.max(before, loss);
      after = Math.max(after, remaining);
    }
    if (extra > 0 && stock.includes("heal")) {
      let benefit = (before - after) * value * 4;
      let reason = benefit > 0
        ? `You could take ${label(site)}. More guards gave me a better chance of holding it.`
        : `I had room for more guards at ${label(site)}.`;
      // Marigold can cover multiple routes with one garrison. Freezing one
      // attacker would leave the others free to take the same site.
      if (archetype === "guardian" && exposed.length > 1)
        benefit += (before - after) * value * 3;
      // Bramble can use the new pikemen to open a raid from an idle post.
      if (archetype === "trader" && !truce && site.kind === "outpost" && !site.frozenMs) {
        let gain = 0;
        const ready = marchingTroops(site);
        for (const target of theirs) {
          if (!attackable(target) || !spatiallyReachable(site, target, state.blockedHexes)) continue;
          const defenders = guards(target);
          if (points(target) > gain && !wins(ready, target, defenders) && wins(ready + extra, target, defenders)) {
            gain = points(target);
            if (gain * (3 + 2 * (1 - prediction.attackProbability)) > benefit)
              reason = `With extra troops at ${label(site)}, I could take ${label(target)}.`;
          }
        }
        benefit += gain * (3 + 2 * (1 - prediction.attackProbability));
      }
      consider("heal", site, extra * points(site) / (1 + site.troops) + benefit, reason);
    }
    if (exposed.length === 1) {
      const old = danger.get(exposed[0]);
      const weight = before * value;
      danger.set(exposed[0], {value:(old?.value ?? 0) + weight,
        site:old && old.weight > weight ? old.site : site, weight:Math.max(old?.weight ?? 0,weight)});
    }
  }
  // Cinder learns whether Blue immediately takes lost ground back. Freeze
  // the sole viable counterattack before capturing, never the prize itself.
  if (!truce && archetype === "raider" && stock.includes("freeze")) {
    const habit = retakeEstimate(moves, prediction.retakes);
    if (habit && habit.probability > .5) for (const target of theirs) {
      if (!attackable(target)) continue;
      let survivors = 0;
      for (const source of ours) {
        const force = marchingTroops(source);
        if (!force || source.frozenMs || source.kind !== "outpost" ||
            !spatiallyReachable(source, target, state.blockedHexes)) continue;
        const result = fight(force, target, guards(target));
        if (result.captured) survivors = Math.max(survivors, result.roster.length);
      }
      if (!survivors) continue;
      const held = {...target, owner:"ruby" as const, troops:survivors, roster:Array(survivors).fill("pikeman")};
      const counters = theirs.filter(s => s !== target &&
        playerRouteOpen(s, held, state.nextTurnBlockedHexes) && wins(marchingTroops(s), held, held.roster));
      if (counters.length === 1 && attackable(counters[0]))
        consider("freeze", counters[0], 8 * points(target) * habit.probability,
          `You often take sites back. Freezing ${label(counters[0])} blocked your counterattack if I took ${label(target)}.`);
    }
  }
  if (!truce) for (const site of theirs) {
    if (!site.troops || state.protectedFromRuby?.includes(site.name)) continue;
    const riskSite = danger.get(site);
    const threat = riskSite?.value ?? 0;
    if (!site.frozenMs && (threat || archerTroops(site)))
      consider("freeze", site, threat * 3 + Math.min(2, archerTroops(site)), riskSite
        ? `You could take ${label(riskSite.site)} from ${label(site)}. Freezing ${label(site)} blocked that attack for one turn.`
        : `I wanted to stop your archers at ${label(site)} from firing for one turn.`);
    if (!stock.includes("fire")) continue;
    const defenders = guards(site);
    const opens = ours.some(s => s.kind === "outpost" && !s.frozenMs && marchingTroops(s) &&
      spatiallyReachable(s, site, state.blockedHexes) && !wins(marchingTroops(s),site,defenders) &&
      wins(marchingTroops(s),site,defenders.slice(0,-2)));
    const pressure = site.name === state.liveContext?.nextTarget && opens ? points(site) : 0;
    consider("fire", site, Math.min(2, site.troops) + (opens ? points(site) * 4 : 0) + pressure +
      threat * Math.min(1, 2 / site.troops), opens
        ? `With fewer defenders at ${label(site)}, I could take it in one attack.`
        : `I wanted to weaken your troops at ${label(site)} without spending my move.`);
  }
  return best;
}
