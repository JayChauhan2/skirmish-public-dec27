import { describe, expect, it } from "vitest";
import {
  appendMatchFrame,
  appendMatchOrder,
  closeMatchTrajectory,
  matchTrajectoryFileName,
  openMatchTrajectory,
  readMatchTrajectoryFile,
  readMatchMonumentBoard,
} from "../server/match-trajectory";

const board = [
  { name: "P-A", displayName: "A", owner: "player" as const, kind: "home", troops: 3 },
  { name: "R-A", displayName: "A", owner: "ruby" as const, kind: "home", troops: 2 },
];

describe("match trajectory file", () => {
  it("keeps neutral nodes and their origins through conquest while rejecting neutral castles", () => {
    const node = {name:"N-A", kind:"node", owner:"neutral", origin:"neutral", troops:1};
    const taken = {...node, owner:"player"};
    expect(readMatchMonumentBoard([node, {...node,kind:"castle"}])).toEqual([node]);
    expect(readMatchMonumentBoard([taken])).toEqual([taken]);
  });
  it("preserves a draw when the completed record is read back", () => {
    const opened = openMatchTrajectory({matchId:"draw-test",opponent:"Empress Ruby",opening:board});
    const closed = closeMatchTrajectory(opened,{result:"draw",closing:board});
    expect(readMatchTrajectoryFile(closed)?.result).toBe("draw");
  });
  it("keeps the evidence behind a rival recapture, including zero defenders after Fire", () => {
    const match = openMatchTrajectory({matchId:"retake", opponent:"Queen Marigold", opening:board});
    const order = {actor:"ruby" as const, atMs:1200, from:"R-O", to:"R-M", amount:2,
      defendersBefore:0, forge:true, potion:"Fire at M", decisionReason:"I need my watchtower back.", captured:true, board};
    const replay = readMatchTrajectoryFile(JSON.parse(JSON.stringify(appendMatchOrder(match, order))));
    expect(replay?.events[0]).toMatchObject(order);
  });

  it("keeps opening board, typed order, board after, and result in one record", () => {
    const opened = openMatchTrajectory({
      matchId: "abc-123",
      opponent: "Empress Ruby",
      opening: board,
      startedAt: 1_700_000_000_000,
    });
    const afterOrder = appendMatchOrder(opened, {
      atMs: 4_000,
      actor: "player",
      typed: "send 1 from my A to her A",
      from: "P-A",
      to: "R-A",
      amount: 1,
      captured: false,
      board: [
        { ...board[0], troops: 2 },
        { ...board[1], troops: 1 },
      ],
    });
    const closed = closeMatchTrajectory(afterOrder, {
      result: "victory",
      closing: [
        { ...board[0], troops: 2 },
        { ...board[1], owner: "player", troops: 1 },
      ],
      endedAt: 1_700_000_120_000,
    });
    const roundTrip = readMatchTrajectoryFile(JSON.parse(JSON.stringify(closed)));
    expect(roundTrip).toMatchObject({
      version: 1,
      matchId: "abc-123",
      opponent: "Empress Ruby",
      result: "victory",
      events: [
        {
          seq: 1,
          actor: "player",
          typed: "send 1 from my A to her A",
          from: "P-A",
          to: "R-A",
          amount: 1,
        },
      ],
    });
    expect(roundTrip?.opening).toHaveLength(2);
    expect(roundTrip?.events[0]?.board[0]?.troops).toBe(2);
    expect(roundTrip?.closing?.[1]).toMatchObject({ owner: "player", troops: 1 });
    expect(matchTrajectoryFileName(closed)).toMatch(/^skirmish-match-abc-123-/);
  });

  it("round-trips optional state frames", () => {
    const opened = openMatchTrajectory({
      matchId: "frames-test",
      opponent: "Empress Ruby",
      opening: board,
      startedAt: 1_700_000_000_000,
    });
    const withFrame = appendMatchFrame(opened, {
      atMs: 1234,
      actor: "ruby",
      turn: 3,
      frame: {
        turn: 3,
        turnsLeft: 22,
        suddenDeath: false,
        playerScore: 2,
        rubyScore: 2,
        lead: 0,
        leadMomentum1: 0,
        leadMomentum3: 0,
        turnsSinceCapture: 0,
        turnsSinceLeadChange: 0,
        playerTroops: 4,
        rubyTroops: 4,
        troopRatio: 1,
        playerStrongholds: 0,
        rubyStrongholds: 0,
        playerHolds: {},
        rubyHolds: {},
        playerCastleThreatDist: 99,
        rubyCastleThreatDist: 99,
        frontContacts: 0,
        termsOnTable: 0,
        ceasefireTurnsLeft: 0,
        activeDeals: 0,
      },
    });
    const roundTrip = readMatchTrajectoryFile(JSON.parse(JSON.stringify(withFrame)));
    expect(roundTrip?.frames?.[0]).toMatchObject({
      seq: 1,
      actor: "ruby",
      turn: 3,
      frame: { turn: 3, playerScore: 2, rubyScore: 2 },
    });
  });

  it("rejects a file that is not version 1", () => {
    expect(readMatchTrajectoryFile({ version: 2, matchId: "x", opponent: "Ruby", startedAt: "now", opening: [], events: [] })).toBeUndefined();
  });
});

it("preserves pending and resolved encounters and rejects malformed incidents",()=>{
  const opened=openMatchTrajectory({matchId:"war",opponent:"Empress Ruby",opening:board});
  const event={turn:5,target:"P-A",kind:"Raiders",formation:207,sponsor:"Duke Bramble"};
  const result={turn:6,owner:"player",before:3,after:2,delta:-1,stalled:false,repaired:false};
  const incidents=[{event,board,result},{event:{...event,turn:10},board}];
  const file=readMatchTrajectoryFile({...opened,incidents:[...incidents,null,{event:{...event,kind:"bogus"}}]});
  expect(file?.incidents).toEqual(incidents);
});
