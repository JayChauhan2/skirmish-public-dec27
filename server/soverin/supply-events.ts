import { canPlayerMove, canRubyMove, type PlayerMoveMonument } from "../battle-rules.js";
import { HOME_TROOP_CAP, OUTPOST_TROOP_CAP } from "../battle-production.js";
import { hexDistance, marchRoute, pointHex } from "../hex-board.js";
import { isStrongholdRole } from "../stronghold-roles.js";
import { marchingTroops } from "../troop-rules.js";

export type SupplySite = PlayerMoveMonument & { id: string; role?: string; roster?: string[] };
export type SupplyEvent = {
  id: string;
  target: string;
  warnedTurn: number;
  arrivalTurn: number;
  status: "warning" | "delivered" | "cancelled";
  resolvedTurn?: number;
  owner?: "player" | "ruby";
  amount?: number;
  reason?: string;
};
export type SupplyState = { lastTurn: number; events: SupplyEvent[] };
export const initialSupplyState = (): SupplyState => ({ lastTurn: 0, events: [] });
export const supplyCapacity = (site: SupplySite) => {
  if (site.kind !== "home" && site.kind !== "outpost") return 0;
  const cap = site.kind === "home" ? HOME_TROOP_CAP : OUTPOST_TROOP_CAP;
  return Math.min(3, Math.max(0, cap - Math.max(0, Math.floor(site.troops ?? 0))));
};

export const supplyCandidates = (sites: readonly SupplySite[], blocked: ReadonlySet<string> = new Set()) => {
  const castles = sites.filter(site => site.kind === "castle" && site.position);
  const reachable = (target: SupplySite, owner: "player" | "ruby") => {
    if (target.owner === owner) return 0;
    const routes = sites.filter(source => source.owner === owner && marchingTroops(source) > 0)
      .flatMap(source => {
        if (!source.position || !target.position) return [];
        const allowed = owner === "player" ? canPlayerMove(source, target) : canRubyMove(source, target);
        if (!allowed) return [];
        const route = marchRoute(source.position, target.position, undefined, blocked);
        return route ? [route.steps] : [];
      });
    return routes.length ? Math.min(...routes) : undefined;
  };
  return sites.flatMap(site => {
    if (!site.position || !isStrongholdRole(site.role) || !supplyCapacity(site)) return [];
    if (site.owner !== "player" && site.owner !== "ruby") return [];
    if (castles.some(castle => hexDistance(pointHex(castle.position!), pointHex(site.position!)) <= 1)) return [];
    const playerSteps = reachable(site, "player");
    const rubySteps = reachable(site, "ruby");
    return playerSteps === undefined || rubySteps === undefined ? [] : [{ site, distance: playerSteps + rubySteps }];
  }).sort((first, second) => first.distance - second.distance || (first.site.id < second.site.id ? -1 : first.site.id > second.site.id ? 1 : 0));
};

export const advanceSupplyEvents = (
  state: SupplyState,
  turn: number,
  sites: readonly SupplySite[],
  options: { blocked?: ReadonlySet<string>; canSchedule?: boolean; protectedSites?: readonly string[] } = {},
) => {
  if (!Number.isInteger(turn) || turn <= state.lastTurn) return { state, changes: [] as SupplyEvent[] };
  const changes: SupplyEvent[] = [];
  const events = state.events.map(event => {
    if (event.status !== "warning" || turn < event.arrivalTurn) return event;
    const target = sites.find(site => site.id === event.target);
    const valid = target && isStrongholdRole(target.role) && (target.kind === "home" || target.kind === "outpost") && (target.owner === "player" || target.owner === "ruby");
    const resolved: SupplyEvent = valid
      ? { ...event, status: "delivered", resolvedTurn: turn, owner: target.owner as "player" | "ruby", amount: supplyCapacity(target) }
      : { ...event, status: "cancelled", resolvedTurn: turn, reason: "Stronghold unavailable" };
    changes.push(resolved);
    return resolved;
  });
  const scheduled = events.filter(e => e.id !== "invited");
  const last = scheduled.at(-1);
  if (options.canSchedule !== false && turn >= 3 && scheduled.length < 2 && !events.some(e => e.id === "invited" && turn - e.warnedTurn < 3) && (!last || turn - last.warnedTurn >= 6)) {
    // A protection deal can prevent a new contest, never cancel a promised delivery.
    const eligible = supplyCandidates(sites, options.blocked).filter(({ site }) =>
      !options.protectedSites?.includes(site.id) && !events.some(event => event.target === site.id));
    // A successful commission draws the next cart to the same front among equally accessible sites.
    const commission = events.find(e => e.id === "invited" && e.status === "delivered" && e.owner === "player" && e.amount);
    const anchor = commission && sites.find(s => s.id === commission.target && s.owner === "player")?.position;
    const candidate = anchor ? eligible.filter(c => c.distance === eligible[0].distance)
      .sort((a,b) => hexDistance(pointHex(anchor),pointHex(a.site.position!)) - hexDistance(pointHex(anchor),pointHex(b.site.position!)))[0] : eligible[0];
    if (candidate) {
      const event: SupplyEvent = { id: `supply-${scheduled.length + 1}`, target: candidate.site.id, warnedTurn: turn, arrivalTurn: turn + 1, status: "warning" };
      events.push(event);
      changes.push(event);
    }
  }
  return { state: { lastTurn: turn, events }, changes };
};

