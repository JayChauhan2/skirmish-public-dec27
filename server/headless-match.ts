import { marchingTroops } from "./troop-rules.js";
/**
 * Run a match from a trajectory file with no browser and no Three.js.
 * Same opening board + same orders must produce the same boards and result.
 */

import { canPlayerMove, canRubyMove } from "./battle-rules.js";
import { knownTroopId, marchBonuses, resolveMarch } from "./battle-army.js";
import { controlsEveryMonument, marchCapacity } from "./battle-combat.js";
import { recordBuildingAttack } from "./battle-pressure.js";
import { captureDisplayName } from "./place-names.js";
import { readFileSync } from "node:fs";
import {
  readMatchMonumentBoard,
  readMatchTrajectoryFile,
  type MatchMonumentRow,
  type MatchOrderEvent,
  type MatchTrajectoryFile,
} from "./match-trajectory.js";

export type HeadlessMarch = Pick<MatchOrderEvent, "forge" | "rage" | "bridge"> & {
  actor: "player" | "ruby";
  from: string;
  to: string;
  amount: number;
  /**
   * Troop ids to send, in march order. Optional: without it the march takes
   * whoever stands first at the source. A type the source does not hold is
   * filled by the next troop standing there.
   */
  troops?: string[];
};

export type HeadlessMarchResult = {
  ok: boolean;
  reason?: string;
  board: MatchMonumentRow[];
  captured: boolean;
  finish?: "victory" | "defeat";
};

export type HeadlessReplayStep = {
  seq: number;
  ok: boolean;
  reason?: string;
  board: MatchMonumentRow[];
  captured: boolean;
  /** True when this step's board matches the recorded event board. */
  matchedRecorded?: boolean;
};

export type HeadlessReplayResult = {
  ok: boolean;
  steps: HeadlessReplayStep[];
  closing: MatchMonumentRow[];
  result: "victory" | "defeat" | "ongoing";
  /** True when every recorded board matched and the final result agrees. */
  matchedFile: boolean;
};

const cloneBoard = (board: MatchMonumentRow[]): MatchMonumentRow[] =>
  board.map((row) => ({ ...row }));

const findNamed = (board: MatchMonumentRow[], name: string) =>
  board.findIndex((row) => row.name === name);

const kindOf = (row: MatchMonumentRow) =>
  row.kind === "castle" ? "castle" : "node";

const asMover = (row: MatchMonumentRow & { id?: string }) => ({
  troops: row.troops, roster: row.roster,
  position: row.position,
  id: row.id ?? row.name,
  name: row.name,
  owner: row.owner as "player" | "ruby" | "neutral",
  kind: (row.position && row.kind === "home" ? "home" : kindOf(row)) as "castle" | "node" | "home",
  originOwner: (row.origin ??
    (row.owner === "neutral" ? "neutral" : row.owner)) as
    | "player"
    | "ruby"
    | "neutral",
});

const DEFAULT_TROOP = "pikeman";

/**
 * Who stands on a row, one troop id per body. A row with no roster, a short
 * one, or an id the game does not know is filled with pikemen, so a board that
 * never recorded troop types still fights the plain one-for-one trade.
 */
const rosterOf = (row: MatchMonumentRow): string[] => {
  const count = Math.max(0, Math.floor(row.troops));
  const roster = (row.roster ?? [])
    .slice(0, count)
    .map((id) => (knownTroopId(id) ? id : DEFAULT_TROOP));
  while (roster.length < count) roster.push(DEFAULT_TROOP);
  return roster;
};

/** Take `send` bodies off a station: the asked types first, else the front. */
const pickMarching = (
  stationed: readonly string[],
  send: number,
  asked?: readonly string[],
) => {
  const staying = [...stationed];
  const marching: string[] = [];
  for (let i = 0; i < send && staying.length > 0; i++) {
    const at = asked?.[i] ? staying.indexOf(asked[i]) : -1;
    marching.push(...staying.splice(Math.max(0, at), 1));
  }
  return { marching, staying };
};

/** Write a roster only on boards that carry them. An empty one is left off. */
const withRoster = (
  row: MatchMonumentRow,
  roster: readonly string[],
  tracked: boolean,
): MatchMonumentRow => {
  const { roster: _prior, ...rest } = row;
  return tracked && roster.length > 0 ? { ...rest, roster: [...roster] } : rest;
};

