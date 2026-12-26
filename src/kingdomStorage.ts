import { readKingdom, type KingdomEconomy } from "../server/kingdom-economy";

// Where the kingdom lives between visits.
//
// Nothing in this game persisted anything before: the wallet, the unlock
// ladder, the troops trained at home and the rivals' memories all lived in
// module state, so a refresh handed the player a fresh hearth and an empty
// purse. That is survivable in a session someone is being walked through and
// fatal in front of a stranger, who will reload.
//
// Only the kingdom is stored here. A battle in progress deliberately is not —
// restoring one would drop its deals onto a board that no longer exists.
const KEY = "skirmish.kingdom.v1";

/** Storage throws outright in private windows, so every use is guarded. */
const store = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

export const loadKingdom = (now: number): KingdomEconomy => {
  try {
    const raw = store()?.getItem(KEY);
    // A missing or unreadable save is a new kingdom, never an error: the reader
    // returns a working lobby from anything at all.
    return readKingdom(raw ? JSON.parse(raw) : undefined, now);
  } catch {
    return readKingdom(undefined, now);
  }
};

export const saveKingdom = (economy: KingdomEconomy) => {
  try {
    store()?.setItem(KEY, JSON.stringify(economy));
  } catch {
    // A full or refused quota must never take the lobby down with it.
  }
};

export const forgetKingdom = () => {
  try {
    store()?.removeItem(KEY);
  } catch {
    /* nothing to forget */
  }
};
