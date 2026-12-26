import { describe, expect, it } from "vitest";
import { bestiary, creatureNamed, drawnAs, unknownCreature } from "../server/bestiary";
import { priceConjuring, readsAsConjuring } from "../server/conjuring";
import { rubyBrainBriefing } from "../server/ruby-brain";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";

// The bestiary exists to fix a bug you could only see by playing: the validator
// priced a conjuring correctly and a creature appeared, but it was the same
// creature every time. These tests are mostly about the one thing that can rot
// silently — a name no longer choosing the thing the player named.

describe("what a name chooses", () => {
  it("gives a player the creature they asked for", () => {
    expect(creatureNamed("golem")?.spec.name).toBe("Stone Golem");
    expect(creatureNamed("a swarm of wasps")?.spec.name).toBe("Wasps");
    expect(creatureNamed("great catapult")?.spec.name).toBe("Trebuchet");
  });

  // "dragon" is the word a player is most likely to type, and it is the one
  // thing the renderer could not draw. It has to land on something impressive
  // rather than on nothing.
  it("sends dragons to the nearest thing that reads", () => {
    expect(creatureNamed("dragon")?.spec.name).toBe("Wyrm");
    expect(creatureNamed("wyvern")?.spec.silhouette).toBe("serpentine");
  });

  // Substring matching is how "rampart" quietly becomes "ram" and a player who
  // asked for a wall gets a battering ram.
  it("matches whole words, never fragments", () => {
    expect(creatureNamed("rampart")?.spec.name).toBe("Bulwark");
    expect(creatureNamed("ramparts")).toBeUndefined();
    expect(creatureNamed("bearing")).toBeUndefined();
  });

  it("takes the last creature named, the way a person means it", () => {
    expect(creatureNamed("golem wyrm")?.spec.name).toBe("Wyrm");
  });

  it("claims no word twice, so a name has one answer", () => {
    const seen = new Map<string, string>();
    for (const { spec, calls } of bestiary)
      for (const call of calls) {
        expect(seen.get(call), `"${call}" is claimed by two creatures`).toBeUndefined();
        seen.set(call, spec.name);
      }
  });
});

describe("what is drawn", () => {
  it("still draws something when nothing matches", () => {
    expect(creatureNamed("blorptrangle")).toBeUndefined();
    expect(drawnAs("blorptrangle", 3, "player").name).toBe(unknownCreature.name);
    expect(drawnAs("blorptrangle", 3, "player").parts.length).toBeGreaterThan(1);
  });

  // Ownership has to be visible on the field itself. Reading it off the chat
  // log is not seeing it.
  it("marks every creature with the banner of whoever raised it", () => {
    for (const { spec, calls } of bestiary) {
      const hers = drawnAs(calls[0], 4, "ruby");
      const yours = drawnAs(calls[0], 4, "player");
      expect(hers.parts.some(part => part.role === "crest" && part.color === "#b83f50")).toBe(true);
      expect(yours.parts.some(part => part.role === "crest" && part.color === "#4d80b8")).toBe(true);
    }
  });

  it("grows with what it cost, and stops growing", () => {
    expect(drawnAs("golem", 6, "player").scale).toBeGreaterThan(drawnAs("golem", 2, "player").scale);
    expect(drawnAs("golem", 99, "player").scale).toBe(drawnAs("golem", 8, "player").scale);
  });

  // Every part but the body is sized against the body, so a recipe without one
  // draws a creature made of nothing but garnish.
  it("gives every recipe exactly one body to size the rest against", () => {
    for (const { spec } of bestiary)
      expect(spec.parts.filter(part => part.role === "body"), spec.name).toHaveLength(1);
  });
});

describe("reaching it from a sentence", () => {
  const board: BattleState = { monuments: [
    { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
    { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  ] } as never;

  // The end-to-end link. Everything above can be right and the player still see
  // a golem when they asked for a swarm, because the recipe never left the
  // server.
  it("carries the named creature all the way to the recipe the map draws", () => {
    const asked = readsAsConjuring("summon a swarm of iron wasps from my castle against S7");
    const verdict = priceConjuring(board, asked, "player");
    expect(verdict.ok).toBe(true);
    if (!verdict.ok) return;
    expect(verdict.drawn.name).toBe("Wasps");
    expect(verdict.drawn.silhouette).toBe("swarm");
  });

  it("draws a different creature for a different word in the same sentence", () => {
    const drawn = (called: string) =>
      priceConjuring(board, readsAsConjuring(`raise a ${called} from my castle against S7`), "player");
    const wyrm = drawn("wyrm"), ram = drawn("battering ram");
    expect(wyrm.ok && ram.ok).toBe(true);
    if (!wyrm.ok || !ram.ok) return;
    expect(wyrm.drawn.name).not.toBe(ram.drawn.name);
    expect(wyrm.drawn.silhouette).toBe("serpentine");
    expect(ram.drawn.silhouette).toBe("siege");
  });
});

// Her side of the same gap. Nothing stops her model naming a creature that does
// not exist, and every one of those is raised as the nameless thing — which is
// the "same creature every time" bug again, wearing her colours.
describe("what she is told she can raise", () => {
  it("names the bestiary in her briefing", () => {
    const field: BattleState = { monuments: [
      { name: "Empress Ruby Palace", owner: "ruby", troops: 12, kind: "castle" },
      { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
    ] } as never;
    const briefing = rubyBrainBriefing(field, initialRubyCognition(), {}, false);
    for (const named of ["Stone Golem", "Wyrm", "Wasps", "Battering Ram"])
      expect(briefing, `she is never told about the ${named}`).toContain(named);
  });

  it("can raise anything the player can, by the same names", () => {
    const board: BattleState = { monuments: [
      { name: "S7", id: "S7", owner: "ruby", troops: 6, kind: "outpost" },
      { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
    ] } as never;
    const hers = priceConjuring(board, { name: "Battering Ram", effect: "strike", power: 3, from: "S7", at: "H1" }, "ruby");
    expect(hers.ok).toBe(true);
    if (!hers.ok) return;
    expect(hers.drawn.name).toBe("Battering Ram");
    expect(hers.drawn.parts.some(part => part.role === "crest" && part.color === "#b83f50")).toBe(true);
  });
});
