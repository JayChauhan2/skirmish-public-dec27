import { resolveHexLayout, type HexSite, type HexLayout } from '../server/hex-layout';
import approvedArrangement from '../server/battle-map-arrangement.json';
import { MAP_DRAFT_KEY, validateMapDraft } from './mapArrangement';

export const BATTLE_HEX_LAYOUT_KEY = 'skirmish.battle-hex-layout.v1';

export const loadBattleHexLayout = (sites: HexSite[], storage?: Pick<Storage, 'getItem' | 'setItem'>) => {
  let saved: unknown;
  try {
    storage ??= typeof window === 'undefined' ? undefined : window.localStorage;
    const text = storage?.getItem(BATTLE_HEX_LAYOUT_KEY);
    if (text) saved = JSON.parse(text);
  } catch { /* A malformed or unavailable save is regenerated deterministically. */ }
  // Ship the user's approved arrangement, rather than leaving it stranded in
  // editor-only storage. Keys survive builder input changes and match reloads.
  let arrangement = approvedArrangement;
  try {
    const draft = JSON.parse(storage?.getItem(MAP_DRAFT_KEY) ?? 'null');
    if (validateMapDraft(draft) && draft.status === 'ready' && draft.updatedAt > arrangement.updatedAt) arrangement = draft;
  } catch { /* The bundled arrangement remains available on every device. */ }
  const compatible = sites.length === arrangement.layout.sites.length && sites.every(site=>
    arrangement.layout.sites.some(saved=>saved.key===site.key && saved.kind===site.kind && saved.owner===site.owner));
  if (compatible) saved = {
    ...arrangement.layout,source:JSON.stringify(sites),
    sites:sites.map(site=>arrangement.layout.sites.find(saved=>saved.key===site.key)!),
  } as HexLayout;
  const layout = resolveHexLayout(sites, saved);
  try {
    storage?.setItem(BATTLE_HEX_LAYOUT_KEY, JSON.stringify(layout));
  } catch { /* Private browsing still gets the approved arrangement. */ }
  return layout;
};