const reletterCapture = (
  board: MatchMonumentRow[],
  index: number,
  owner: "player" | "ruby",
) => {
  const row = board[index];
  const kind = kindOf(row);
  if (kind === "castle") return;
  const used = board
    .filter(
      (other, otherIndex) =>
        otherIndex !== index &&
        other.owner === owner &&
        kindOf(other) !== "castle",
    )
    .map((other) => other.displayName ?? "");
  const letter = captureDisplayName(kind, owner, used);
  board[index] = {
    ...row,
    displayName: letter,
    owner,
  };
};

/** Apply one march on a plain board. No graphics, no DOM. */
export const applyHeadlessMarch = (
  boardIn: MatchMonumentRow[],
  march: HeadlessMarch,
  options?: { rubyName?: string },
): HeadlessMarchResult => {
  const board = cloneBoard(boardIn);
  const fromIndex = findNamed(board, march.from);
  const toIndex = findNamed(board, march.to);
  if (fromIndex < 0 || toIndex < 0) {
    return {
      ok: false,
      reason: "unknown monument",
      board,
      captured: false,
    };
  }
  if (fromIndex === toIndex) {
    return { ok: false, reason: "same monument", board, captured: false };
  }
  const source = board[fromIndex];
  const destination = board[toIndex];
  if (source.owner !== march.actor) {
    return { ok: false, reason: "actor does not hold source", board, captured: false };
  }
  const reinforce = destination.owner === march.actor;
  if (march.actor === "player") {
    if (!canPlayerMove(asMover(source), asMover(destination))) {
      return { ok: false, reason: "illegal player march", board, captured: false };
    }
  } else if (!canRubyMove(asMover(source), asMover(destination))) {
    return { ok: false, reason: "illegal ruby march", board, captured: false };
  }
  const want = Math.max(0, Math.floor(march.amount));
  if (want < 1 || source.troops < 1) {
    return { ok: false, reason: "no troops", board, captured: false };
  }
  const capacity = marchCapacity(
    want,
    kindOf(destination),
    destination.troops,
    reinforce,
  );
  if(march.troops?.some(id=>id!=="pikeman"))return {ok:false,reason:"Only pikemen can march",board,captured:false};
  const send = Math.min(capacity, marchingTroops(source), want);
  if (send < 1) {
    return { ok: false, reason: "capacity blocked", board, captured: false };
  }
  // Rosters are written back only when the board carries them. Without one
  // every body is a pikeman and the fight below is the plain trade.
  const tracked = Boolean(source.roster?.length || destination.roster?.length);
  const { marching, staying } = pickMarching(
    rosterOf(source),
    send,
    Array(send).fill("pikeman"),
  );
  const defenders = rosterOf(destination);
  // A reinforce merges the counts. An attack is fought troop by troop, the
  // same way the live map fights it: a lost march does not come home, and
  // scouts alone clear a garrison without taking the ground.
  const fight = reinforce ? undefined : resolveMarch(marching, defenders,
    marchBonuses(marching, !!march.forge, !!march.rage).vanguard,
    { defenderBonus: march.bridge ? 1 : 0 });
  const taken = fight ? fight.captured : false;
  const garrison = fight ? fight.roster : [...defenders, ...marching];
  board[fromIndex] = withRoster(
    { ...source, troops: Math.max(0, source.troops - send) },
    staying,
    tracked,
  );
  // Attacks remember pressure on the target. Reinforces do not.
  const afterTroops = withRoster(
    {
      ...destination,
      troops: garrison.length,
      owner: taken ? march.actor : destination.owner,
    },
    garrison,
    tracked,
  );
  board[toIndex] = reinforce
    ? afterTroops
    : recordBuildingAttack(afterTroops, taken);
  if (taken) {
    reletterCapture(board, toIndex, march.actor);
  }
  const owners = board.map((row) => row.owner);
  const finish = controlsEveryMonument(owners, march.actor)
    ? march.actor === "player"
      ? ("victory" as const)
      : ("defeat" as const)
    : undefined;
  return { ok: true, board, captured: taken, finish };
};

const boardFingerprint = (board: MatchMonumentRow[]) =>
  [...board]
    .map(
      (row) =>
        `${row.name}:${row.owner}:${row.troops}:${row.displayName ?? ""}`,
    )
    .sort()
    .join("|");

