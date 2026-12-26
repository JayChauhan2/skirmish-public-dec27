/**
 * One match, one file. Opening board, each order, board after that order, result.
 * Projection only: never changes the fight. Headless replay reads this shape later.
 */

import { readBuildingPressure } from "./battle-pressure.js";
import type { MapPoint } from "./hex-board.js";
import type { StateFrame } from "./soverin/state-frame.js";
import { fieldAdvice, type FieldWarning } from "./soverin/field-events.js";
import { OPPONENT_PROFILES } from "./rival-profiles.js";
import { readSupplyEvents, type SupplyEvent } from "./soverin/supply-events.js";

export type MatchMonumentRow = {
  position?: MapPoint;
  name: string;
  displayName?: string;
  owner: "player" | "ruby" | "neutral";
  origin?: "player" | "ruby" | "neutral";
  kind?: string;
  troops: number;
  /**
   * Who stands here, by troop id. Optional: a board without it is read as all
   * pikemen. Never longer than `troops`.
   */
  roster?: string[];
  spawnTroopKind?: "pikeman" | "archer";
  /** Times this place was attacked this match. */
  attackCount?: number;
  /** Times it was attacked and still held. */
  heldCount?: number;
};

export type MatchOrderEvent = {
  seq: number;
  /** Milliseconds since the match opened. */
  atMs: number;
  actor: "player" | "ruby";
  /** Exact Field Chat line when the player typed the order. */
  typed?: string;
  from?: string;
  to?: string;
  amount?: number;
  /** Troop ids sent on this march, when the live map recorded them. */
  troops?: string[];
  reinforce?: boolean;
  captured?: boolean;
  defendersBefore?: number;
  forge?: boolean;
  rage?: boolean;
  bridge?: boolean;
  decisionReason?: string;
  potion?: string;
  /** Full board after this order ran. */
  board: MatchMonumentRow[];
};

export type MatchTurnFrame = {
  seq: number;
  /** Milliseconds since the match opened. */
  atMs: number;
  actor: "player" | "ruby";
  turn: number;
  frame: StateFrame;
};

type Incident = {
  event: FieldWarning;
  board: MatchMonumentRow[];
  result?: { turn:number; owner:"player"|"ruby"; before:number; after:number; delta:number; stalled:boolean; repaired:boolean };
};

function readIncident(entry:Incident):Incident[] {
  const e=entry?.event;
  if(!e || typeof e.kind!=="string" || !Object.hasOwn(fieldAdvice,e.kind) ||
    !Number.isInteger(e.turn) || e.turn<0 || e.turn>99 || typeof e.target!=="string" || !e.target.length) return [];
  const r=entry.result;
  const event:FieldWarning={
    kind:e.kind,turn:e.turn,target:e.target.slice(0,80),
    ...(typeof e.link==="string" && {link:e.link.slice(0,80)}),
    ...(typeof e.reason==="string" && {reason:e.reason.slice(0,100)}),
    ...(typeof e.sponsor==="string" && Object.hasOwn(OPPONENT_PROFILES,e.sponsor) && {sponsor:e.sponsor}),
    ...(typeof e.cause==="string" && Object.hasOwn(fieldAdvice,e.cause) && {cause:e.cause}),
    ...((e.guards===2 || e.guards===3) && {guards:e.guards}),
    ...((e.oath==="kept" || e.oath==="broken") && {oath:e.oath}),
    ...(typeof e.formation==="number" && Number.isInteger(e.formation) && e.formation>=0 && e.formation<65536 && {formation:e.formation}),
  };
  const result=r && r.turn===e.turn+1 && (r.owner==="player" || r.owner==="ruby") &&
    Number.isInteger(r.before) && r.before>=0 && r.before<=999 && Number.isInteger(r.delta) &&
    Math.abs(r.delta)<=2 && r.after===r.before+r.delta && r.after>=0
    ? {turn:r.turn,owner:r.owner,before:r.before,after:r.after,delta:r.delta,stalled:r.stalled===true,repaired:r.repaired===true} : undefined;
  return [{event,board:readMatchMonumentBoard(entry.board),result}];
}

export type MatchTrajectoryFile = {
  version: 1;
  matchId: string;
  opponent: string;
  startedAt: string;
  endedAt?: string;
  result?: "victory" | "defeat" | "draw" | "retreat" | "unknown";
  opening: MatchMonumentRow[];
  events: MatchOrderEvent[];
  frames?: MatchTurnFrame[];
  incidents?: Incident[];
  supplyEvents?: { event: SupplyEvent; board: MatchMonumentRow[] }[];
  closing?: MatchMonumentRow[];
};

export const MATCH_TRAJECTORY_VERSION = 1 as const;

const clampTroops = (raw: unknown) =>
  Math.max(0, Math.min(999, Math.floor(Number(raw) || 0)));

