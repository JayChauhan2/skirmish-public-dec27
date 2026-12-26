// Session bridge so the battle map can field the troops trained at
// home without importing React state. KingdomHome pushes the economy bag here.

let army: Record<string, number> = {};

export const setBattleArmy = (troops: Record<string, number>) => {
  army = { ...troops };
};

export const readBattleArmy = (): Record<string, number> => ({ ...army });
