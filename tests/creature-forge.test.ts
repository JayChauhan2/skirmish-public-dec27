import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";
import {
  conceptOf,
  creatureFor,
  forgeBriefing,
  forgetForged,
  mostParts,
  readForgedSpec,
} from "../server/creature-forge";

// Stage 2 is one model call on a name the bestiary does not have. Two things
// can go wrong and neither would throw: the call happens when it should not
// have (the cost trap), or what comes back reaches the renderer unchecked.

beforeEach(forgetForged);
afterEach(() => vi.unstubAllGlobals());

describe("what reaches the renderer", () => {
  it("keeps a good recipe intact", () => {
    const spec = readForgedSpec({
      name: "Ashen Phoenix", silhouette: "serpentine",
      parts: [
        { role: "body", shape: "cylinder", size: 1.6, color: "#EFE0F0" },
        { role: "head", shape: "sphere", size: 1.1, color: "#d8b0e0", mirrored: true },
      ],
    }, "kraken");
    expect(spec.name).toBe("Ashen Phoenix");
    expect(spec.silhouette).toBe("serpentine");
    expect(spec.parts).toHaveLength(2);
    expect(spec.parts[1].mirrored).toBe(true);
  });

  it("accepts a generated object instead of forcing animal anatomy", () => {
    const spec = readForgedSpec({
      name: "Haunted Vending Machine", silhouette: "machine",
      parts: [
        { role: "body", shape: "box", size: 2, color: "#273038" },
        { role: "front", shape: "plane", size: 1.5, color: "#63ffbd" },
        { role: "top", shape: "cone", size: 0.7, color: "#d2e5ec" },
        { role: "aura", shape: "sphere", size: 0.8, color: "#b878ff" },
      ],
    }, "vending machine");
    expect(spec.silhouette).toBe("machine");
    expect(spec.parts.map(part => part.role)).toEqual(["body", "front", "top", "aura"]);
  });

  it("refuses a silhouette and a shape it cannot draw", () => {
    const spec = readForgedSpec({
      silhouette: "winged",
      parts: [{ role: "body", shape: "torus", size: 1, color: "#ffffff" }],
    }, "thing");
    expect(spec.silhouette).toBe("hulking");
    expect(spec.parts[0].shape).toBe("box");
  });

  // A role with no layout would be drawn wherever the body goes, silently.
  it("drops parts it has nowhere to put, rather than guessing", () => {
    const spec = readForgedSpec({
      parts: [
        { role: "body", shape: "box", size: 1, color: "#ffffff" },
        { role: "wing", shape: "plane", size: 1, color: "#ffffff" },
        { role: "antenna", shape: "cone", size: 1, color: "#ffffff" },
      ],
    }, "thing");
    expect(spec.parts.map(part => part.role)).toEqual(["body"]);
  });

  // Every other part is measured against the body, so two bodies or none is a
  // creature drawn out of proportion rather than one drawn not at all.
  it("insists on exactly one body", () => {
    const none = readForgedSpec({ parts: [{ role: "head", shape: "cone", size: 1, color: "#ffffff" }] }, "thing");
    expect(none.parts.filter(part => part.role === "body")).toHaveLength(1);
    const two = readForgedSpec({ parts: [
      { role: "body", shape: "box", size: 1, color: "#ffffff" },
      { role: "body", shape: "box", size: 2, color: "#ffffff" },
    ] }, "thing");
    expect(two.parts.filter(part => part.role === "body")).toHaveLength(1);
  });

  it("clamps sizes and refuses colours that are not colours", () => {
    const spec = readForgedSpec({ parts: [
      { role: "body", shape: "box", size: 9000, color: "red; drop table" },
      { role: "head", shape: "cone", size: -4, color: "#ABCDEF" },
    ] }, "thing");
    expect(spec.parts[0].size).toBeLessThanOrEqual(2.6);
    expect(spec.parts[0].color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(spec.parts[1].size).toBeGreaterThan(0);
    expect(spec.parts[1].color).toBe("#ABCDEF");
  });

  // `mirrored` and the repeat layouts multiply this before anything is wrong.
  it("caps how many parts a creature can have", () => {
    const spec = readForgedSpec({ parts: Array.from({ length: 200 }, () => (
      { role: "limb", shape: "cylinder", size: 1, color: "#ffffff" })) }, "thing");
    expect(spec.parts.length).toBeLessThanOrEqual(mostParts + 1);
  });

  it("survives being handed nothing at all", () => {
    for (const junk of [undefined, null, 42, "a dragon", [], { parts: "no" }]) {
      const spec = readForgedSpec(junk, "wisp");
      expect(spec.parts.some(part => part.role === "body")).toBe(true);
      expect(spec.name).toBeTruthy();
    }
  });
});

describe("what it costs", () => {
  const never = async () => { throw new Error("the model was asked and should not have been"); };

  it("never asks for a creature the bestiary already has", async () => {
    for (const known of ["golem", "a huge dragon", "swarm of wasps", "battering ram"])
      await expect(creatureFor(known, 3, "player", never)).resolves.toBeTruthy();
  });

  it("asks once for a name it does not know, then remembers it", async () => {
    let asked = 0;
    const invent = async () => {
      asked++;
      return { name: "Ashen Phoenix", silhouette: "serpentine",
        parts: [{ role: "body", shape: "cylinder", size: 1.5, color: "#efe0f0" }] };
    };
    const first = await creatureFor("ashen phoenix", 3, "player", invent);
    expect(first.forged).toBe(true);
    expect(asked).toBe(1);
    const again = await creatureFor("a huge ashen phoenix", 5, "ruby", invent);
    expect(asked, "the same creature was paid for twice").toBe(1);
    expect(again.spec.name).toBe("Ashen Phoenix");
  });

  // Cache on the concept, not the string, or every adjective is a new creature.
  it("reads past the words that only describe size", () => {
    expect(conceptOf("a huge ashen phoenix")).toBe(conceptOf("the ashen phoenix"));
    expect(conceptOf("giant")).not.toBe(conceptOf("golem"));
  });

  // The standing rule in this repo: the whole game plays without a key.
  it("still gives a creature with no model at all", async () => {
    const { spec, forged } = await creatureFor("ashen phoenix", 3, "player");
    expect(forged).toBe(false);
    expect(spec.parts.some(part => part.role === "body")).toBe(true);
    expect(spec.scale).toBeGreaterThan(0);
  });

  it("falls back rather than failing when the call comes back empty", async () => {
    const { spec } = await creatureFor("ashen phoenix", 3, "player", async () => undefined);
    expect(spec.parts.length).toBeGreaterThan(0);
  });

  it("sizes and marks an invented creature by the same rules as a written one", async () => {
    const invent = async () => ({ name: "Phoenix", silhouette: "serpentine",
      parts: [{ role: "body", shape: "cylinder", size: 1.5, color: "#efe0f0" }] });
    const hers = await creatureFor("phoenix", 4, "ruby", invent);
    expect(hers.spec.parts.some(part => part.role === "crest" && part.color === "#b83f50")).toBe(true);
    forgetForged();
    const huge = await creatureFor("phoenix", 99, "player", invent);
    expect(huge.spec.scale).toBe(0.85 + 8 * 0.16);
  });
});

describe("what the model is shown", () => {
  it("shows it the house style and the closed vocabulary", () => {
    const briefing = forgeBriefing("ashen phoenix");
    expect(briefing).toContain("ashen phoenix");
    expect(briefing).toContain("Stone Golem");
    for (const silhouette of ["hulking", "serpentine", "swarm", "siege", "machine", "totem", "orb", "weapon"])
      expect(briefing).toContain(silhouette);
    expect(briefing).toContain("haunted household object");
  });
});

// The reachability check. Everything above can be right and a player still see
// the nameless thing, because the forge was never called on the path a real
// turn takes — "built, wired, and never reached" is the failure this codebase
// has produced more than any other.
describe("reaching the forge from a real turn", () => {
  const board = [
    { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
    { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  ];
  const diplomacy = { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };
  const raise = async (message: string, key?: string) => {
    forgetReadings();
    forgetForged();
    const result = await runQueenTurn({ mode: "chat", message, monuments: board, diplomacy }, key);
    return (result.body as { conjuring?: { drawn?: { name: string; parts: unknown[] } } }).conjuring;
  };

  it("invents the creature the bestiary does not have, and draws that one", async () => {
    let sent = "";
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      sent = String(init.body);
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({
        name: "Ashen Phoenix", silhouette: "swarm",
        parts: [{ role: "body", shape: "octahedron", size: 1.2, color: "#ffb3d1" }],
      }) } }] }) };
    });
    const conjuring = await raise("raise a ashen phoenix from my castle against S7", "test-key");
    expect(sent, "the forge briefing never went out").toContain("ashen phoenix");
    expect(conjuring?.drawn?.name).toBe("Ashen Phoenix");
  });

  it("does not forge art again for a creature it already knows", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", async () => {
      calls++;
      return { ok: true, json: async () => ({ choices: [{ message: { content: "{}" } }] }) };
    });
    const conjuring = await raise("raise a golem from my castle against S7", "test-key");
    expect(conjuring?.drawn?.name).toBe("Stone Golem");
    // One call remains: every summon gets a fresh, budgeted ability plan. The
    // bestiary only avoids the visual-forging call.
    expect(calls).toBe(1);
  });

  it("still raises something with no key at all", async () => {
    const conjuring = await raise("raise a ashen phoenix from my castle against S7");
    expect(conjuring?.drawn?.parts.length).toBeGreaterThan(0);
  });
});