export const readMatchMonumentRow = (raw: unknown): MatchMonumentRow | undefined => {
  if (!raw || typeof raw !== "object") return undefined;
  const row = raw as Partial<MatchMonumentRow>;
  if (typeof row.name !== "string" || !row.name.trim()) return undefined;
  if (row.owner !== "player" && row.owner !== "ruby" && !(row.owner === "neutral" && row.kind === "node")) return undefined;
  const pressure = readBuildingPressure(row);
  const troops = clampTroops(row.troops);
  const roster = Array.isArray(row.roster)
    ? row.roster
        .flatMap((id) =>
          typeof id === "string" && id.trim() ? [id.trim().slice(0, 24)] : [],
        )
        .slice(0, troops)
    : [];
  return {
    ...(row.position && Number.isFinite(row.position.x) && Number.isFinite(row.position.z)
      ? { position: { x: row.position.x, z: row.position.z } }
      : {}),
    name: row.name.trim().slice(0, 96),
    ...(typeof row.displayName === "string" && row.displayName.trim()
      ? { displayName: row.displayName.trim().slice(0, 96) }
      : {}),
    owner: row.owner,
    ...(row.origin === "player" || row.origin === "ruby" || row.origin === "neutral"
      ? { origin: row.origin }
      : {}),
    ...(typeof row.kind === "string" && row.kind.trim()
      ? { kind: row.kind.trim().slice(0, 24) }
      : {}),
    troops,
    ...(roster.length > 0 ? { roster } : {}),
    ...(row.kind === "home" && (row.spawnTroopKind === "pikeman" || row.spawnTroopKind === "archer")
      ? { spawnTroopKind: row.spawnTroopKind }
      : {}),
    ...(pressure.attackCount > 0 ? { attackCount: pressure.attackCount } : {}),
    ...(pressure.heldCount > 0 ? { heldCount: pressure.heldCount } : {}),
  };
};

export const readMatchMonumentBoard = (raw: unknown): MatchMonumentRow[] => {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((row) => {
    const next = readMatchMonumentRow(row);
    return next ? [next] : [];
  });
};

export const openMatchTrajectory = (input: {
  matchId: string;
  opponent: string;
  opening: MatchMonumentRow[];
  startedAt?: number;
}): MatchTrajectoryFile => ({
  version: MATCH_TRAJECTORY_VERSION,
  matchId: input.matchId.slice(0, 64),
  opponent: input.opponent.slice(0, 64),
  startedAt: new Date(input.startedAt ?? Date.now()).toISOString(),
  opening: readMatchMonumentBoard(input.opening),
  events: [],
  frames: [],
});

const readFrame = (raw: unknown): StateFrame | undefined => {
  if (!raw || typeof raw !== "object") return undefined;
  return raw as StateFrame;
};

export const appendMatchFrame = (
  file: MatchTrajectoryFile,
  input: {
    atMs: number;
    actor: "player" | "ruby";
    turn: number;
    frame: StateFrame;
  },
): MatchTrajectoryFile => {
  const frames = file.frames ?? [];
  const turn = Math.max(1, Math.floor(Number(input.turn) || 1));
  const frame = readFrame(input.frame);
  if (!frame) return file;
  const event: MatchTurnFrame = {
    seq: frames.length + 1,
    atMs: Math.max(0, Math.floor(input.atMs)),
    actor: input.actor,
    turn,
    frame,
  };
  return {
    ...file,
    frames: [...frames, event].slice(-256),
  };
};

const readTroopIds = (raw: unknown, cap: number): string[] => {
  if (!Array.isArray(raw)) return [];
  return raw
    .flatMap((id) =>
      typeof id === "string" && id.trim() ? [id.trim().slice(0, 24)] : [],
    )
    .slice(0, Math.max(0, cap));
};

function orderContext(event: Partial<MatchOrderEvent>) {
  return {
    ...(Number.isFinite(event.defendersBefore) ? { defendersBefore: clampTroops(event.defendersBefore) } : {}),
    ...(event.forge === true ? { forge: true } : {}),
    ...(event.rage === true ? { rage: true } : {}),
    ...(event.bridge === true ? { bridge: true } : {}),
    ...(typeof event.decisionReason === "string" && event.decisionReason.trim()
      ? { decisionReason: event.decisionReason.trim().slice(0, 600) } : {}),
    ...(typeof event.potion === "string" && event.potion.trim()
      ? { potion: event.potion.trim().slice(0, 240) } : {}),
  };
}

export const appendMatchOrder = (
  file: MatchTrajectoryFile,
  input: Omit<MatchOrderEvent, "seq">,
): MatchTrajectoryFile => {
  const amount = Number.isFinite(Number(input.amount))
    ? clampTroops(input.amount)
    : undefined;
  const troops = readTroopIds(input.troops, amount ?? 999);
  const event: MatchOrderEvent = {
    seq: file.events.length + 1,
    atMs: Math.max(0, Math.floor(input.atMs)),
    actor: input.actor,
    ...(typeof input.typed === "string" && input.typed.trim()
      ? { typed: input.typed.trim().slice(0, 600) }
      : {}),
    ...(typeof input.from === "string" && input.from.trim()
      ? { from: input.from.trim().slice(0, 96) }
      : {}),
    ...(typeof input.to === "string" && input.to.trim()
      ? { to: input.to.trim().slice(0, 96) }
      : {}),
    ...(amount !== undefined ? { amount } : {}),
    ...(troops.length > 0 ? { troops } : {}),
    ...(input.reinforce ? { reinforce: true } : {}),
    ...orderContext(input),
    ...(input.captured ? { captured: true } : {}),
    board: readMatchMonumentBoard(input.board),
  };
  return {
    ...file,
    events: [...file.events, event],
  };
};

