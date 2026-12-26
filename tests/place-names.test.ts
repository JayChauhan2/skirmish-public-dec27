import { describe, expect, it } from "vitest";
import {
  captureDisplayName,
  indexToLetter,
  letterMonumentId,
  nameBattlePlaces,
  nextFreeLetter,
  placeAliases,
  placesMentioned,
  type PlaceSite,
} from "../server/place-names";

const player = (localX: number, localZ: number, scale: number) => ({
  x: -localZ * scale,
  z: 1 + localX * scale,
});
const ruby = (localX: number, localZ: number) => ({
  x: localZ - 47,
  z: -localX,
});

const sites = (): PlaceSite[] => {
  const homes = [
    [-11, -10], [-5, -13], [1, -14], [7, -13], [-12, -19], [9, -19],
  ] as const;
  const outposts = [
    [-12, 11], [-6, 14], [0, 16], [6, 14], [12, 11], [0, 9],
  ] as const;
  const placed: PlaceSite[] = [
    { key: "pc", kind: "castle", origin: "player", x: 0, z: 1 },
    { key: "rc", kind: "castle", origin: "ruby", ...ruby(0, 0) },
  ];
  homes.forEach(([x, z], index) => {
    placed.push({ key: `ph${index}`, kind: "home", origin: "player", ...player(x, z, 1.18) });
    placed.push({ key: `rh${index}`, kind: "home", origin: "ruby", ...ruby(x, z) });
  });
  outposts.forEach(([x, z], index) => {
    placed.push({ key: `po${index}`, kind: "outpost", origin: "player", ...player(x, z, 1.32) });
    placed.push({ key: `ro${index}`, kind: "outpost", origin: "ruby", ...ruby(x, z) });
  });
  return placed;
};

describe("indexToLetter", () => {
  it("counts up from A", () => {
    expect(indexToLetter(0)).toBe("A");
    expect(indexToLetter(1)).toBe("B");
    expect(indexToLetter(25)).toBe("Z");
    expect(indexToLetter(26)).toBe("AA");
  });
});

describe("nextFreeLetter", () => {
  it("skips letters the new owner already shows", () => {
    expect(nextFreeLetter(["A", "B", "C"])).toBe("D");
    expect(nextFreeLetter(["A", "C"])).toBe("B");
    expect(captureDisplayName("outpost", "player", ["A", "B", "G"])).toBe("C");
    expect(captureDisplayName("castle", "player", ["A"])).toBe("Castle");
  });
});

describe("nameBattlePlaces", () => {
  const names = nameBattlePlaces(sites(), "Ruby");
  const called = (key: string) => names.get(key);

  it("keeps the keeps as Castle and Palace", () => {
    expect(called("pc")).toBe("Castle");
    expect(called("rc")).toBe("Palace");
  });

  it("assigns a unique letter to each site across both kingdoms", () => {
    const playerLetters = [...names.entries()]
      .filter(([key]) => key.startsWith("p") && key !== "pc")
      .map(([, name]) => name)
      .sort();
    const rubyLetters = [...names.entries()]
      .filter(([key]) => key.startsWith("r") && key !== "rc")
      .map(([, name]) => name)
      .sort();
    expect(playerLetters[0]).toBe("A");
    expect(rubyLetters[0]).toBe("M");
    expect(new Set([...playerLetters, ...rubyLetters]).size).toBe(24);
    expect(new Set(playerLetters).size).toBe(playerLetters.length);
    expect(new Set(rubyLetters).size).toBe(rubyLetters.length);
    expect(letterMonumentId("player", "A")).toBe("P-A");
    expect(letterMonumentId("ruby", "A")).toBe("R-A");
  });
});

describe("placeAliases", () => {
  it("lets bare letters resolve on either side, with possessives as extras", () => {
    const hers = placeAliases("A", "ruby", "Ruby");
    const yours = placeAliases("A", "player", "Ruby");
    const open = placeAliases("A", "neutral", "Ruby");
    expect(hers).toContain("her A");
    expect(hers).toContain("the queen's A");
    expect(hers).toContain("ruby's A");
    expect(hers).toContain("A");
    expect(yours).toContain("A");
    expect(yours).toContain("my A");
    expect(open).toContain("A");
    expect(open).toContain("N-A");
  });

  it("lets her castle mean the palace, not your keep", () => {
    const palace = placeAliases("Palace", "ruby", "Ruby");
    const castle = placeAliases("Castle", "player", "Ruby");
    expect(palace).toContain("her castle");
    expect(palace).toContain("queen's castle");
    expect(castle).toContain("my castle");
    expect(castle).not.toContain("her castle");
    expect(
      placesMentioned("move from my castle to her castle", [
        { name: "P-Castle", aliases: castle },
        { name: "R-Castle", aliases: palace },
      ]).map((hit) => hit.name),
    ).toEqual(["P-Castle", "R-Castle"]);
  });
});

describe("placesMentioned", () => {
  const board = [
    {
      name: "P-A",
      aliases: placeAliases("A", "player", "Ruby"),
    },
    {
      name: "R-A",
      aliases: placeAliases("A", "ruby", "Ruby"),
    },
    {
      name: "P-B",
      aliases: placeAliases("B", "player", "Ruby"),
    },
  ];

  it("reads her A as the queen and bare A as yours", () => {
    expect(
      placesMentioned("I want to attack her A", board).map((hit) => hit.name),
    ).toEqual(["R-A"]);
    expect(
      placesMentioned("move from A to B", board).map((hit) => hit.name),
    ).toEqual(["P-A", "P-B"]);
  });

  it("does not treat lowercase a in prose as a monument", () => {
    expect(
      placesMentioned("a deal for peace", board).map((hit) => hit.name),
    ).toEqual([]);
  });
});
