import { readQuests, recordQuest, type QuestProgress } from "../server/quests";

// Where the three goals are kept between visits, next to the kingdom.
// Separate key on purpose: a quest tally outlives any one match and any one
// wallet, and mixing it into the kingdom snapshot would tie the two together
// for no reason.
const KEY = "skirmish.quests.v1";

const store = (): Storage | undefined => {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
};

export const loadQuests = (): QuestProgress => {
  try {
    const raw = store()?.getItem(KEY);
    return readQuests(raw ? JSON.parse(raw) : undefined);
  } catch {
    return readQuests(undefined);
  }
};

export const saveQuests = (progress: QuestProgress) => {
  try {
    store()?.setItem(KEY, JSON.stringify(progress));
  } catch {
    // A refused quota must not take the lobby down.
  }
};

/** Add what just happened, keep it, and hand back the new tally. */
export const recordQuestProgress = (event: Partial<QuestProgress>): QuestProgress => {
  const next = recordQuest(loadQuests(), event);
  saveQuests(next);
  return next;
};
