import { frontierPortraits } from "./frontierPortraits";
import ruby from "./assets/ruby-judging.png";
import sunstonePortrait from "./assets/sunstone-clean.png";
import frostpinePortrait from "./assets/frostpine-clean.png";
import emberforgePortrait from "./assets/emberforge-clean.png";
import type { OpponentId } from "../server/rival-profiles";

export type Rival = Exclude<OpponentId, "Empress Ruby">;

export const portraits: Record<OpponentId, string> = {
  "Empress Ruby": ruby,
  "Queen Marigold": sunstonePortrait,
  "Duke Bramble": frostpinePortrait,
  "Lord Cinder": emberforgePortrait,
  ...frontierPortraits,
};
