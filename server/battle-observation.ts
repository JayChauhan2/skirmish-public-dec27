import { readyArrows } from "./troop-rules.js";

/** A bounded event journal, separate from Ruby's once-per-turn strategic memory. */
export type BoardEvent = { revision: number; turn: number; kind: string; site?: string; before?: string; after: string };
export type ObservedSite = { name: string; owner: string; troops: number; roster?: string[]; archerCooldownMs?: number; arrowsSpent?: number; frozenMs?: number };
export function createBattleObserver() {
  let revision = 0;
  let previous = new Map<string, Record<string, string>>();
  let priorContext = '';
  const events: BoardEvent[] = [];
  return {
    observe(sites: ObservedSite[], turn: number, context: unknown) {
      const next = new Map<string, Record<string, string>>();
      const changes: Omit<BoardEvent, 'revision' | 'turn'>[] = [];
      for (const site of sites) {
        const fields = { owner: site.owner, troops: String(site.troops), roster: JSON.stringify(site.roster ?? []), arrows: site.archerCooldownMs! > 0 ? String(readyArrows(site) || 'reloading') : 'ready', frozen: site.frozenMs! > 0 ? 'frozen' : 'clear' };
        const prior = previous.get(site.name);
        for (const [kind, after] of Object.entries(fields)) {
          if (prior && prior[kind] !== after) changes.push({ kind, site: site.name, before: prior[kind], after });
        }
        if (!prior && previous.size) changes.push({ kind: 'appeared', site: site.name, after: JSON.stringify(fields) });
        next.set(site.name, fields);
      }
      for (const name of previous.keys()) if (!next.has(name)) changes.push({ kind: 'removed', site: name, after: 'absent' });
      const serialized = JSON.stringify(context);
      if (priorContext && serialized !== priorContext) changes.push({ kind: 'turn_or_action', after: serialized.slice(0, 4000) });
      if (!revision || changes.length) revision++;
      events.push(...changes.map(change => ({ ...change, revision, turn })));
      if (events.length > 96) events.splice(0, events.length - 96);
      previous = next;
      priorContext = serialized;
      return { boardRevision: revision, recentEvents: events.map(event => ({ ...event })) };
    },
  };
}

export function readBoardEvents(raw: unknown): BoardEvent[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(-96).flatMap(event => {
    if (!event || typeof event.kind !== 'string' || typeof event.after !== 'string') return [];
    return [{ revision: Math.max(0, Math.floor(Number(event.revision) || 0)), turn: Math.max(0, Math.floor(Number(event.turn) || 0)), kind: event.kind.slice(0, 48), site: typeof event.site === 'string' ? event.site.slice(0, 96) : undefined, before: typeof event.before === 'string' ? event.before.slice(0, 4000) : undefined, after: event.after.slice(0, 4000) }];
  });
}
