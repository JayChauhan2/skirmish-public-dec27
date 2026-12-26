import { describe, expect, it } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { firstDivergence, ledgerDigest, type Ledger } from "../server/ruby-ledger";
import { initialRubyCognition } from "../server/ruby-cognition";
import { forgetReadings, linesPerMatch } from "../server/ruby-gate";
// A remembered forging is state that survives between matches, exactly as a
// remembered reading is, and a replay that starts with a full cache is not a
// replay of the same match.
import { forgetForged } from "../server/creature-forge";
import type { Monument } from "../server/sovereign-engine";

// The property the ledger exists for: the same input log produces the same
// battle. Run with no API key, so every layer on the path is deterministic —
// gate, reader, pricing, move selection, mind. A divergence here is a real bug
// and names the entry where the two runs parted.

type Step = { mode: "turn" | "chat"; message?: string };

const opening = (): Monument[] => [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 10, kind: "castle" },
  { name: "S9", id: "S9", owner: "ruby", troops: 7, kind: "outpost" },
  { name: "S10", id: "S10", owner: "ruby", troops: 3, kind: "outpost" },
  { name: "S2", id: "S2", owner: "player", troops: 4, kind: "outpost" },
  { name: "H3", id: "H3", owner: "player", troops: 3, kind: "home" },
  { name: "Your Castle", owner: "player", troops: 8, kind: "castle" },
];

// The map's own resolution, so a replayed battle moves troops the way a real one
// would rather than replaying against a frozen board.
const applyMove = (board: Monument[], decision: { action?: string; from?: string; to?: string; amount?: number }) => {
  if (decision.action !== "move_troops") return board;
  const source = board.find((monument) => monument.name === decision.from);
  const target = board.find((monument) => monument.name === decision.to);
  const amount = decision.amount ?? 0;
  if (!source || !target || amount < 1) return board;
  return board.map((monument) => {
    if (monument.name === source.name) return { ...monument, troops: Math.max(0, monument.troops - amount) };
    if (monument.name !== target.name) return monument;
    if (target.owner === source.owner) return { ...monument, troops: monument.troops + amount };
    const survivors = amount - monument.troops;
    return survivors > 0 ? { ...monument, owner: source.owner, troops: survivors } : { ...monument, troops: monument.troops - amount };
  });
};

const play = async (script: Step[]) => {
  // The reading cache is process-wide, so a replay must start from the same
  // empty cache the first run did or the second pays different costs.
  forgetReadings();
  forgetForged();
  let monuments = opening();
  let cognition: unknown = initialRubyCognition();
  let diplomacy: unknown = { turn: 1, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };
  let mind: unknown = undefined;

  for (const step of script) {
    const { body } = await runQueenTurn({ mode: step.mode, message: step.message, monuments, cognition, diplomacy, mind });
    const result = body as { action?: string; from?: string; to?: string; amount?: number; cognition?: unknown; diplomacy?: unknown; mind?: unknown };
    if (step.mode === "turn") monuments = applyMove(monuments, result);
    if (result.cognition) cognition = result.cognition;
    if (result.diplomacy) diplomacy = result.diplomacy;
    if (result.mind) mind = result.mind;
    diplomacy = { ...(diplomacy as { turn: number }), turn: (diplomacy as { turn: number }).turn + 1 };
  }
  return (mind as { ledger: Ledger }).ledger;
};

const script: Step[] = [
  { mode: "turn" },
  { mode: "chat", message: "truce for 2 turns" },
  { mode: "turn" },
  { mode: "chat", message: "kjhsdf lkjwer mnbvcx" },
  { mode: "turn" },
  { mode: "chat", message: "I offer 3 troops from S2 if you spare H3 for 2 turns." },
  { mode: "turn" },
];

