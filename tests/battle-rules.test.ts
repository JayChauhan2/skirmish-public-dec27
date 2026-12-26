import { describe, expect, it } from "vitest";
import {
  canPlayerMove,
  matchedSites,
  type PlayerMoveMonument,
} from "../server/battle-rules";

const monument = (
  id: string,
  kind: PlayerMoveMonument["kind"],
  owner: PlayerMoveMonument["owner"],
  originOwner: PlayerMoveMonument["originOwner"] = owner,
): PlayerMoveMonument => ({ id, kind, owner, originOwner });

describe("player movement rules (conquest adjacency)", () => {
  it("allows castle to adjacent neutral or owned node", () => {
    const castle = monument("P-Castle", "castle", "player");
    expect(canPlayerMove(castle, monument("N-B", "node", "neutral"))).toBe(true);
    expect(canPlayerMove(castle, monument("N-B", "node", "player"))).toBe(true);
    expect(canPlayerMove(castle, monument("N-B", "node", "ruby"))).toBe(true);
  });

  it("blocks marches that skip neighbors", () => {
    const castle = monument("P-Castle", "castle", "player");
    expect(canPlayerMove(castle, monument("N-M", "node", "neutral"))).toBe(
      false,
    );
    expect(canPlayerMove(castle, monument("R-Castle", "castle", "ruby"))).toBe(
      false,
    );
  });

  it("blocks moves from ground the player does not hold", () => {
    expect(
      canPlayerMove(
        monument("N-B", "node", "neutral"),
        monument("N-E", "node", "neutral"),
      ),
    ).toBe(false);
  });
});

describe("matching both realms site for site", () => {
  const pattern = Array.from({ length: 6 }, (_, i) => ({ x: i, z: -i }));
  const built = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ x: 100 + i, z: 200 + i }));

  it("gives a player who has built nothing a full realm", () => {
    expect(matchedSites([], pattern)).toEqual(pattern);
  });

  it("keeps what the player built, where they built it", () => {
    const sites = matchedSites(built(2), pattern);
    expect(sites.slice(0, 2)).toEqual(built(2));
  });

  it("tops the rest up from the opponent's pattern", () => {
    const sites = matchedSites(built(2), pattern);
    expect(sites).toHaveLength(pattern.length);
    expect(sites.slice(2)).toEqual(pattern.slice(2));
  });

  it("never fields more than the opponent, however much was built", () => {
    expect(matchedSites(built(40), pattern)).toHaveLength(pattern.length);
  });

  it("matches the count exactly at every level of building", () => {
    for (let count = 0; count <= 10; count++)
      expect(matchedSites(built(count), pattern)).toHaveLength(pattern.length);
  });
});

it("relieves distant blue outposts without extending attack range or ignoring closures", () => {
  const home = {...monument("C","home","player"),troops:1,position:{x:-60,z:0}};
  const post = {...monument("A","outpost","player"),position:{x:-32,z:0}};
  expect(canPlayerMove(home,post)).toBe(true);
  expect(canPlayerMove({...home,kind:"outpost"},{...post,owner:"ruby"})).toBe(false);
  expect(canPlayerMove({...home,frozenMs:1},post)).toBe(false);
  expect(canPlayerMove({...home,roster:["archer"]},post)).toBe(false);
  const opposite = {...post,position:{x:0,z:0}};
  expect(canPlayerMove(home,opposite)).toBe(true);
  const wall = new Set(Array.from({length:41},(_,i)=>"-9,"+(i-20)));
  expect(canPlayerMove(home,opposite,undefined,wall)).toBe(false);
  expect(canPlayerMove(home,opposite)).toBe(true);
});

it("lets pikemen reinforce any owned site across open terrain, including captured sites", () => {
  for (const from of ["home","outpost","castle"] as const) {
    for (const to of ["home","outpost","castle"] as const) {
      for (const origin of ["player","ruby"] as const) {
        const source = {...monument("source",from,"player",origin),troops:2,position:{x:-60,z:0}};
        const target = {...monument("target",to,"player",origin),troops:0,position:{x:-32,z:0}};
        expect(canPlayerMove(source,target)).toBe(true);
        expect(canPlayerMove(source,{...target,owner:"ruby"})).toBe(false);
        expect(canPlayerMove(source,{...target,troops:1,roster:["archer"]})).toBe(false);
      }
    }
  }
});
