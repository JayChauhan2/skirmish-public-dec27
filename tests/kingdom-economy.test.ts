import { describe, expect, it } from "vitest";
import { GAME_DATA } from "../server/game-data";
import {
  YIELD_INTERVAL_MS,
  buyShopItem,
  gemYieldPerInterval,
  freshKingdom,
  rewardMatch,
  matchRewardBreakdown,
  BATTLE_GEMS,
  MATCH_REWARDS,
  startBuild,
  startTrain,
  startUnlockStation,
  tickEconomy,
  tickJobs,
  tickYields,
} from "../server/kingdom-economy";

it("skips wallet writes while the kingdom has no jobs", () => {
  const wallet = freshKingdom(0);
  expect(tickJobs(wallet, 1000)).toBe(wallet);
});

describe("coin income from standing buildings", () => {
  it("pays the starter hearth's yield once per interval", () => {
    const hearth = GAME_DATA.buildings.find((building) => building.id === "hearth");
    expect(hearth?.yields).toBeGreaterThan(0);
    const kingdom = freshKingdom(0);
    expect(gemYieldPerInterval(kingdom)).toBe(hearth!.yields);
  });

  it("does not pay for a partial interval", () => {
    const kingdom = freshKingdom(0);
    const after = tickYields(kingdom, YIELD_INTERVAL_MS - 1);
    expect(after.balances.gems).toBe(kingdom.balances.gems);
    expect(after.lastYieldAt).toBe(0);
  });

  it("pays once when a full interval has passed", () => {
    const kingdom = freshKingdom(0);
    const after = tickYields(kingdom, YIELD_INTERVAL_MS);
    expect(after.balances.gems).toBe(kingdom.balances.gems + gemYieldPerInterval(kingdom));
    expect(after.lastYieldAt).toBe(YIELD_INTERVAL_MS);
  });

  it("pays for every whole interval that elapsed, not the leftover", () => {
    const kingdom = freshKingdom(0);
    const per = gemYieldPerInterval(kingdom);
    const after = tickYields(kingdom, YIELD_INTERVAL_MS * 2 + 500);
    expect(after.balances.gems).toBe(kingdom.balances.gems + per * 2);
    expect(after.lastYieldAt).toBe(YIELD_INTERVAL_MS * 2);
  });
});

describe("shop purchases", () => {
  it("debits the named currency and remembers the item", () => {
    const kingdom = freshKingdom(0);
    const result = buyShopItem(kingdom, { name: "LONG BOW", currency: "gems", cost: 100 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.economy.balances.gems).toBe(kingdom.balances.gems - 100);
    expect(result.economy.shopOwned).toContain("LONG BOW");
  });

  it("refuses a second buy of the same item", () => {
    const first = buyShopItem(freshKingdom(0), { name: "LONG BOW", currency: "gems", cost: 100 });
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    const second = buyShopItem(first.economy, { name: "LONG BOW", currency: "gems", cost: 100 });
    expect(second.ok).toBe(false);
    expect(second.economy.balances.gems).toBe(first.economy.balances.gems);
  });

  it("names the shortfall when the purse is too light", () => {
    const kingdom = { ...freshKingdom(0), balances: { gems: 10 } };
    const result = buyShopItem(kingdom, { name: "LONG BOW", currency: "gems", cost: 100 });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toMatch(/gems/i);
  });
});

describe("building the unlock ladder", () => {
  it("refuses a building whose prerequisite is missing", () => {
    const kingdom = freshKingdom(0);
    // Refinery needs hearth — but also start without hearth to prove the gate.
    const bare = { ...kingdom, buildings: [] as string[] };
    const result = startBuild(bare, "refinery", 0);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toMatch(/hearth|Thatched/i);
  });

  it("charges coins and queues a build when the ladder is clear", () => {
    const kingdom = freshKingdom(0);
    const barracks = GAME_DATA.buildings.find((building) => building.id === "barracks")!;
    const result = startBuild(kingdom, "barracks", 0);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.economy.balances.gems).toBe(kingdom.balances.gems - barracks.cost);
    expect(result.economy.buildings).not.toContain("barracks");
    expect(result.economy.jobs).toEqual([
      expect.objectContaining({ kind: "build", buildingId: "barracks" }),
    ]);
  });

  it("adds the building only after its build time elapses", () => {
    const started = startBuild(freshKingdom(0), "barracks", 0);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const barracks = GAME_DATA.buildings.find((building) => building.id === "barracks")!;
    const early = tickEconomy(started.economy, barracks.buildTime * 1000 - 1);
    expect(early.buildings).not.toContain("barracks");
    const done = tickEconomy(started.economy, barracks.buildTime * 1000);
    expect(done.buildings).toContain("barracks");
    expect(done.jobs).toHaveLength(0);
  });

  it("raises the coin yield once a refinery finishes", () => {
    const started = startBuild(freshKingdom(0), "refinery", 0);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    const before = gemYieldPerInterval(started.economy);
    const refinery = GAME_DATA.buildings.find((building) => building.id === "refinery")!;
    const done = tickEconomy(started.economy, refinery.buildTime * 1000);
    expect(gemYieldPerInterval(done)).toBe(before + refinery.yields);
  });
});

