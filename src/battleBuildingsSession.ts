// Session bridge so the fight map can read which GAME_DATA buildings stand at
// home without importing React state. KingdomHome pushes economy.buildings here.

let buildings: string[] = ["hearth"];

export const setBattleBuildings = (ids: readonly string[]) => {
  buildings = [...ids];
};

export const readBattleBuildings = (): string[] => [...buildings];
