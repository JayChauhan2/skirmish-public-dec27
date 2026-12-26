import { describe, expect, it } from "vitest";
import { resolveHexLayout, type HexSite } from "../server/hex-layout";
import { setSiteRole, validateMapDraft, type MapDraft } from "../src/mapArrangement";
import approvedArrangement from "../server/battle-map-arrangement.json";
import { bridgeAt, marchRoute, MOVE_RANGE } from "../server/hex-board";
import { shrineRefill, STRONGHOLD_ROLES, STRONGHOLD_ROLE_META, STRONGHOLD_SCORE_BONUS } from "../server/stronghold-roles";
import { BATTLE_HEX_LAYOUT_KEY, loadBattleHexLayout } from "../src/battleHexLayout";
import { MAP_DRAFT_KEY } from "../src/mapArrangement";

const sites: HexSite[] = (["player", "ruby"] as const).flatMap((owner) => [
  {
    key: `${owner}:castle`,
    owner,
    kind: "castle",
    position: { x: owner === "ruby" ? -47 : 0, z: 0 },
  },
  ...Array.from({ length: 14 }, (_, i) => ({
    key: `${owner}:${i}`,
    owner,
    kind: i < 6 ? "home" : i < 12 ? "outpost" : "wing",
    position: { x: owner === "ruby" ? -57 : 15, z: (i - 7) * 4 },
  })),
]);
const initial = resolveHexLayout(sites);
const draft = (layout = initial): MapDraft => ({
  version: 1,
  status: "draft",
  updatedAt: new Date().toISOString(),
  layout,
});

describe("shipped stronghold placement", () => {
  const layout = approvedArrangement.layout;
  const strongholds = layout.sites.filter((site) => site.role);
  const stations = layout.sites.filter((site) => site.kind === "outpost");

  it("ships six legal roles with equal starting score and one bridge head per side", () => {
    expect(validateMapDraft(approvedArrangement)).toBe(true);
    expect(strongholds).toHaveLength(6);
    for (const role of STRONGHOLD_ROLES) {
      expect(strongholds.filter((site) => site.role === role)).toHaveLength(
        STRONGHOLD_ROLE_META[role].max,
      );
    }
    const scores = ["player", "ruby"].map((owner) => {
      const owned = strongholds.filter((site) => site.owner === owner);
      expect(owned).toHaveLength(3);
      expect(owned.filter((site) => site.role === "bridge_head")).toHaveLength(1);
      expect(owned.filter((site) => ["granary", "armoury"].includes(site.role!))).toHaveLength(1);
      expect(owned.filter((site) => ["watchtower", "shrine"].includes(site.role!))).toHaveLength(1);
      return layout.sites
        .filter((site) => site.owner === owner && site.kind !== "wing")
        .reduce((total, site) => total + 1 + (site.role ? STRONGHOLD_SCORE_BONUS : 0), 0);
    });
    expect(scores).toEqual([16, 16]);
  });

  it("gives both sides equally short attack approaches and reachable reinforcements", () => {
    const approaches = ["player", "ruby"].map((owner) =>
      strongholds.filter((site) => site.owner === owner).map((target) => {
        const enemies = stations.filter((site) => site.owner !== owner);
        const attackSteps = enemies.map((source) =>
          marchRoute(source.position, target.position)?.steps ?? Infinity,
        );
        const closest = Math.min(...attackSteps);
        expect(closest).toBeLessThanOrEqual(MOVE_RANGE);
        const supporters = stations.filter((source) => source.owner === owner &&
          source.key !== target.key && marchRoute(source.position, target.position));
        expect(supporters.length).toBeGreaterThanOrEqual(2);
        const castle = layout.sites.find((site) => site.owner === owner && site.kind === "castle")!;
        expect(Boolean(marchRoute(castle.position, target.position)) || supporters.some((source) =>
          marchRoute(castle.position, source.position))).toBe(true);
        return closest;
      }).sort((left, right) => left - right),
    );
    expect(approaches[0]).toEqual([4, 4, 5]);
    expect(approaches[1]).toEqual(approaches[0]);
    const crossings = strongholds.filter((site) => site.role === "bridge_head").map((target) => {
      const route = stations.filter((site) => site.owner !== target.owner)
        .map((source) => marchRoute(source.position, target.position))
        .filter((candidate) => candidate !== null)
        .sort((left, right) => left.steps - right.steps)[0];
      const crossing = route.points.map(bridgeAt).find((bridge) => bridge);
      expect(crossing).toBeDefined();
      return crossing!.z;
    });
    expect(new Set(crossings).size).toBe(2);
  });

  it("loads the role assignments over an older ready draft without moving sites", () => {
    const oldLayout = structuredClone(layout);
    oldLayout.sites.forEach((site) => { delete site.role; });
    const stored = new Map([
      [BATTLE_HEX_LAYOUT_KEY, JSON.stringify(oldLayout)],
      [MAP_DRAFT_KEY, JSON.stringify({ ...approvedArrangement, updatedAt: "2026-11-27T21:19:34.716Z", layout: oldLayout })],
    ]);
    const loaded = loadBattleHexLayout(JSON.parse(layout.source), {
      getItem: (key) => stored.get(key) ?? null,
      setItem: (key, value) => { stored.set(key, value); },
    });
    expect(loaded).toEqual(layout);
  });
});

describe("stronghold role tags on the arranged map", () => {
  it("tags a home and keeps the role through resolve", () => {
    const tagged = setSiteRole(initial, "player:0", "granary")!;
    expect(tagged.sites.find((site) => site.key === "player:0")?.role).toBe(
      "granary",
    );
    expect(validateMapDraft(draft(tagged), initial)).toBe(true);
    expect(resolveHexLayout(sites, tagged).sites.find((s) => s.key === "player:0")?.role).toBe(
      "granary",
    );
  });

  it("refuses roles on castles and caps unique roles", () => {
    expect(setSiteRole(initial, "player:castle", "shrine")).toBeNull();
    const first = setSiteRole(initial, "player:0", "watchtower")!;
    const second = setSiteRole(first, "player:1", "watchtower")!;
    expect(second.sites.filter((site) => site.role === "watchtower")).toHaveLength(1);
    expect(second.sites.find((site) => site.key === "player:1")?.role).toBe(
      "watchtower",
    );
    expect(second.sites.find((site) => site.key === "player:0")?.role).toBeUndefined();
  });

  it("allows two bridge heads", () => {
    const one = setSiteRole(initial, "player:6", "bridge_head")!;
    const two = setSiteRole(one, "ruby:6", "bridge_head")!;
    expect(two.sites.filter((site) => site.role === "bridge_head")).toHaveLength(2);
    const three = setSiteRole(two, "player:7", "bridge_head")!;
    expect(three.sites.filter((site) => site.role === "bridge_head")).toHaveLength(2);
    expect(three.sites.find((site) => site.key === "player:7")?.role).toBe(
      "bridge_head",
    );
  });
});

it("leaves one full turn to respond to Fire or Freeze before the Shrine restores it", () => {
  const fire = { name: "Fire", turn: 3 };
  const freeze = { name: "Freeze", turn: 4 };
  expect(shrineRefill([fire], 4)).toBeUndefined();
  expect(shrineRefill([fire, freeze], 5)).toBe(fire);
  expect(shrineRefill([fire, freeze], 6)).toBe(freeze);
  expect(shrineRefill([freeze], 6, 5)).toBeUndefined();
  expect(shrineRefill([freeze], 7, 5)).toBe(freeze);
});
