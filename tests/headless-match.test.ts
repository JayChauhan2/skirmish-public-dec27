import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  applyHeadlessMarch,
  headlessReplayIsDeterministic,
  replayMatchFile,
  replayMatchTrajectory,
} from "../server/headless-match";
import {
  appendMatchOrder,
  closeMatchTrajectory,
  openMatchTrajectory,
  type MatchMonumentRow,
} from "../server/match-trajectory";

const opening = (): MatchMonumentRow[] => [
  {
    name: "P-A",
    displayName: "A",
    owner: "player",
    origin: "player",
    kind: "outpost",
    troops: 5,
  },
  {
    name: "P-B",
    displayName: "B",
    owner: "player",
    origin: "player",
    kind: "home",
    troops: 3,
  },
  {
    name: "R-A",
    displayName: "A",
    owner: "ruby",
    origin: "ruby",
    kind: "outpost",
    troops: 2,
  },
  {
    name: "R-Castle",
    displayName: "Palace",
    owner: "ruby",
    origin: "ruby",
    kind: "castle",
    troops: 4,
  },
  {
    name: "P-Castle",
    displayName: "Castle",
    owner: "player",
    origin: "player",
    kind: "castle",
    troops: 6,
  },
];

describe("applyHeadlessMarch", () => {
  it("replays a Forge counterattack and a bridge defense with the recorded bonuses", () => {
    const board = opening();
    board[0].troops = 1;
    const match = openMatchTrajectory({matchId:"M", opponent:"Queen Marigold", opening:board});
    const attempt = (bridge:boolean) => replayMatchTrajectory(appendMatchOrder(match, {
      actor:"ruby", atMs:1200, from:"R-A", to:"P-A", amount:2, forge:true, bridge, board:[],
    })).closing[0];
    expect(attempt(false)).toMatchObject({owner:"ruby", troops:2});
    expect(attempt(true)).toMatchObject({owner:"ruby", troops:1});
  });

  it("captures an outpost and assigns a fresh letter on the taker's side", () => {
    const result = applyHeadlessMarch(opening(), {
      actor: "player",
      from: "P-A",
      to: "R-A",
      amount: 3,
    });
    expect(result.ok).toBe(true);
    expect(result.captured).toBe(true);
    const taken = result.board.find((row) => row.name === "R-A");
    expect(taken?.owner).toBe("player");
    expect(taken?.troops).toBe(1);
    // Player already shows A and B, so the capture must not reuse A.
    expect(taken?.displayName).toBe("C");
    expect(taken?.attackCount).toBe(1);
    expect(taken?.heldCount ?? 0).toBe(0);
    expect(result.board.find((row) => row.name === "P-A")?.troops).toBe(2);
  });

  it("reinforces a friendly outpost without flipping ownership", () => {
    const result = applyHeadlessMarch(opening(), {
      actor: "player",
      from: "P-Castle",
      to: "P-A",
      amount: 2,
    });
    expect(result.ok).toBe(true);
    expect(result.captured).toBe(false);
    expect(result.board.find((row) => row.name === "P-A")).toMatchObject({
      owner: "player",
      troops: 7,
    });
    expect(result.board.find((row) => row.name === "P-A")?.attackCount).toBeUndefined();
  });

  it("counts a held defense when the attack fails to capture", () => {
    const result = applyHeadlessMarch(opening(), {
      actor: "player",
      from: "P-A",
      to: "R-Castle",
      amount: 1,
    });
    expect(result.ok).toBe(true);
    expect(result.captured).toBe(false);
    expect(result.board.find((row) => row.name === "R-Castle")).toMatchObject({
      attackCount: 1,
      heldCount: 1,
    });
  });

  it("rejects archer marches even when requested explicitly", () => {
    const board: MatchMonumentRow[] = [
      {
        name: "P-A",
        displayName: "A",
        owner: "player",
        origin: "player",
        kind: "outpost",
        troops: 3,
        roster: ["archer", "archer", "archer"],
      },
      {
        name: "R-A",
        displayName: "A",
        owner: "ruby",
        origin: "ruby",
        kind: "outpost",
        troops: 3,
        roster: ["pikeman", "pikeman", "pikeman"],
      },
    ];
    const result = applyHeadlessMarch(board, {
      actor: "player",
      from: "P-A",
      to: "R-A",
      amount: 3,
      troops: ["archer", "archer", "archer"],
    });
    expect(result.ok).toBe(false);
    expect(result.board).toEqual(board);
  });
});

describe("replayMatchTrajectory", () => {
  it("replays the same start and orders to the same board twice", () => {
    const first = applyHeadlessMarch(opening(), {
      actor: "player",
      from: "P-A",
      to: "R-A",
      amount: 3,
    });
    expect(first.ok).toBe(true);
    let file = openMatchTrajectory({
      matchId: "headless-1",
      opponent: "Empress Ruby",
      opening: opening(),
      startedAt: 1,
    });
    file = appendMatchOrder(file, {
      atMs: 1000,
      actor: "player",
      typed: "send 3 from my A to her A",
      from: "P-A",
      to: "R-A",
      amount: 3,
      captured: true,
      board: first.board,
    });
    file = closeMatchTrajectory(file, {
      result: "unknown",
      closing: first.board,
      endedAt: 2,
    });

    const replay = replayMatchTrajectory(file);
    expect(replay.ok).toBe(true);
    expect(replay.matchedFile).toBe(true);
    expect(replay.closing.find((row) => row.name === "R-A")?.displayName).toBe(
      "C",
    );
    expect(headlessReplayIsDeterministic(file)).toBe(true);
  });

  it("needs no browser and no Three.js module", async () => {
    // Guard: this file must stay importable from node/vitest alone.
    const loaded = await import("../server/headless-match");
    expect(typeof loaded.replayMatchTrajectory).toBe("function");
    expect(typeof loaded.applyHeadlessMarch).toBe("function");
  });

  it("loads a downloaded match JSON from disk and replays it", () => {
    const first = applyHeadlessMarch(opening(), {
      actor: "player",
      from: "P-A",
      to: "R-A",
      amount: 3,
    });
    let file = openMatchTrajectory({
      matchId: "disk-1",
      opponent: "Empress Ruby",
      opening: opening(),
      startedAt: 1,
    });
    file = appendMatchOrder(file, {
      atMs: 1000,
      actor: "player",
      from: "P-A",
      to: "R-A",
      amount: 3,
      captured: true,
      board: first.board,
    });
    file = closeMatchTrajectory(file, {
      result: "unknown",
      closing: first.board,
      endedAt: 2,
    });

    const folder = mkdtempSync(join(tmpdir(), "skirmish-replay-"));
    const path = join(folder, "match.json");
    writeFileSync(path, JSON.stringify(file), "utf8");

    const replay = replayMatchFile(path);
    expect(replay?.ok).toBe(true);
    expect(replay?.matchedFile).toBe(true);
    expect(replay?.closing.find((row) => row.name === "R-A")?.owner).toBe(
      "player",
    );
  });
});
