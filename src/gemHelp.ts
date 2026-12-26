import { BATTLE_GEMS, MATCH_REWARDS } from "../server/kingdom-economy";

export const gemUses = "Spend gems in Upgrades for reusable potions. Equip one landmark in Map Builder for one extra troop, or two if paid.";
export const gemRewards = `Wins earn at least ${MATCH_REWARDS.victory.gems} gems, draws ${MATCH_REWARDS.draw.gems}. Both add ${BATTLE_GEMS.capture} more per capture. Surrender costs up to ${BATTLE_GEMS.surrender} gems from savings.`;
