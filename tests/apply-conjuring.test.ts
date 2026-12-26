import { describe, expect, it } from "vitest";
import { applyConjuring } from "../server/apply-conjuring";
import { sanitizeCreatureSpec, unknownCreature } from "../server/bestiary";

const board = [
  { name: "Your Castle", owner: "player" as const, troops: 9, roster: Array(9).fill("pikeman") },
  { name: "S7", owner: "ruby" as const, troops: 5, roster: Array(5).fill("pikeman") },
  { name: "H1", owner: "player" as const, troops: 3, roster: Array(3).fill("pikeman") },
];

describe("applyConjuring — board first, picture optional", () => {
  it("spends cost and damages without needing a recipe", () => {
    const applied = applyConjuring(board, {
      from: "Your Castle",
      at: "S7",
      cost: 3,
      power: 2,
      effect: "strike",
      by: "player",
      turn: 4,
      abilities: [{ kind: "damage", amount: 2 }],
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.source.troops).toBe(6);
    expect(applied.target.troops).toBe(3);
    expect(applied.burns).toEqual([]);
  });

  it("records burn for later turns and still softens now if damage is mixed in", () => {
    const applied = applyConjuring(board, {
      from: "Your Castle",
      at: "S7",
      cost: 3,
      power: 3,
      effect: "strike",
      by: "player",
      turn: 2,
      abilities: [
        { kind: "damage", amount: 1 },
        { kind: "burn", amount: 1, turns: 2 },
      ],
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.target.troops).toBe(4);
    expect(applied.burns).toEqual([
      { kind: "burn", at: "S7", amount: 1, endsAfterTurn: 4, by: "player" },
    ]);
  });

  it("drains troops back to the source", () => {
    const applied = applyConjuring(board, {
      from: "Your Castle",
      at: "S7",
      cost: 3,
      power: 2,
      effect: "strike",
      by: "player",
      turn: 1,
      abilities: [{ kind: "drain", amount: 2 }],
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.target.troops).toBe(3);
    expect(applied.source.troops).toBe(8);
  });

  it("guards with a ward clock and never needs a silhouette", () => {
    const applied = applyConjuring(board, {
      from: "Your Castle",
      at: "H1",
      cost: 3,
      power: 2,
      effect: "guard",
      by: "player",
      endures: 2,
      turn: 5,
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.target.troops).toBe(5);
    expect(applied.ward).toMatchObject({
      at: "H1",
      troops: 2,
      endsAfterTurn: 7,
      by: "player",
    });
  });

  it("refuses a strike on your own ground and a guard on theirs", () => {
    expect(
      applyConjuring(board, {
        from: "Your Castle",
        at: "H1",
        cost: 2,
        power: 2,
        effect: "strike",
        by: "player",
        turn: 1,
      }).ok,
    ).toBe(false);
    expect(
      applyConjuring(board, {
        from: "Your Castle",
        at: "S7",
        cost: 2,
        power: 2,
        effect: "guard",
        by: "player",
        turn: 1,
      }).ok,
    ).toBe(false);
  });

  it("never wipes the last defender — ground still needs a march", () => {
    const thin = [
      { name: "Your Castle", owner: "player" as const, troops: 9 },
      { name: "S7", owner: "ruby" as const, troops: 2 },
    ];
    const applied = applyConjuring(thin, {
      from: "Your Castle",
      at: "S7",
      cost: 3,
      power: 6,
      effect: "strike",
      by: "player",
      turn: 1,
      abilities: [{ kind: "damage", amount: 6 }],
    });
    expect(applied.ok).toBe(true);
    if (!applied.ok) return;
    expect(applied.target.troops).toBe(1);
  });
});

describe("sanitizeCreatureSpec", () => {
  it("turns garbage wire data into something drawable", () => {
    const spec = sanitizeCreatureSpec(
      { name: 9, silhouette: "dragon", parts: [{ role: "wing", shape: "banana", size: 99, color: "red" }] },
      3,
      "player",
    );
    expect(spec.silhouette).toBe("hulking");
    expect(spec.parts.some((part) => part.role === "body")).toBe(true);
    expect(spec.scale).toBeGreaterThan(0);
  });

  it("keeps a sane nameless fallback when handed nothing", () => {
    const spec = sanitizeCreatureSpec(null, 2, "ruby");
    expect(spec.name).toBe(unknownCreature.name);
    expect(spec.parts.length).toBeGreaterThan(0);
  });
});
