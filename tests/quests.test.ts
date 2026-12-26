import { describe, expect, it } from "vitest";
import { emptyQuests, questBoard, readQuests, recordQuest } from "../server/quests";

// The lobby showed three quests and a hardcoded "1/3" that never moved. A
// player could capture a dozen monuments and win the match and see exactly the
// same panel, which tells them the game is not watching.

describe("quest progress", () => {
  it("starts at nothing done", () => {
    const board = questBoard(emptyQuests());
    expect(board.completed).toBe(0);
    expect(board.cards).toHaveLength(3);
    expect(board.cards.every(card => card.have === 0)).toBe(true);
  });

  it("counts what actually happened", () => {
    const after = recordQuest(emptyQuests(), { monumentsCaptured: 2, battlesWon: 1 });
    const board = questBoard(after);
    expect(board.cards.find(card => card.id === "march")?.have).toBe(2);
    expect(board.cards.find(card => card.id === "challenge")?.done).toBe(true);
    expect(board.completed).toBe(1);
  });

  it("adds across matches rather than replacing", () => {
    const first = recordQuest(emptyQuests(), { monumentsCaptured: 2 });
    const second = recordQuest(first, { monumentsCaptured: 2 });
    expect(second.monumentsCaptured).toBe(4);
    expect(questBoard(second).cards.find(card => card.id === "march")?.done).toBe(true);
  });

  // "5/3 captured" reads like a bug.
  it("never shows more than was asked for", () => {
    const board = questBoard(recordQuest(emptyQuests(), { monumentsCaptured: 9 }));
    expect(board.cards.find(card => card.id === "march")?.have).toBe(3);
  });

  it("ignores nonsense rather than counting it", () => {
    const after = recordQuest(emptyQuests(), { monumentsCaptured: -4, battlesWon: NaN as unknown as number });
    expect(after.monumentsCaptured).toBe(0);
    expect(after.battlesWon).toBe(0);
  });

  it("re-derives a stored tally instead of believing it", () => {
    for (const junk of [undefined, null, "lots", { monumentsCaptured: "many", battlesWon: -3 }])
      expect(readQuests(junk)).toEqual(emptyQuests());
    expect(readQuests({ monumentsCaptured: 2, strongholdsPlaced: 1, battlesWon: 0 }))
      .toEqual({ monumentsCaptured: 2, strongholdsPlaced: 1, battlesWon: 0 });
  });

  it("keeps the wording the lobby already showed", () => {
    const titles = questBoard(emptyQuests()).cards.map(card => card.title);
    expect(titles).toEqual(["Monument March", "Kingdom Builder", "Royal Challenge"]);
  });
});
