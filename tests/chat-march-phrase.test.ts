import { describe, expect, it } from "vitest";
import {
  explainChatMarchFailure,
  parseChatMarch,
} from "../server/chat-march";
import {
  letterMonumentId,
  nameBattlePlaces,
  placeAliases,
  type PlaceSite,
} from "../server/place-names";
import { runQueenTurn } from "../server/queen-turn";
import { hexCenter } from "../server/hex-board";
import type { BattleState } from "../server/sovereign-engine";

const player = (localX: number, localZ: number, scale: number) => ({
  x: -localZ * scale,
  z: 1 + localX * scale,
});

const board = (): BattleState => {
  const homes = [
    [-11, -10], [-5, -13], [1, -14], [7, -13], [-12, -19], [9, -19],
  ] as const;
  const outposts = [
    [-12, 11], [-6, 14], [0, 16], [6, 14], [12, 11], [0, 9],
  ] as const;
  const sites: PlaceSite[] = [
    { key: "pc", kind: "castle", origin: "player", x: 0, z: 1 },
  ];
  homes.forEach(([x, z], index) => {
    sites.push({
      key: `ph${index}`,
      kind: "home",
      origin: "player",
      ...player(x, z, 1.18),
    });
  });
  outposts.forEach(([x, z], index) => {
    sites.push({
      key: `po${index}`,
      kind: "outpost",
      origin: "player",
      ...player(x, z, 1.32),
    });
  });
  const names = nameBattlePlaces(sites, "Ruby");
  return {
    monuments: sites.map((site) => {
      const display = names.get(site.key)!;
      return {
        name: letterMonumentId("player", display),
        id: letterMonumentId("player", display),
        displayName: display,
        aliases: placeAliases(display, "player", "Ruby"),
        owner: "player" as const,
        troops: 8,
        kind: site.kind,
        origin: "player" as const,
      };
    }),
  };
};

describe("natural march phrasing", () => {
  it("reads move N of my troops from D to G", () => {
    const state = board();
    const byLetter = Object.fromEntries(
      state.monuments!.map((monument) => [monument.displayName, monument]),
    );
    expect(parseChatMarch("move 6 of my troops from D to G.", state)).toEqual({
      from: byLetter.D.name,
      to: byLetter.G.name,
      amount: 6,
    });
  });

  it("explains illegal home-to-home instead of shrugging", () => {
    const state = board();
    const homes = state.monuments!.filter((monument) => monument.kind === "home");
    const phrase = `send 2 from ${homes[0].displayName} to ${homes[1].displayName}`;
    expect(parseChatMarch(phrase, state)).toBeUndefined();
    expect(explainChatMarchFailure(phrase, state)).toMatch(/pick a site next to your home/i);
  });
});

it.each(["don't move 2", "can I move 2", "move 2?", "move 0", "move -1", "move 1.5", "move 99", "move all", "move 2 or 3", "move 1 if safe"])("never spends a turn for %s", prefix => {
  const line = prefix + " from D to G";
  expect(parseChatMarch(line, board())).toBeUndefined();
  expect(explainChatMarchFailure(line, board())).toMatch(/no troops moved/i);
});

it("distinguishes empty, frozen and unreachable sites", () => {
  const state = board();
  const source = state.monuments!.find(site => site.displayName === "D")!;
  const line = "send 2 from D to G";
  source.frozenMs = 200;
  expect(parseChatMarch(line, state)).toBeUndefined();
  expect(explainChatMarchFailure(line, state)).toContain("frozen");
  source.troops = 0;
  expect(explainChatMarchFailure(line, state)).toContain("no troops to send");
});

it("offers only open routes until the bridge reopens", async () => {
  const state = {
    mode: "chat",
    message: "move 3 from B to M",
    bridgeClosures: [{ closedUntilTurn: -1 }, { closedUntilTurn: 6, by: "ruby" }],
    monuments: [
      { name: "P-B", displayName: "B", owner: "player", kind: "outpost", troops: 6, position: hexCenter({q:-5,r:3}) },
      { name: "P-A", displayName: "A", owner: "player", kind: "outpost", troops: 0, position: hexCenter({q:-6,r:5}) },
      { name: "R-M", displayName: "M", owner: "ruby", kind: "outpost", troops: 0, position: hexCenter({q:-10,r:5}) },
    ],
  };
  const order = (turn: number) => runQueenTurn({ ...state, diplomacy: { turn } });
  const closed = await order(5);
  expect(closed.body).not.toHaveProperty("playerMove");
  expect(closed.body).toMatchObject({ reply: expect.stringMatching(/closed.*reach A\./) });
  expect((await order(6)).body).toMatchObject({ playerMove: { from: "P-B", to: "R-M", amount: 3 }, endsTurn: true });
});

it("does not silently shrink a reinforcement to fit", () => {
  const state = board();
  state.monuments!.find(site => site.displayName === "G")!.troopCap = 9;
  const line = "move 2 from D to G";
  expect(parseChatMarch(line, state)).toBeUndefined();
  expect(explainChatMarchFailure(line, state)).toContain("room for 1 more");
});

it("offers a verified alternative without moving troops or emptying a site", async () => {
  const state = board();
  const site = (name:string) => state.monuments!.find(m => m.displayName === name)!;
  site("D").frozenMs = 15000;
  site("Castle").troops = 12;
  const message = "move 6 from D to G";
  const { body } = await runQueenTurn({ ...state, mode:"chat", message });
  expect(body).not.toHaveProperty("playerMove");
  expect(body).not.toHaveProperty("endsTurn", true);
  expect(body).toMatchObject({ reply:expect.stringContaining("move 6 from Castle to G") });
  expect(explainChatMarchFailure(message,state)).toContain("leave 6 at Castle");
  expect(explainChatMarchFailure(message,state,undefined,false)).not.toContain("could say");
  for (const m of state.monuments!) m.troops = 6;
  expect(explainChatMarchFailure(message,state)).not.toContain("could say");
});