describe("training troops", () => {
  it("refuses a troop no standing building can raise", () => {
    // Catapult needs the siege workshop; a fresh kingdom only has a hearth.
    const result = startTrain(freshKingdom(0), "catapult", 0);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toMatch(/train|Catapult/i);
  });

  it("trains a scout from the starter hearth and lands it when time is up", () => {
    const kingdom = freshKingdom(0);
    const scout = GAME_DATA.troops.find((troop) => troop.id === "scout")!;
    const started = startTrain(kingdom, "scout", 0);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.economy.balances.gems).toBe(kingdom.balances.gems - scout.cost);
    expect(started.economy.troops.scout ?? 0).toBe(0);
    const done = tickEconomy(started.economy, scout.trainTime * 1000);
    expect(done.troops.scout).toBe(1);
    expect(done.jobs).toHaveLength(0);
  });
});

describe("station unlock ladder", () => {
  it("starts with the free outpost unlocked", () => {
    expect(freshKingdom(0).stationsUnlocked).toEqual(["station1"]);
  });

  it("refuses a tier whose prerequisite is still locked", () => {
    const result = startUnlockStation(freshKingdom(0), "station3", 0);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toMatch(/Stone Mill|Watch Fort|station2/i);
  });

  it("charges coins and unlocks when the timer finishes", () => {
    const kingdom = freshKingdom(0);
    const watch = GAME_DATA.stations.find((station) => station.id === "station2")!;
    const started = startUnlockStation(kingdom, "station2", 0);
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.economy.balances.gems).toBe(kingdom.balances.gems - watch.cost);
    expect(started.economy.stationsUnlocked).not.toContain("station2");
    const done = tickEconomy(started.economy, watch.unlockTime * 1000);
    expect(done.stationsUnlocked).toContain("station2");
  });
});

describe("match rewards", () => {
  it("credits a victory purse without touching storage", () => {
    const kingdom = freshKingdom(0);
    const after = rewardMatch(kingdom, "victory");
    expect(after.balances.gems).toBe(kingdom.balances.gems + MATCH_REWARDS.victory.gems);
  });

  it("charges surrender only from savings, even with pending captures", () => {
    for (const gems of [500, 126, 125, 124, 12, 0]) {
      const kingdom = { ...freshKingdom(0), balances: { gems } };
      const mods = { surrendered: true, captures: 3 };
      const balance = Math.max(0, gems - 125);
      expect(rewardMatch(kingdom, "defeat", mods).balances.gems).toBe(balance);
      expect(matchRewardBreakdown("defeat", mods, gems).gems).toBe(balance - gems);
    }
  });

  it("banks captures once on a win or draw, and protects savings on a loss", () => {
    const kingdom = freshKingdom(0);
    for (const result of ["victory","draw","defeat"] as const) {
      const earned = result === "defeat" ? 0 : MATCH_REWARDS[result].gems + 2 * BATTLE_GEMS.capture;
      expect(rewardMatch(kingdom, result, {captures:2}).balances.gems).toBe(kingdom.balances.gems + earned);
    }
    expect(matchRewardBreakdown("defeat", {captures:2}).lines).toContain("You lost 30 capture gems.");
    expect(matchRewardBreakdown("victory", {captures:-1}).gems).toBe(150);
  });

  it("adds comeback, tactics, and pledge bonuses on victory", () => {
    const base = MATCH_REWARDS.victory.gems;
    const paid = matchRewardBreakdown("victory", {
      comeback: true,
      diverseTactics: true,
      pledgeKept: true,
    });
    expect(paid.gems).toBe(base + Math.round(base * 0.5) + Math.round(base * 0.2) + 15);
    expect(paid.lines.some((line) => /comeback/i.test(line))).toBe(true);
    expect(matchRewardBreakdown("defeat", { comeback: true }).gems).toBe(
      MATCH_REWARDS.defeat.gems,
    );
  });
});
