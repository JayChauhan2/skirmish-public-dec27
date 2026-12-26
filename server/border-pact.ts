import { opponentProfile, type OpponentId } from "./rival-profiles.js";
import { sitePoints } from "./stronghold-roles.js";
import { canPlayerMove, canRubyMove } from "./battle-rules.js";
import { hasMarchPath } from "./hex-board.js";
import { marchingTroops } from "./troop-rules.js";
import type { SupplySite } from "./soverin/supply-events.js";
import type { Deal, DiplomacyState } from "./diplomacy-types.js";

import type { ThreatForecast } from "./player-trajectory.js";
import type { RubyCognition } from "./ruby-cognition.js";

type Council = { forecast: ThreatForecast; mind: RubyCognition; seed: string; diplomacy?:number };
type Site = SupplySite & { label: string };
export type BorderOffer = { turn: number; blue: Site; rival: Site; recent: boolean; initiative?: number };

// Same board, seed and learned state give the same negotiation. Only close calls vary.
function tieBreak(key: string) {
  let hash = 2166136261;
  for (const c of key) hash = Math.imul(hash ^ c.charCodeAt(0), 16777619);
  return (hash >>> 0) / 4294967296;
}

const value = (site: Site) => sitePoints(site.kind,site.role);
export const canInitiate = (f?: ThreatForecast) => f && (f.readiness === "tracking" || !!f.preferred || !!f.follow || !!f.choice);

export const borderOffers = (state: DiplomacyState, sites: Site[], blocked: ReadonlySet<string>, lastTarget?: string, council?: Council): BorderOffer[] => {
  if (state.deals.some(d => d.id.startsWith("border-") || d.status === "active" || d.status === "proposed" || d.status === "countered" || d.status === "breached")) return [];
  const exposed = (owner: "player" | "ruby") => sites.flatMap(site => {
    if (site.owner !== owner || !site.position || site.kind === "castle") return [];
    const pressure = sites.reduce((max, source) => {
      if (source.owner === owner || !source.position || marchingTroops(source) <= max) return max;
      const legal = owner === "ruby" ? canPlayerMove(source,site,undefined,blocked)
        : canRubyMove(source,site) && (!blocked.size || hasMarchPath(source.position,site.position!,blocked));
      return legal ? marchingTroops(source) : max;
    },0);
    if (!pressure) return [];
    const score = pressure - (site.troops ?? 0) + (site.role ? 2 : 0) + (site.id === lastTarget ? 3 : 0);
    return [{site,score,pressure}];
  }).sort((a,b) => b.score-a.score);
  const theirs = exposed("ruby");
  if (!theirs.length) return [];
  const ours = exposed("player");
  if (!council || !canInitiate(council.forecast)) {
    return ours.map(({site:blue}) => ({turn:state.turn,blue,rival:theirs[0]!.site,recent:blue.id === lastTarget}));
  }
  const {forecast, mind, seed} = council;
  const predictions = new Map(forecast.targets.map(t => [t.name,t]));
  // Compare the predicted loss avoided with the attack the ruler would give up.
  // Keep all legal counteroffers available even when the ruler prefers silence.
  const risk = theirs.map(({site}) => {
    const t = predictions.get(site.id);
    const loss = t ? t.probability * (value(site) + t.expectedLoss) : 0;
    return {site, loss: loss * forecast.attackProbability};
  }).sort((a,b) => b.loss - a.loss);
  const {site:rival, loss} = risk[0]!;
  const saved = loss * (1 + mind.caution + mind.desperation) * (1 + .5 * mind.trust - .5 * mind.suspicion);
  const totalPressure = ours.reduce((sum,o) => sum + o.pressure,0);
  return ours.map(({site:blue,pressure}) => {
    const defenders = blue.troops ?? 0;
    const capture = pressure / (pressure + defenders);
    const cost = (pressure / totalPressure) * (capture * value(blue) + Math.min(pressure,defenders))
      * (mind.aggression + mind.opportunism * capture);
    const margin = saved * (1 + .28 * (council.diplomacy ?? 0)) - cost;
    const recent = blue.id === lastTarget;
    const relevance = (recent ? 1 : 0) + capture * value(blue);
    const rank = margin + relevance * mind.honor + .08 * tieBreak(seed + ":" + blue.id);
    return {turn:state.turn,blue,rival,recent,initiative:margin,rank};
  }).sort((a,b) => Number(b.initiative > 0) - Number(a.initiative > 0) || b.rank - a.rank);
};

export function sealBorder(state: DiplomacyState, offer: BorderOffer, legal: BorderOffer[]): DiplomacyState {
  if (offer.turn !== state.turn || !legal.some(o => o.turn === state.turn && o.blue.id === offer.blue.id && o.rival.id === offer.rival.id)) return state;
  const deal: Deal = {
    id: "border-"+state.turn, proposedBy:"ruby", status:"active", proposedOnTurn:state.turn,
    clauses:[{kind:"spare",from:"ruby",monument:offer.blue.id},{kind:"spare",from:"player",monument:offer.rival.id}],
    expiry:{endsAfterTurn:state.turn+1},
  };
  return {...state,deals:[...state.deals,deal],history:[...state.history,{
    type:"accepted",dealId:deal.id,turn:state.turn,summary:`Both sides agreed to spare ${offer.blue.label} and ${offer.rival.label} for two rounds.`
  }]};
}

export function explainBorder({blue,rival}: BorderOffer, opponent: OpponentId) {
  const points = (site: Site) => sitePoints(site.kind,site.role);
  const describe = (site: Site) => {
    const count = site.troops ?? 0;
    return `${site.label} (${points(site)} ${points(site) === 1 ? "point" : "points"}, ${count ? count + (count === 1 ? " defender" : " defenders") : "undefended"})`;
  };
  const stakes = points(blue) === points(rival) ? "Both sites are worth the same." :
    points(blue) > points(rival) ? "You protect more points than I do." : "I protect more points than you do.";
  const terms = {
    scout: `You give up a shot at my ${describe(rival)}. I leave your ${describe(blue)} alone.`,
    guardian: `I want time to defend my ${describe(rival)}. Keep away and I won’t attack your ${describe(blue)}.`,
    trader: `I can reach your ${describe(blue)}. I’ll back off if you stay out of my ${describe(rival)}.`,
    raider: `I’ll look for a fight elsewhere. I spare your ${describe(blue)}. You spare my ${describe(rival)}.`,
  };
  return `${terms[opponentProfile(opponent).archetype]} ${stakes} The deal lasts through next round. No troops change hands.`;
}
