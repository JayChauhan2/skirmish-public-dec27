import { describe, expect, it } from "vitest";
import {
  costOfPower,
  explainReduction,
  longestEndurance,
  mostPowerEver,
  priceConjuring,
  readConjuredSpec,
  readsAsConjuring,
  unnamedPower,
  type ConjuringAllowed,
} from "../server/conjuring";
import type { BattleState } from "../server/sovereign-engine";

// Castles carry no `id`, as the map builds them — the shape that catches a
// lookup which matches a castle by accident.
const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 20, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "H1", id: "H1", owner: "player", troops: 12, kind: "home" },
  { name: "S1", id: "S1", owner: "player", troops: 7, kind: "outpost" },
  { name: "S2", id: "S2", owner: "player", troops: 1, kind: "outpost" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
] } as never;
const raise = (spec: Record<string, unknown>) => priceConjuring(board, spec);
const good = { name: "Stone Golem", silhouette: "hulking", effect: "strike", power: 4, endures: 2, from: "S1", at: "S7" };

describe("nothing the model says is trusted", () => {
  it("re-derives every field rather than believing the payload", () => {
    const spec = readConjuredSpec({ name: 42, silhouette: null, effect: "annihilate", power: "lots", endures: 99 });
    expect(spec.name).toBe("The Nameless Thing");
    expect(spec.effect).toBe("strike");
    expect(spec.power).toBe(0);
    expect(spec.endures).toBeLessThanOrEqual(longestEndurance);
  });

  it("turns an unreadable effect into a real one rather than dropping it", () => {
    // A conjuring that silently becomes nothing is the outcome this codebase
    // forbids everywhere else.
    expect(readConjuredSpec({}).effect).toBe("strike");
  });

  it("survives being handed something that is not an object at all", () => {
    for (const junk of [null, undefined, "dragon", 7, []])
      expect(readConjuredSpec(junk).name.length).toBeGreaterThan(0);
  });
});