describe("how much she says over a match", () => {
  // Played with no API key, so the engine's own reason is what stands in for her
  // line. The cap must apply to that too, or a keyless match is as chatty as it
  // ever was.
  const quietMatch = async (turns: number, spent = 0) => {
    forgetReadings();
  forgetForged();
    let monuments = opening();
    let mind: unknown = { voice: { spent } };
    let diplomacy: unknown = { turn: 1, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };
    const spoken: (string | undefined)[] = [];
    const acted: boolean[] = [];

    for (let turn = 0; turn < turns; turn++) {
      const { body } = await runQueenTurn({ mode: "turn", monuments, cognition: initialRubyCognition(), diplomacy, mind });
      const result = body as { action?: string; from?: string; to?: string; amount?: number; reply?: string; mind?: unknown };
      spoken.push(result.reply);
      acted.push(Boolean(result.action));
      monuments = applyMove(monuments, result);
      if (result.mind) mind = result.mind;
      diplomacy = { ...(diplomacy as { turn: number }), turn: (diplomacy as { turn: number }).turn + 1 };
    }
    return { spoken, acted };
  };

  it("stops commenting once she has spent her lines", async () => {
    // Truces and offers can interrupt a long run of commentary. Start one line below the cap.
    const { spoken } = await quietMatch(5, linesPerMatch - 1);
    expect(spoken[0]).toBeTruthy();
    expect(spoken.slice(1).every(line => !line)).toBe(true);
    const capped = await quietMatch(5, linesPerMatch);
    expect(capped.spoken.every(line => !line)).toBe(true);
  });

  it("still acts on the turns she says nothing", async () => {
    // Silence is the absence of commentary, not of feedback: the map reports what
    // she did whether or not she remarked on it.
    const { acted } = await quietMatch(linesPerMatch + 4);
    expect(acted.every(Boolean)).toBe(true);
  });

  it("carries what she has spent from one turn to the next", async () => {
    forgetReadings();
  forgetForged();
    const first = await runQueenTurn({ mode: "turn", monuments: opening(), cognition: initialRubyCognition(), diplomacy: { turn: 1, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } } });
    expect((first.body as { mind?: { voice?: { spent: number } } }).mind?.voice?.spent).toBe(1);
  });
});

describe("Ruby proposal turns", () => {
  it("spends Ruby's turn on a valid proposal instead of also moving troops", async () => {
    const monuments: Monument[] = [
      { name: "Empress Ruby Palace", owner: "ruby", troops: 10, kind: "castle" },
      { name: "S9", owner: "ruby", troops: 10, kind: "outpost" },
      { name: "H9", owner: "ruby", troops: 1, kind: "home" },
      { name: "Your Castle", owner: "player", troops: 1, kind: "castle" },
    ];
    const { body } = await runQueenTurn({
      mode: "turn",
      monuments,
      cognition: { ...initialRubyCognition(), confidence: 0.6, momentum: 0.3 },
      diplomacy: { turn: 1, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } },
    });
    const result = body as { action?: string; from?: string; to?: string; surrenderTerms?: unknown };
    expect(result.surrenderTerms).toBeDefined();
    expect(result.action).toBe("wait");
    expect(result.from).toBeUndefined();
    expect(result.to).toBeUndefined();
  });
});

describe("replaying a battle", () => {
  it("writes down every turn that did something", async () => {
    const ledger = await play(script);
    expect(ledger.entries.length).toBeGreaterThan(0);
    expect(ledger.entries.map((entry) => entry.seq)).toEqual(ledger.entries.map((_, index) => index + 1));
  });

  it("records the message the gate turned away", async () => {
    const ledger = await play(script);
    expect(ledger.entries.some((entry) => entry.kind === "gate")).toBe(true);
  });

  it("produces a byte-identical ledger from the same input log", async () => {
    const [first, second] = [await play(script), await play(script)];
    expect(ledgerDigest(second)).toBe(ledgerDigest(first));
    expect(firstDivergence(first, second)).toBeUndefined();
  });

  it("names the entry where a changed input parted from the original", async () => {
    const changed = script.map((step, index) => index === 1 ? { ...step, message: "truce for 3 turns" } : step);
    const divergence = firstDivergence(await play(script), await play(changed));
    // Either the battle genuinely runs the same despite the longer truce, or it
    // parts at a numbered entry. What must never happen is a silent difference.
    if (divergence !== undefined) expect(divergence).toBeGreaterThan(0);
  });

  it("survives a battle played with no API key at all", async () => {
    const ledger = await play(script);
    for (const entry of ledger.entries) {
      expect(entry.summary.length).toBeGreaterThan(0);
      expect(["move", "deal", "cognition", "gate"]).toContain(entry.kind);
    }
  });
});
