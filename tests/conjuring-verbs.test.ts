import { describe, expect, it } from "vitest";
import { priceConjuring, readsAsConjuring } from "../server/conjuring";

// How a player says where a conjured thing is aimed.
//
// Found by playing the fire work: "summon a fire drake from my castle to burn
// S7" was answered with "name what it is set against" — with the station named
// in the sentence. A strike was only ever aimed with a preposition, while a
// guard had its own verb, so the newest mechanic could not be asked for in the
// words it invited.

describe("aiming a raise", () => {
  it("reads the verb a player reaches for when things burn", () => {
    const asked = readsAsConjuring("summon a fire drake from my castle to burn S7");
    expect(asked?.at).toBe("S7");
    expect(asked?.from).toBe("my castle");
    expect(asked?.effect).toBe("strike");
  });

  it("reads the other ways of naming a target the same", () => {
    for (const said of [
      "raise a golem from S1 and raze S7",
      "raise a golem from S1 to smash S7",
      "conjure a wyrm from S1 and destroy S7",
      "unleash a swarm from S1 to storm S7",
    ])
      expect(readsAsConjuring(said)?.at, said).toBe("S7");
  });

  it("still reads a preposition", () => {
    expect(readsAsConjuring("raise a golem from S1 against S7")?.at).toBe("S7");
  });

  // The guard verbs decide whose ground it may stand on, so a strike verb must
  // not quietly turn a guard into an attack.
  it("leaves guarding alone", () => {
    const asked = readsAsConjuring("raise a guardian from S1 to defend H1");
    expect(asked?.at).toBe("H1");
    expect(asked?.effect).toBe("guard");
  });

  it("reads live map labels and charges only for the defenders that can fit", () => {
    const asked = readsAsConjuring("Raise 2 stone guardians from my castle to defend Outpost A.");
    const castle = {kind: "castle", name: "Blue Castle", owner: "player", troops: 9} as const;
    const outpost = {kind: "outpost", name: "A", owner: "player", troops: 4, troopCap: 5} as const;
    expect(priceConjuring({monuments:[castle, outpost]}, asked)).toMatchObject({
      ok:true, cost:2, reduced:true, spec:{effect:"guard", at:"A", power:1},
    });
    expect(priceConjuring({monuments:[castle, {...outpost, troops:5}]}, asked)).toMatchObject({
      ok:false, reason:"Outpost A has no room for more defenders. No troops were spent.",
    });
  });

  // A verb alone is not a summoning. "Burn S7" is an order to troops, and
  // reading it as a conjuring would raise something nobody asked for.
  it("does not turn an ordinary order into a raise", () => {
    expect(readsAsConjuring("burn S7")).toBeUndefined();
    expect(readsAsConjuring("attack S7 with everything")).toBeUndefined();
  });
});
