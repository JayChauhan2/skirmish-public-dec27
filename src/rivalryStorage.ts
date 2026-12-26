import {
  readRivalry,
  type Rivalry,
} from "../server/ruby-rivalry";
import {
  initialCognitionFor,
  type OpponentId,
} from "../server/rival-profiles";
import { playtestTesterId } from "./playtestLedger";

/**
 * Browser persistence for cross-match rivalry.
 *
 * The decision logic lives in `ruby-rivalry.ts` and does not need storage —
 * this only keeps a feud alive across refresh / rematch so "last match" is
 * not erased by closing the tab. The key includes the tester id so a fresh
 * playtest link does not inherit the last person's broken faith.
 */

const storageKey = () => `skirmish-rivalry-v1:${playtestTesterId()}`;

type Stored = Partial<Record<OpponentId, Rivalry>>;

const unsaved = new Map<string, Stored>();

const readAll = (): Stored => {
  const pending = unsaved.get(storageKey());
  if (pending) return pending;
  try {
    const raw = localStorage.getItem(storageKey());
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    return parsed;
  } catch {
    return {};
  }
};

const writeAll = (all: Stored) => {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(all));
    unsaved.delete(storageKey());
  } catch {
    // Quota / private mode — memory still works for the current tab.
    unsaved.set(storageKey(), all);
  }
};

export const loadStoredRivalry = (opponent: OpponentId): Rivalry =>
  readRivalry(readAll()[opponent], initialCognitionFor(opponent));

export const saveStoredRivalry = (opponent: OpponentId, rivalry: Rivalry) => {
  const all = readAll();
  all[opponent] = readRivalry(rivalry, initialCognitionFor(opponent));
  writeAll(all);
};