describe("power is bought at a premium, not one for one", () => {
  it("charges three troops for two power", () => {
    expect(costOfPower(1)).toBe(2);
    expect(costOfPower(2)).toBe(3);
    expect(costOfPower(4)).toBe(6);
    expect(costOfPower(mostPowerEver)).toBe(9);
  });

  it("costs more troops than the effect it buys", () => {
    const verdict = raise(good) as ConjuringAllowed;
    expect(verdict.ok).toBe(true);
    expect(verdict.spec.power).toBe(4);
    expect(verdict.cost).toBe(6);
    expect(verdict.cost).toBeGreaterThan(verdict.spec.power);
  });

  it("leaves the station a garrison, like every other departure", () => {
    // S1 holds 7, so 6 is the most it can ever pay. Power 4 costs 6.
    const verdict = raise({ ...good, power: 7 }) as ConjuringAllowed;
    expect(verdict.cost).toBe(6);
    expect(verdict.spec.power).toBe(4);
  });

  it("grants a smaller thing rather than refusing an ambitious one", () => {
    // Refusing outright would punish ambition; granting it in full would make
    // the resource meaningless. Being cut down is what teaches the rule.
    const verdict = raise({ ...good, power: 6, from: "S2" });
    expect(verdict.ok).toBe(false);
    // S1 holds 7 and so can spare 6. Asking for the cap costs 9 and is cut to
    // the power that 6 troops buy.
    const cut = raise({ ...good, power: mostPowerEver }) as ConjuringAllowed;
    expect(cut.ok).toBe(true);
    expect(cut.reduced).toBe(true);
    expect(cut.cost).toBe(6);
    expect(cut.spec.power).toBe(4);
    // Asking for exactly what it can spare is not a reduction.
    expect((raise({ ...good, power: 4 }) as ConjuringAllowed).reduced).toBe(false);
  });

  it("says so when it was cut down", () => {
    const cut = raise({ ...good, power: mostPowerEver }) as ConjuringAllowed;
    expect(explainReduction(cut)).toContain("S1");
    expect(explainReduction(raise(good) as ConjuringAllowed)).toBeUndefined();
  });

  it("caps what any one sentence can do, however rich the board", () => {
    const rich: BattleState = { monuments: [
      { name: "S1", id: "S1", owner: "player", troops: 400, kind: "outpost" },
      { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
    ] } as never;
    const verdict = priceConjuring(rich, { ...good, power: 99 }) as ConjuringAllowed;
    expect(verdict.spec.power).toBe(mostPowerEver);
    expect(verdict.cost).toBe(costOfPower(mostPowerEver));
  });

  it("defaults an unnumbered raise to something small but real", () => {
    expect(unnamedPower).toBe(2);
    const verdict = raise({ ...good, power: 0 }) as ConjuringAllowed;
    expect(verdict.spec.power).toBe(unnamedPower);
    expect(verdict.cost).toBe(costOfPower(unnamedPower));
  });
});

describe("what it may be raised from and set against", () => {
  it("may be paid for from any ground the player holds", () => {
    // Restricting this to stations was the first rule, and playing it broke it
    // in a minute: stations produce nothing, so in a fresh match every one of
    // them holds a single troop and the answer to every conjuring was "nothing
    // to spare". The station rule exists because troops have to march from
    // somewhere, and a conjured thing does not march.
    expect(raise({ ...good, from: "H1" }).ok).toBe(true);
    expect(raise({ ...good, from: "Your Castle" }).ok).toBe(true);
    expect(raise({ ...good, from: "S1" }).ok).toBe(true);
  });

  it("cannot be raised from ground that is not the player's", () => {
    const verdict = raise({ ...good, from: "S7" });
    expect(verdict.ok).toBe(false);
    expect(verdict.ok === false && verdict.reason).toContain("S7");
  });

  it("refuses a station that has nothing to spare, by name", () => {
    const verdict = raise({ ...good, from: "S2" });
    expect(verdict.ok).toBe(false);
    expect(verdict.ok === false && verdict.reason).toContain("S2");
  });

  it("strikes theirs and guards yours, never the other way round", () => {
    expect(raise({ ...good, effect: "strike", at: "H1" }).ok).toBe(false);
    expect(raise({ ...good, effect: "guard", at: "S7" }).ok).toBe(false);
    expect(raise({ ...good, effect: "guard", at: "H1" }).ok).toBe(true);
  });

  it("never refuses without naming the reason", () => {
    for (const spec of [
      { ...good, from: undefined },
      { ...good, from: "S99" },
      { ...good, at: undefined },
      { ...good, from: "S7" },
      { ...good, from: "S2" },
      { ...good, effect: "guard", at: "S7" },
    ]) {
      const verdict = raise(spec);
      expect(verdict.ok).toBe(false);
      expect(verdict.ok === false && verdict.reason.length).toBeGreaterThan(15);
    }
  });

  it("does not match a castle when the reference is missing", () => {
    // The trap this repo keeps falling into: castles have no `id`, so a raw
    // lookup with an undefined reference matches one and the handler refuses
    // something nobody asked for — or worse, allows it.
    expect(raise({ ...good, from: undefined }).ok).toBe(false);
    expect(raise({ ...good, at: undefined }).ok).toBe(false);
  });
});

describe("she plays by the same rules", () => {
  it("can raise one from her own station, against the player", () => {
    // S7 holds 4, so it can spare 3. Power 2 costs 3.
    const hers = priceConjuring(board, { ...good, from: "S7", at: "S1", power: 2 }, "ruby") as ConjuringAllowed;
    expect(hers.ok).toBe(true);
    expect(hers.spec.power).toBe(2);
    expect(hers.cost).toBe(3);
  });

  it("cannot raise one from the player's ground", () => {
    expect(priceConjuring(board, good, "ruby").ok).toBe(false);
  });
});

describe("reading it out of a sentence, with no model", () => {
  it("hears the several ways a player says it", () => {
    for (const line of [
      "raise a golem from S1 against S7",
      "summon a wyrm from s1 on s7",
      "conjure something from S1 upon S7",
      "unleash a horror from S1 against S7",
    ])
      expect({ line, read: !!readsAsConjuring(line) }).toEqual({ line, read: true });
  });

  it("keeps the name the player gave it, and nothing after it", () => {
    // "raise a golem from S1" read as a creature called "golem from S" until
    // the name was stopped at the words that begin the rest of the sentence.
    expect(readsAsConjuring("raise a golem from S1 against S7")?.name).toBe("golem");
    expect(readsAsConjuring("raise an angry green bull from S1 against S7")?.name).toBe("angry green bull");
    expect(readsAsConjuring("summon 8 knights from S1 against S7")?.name).toBe("knights");
    expect(readsAsConjuring("unleash something terrible from S1 upon S7")?.name).toBe("something terrible");
  });

  it("aims a guard by its verb, since a guard is not said with a preposition", () => {
    expect(readsAsConjuring("raise a guardian from S1 to defend H1")).toMatchObject({ effect: "guard", at: "H1" });
  });

  it("does not hear a conjuring in ordinary negotiation", () => {
    for (const line of ["I raise the price", "truce for 2 turns", "I offer 3 troops from H1 if you protect H2"])
      expect({ line, read: !!readsAsConjuring(line) }).toEqual({ line, read: false });
  });

  it("gives something worth having when no number is named", () => {
    // Defaulting to one made an unnumbered conjuring a wasted turn, which
    // teaches distrust of the mechanic rather than teaching the rule.
    const verdict = priceConjuring(board, { ...readsAsConjuring("raise a golem from S1 against S7") }) as ConjuringAllowed;
    expect(verdict.spec.power).toBe(unnamedPower);
    expect(verdict.cost).toBe(costOfPower(unnamedPower));
  });
});

describe("naming the castle", () => {
  // A castle has no number, so it cannot be named the way a home or station is.
  // Without this the castle could not be named at all — and at the opening it is
  // the only monument holding enough troops to raise anything from, so the
  // feature was unreachable in exactly the first minute a player would try it.
  it("hears a castle as a source", () => {
    expect(readsAsConjuring("raise a golem from my castle against S7")?.from).toMatch(/castle/i);
    expect(priceConjuring(board, readsAsConjuring("raise a golem from my castle against S7")).ok).toBe(true);
  });

  it("hears a castle as a target of a guard", () => {
    const read = readsAsConjuring("raise a guardian from H1 to defend my castle");
    expect(read).toMatchObject({ effect: "guard" });
    expect(priceConjuring(board, read).ok).toBe(true);
  });

  it("resolves a display name ahead of a pronoun, as the rest of the game does", () => {
    // The player's castle is *literally called* "Your Castle" on the map, which
    // collides with "your castle" meaning Ruby's. `groundedReference` settles
    // that deliberately in favour of the display name, and says so where it is
    // defined. Conjuring inherits that rather than holding a second opinion —
    // one reading of a monument name across the whole game is worth more than
    // this one sentence reading better.
    expect(priceConjuring(board, readsAsConjuring("raise a golem from your castle against S7")).ok).toBe(true);
    expect(priceConjuring(board, readsAsConjuring("raise a golem from the palace against S7")).ok).toBe(false);
  });

  it("still reads a numbered monument as itself", () => {
    expect(readsAsConjuring("raise a golem from S1 against S7")).toMatchObject({ from: "S1", at: "S7" });
  });
});

describe("she plays by exactly the same rules", () => {
  // One set of rules, not two. She is priced by the same function from her side
  // of the board, so she cannot be handed a better bargain than the player —
  // there is only one bargain.
  const hers = (spec: Record<string, unknown>) => priceConjuring(board, spec, "ruby");

  it("raises from her own ground against the player's", () => {
    const verdict = hers({ ...good, from: "S7", at: "S1", power: 2 }) as ConjuringAllowed;
    expect(verdict.ok).toBe(true);
    expect(verdict.cost).toBe(3);
    expect(verdict.spec.power).toBe(2);
  });

  it("is refused the player's ground as a source, by name", () => {
    const verdict = hers(good);
    expect(verdict.ok).toBe(false);
    expect(verdict.ok === false && verdict.reason).toContain("S1");
  });

  it("cannot strike her own ground or guard the player's", () => {
    expect(hers({ ...good, from: "S7", at: "Empress Ruby Palace" }).ok).toBe(false);
    expect(hers({ ...good, from: "S7", at: "S1", effect: "guard" }).ok).toBe(false);
  });

  it("is capped exactly where the player is", () => {
    const rich: BattleState = { monuments: [
      { name: "Empress Ruby Palace", owner: "ruby", troops: 400, kind: "castle" },
      { name: "S1", id: "S1", owner: "player", troops: 5, kind: "outpost" },
    ] } as never;
    const verdict = priceConjuring(rich, { ...good, from: "Empress Ruby Palace", at: "S1", power: 99 }, "ruby") as ConjuringAllowed;
    expect(verdict.spec.power).toBe(mostPowerEver);
    expect(verdict.cost).toBe(costOfPower(mostPowerEver));
  });
});
