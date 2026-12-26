import { describe, expect, it } from "vitest";
import { buildStateFrame } from "../server/soverin/state-frame";

describe("state frame (I1)", () => {
  it("counts both bridge heads while keeping a single role flag", () => {
    const frame = buildStateFrame({
      battle: {mode:"turn", monuments:["P-A", "R-X"].map(name => ({name, owner:"ruby", kind:"outpost", troops:1}))},
      strongholdRoles: {"P-A":"bridge_head", "R-X":"bridge_head"},
    });
    expect(frame).toMatchObject({rubyStrongholds:2, rubyHolds:{bridge_head:1}, rubyScore:4});
  });

  it("scores monuments + stronghold bonus deterministically", () => {
    const battle: import("../server/sovereign-engine").BattleState = {
      playerTurnsLeft: 18,
      monuments: [
        { name: "player:castle:0", owner: "player", troops: 3, kind: "castle" },
        { name: "ruby:castle:1", owner: "ruby", troops: 3, kind: "castle" },
        { name: "player:outpost:2", owner: "player", troops: 2, kind: "outpost" },
        { name: "ruby:outpost:3", owner: "ruby", troops: 2, kind: "outpost" },
        { name: "player:home:4", owner: "player", troops: 1, kind: "home" },
      ],
    };

    const strongholdRoles = {
      "player:outpost:2": "shrine",
      "ruby:outpost:3": "watchtower",
    } as const;

    const frame = buildStateFrame({
      battle,
      diplomacy: { turn: 7, deals: [], history: [], memory: {} as any } as any,
      strongholdRoles: strongholdRoles as any,
      previous: [
        {
          turn: 6,
          turnsLeft: 19,
          suddenDeath: false,
          playerScore: 2,
          rubyScore: 3,
          lead: -1,
          leadMomentum1: 0,
          leadMomentum3: 0,
          turnsSinceCapture: 1,
          turnsSinceLeadChange: 0,
          playerTroops: 0,
          rubyTroops: 0,
          troopRatio: 1,
          playerStrongholds: 0,
          rubyStrongholds: 0,
          playerHolds: {},
          rubyHolds: {},
          playerCastleThreatDist: 99,
          rubyCastleThreatDist: 99,
          frontContacts: 0,
        },
      ],
    });

    // Player holds 3 sites + 2 castle points + shrine bonus on outpost.
    expect(frame.playerScore).toBe(6);
    // Ruby holds 2 sites + 2 castle points + watchtower bonus.
    expect(frame.rubyScore).toBe(5);
    expect(frame.lead).toBe(1);
    expect(frame.playerHolds.shrine).toBe(1);
    expect(frame.rubyHolds.watchtower).toBe(1);
  });

  it("derives turns-since-capture from owner-change events", () => {
    const battle: import("../server/sovereign-engine").BattleState = {
      playerTurnsLeft: 12,
      monuments: [
        { name: "player:castle:0", owner: "player", troops: 2, kind: "castle" },
        { name: "ruby:outpost:1", owner: "ruby", troops: 4, kind: "outpost" },
      ],
      recentEvents: [
        {
          revision: 1,
          turn: 6,
          kind: "owner",
          site: "player:outpost:9",
          before: "player",
          after: "ruby",
        },
      ],
    };
    const frame = buildStateFrame({
      battle,
      diplomacy: { turn: 9, deals: [], history: [], memory: {} as any } as any,
    });
    expect(frame.turnsSinceCapture).toBe(3);
  });
});

