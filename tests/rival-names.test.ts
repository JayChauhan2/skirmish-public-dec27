import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";
import { forgetForged } from "../server/creature-forge";

// The rivals run on Ruby's engine, and the engine's own reasons are written
// about Ruby. With no model answering, one of those reasons is the line the
// player actually reads — so a Marigold match announced "Ruby preserves her
// strength" in Marigold's own chat.
//
// Deliberately keyless: this is the path every match takes today, because no
// working model key exists, and it is the path where the engine's wording
// reaches the player unfiltered.

const diplomacy = { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };

// Her castle holds one troop, so nothing can march out of it and the engine
// takes the wait branch — the one whose reason names her.
const boardFor = (palace: string) => [
  { name: palace, owner: "ruby", troops: 1, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
];

const replyAs = async (opponent: string, palace: string) => {
  const result = await runQueenTurn({ mode: "turn", monuments: boardFor(palace), diplomacy, opponent });
  return (result.body as { reply?: string }).reply ?? "";
};

beforeEach(() => { forgetReadings(); forgetForged(); });
afterEach(() => vi.unstubAllGlobals());

describe("whoever the player is fighting", () => {
  it("is the one named when the engine's reason speaks for her", async () => {
    const reply = await replyAs("Queen Marigold", "Queen Marigold Palace");
    expect(reply, "the wait branch did not speak at all").toContain("preserves her strength");
    expect(reply).toContain("Marigold");
    expect(reply, "a Marigold match still names Ruby").not.toMatch(/\bRuby\b/);
  });

  it("still names Ruby when it is Ruby", async () => {
    expect(await replyAs("Empress Ruby", "Empress Ruby Palace")).toContain("Ruby preserves her strength");
  });

  // An unknown opponent must not throw, and falls back to Ruby, who is the
  // opponent the engine was written for.
  it("falls back to Ruby for an opponent it does not know", async () => {
    expect(await replyAs("Sir Nobody", "Empress Ruby Palace")).toContain("Ruby preserves her strength");
  });

  it("does not call a duke she", async () => {
    const reply = await replyAs("Duke Bramble", "Duke Bramble Palace");
    expect(reply).toContain("Bramble preserves his strength");
    expect(reply).not.toMatch(/\bher\b/);
    expect(reply).not.toMatch(/\bshe\b/);
  });
});
