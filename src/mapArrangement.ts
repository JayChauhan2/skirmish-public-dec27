import { buildableHex, resolveHexLayout, siteFootprint, type HexLayout, type HexPlacement } from '../server/hex-layout.js';
import { hexCenter, hexKey, type Hex } from '../server/hex-board.js';
import {
  STRONGHOLD_ROLE_META,
  isStrongholdRole,
  roleAllowedOnKind,
  type StrongholdRole,
} from '../server/stronghold-roles.js';

export const MAP_DRAFT_KEY = 'skirmish.map-arrangement.v1';
export type MapDraft = { version: 1; status: 'draft' | 'ready'; updatedAt: string; layout: HexLayout };

export const validateMapDraft = (value: unknown, expected?: HexLayout): value is MapDraft => {
  try {
    const draft = value as MapDraft;
    if (draft.version !== 1 || !['draft','ready'].includes(draft.status) || !Number.isFinite(Date.parse(draft.updatedAt))) return false;
    const layout = draft.layout;
    const source = JSON.parse(layout.source);
    if (!Array.isArray(source) || source.length !== 30 || layout.sites.length !== 30) return false;
    if (expected && layout.source !== expected.source) return false;
    if (
      layout.sites.some(
        (site) =>
          site.role !== undefined &&
          (!isStrongholdRole(site.role) || !roleAllowedOnKind(site.kind)),
      )
    )
      return false;
    for (const role of Object.keys(STRONGHOLD_ROLE_META) as StrongholdRole[]) {
      const count = layout.sites.filter((site) => site.role === role).length;
      if (count > STRONGHOLD_ROLE_META[role].max) return false;
    }
    return JSON.stringify(resolveHexLayout(source, layout)) === JSON.stringify(layout);
  } catch { return false; }
};

export const readMapDraft = (initial: HexLayout): MapDraft | undefined => {
  try {
    const saved = JSON.parse(localStorage.getItem(MAP_DRAFT_KEY) ?? 'null');
    return validateMapDraft(saved, initial) ? saved : undefined;
  } catch { return undefined; }
};

/** Reject illegal drops rather than silently relocating this or another building. */
export const moveMapSite = (layout: HexLayout, key: string, hex: Hex): HexLayout | null => {
  const site = layout.sites.find(site => site.key === key);
  if (!site || !Number.isInteger(hex.q) || !Number.isInteger(hex.r)) return null;
  const footprint = siteFootprint(hex, site.kind);
  const occupied = new Set(layout.sites.filter(other=>other.key !== key).flatMap(other=>other.footprint.map(hexKey)));
  if (footprint.some(cell=>occupied.has(hexKey(cell)) || !buildableHex(cell,site.owner))) return null;
  return {...layout,sites:layout.sites.map(other=>other.key === key ? {...site,hex:{...hex},position:hexCenter(hex),footprint} : other)};
};

/** Tag or clear a stronghold role on a home/outpost. Caps are enforced by clearing older tags. */
export const setSiteRole = (
  layout: HexLayout,
  key: string,
  role: StrongholdRole | null,
): HexLayout | null => {
  const site = layout.sites.find((row) => row.key === key);
  if (!site || !roleAllowedOnKind(site.kind)) return null;
  if (role === null) {
    return {
      ...layout,
      sites: layout.sites.map((row) => {
        if (row.key !== key || !row.role) return row;
        const { role: _drop, ...rest } = row;
        return rest;
      }),
    };
  }
  if (!isStrongholdRole(role)) return null;
  const max = STRONGHOLD_ROLE_META[role].max;
  const others = layout.sites.filter((row) => row.key !== key && row.role === role);
  const overflow = others.slice(0, Math.max(0, others.length - (max - 1)));
  const drop = new Set(overflow.map((row) => row.key));
  return {
    ...layout,
    sites: layout.sites.map((row): HexPlacement => {
      if (drop.has(row.key)) {
        const { role: _drop, ...rest } = row;
        return rest;
      }
      if (row.key !== key) return row;
      return { ...row, role };
    }),
  };
};