export const applySupplyReward = (site: SupplySite, event: SupplyEvent) => {
  if (event.status !== "delivered" || event.target !== site.id || event.owner !== site.owner) return undefined;
  const amount = Math.min(supplyCapacity(site), Math.max(0, Math.floor(event.amount ?? 0)));
  const troops = Math.max(0, Math.floor(site.troops ?? 0));
  const roster = (site.roster ?? []).slice(0, troops);
  while (roster.length < troops) roster.push("pikeman");
  return { amount, troops: troops + amount, roster: [...roster, ...Array<string>(amount).fill("pikeman")] };
};

export const readSupplyEvents = (raw: unknown): SupplyEvent[] => {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 8).flatMap(value => {
    if (!value || typeof value !== "object") return [];
    const event = value as SupplyEvent;
    if (typeof event.id !== "string" || typeof event.target !== "string" || event.target.length > 96) return [];
    if (!Number.isInteger(event.warnedTurn) || event.warnedTurn < 1 || event.arrivalTurn !== event.warnedTurn + 1) return [];
    if (!["warning", "delivered", "cancelled"].includes(event.status)) return [];
    return [{ id: event.id.slice(0, 32), target: event.target, warnedTurn: event.warnedTurn, arrivalTurn: event.arrivalTurn, status: event.status,
      ...(Number.isInteger(event.resolvedTurn) && event.resolvedTurn! >= event.arrivalTurn ? { resolvedTurn: event.resolvedTurn } : {}),
      ...(event.owner === "player" || event.owner === "ruby" ? { owner: event.owner } : {}),
      ...(Number.isInteger(event.amount) && event.amount! >= 0 && event.amount! <= 3 ? { amount: event.amount } : {}),
      ...(typeof event.reason === "string" ? { reason: event.reason.slice(0, 120) } : {}),
    }];
  });
};

// An invitation is not a delivery. Re-evaluate routes and capacity on acceptance.
export function convoyInvitation(state: SupplyState, sites: SupplySite[], blocked: ReadonlySet<string>,
  recent: readonly {kind:"attack"|"reinforce"; target:string}[], tone?:string,
  memory?:{playerBrokeDeals:number;playerHonoredDeals:number}) {
  const turn = state.lastTurn;
  if (turn < 1 || state.events.some(e => e.status === "warning" || e.id === "invited")) return;
  const moves = recent.slice(-3);
  const attacks = moves.filter(m => m.kind === "attack").length;
  const help=!!memory?.playerHonoredDeals && !memory.playerBrokeDeals;
  const pledged=help || !!memory?.playerBrokeDeals;
  const matching=moves.at(-1)?.kind==="attack" ? ["boast","threat"].includes(tone??"") :
    moves.length>0 && ["fear","weary"].includes(tone??"");
  // A contested delivery, a diplomatic record or a clear pattern can draw a neighbor in.
  // Keep a quiet front eligible too, even after a long truce.
  if (!pledged && !matching && moves.length<2 && !state.events.some(e=>e.status==="delivered") && turn<4) return;
  const candidates = supplyCandidates(sites,blocked).filter(({site}) =>
    !state.events.some(e => e.target === site.id));
  // Raiders get a chance to push deeper. Builders can draw the rival to their defenses.
  const preferred = candidates.filter(({site}) => site.owner === (attacks >= 2 ? "ruby" : "player"));
  const pool = preferred.length ? preferred : candidates;
  const baseline = pool.find(({site}) => moves.some(m => m.target === site.id)) ?? pool[0];
  if (!baseline) return;
  const latest = moves.at(-1);
  const push = latest?.kind === "attack" && (tone === "threat" || tone === "boast" ||
    (tone === "insult" && !!memory?.playerBrokeDeals));
  const hold = latest?.kind === "reinforce" && (tone === "fear" || tone === "weary" ||
    (tone === "praise" && !!memory?.playerHonoredDeals && !memory.playerBrokeDeals));
  const preference = push ? "ruby" : hold ? "player" : undefined;
  const choice = candidates.find(c => c.site.owner === preference && c.site.id === latest?.target)
    ?? candidates.find(c => c.site.owner === preference) ?? baseline;
  const alternate = choice !== baseline ? baseline : candidates.find(c => c.site.owner !== choice.site.owner)
    ?? candidates.find(c => c !== choice);
  const route = ({site}: typeof baseline) => {
    const event: SupplyEvent = {id:"invited",target:site.id,warnedTurn:turn,arrivalTurn:turn+1,status:"warning"};
    return {event, owner:site.owner, capacity:supplyCapacity(site)};
  };
  return {...route(choice), attacks, moves:moves.length, baseline:baseline.site.id,
    influence:choice !== baseline ? tone : undefined, alternate:alternate && route(alternate)};
}
