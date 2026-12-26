import { describe, expect, it } from "vitest";
import { append, emptyLedger, firstDivergence, ledgerBriefing, ledgerDigest, readLedger, recordTurn, type Ledger } from "../server/ruby-ledger";

const entry = (summary: string, turn = 1) => ({ turn, kind: "move" as const, summary });

describe("append", () => {
  it("numbers each entry in the order it happened", () => {
    const ledger = append(emptyLedger(), [entry("first"), entry("second")]);
    expect(ledger.entries.map((written) => written.seq)).toEqual([1, 2]);
    expect(ledger.nextSeq).toBe(3);
  });

  it("carries the sequence on across appends", () => {
    const ledger = append(append(emptyLedger(), [entry("first")]), [entry("second")]);
    expect(ledger.entries.map((written) => written.seq)).toEqual([1, 2]);
  });

  it("never rewrites what is already written", () => {
    const before = append(emptyLedger(), [entry("first")]);
    const after = append(before, [entry("second")]);
    expect(before.entries).toHaveLength(1);
    expect(after.entries[0]).toEqual(before.entries[0]);
    expect(() => { (after.entries[0] as { summary: string }).summary = "tampered"; }).toThrow();
  });

  it("keeps counting past what it keeps, so a gap is visible", () => {
    let ledger: Ledger = emptyLedger();
    for (let index = 0; index < 260; index++) ledger = append(ledger, [entry(`turn ${index}`)]);
    expect(ledger.entries).toHaveLength(200);
    expect(ledger.entries[0].seq).toBe(61);
    expect(ledger.nextSeq).toBe(261);
  });
});

describe("recordTurn", () => {
  it("writes down the move she made", () => {
    const ledger = recordTurn(emptyLedger(), 4, { move: { action: "move_troops", from: "S9", to: "H1", amount: 5 } });
    expect(ledger.entries[0]).toMatchObject({ turn: 4, kind: "move", detail: { from: "S9", to: "H1", amount: 5 } });
  });

  it("writes down a turn she spent holding", () => {
    expect(recordTurn(emptyLedger(), 2, { move: { action: "wait" } }).entries[0].summary).toMatch(/held her forces/i);
  });

  it("writes down what happened at the table", () => {
    const ledger = recordTurn(emptyLedger(), 3, { diplomacy: [{ turn: 3, type: "breached", summary: "Player broke the truce.", dealId: "deal-1-1" }] });
    expect(ledger.entries[0]).toMatchObject({ kind: "deal", detail: { type: "breached", dealId: "deal-1-1" } });
  });

  it("writes down a message the gate turned away", () => {
    expect(recordTurn(emptyLedger(), 1, { rejected: "gibberish" }).entries[0]).toMatchObject({ kind: "gate" });
  });

  it("writes nothing for a turn where nothing happened", () => {
    const empty = emptyLedger();
    expect(recordTurn(empty, 1, {})).toBe(empty);
  });
});

describe("readLedger", () => {
  it("builds an empty ledger from nothing", () => {
    expect(readLedger(null)).toEqual({ entries: [], nextSeq: 1 });
  });

  it("discards entries it cannot trust", () => {
    const ledger = readLedger({ entries: [{ kind: "sabotage", summary: "x", seq: 1 }, { kind: "move", seq: 2 }, { kind: "move", summary: "real", seq: 3, turn: 2 }] });
    expect(ledger.entries).toHaveLength(1);
    expect(ledger.entries[0].summary).toBe("real");
  });

  it("never reissues a sequence number already used", () => {
    expect(readLedger({ entries: [{ kind: "move", summary: "a", seq: 40, turn: 1 }], nextSeq: 2 }).nextSeq).toBe(41);
  });

  it("survives a full round trip through storage", () => {
    const ledger = recordTurn(emptyLedger(), 5, { move: { action: "move_troops", from: "S9", to: "H1", amount: 3 } });
    expect(readLedger(JSON.parse(JSON.stringify(ledger)))).toEqual(ledger);
  });
});

describe("replay", () => {
  const play = (amount: number) => recordTurn(
    recordTurn(emptyLedger(), 1, { move: { action: "move_troops", from: "S9", to: "H1", amount: 3 } }),
    2, { move: { action: "move_troops", from: "S9", to: "H2", amount } },
  );

  it("gives the same digest for the same battle", () => {
    expect(ledgerDigest(play(4))).toBe(ledgerDigest(play(4)));
    expect(firstDivergence(play(4), play(4))).toBeUndefined();
  });

  it("names the entry where two runs parted", () => {
    // The point of the record: a divergence is a sequence number to look at,
    // not an anecdote about the queen behaving oddly that one time.
    expect(firstDivergence(play(4), play(5))).toBe(2);
  });

  it("names the first missing entry when one run stopped early", () => {
    expect(firstDivergence(play(4), recordTurn(emptyLedger(), 1, { move: { action: "wait" } }))).toBe(1);
  });
});

describe("the record she is shown", () => {
  const played = (turns: number) => {
    let ledger = emptyLedger();
    for (let turn = 1; turn <= turns; turn++)
      ledger = recordTurn(ledger, turn, { move: { action: "move_troops", from: "S9", to: "H3", amount: turn } });
    return ledger;
  };

  it("shows the record in the order it happened", () => {
    const lines = ledgerBriefing(played(3)).split("\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("turn 1");
    expect(lines[2]).toContain("turn 3");
  });

  it("carries her own moves, which memory never records", () => {
    expect(ledgerBriefing(played(1))).toContain("Ruby sent 1 from S9 to H3");
  });

  it("stays bounded over a long match, keeping the tail", () => {
    const lines = ledgerBriefing(played(80)).split("\n");
    expect(lines.length).toBeLessThanOrEqual(24);
    expect(lines.at(-1)).toContain("turn 80");
  });

  it("numbers each line, so a gap is visible rather than silent", () => {
    expect(ledgerBriefing(played(2)).split("\n")[0]).toMatch(/^#1 /);
  });

  it("says nothing at all when nothing has happened", () => {
    expect(ledgerBriefing(emptyLedger())).toBe("");
    expect(ledgerBriefing(undefined)).toBe("");
  });
});
