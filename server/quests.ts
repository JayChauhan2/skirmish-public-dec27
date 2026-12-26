// The three goals the lobby has always shown, made real.
//
// "Today's quest" was three lines of hardcoded markup and a hardcoded "1/3".
// A player could capture a dozen monuments and win the match and the panel
// would read exactly the same, which is worse than having no quests: it tells
// someone the game is not watching them.
//
// Progress is counted from things that actually happened — monuments taken,
// strongholds placed, matches won — so a card can never claim credit for
// something the player did not do.

export type QuestProgress = {
  monumentsCaptured: number;
  strongholdsPlaced: number;
  battlesWon: number;
};

export const emptyQuests = (): QuestProgress => ({
  monumentsCaptured: 0,
  strongholdsPlaced: 0,
  battlesWon: 0,
});

const counted = (value: unknown) => {
  const many = Math.floor(Number(value));
  return Number.isFinite(many) && many > 0 ? many : 0;
};

/** Storage is a boundary: a saved tally is re-derived, never believed. */
export const readQuests = (raw: unknown): QuestProgress => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<QuestProgress>;
  return {
    monumentsCaptured: counted(value.monumentsCaptured),
    strongholdsPlaced: counted(value.strongholdsPlaced),
    battlesWon: counted(value.battlesWon),
  };
};

/** What a match or a placement adds. Only ever adds. */
export const recordQuest = (
  progress: QuestProgress,
  event: Partial<QuestProgress>,
): QuestProgress => ({
  monumentsCaptured: progress.monumentsCaptured + counted(event.monumentsCaptured),
  strongholdsPlaced: progress.strongholdsPlaced + counted(event.strongholdsPlaced),
  battlesWon: progress.battlesWon + counted(event.battlesWon),
});

export type QuestCard = {
  id: string;
  title: string;
  detail: string;
  icon: string;
  have: number;
  need: number;
  done: boolean;
};

// The wording already on screen, kept exactly, so the only thing that changes
// for a player is that the numbers move.
const QUESTS: {
  id: string;
  title: string;
  detail: string;
  icon: string;
  need: number;
  from: (progress: QuestProgress) => number;
}[] = [
  { id: "march", title: "Monument March", detail: "Capture 3 monuments", icon: "!", need: 3, from: p => p.monumentsCaptured },
  { id: "builder", title: "Kingdom Builder", detail: "Place 2 new strongholds", icon: "✦", need: 2, from: p => p.strongholdsPlaced },
  { id: "challenge", title: "Royal Challenge", detail: "Win 1 battle in Ruby's Domain", icon: "⚔", need: 1, from: p => p.battlesWon },
];

export const questBoard = (progress: QuestProgress) => {
  const cards: QuestCard[] = QUESTS.map(quest => {
    // Shown capped at what was asked: "5/3 captured" reads like a bug.
    const have = Math.min(quest.from(progress), quest.need);
    return { id: quest.id, title: quest.title, detail: quest.detail, icon: quest.icon, have, need: quest.need, done: have >= quest.need };
  });
  return { cards, completed: cards.filter(card => card.done).length, total: cards.length };
};