export const closeMatchTrajectory = (
  file: MatchTrajectoryFile,
  input: {
    result: NonNullable<MatchTrajectoryFile["result"]>;
    closing: MatchMonumentRow[];
    endedAt?: number;
  },
): MatchTrajectoryFile => ({
  ...file,
  endedAt: new Date(input.endedAt ?? Date.now()).toISOString(),
  result: input.result,
  closing: readMatchMonumentBoard(input.closing),
});

export const readMatchTrajectoryFile = (raw: unknown): MatchTrajectoryFile | undefined => {
  if (!raw || typeof raw !== "object") return undefined;
  const input = raw as Partial<MatchTrajectoryFile>;
  if (input.version !== 1) return undefined;
  if (typeof input.matchId !== "string" || !input.matchId.trim()) return undefined;
  if (typeof input.opponent !== "string" || !input.opponent.trim()) return undefined;
  if (typeof input.startedAt !== "string" || !input.startedAt.trim()) return undefined;
  const opening = readMatchMonumentBoard(input.opening);
  const events = Array.isArray(input.events)
    ? input.events.flatMap((row, index): MatchOrderEvent[] => {
        if (!row || typeof row !== "object") return [];
        const event = row as Partial<MatchOrderEvent>;
        if (event.actor !== "player" && event.actor !== "ruby") return [];
        return [
          {
            seq: Math.max(1, Math.floor(Number(event.seq) || index + 1)),
            atMs: Math.max(0, Math.floor(Number(event.atMs) || 0)),
            actor: event.actor,
            ...(typeof event.typed === "string" && event.typed.trim()
              ? { typed: event.typed.trim().slice(0, 600) }
              : {}),
            ...(typeof event.from === "string" && event.from.trim()
              ? { from: event.from.trim().slice(0, 96) }
              : {}),
            ...(typeof event.to === "string" && event.to.trim()
              ? { to: event.to.trim().slice(0, 96) }
              : {}),
            ...(Number.isFinite(Number(event.amount))
              ? { amount: clampTroops(event.amount) }
              : {}),
            ...(() => {
              const troops = readTroopIds(
                event.troops,
                Number.isFinite(Number(event.amount))
                  ? clampTroops(event.amount)
                  : 999,
              );
              return troops.length > 0 ? { troops } : {};
            })(),
            ...(event.reinforce ? { reinforce: true } : {}),
            ...orderContext(event),
            ...(event.captured ? { captured: true } : {}),
            board: readMatchMonumentBoard(event.board),
          },
        ];
      })
    : [];
  const frames = Array.isArray((input as any).frames)
    ? (input as any).frames
        .flatMap((row: any, index: number): MatchTurnFrame[] => {
          if (!row || typeof row !== "object") return [];
          if (row.actor !== "player" && row.actor !== "ruby") return [];
          const frame = readFrame(row.frame);
          if (!frame) return [];
          return [
            {
              seq: Math.max(1, Math.floor(Number(row.seq) || index + 1)),
              atMs: Math.max(0, Math.floor(Number(row.atMs) || 0)),
              actor: row.actor,
              turn: Math.max(1, Math.floor(Number(row.turn) || 1)),
              frame,
            },
          ];
        })
        .slice(-256)
    : undefined;
  return {
    version: 1,
    matchId: input.matchId.trim().slice(0, 64),
    opponent: input.opponent.trim().slice(0, 64),
    startedAt: input.startedAt.trim(),
    ...(typeof input.endedAt === "string" && input.endedAt.trim()
      ? { endedAt: input.endedAt.trim() }
      : {}),
    ...(input.result === "victory" ||
    input.result === "defeat" ||
    input.result === "draw" ||
    input.result === "retreat" ||
    input.result === "unknown"
      ? { result: input.result }
      : {}),
    opening,
    events,
    ...(frames ? { frames } : {}),
    ...(Array.isArray(input.incidents) ? {incidents:input.incidents.slice(0,32).flatMap(readIncident)} : {}),
    ...(Array.isArray(input.supplyEvents) ? { supplyEvents: input.supplyEvents.slice(0, 8).flatMap(entry => {
      if (!entry || typeof entry !== "object") return [];
      const event = readSupplyEvents([entry.event])[0];
      return event ? [{ event, board: readMatchMonumentBoard(entry.board) }] : [];
    }) } : {}),
    ...(input.closing ? { closing: readMatchMonumentBoard(input.closing) } : {}),
  };
};

export const matchTrajectoryFileName = (file: MatchTrajectoryFile) => {
  const stamp = (file.endedAt ?? file.startedAt).replace(/[:.]/g, "-");
  const safeId = file.matchId.replace(/[^a-zA-Z0-9_-]+/g, "").slice(0, 24) || "match";
  return `skirmish-match-${safeId}-${stamp}.json`;
};
