import { playtestTesterId } from "./playtestLedger";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  buyShopItem,
  freshKingdom, readKingdom,
  rewardMatch,
  type MatchRewardMods,
  startBuild,
  startTrain,
  startUnlockStation,
  tickJobs,
  type CurrencyKind,
  type KingdomEconomy,
  type MatchResult,
} from "../server/kingdom-economy";
import { setUnlockedStations } from "./builderUnlocks";
import { setBattleArmy } from "./battleArmySession";
import { setBattleBuildings } from "./battleBuildingsSession";
import { setBattleLoadout, setOwnedPotions } from "./battleLoadoutSession";
import { loadoutFromOwned } from "../server/battle-loadout";

const storageKey = () => "skirmish.wallet.v1:" + playtestTesterId();
function restore() {
  try { return readKingdom(JSON.parse(localStorage.getItem(storageKey()) ?? "null"), Date.now()); }
  catch { return freshKingdom(Date.now()); }
}

const TICK_MS = 1000;

export const useKingdomEconomy = () => {
  const [economy, setEconomy] = useState<KingdomEconomy>(restore);
  const economyRef = useRef(economy);
  const commit = useCallback((next: KingdomEconomy) => {
    if (next === economyRef.current) return;
    economyRef.current = next;
    try { localStorage.setItem(storageKey(), JSON.stringify(next)); }
    catch { /* Storage denied. Keep this session playable. */ }
    setEconomy(next);
  }, []);

  useEffect(() => {
    setUnlockedStations(economy.stationsUnlocked);
  }, [economy.stationsUnlocked]);

  useEffect(() => {
    setBattleArmy(economy.troops);
  }, [economy.troops]);

  useEffect(() => {
    setBattleBuildings(economy.buildings);
  }, [economy.buildings]);

  useEffect(() => {
    setBattleLoadout(loadoutFromOwned(economy.shopOwned));
    setOwnedPotions(economy.shopOwned.filter(name => !name.startsWith("Landmark: ")));
  }, [economy.shopOwned]);

  useEffect(() => {
    const id = window.setInterval(() => {
      commit(tickJobs(economyRef.current, Date.now()));
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [commit]);

  // Actions read the latest wallet through a ref and replace it in one shot.
  // Doing the debit inside a setState updater would run twice under React
  // Strict Mode and charge the player for a single click.
  const buy = useCallback((item: { name: string; currency: CurrencyKind; cost: number }) => {
    const result = buyShopItem(economyRef.current, item);
    commit(result.economy);
    return result.ok ? null : result.reason;
  }, [commit]);

  const train = useCallback((troopId: string) => {
    const result = startTrain(economyRef.current, troopId, Date.now());
    commit(result.economy);
    return result.ok ? null : result.reason;
  }, [commit]);

  const build = useCallback((buildingId: string) => {
    const result = startBuild(economyRef.current, buildingId, Date.now());
    commit(result.economy);
    return result.ok ? null : result.reason;
  }, [commit]);

  const unlockStation = useCallback((stationId: string) => {
    const result = startUnlockStation(economyRef.current, stationId, Date.now());
    commit(result.economy);
    return result.ok ? null : result.reason;
  }, [commit]);

  const grantMatch = useCallback((result: MatchResult, mods?: MatchRewardMods) => {
    const next = rewardMatch(economyRef.current, result, mods);
    commit(next);
    return next.balances;
  }, [commit]);

  return { economy, buy, train, build, unlockStation, grantMatch };
};