// The other half of reachability: a conjuring the regex cannot see. "Bury that
// outpost under a mountain of gumdrops" is unmistakably a conjuring and looks
// nothing like one, and before `conjure` was a kind the classifier could
// return, every phrasing like it died as "unknown".
describe("a conjuring the deterministic reader cannot see", () => {
  const board = [
    { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
    { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
    { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  ];
  const diplomacy = { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };
  const say = async (message: string, reading: unknown) => {
    forgetReadings();
    forgetForged();
    vi.stubGlobal("fetch", async () => ({
      ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify(reading) } }] }),
    }));
    const result = await runQueenTurn({ mode: "chat", message, monuments: board, diplomacy }, "test-key");
    return result.body as { reply: string; conjuring?: { name: string; cost: number; drawn?: { name: string } } };
  };

  it("is priced and raised when she reads one out of the wording", async () => {
    const answer = await say("bury that outpost under a mountain of gumdrops", {
      kind: "conjure", confidence: 0.9, raised: "mountain of gumdrops",
      source: "Your Castle", requested: "S7",
    });
    expect(answer.conjuring, "she read a conjuring and nothing was raised").toBeTruthy();
    expect(answer.conjuring?.cost).toBeGreaterThan(0);
    expect(answer.reply).toContain("S7");
  });

  it("is set over their own ground when it guards, not turned into a deal", async () => {
    const answer = await say("let something terrible stand watch over my northern home", {
      kind: "conjure", confidence: 0.9, raised: "guardian",
      source: "Your Castle", requested: "H1", guards: true,
    });
    expect(answer.conjuring?.drawn?.name).toBe("Guardian");
  });

  // Half a conjuring is asked about, never guessed at — the same law the
  // half-built offers already obey.
  it("asks for the part they left out rather than inventing it", async () => {
    const answer = await say("raise something terrible", {
      kind: "conjure", confidence: 0.9, raised: "something terrible",
    });
    expect(answer.conjuring).toBeUndefined();
    expect(answer.reply.toLowerCase()).toContain("name");
  });
});