const boardsMatch = (left: MatchMonumentRow[], right: MatchMonumentRow[]) =>
  boardFingerprint(left) === boardFingerprint(right);

const marchFromEvent = (
  event: MatchOrderEvent,
): HeadlessMarch | undefined => {
  if (
    typeof event.from !== "string" ||
    !event.from.trim() ||
    typeof event.to !== "string" ||
    !event.to.trim()
  ) {
    return undefined;
  }
  const amount = Math.floor(Number(event.amount) || 0);
  if (amount < 1) return undefined;
  return {
    actor: event.actor,
    forge: event.forge,
    rage: event.rage,
    bridge: event.bridge,
    from: event.from.trim(),
    to: event.to.trim(),
    amount,
    ...(Array.isArray(event.troops) && event.troops.length > 0
      ? { troops: event.troops.slice(0, amount) }
      : {}),
  };
};

/** Replay a saved match file through the rules engine only. */
export const replayMatchTrajectory = (
  file: MatchTrajectoryFile,
  options?: { rubyName?: string },
): HeadlessReplayResult => {
  let board = cloneBoard(file.opening);
  const steps: HeadlessReplayStep[] = [];
  let finish: "victory" | "defeat" | undefined;
  for (const event of file.events) {
    const march = marchFromEvent(event);
    if (!march) {
      steps.push({
        seq: event.seq,
        ok: false,
        reason: "event missing from/to/amount",
        board: cloneBoard(board),
        captured: false,
        matchedRecorded: false,
      });
      continue;
    }
    const applied = applyHeadlessMarch(board, march, options);
    board = applied.board;
    if (applied.finish) finish = applied.finish;
    const recorded = readMatchMonumentBoard(event.board);
    steps.push({
      seq: event.seq,
      ok: applied.ok,
      reason: applied.reason,
      board: cloneBoard(board),
      captured: applied.captured,
      matchedRecorded:
        recorded.length > 0 ? boardsMatch(board, recorded) : undefined,
    });
    if (finish) break;
  }
  const result =
    finish ??
    (controlsEveryMonument(
      board.map((row) => row.owner),
      "player",
    )
      ? "victory"
      : controlsEveryMonument(
            board.map((row) => row.owner),
            "ruby",
          )
        ? "defeat"
        : "ongoing");
  const recordedClosing = file.closing
    ? readMatchMonumentBoard(file.closing)
    : [];
  const closingMatched =
    recordedClosing.length > 0 ? boardsMatch(board, recordedClosing) : true;
  const stepsMatched = steps.every(
    (step) => step.ok && step.matchedRecorded !== false,
  );
  const resultMatched =
    !file.result ||
    file.result === "unknown" ||
    file.result === "retreat" ||
    file.result === result;
  return {
    ok: steps.every((step) => step.ok),
    steps,
    closing: board,
    result,
    matchedFile: stepsMatched && closingMatched && resultMatched,
  };
};

/** Parse unknown JSON and replay. */
export const replayMatchJson = (
  raw: unknown,
  options?: { rubyName?: string },
): HeadlessReplayResult | undefined => {
  const file = readMatchTrajectoryFile(raw);
  if (!file) return undefined;
  return replayMatchTrajectory(file, options);
};

/** Load a downloaded match JSON from disk. Returns undefined when the file is bad. */
export const loadMatchTrajectoryFromPath = (
  filePath: string,
): MatchTrajectoryFile | undefined => {
  try {
    const raw = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
    return readMatchTrajectoryFile(raw);
  } catch {
    return undefined;
  }
};

/** Load a downloaded match file from disk and replay it through the rules. */
export const replayMatchFile = (
  filePath: string,
  options?: { rubyName?: string },
): HeadlessReplayResult | undefined => {
  const file = loadMatchTrajectoryFromPath(filePath);
  if (!file) return undefined;
  return replayMatchTrajectory(file, options);
};

/** Same start + same orders twice must fingerprint the same. */
export const headlessReplayIsDeterministic = (file: MatchTrajectoryFile) => {
  const first = replayMatchTrajectory(file);
  const second = replayMatchTrajectory(file);
  return (
    boardFingerprint(first.closing) === boardFingerprint(second.closing) &&
    first.result === second.result &&
    first.ok === second.ok
  );
};
