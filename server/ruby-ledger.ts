import type { DiplomaticEvent } from "./diplomacy-engine.js";
import type { MindEpisode } from "./ruby-mind.js";

// L8. The append-only record of what actually happened.
//
// Everything else in Ruby's mind is a summary that decays: cognition drifts,
// memory evicts, a plan expires. This does none of that. Each entry is sequenced,
// frozen, and never rewritten, so the same seed and the same input log reproduce
// the same battle — which is what makes a bug reportable rather than anecdotal.
//
// Nothing reads it to make a decision. It exists to be replayed and audited.

export type LedgerEntry = {
  seq: number;
  turn: number;
  kind: "move" | "deal" | "cognition" | "gate" | "talk";
  summary: string;
  detail?: Record<string, string | number | boolean>;
};

export type Ledger = { entries: LedgerEntry[]; nextSeq: number };

// Long matches must not grow the record without bound, since it is persisted with
// the rest of her state. The sequence keeps counting past what is kept, so a gap
// is visible rather than silently renumbered.
const entryLimit = 200;

export const emptyLedger = (): Ledger => ({ entries: [], nextSeq: 1 });

const kinds: LedgerEntry["kind"][] = ["move", "deal", "cognition", "gate", "talk"];

export const readLedger = (raw: unknown): Ledger => {
  const value = (raw && typeof raw === "object" ? raw : {}) as Partial<Ledger>;
  const entries = (Array.isArray(value.entries) ? value.entries : []).flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const candidate = entry as Partial<LedgerEntry>;
    if (typeof candidate.summary !== "string" || !candidate.kind || !kinds.includes(candidate.kind)) return [];
    if (!Number.isFinite(Number(candidate.seq))) return [];
    return [Object.freeze({
      seq: Math.floor(Number(candidate.seq)),
      turn: Math.max(1, Math.floor(Number(candidate.turn) || 1)),
      kind: candidate.kind,
      summary: candidate.summary.slice(0, 200),
      detail: candidate.detail && typeof candidate.detail === "object" ? candidate.detail : undefined,
    }) as LedgerEntry];
  }).slice(-entryLimit);
  const highest = entries.reduce((top, entry) => Math.max(top, entry.seq), 0);
  return { entries, nextSeq: Math.max(highest + 1, Math.floor(Number(value.nextSeq) || 1)) };
};

// Appending never mutates what is already there. An entry, once written, is the
// record of that moment and cannot be edited by a later turn.
export const append = (ledger: Ledger, entries: Omit<LedgerEntry, "seq">[]): Ledger => {
  let seq = ledger.nextSeq;
  const written = entries.map((entry) => Object.freeze({ ...entry, seq: seq++, summary: entry.summary.slice(0, 200) }) as LedgerEntry);
  return { entries: [...ledger.entries, ...written].slice(-entryLimit), nextSeq: seq };
};

// What a turn is worth writing down: the move she made, anything that happened at
// the table, and a message the gate turned away.
export const recordTurn = (
  ledger: Ledger,
  turn: number,
  what: {
    intent?: string;
    adapted?: boolean;
    move?: { action?: string; from?: string; to?: string; amount?: number };
    diplomacy?: DiplomaticEvent[];
    episodes?: MindEpisode[];
    rejected?: string;
    /**
     * A turn she spent answering the player rather than ruling on terms. It is
     * in the record because it is the only trace such a turn leaves — nothing
     * moved, no deal changed — and without it a match where the player talked
     * to her for six turns reads back to her as six turns of silence.
     */
    spoke?: string;
  },
): Ledger => {
  const entries: Omit<LedgerEntry, "seq">[] = [];
  if (what.rejected) entries.push({ turn, kind: "gate", summary: `Turned away a message: ${what.rejected}.` });
  if (what.spoke) entries.push({ turn, kind: "talk", summary: `Ruby ${what.spoke}.` });
  if (what.move?.action === "move_troops" && what.move.from && what.move.to)
    entries.push({
      turn, kind: "move",
      summary: `Ruby sent ${what.move.amount ?? 0} from ${what.move.from} to ${what.move.to}.`,
      detail: { from: what.move.from, to: what.move.to, amount: what.move.amount ?? 0,
        ...(what.intent ? {intent: what.intent} : {}), ...(what.adapted ? {adapted:true} : {}) },
    });
  else if (what.move?.action === "arrow_attack" && what.move.from && what.move.to)
    entries.push({
      turn, kind: "move", summary: `Ruby fired from ${what.move.from} at ${what.move.to}.`,
      detail: {from: what.move.from, to: what.move.to, amount: what.move.amount ?? 0, intent: "archers"},
    });
  else if (what.move?.action === "wait") entries.push({ turn, kind: "move", summary: "Ruby held her forces in place." });
  for (const event of what.diplomacy ?? [])
    entries.push({ turn, kind: "deal", summary: event.summary, detail: { type: event.type, ...(event.dealId ? { dealId: event.dealId } : {}) } });
  // What she remembered this turn. An episode from the negotiating table is
  // recorded as a deal — reading "cognition: Player accepted Ruby's offer" in an
  // audit record misnames the thing that happened.
  for (const episode of what.episodes ?? [])
    entries.push({
      turn,
      kind: episode.kind === "deal" || episode.kind === "betrayal" ? "deal" : "cognition",
      summary: episode.summary,
      detail: { kind: episode.kind },
    });
  return entries.length ? append(ledger, entries) : ledger;
};

// The running record, in the form Ruby is shown it on every call she makes.
//
// This file used to say nothing read the ledger to make a decision. That was a
// waste of the one part of her state that does not decay: cognition drifts,
// memory evicts at 24 episodes, a plan expires after three turns. The ledger
// keeps its order and its detail, so in a long match it is the only place the
// early game still exists — including her own moves, which memory never records.
//
// Bounded because it is sent on every call. The tail is the part that matters;
// the sequence numbers make a gap visible rather than silent.
const briefingLimit = 24;
export const ledgerBriefing = (ledger: Ledger | undefined, limit = briefingLimit) =>
  (ledger?.entries ?? [])
    .slice(-limit)
    .map((entry) => `#${entry.seq} turn ${entry.turn} · ${entry.kind} · ${entry.summary}`)
    .join("\n");

// The replay key. Two runs that produced the same battle produce the same digest;
// a divergence names the sequence number where they parted.
export const ledgerDigest = (ledger: Ledger) =>
  ledger.entries.map((entry) => `${entry.seq}:${entry.turn}:${entry.kind}:${entry.summary}`).join("\n");

export const firstDivergence = (left: Ledger, right: Ledger) => {
  const lines = ledgerDigest(left).split("\n"), other = ledgerDigest(right).split("\n");
  for (let index = 0; index < Math.max(lines.length, other.length); index++)
    if (lines[index] !== other[index]) return left.entries[index]?.seq ?? right.entries[index]?.seq ?? -1;
  return undefined;
};
