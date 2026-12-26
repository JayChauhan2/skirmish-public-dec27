import { describe, expect, it } from "vitest";
import { nextMove } from "../server/player-guidance";

// A first-time player can see the field, the clock and a ruler talking to them
// and still not know what to do. This is the answer to "what now", and it has
// to be computed from the same rules the engine moves by — a hint that lies
// once is never trusted again.

const board = (monuments: unknown[]) => ({ monuments });
const castle = { name: "Your Castle", owner: "player", kind: "castle", origin: "player", troops: 9 };
const herPalace = { name: "Empress Ruby Palace", owner: "ruby", kind: "castle", origin: "ruby", troops: 9 };

describe("what to do this turn", () => {
  it("puts her terms before anything else on the field", () => {
    const said = nextMove(board([castle, { ...herPalace, troops: 1 }]), { termsStanding: true });
    expect(said.kind).toBe("answer-terms");
  });

  it("names a capture, its cost and where it comes from", () => {
    const said = nextMove(board([
      { name: "S1", owner: "player", kind: "outpost", troops: 5 },
      { name: "S7", owner: "ruby", kind: "outpost", troops: 2 },
    ]));
    expect(said.kind).toBe("capture");
    // Taking ground needs more arriving than are standing there.
    expect(said.troops).toBe(3);
    expect(said.from).toBe("S1");
    expect(said.to).toBe("S7");
    expect(said.line).toContain("3");
  });

  // The whole value of the hint is that it is never wrong.
  it("never suggests a march the source cannot afford", () => {
    // Four troops can send three; taking a monument held by three needs four.
    const said = nextMove(board([
      { name: "S1", owner: "player", kind: "outpost", troops: 4 },
      { name: "S7", owner: "ruby", kind: "outpost", troops: 3 },
    ]));
    expect(said.kind).not.toBe("capture");
  });

  it("never suggests marching out of a home onto her ground", () => {
    // A home may reinforce, never attack. Nothing else can reach, so the
    // suggestion must not be a capture.
    const said = nextMove(board([
      { name: "H1", owner: "player", kind: "home", troops: 9 },
      { name: "S7", owner: "ruby", kind: "outpost", troops: 1 },
    ]));
    expect(said.kind).not.toBe("capture");
  });

  it("goes for the bigger prize when two are affordable", () => {
    const said = nextMove(board([
      { name: "S1", owner: "player", kind: "outpost", troops: 9 },
      { name: "S7", owner: "ruby", kind: "outpost", troops: 1 },
      { name: "H7", owner: "ruby", kind: "home", troops: 1 },
    ]));
    expect(said.to).toBe("H7");
  });

  it("reads an empty monument as the free ground it is", () => {
    const said = nextMove(board([
      { name: "S1", owner: "player", kind: "outpost", troops: 2 },
      { name: "S7", owner: "ruby", kind: "outpost", troops: 0 },
    ]));
    expect(said.kind).toBe("capture");
    expect(said.troops).toBe(1);
    expect(said.line).toMatch(/empty/i);
  });

  // Teaching the mechanic at the moment it is the answer, rather than in a
  // manual nobody opens mid-match.
  it("offers a raise when nothing marches but something can pay for one", () => {
    const said = nextMove(board([
      { name: "H1", owner: "player", kind: "home", troops: 9 },
      { name: "S7", owner: "ruby", kind: "outpost", troops: 4 },
    ]));
    expect(said.kind).toBe("raise");
    expect(said.line).toContain("H1");
    expect(said.line).toContain("S7");
  });

  it("says so plainly when there is nothing to be done", () => {
    const said = nextMove(board([
      { name: "H1", owner: "player", kind: "home", troops: 1 },
      { name: "S7", owner: "ruby", kind: "outpost", troops: 4 },
    ]));
    expect(said.kind).toBe("hold");
  });

  it("survives a board it cannot read", () => {
    for (const junk of [undefined, null, {}, { monuments: "no" }])
      expect(nextMove(junk).kind).toBe("hold");
  });
});
