import { describe, expect, it } from "vitest";
import {
  decideRubyConjure,
  preferConjureOverMarch,
  rankConjureCandidates,
} from "../server/ruby-conjure";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState, Monument } from "../server/sovereign-engine";

const monument = (
  name: string,
  owner: Monument["owner"],
  troops: number,
  kind: string,
): Monument => ({ name, owner, troops, kind });

const board = (...monuments: Monument[]): BattleState => ({ monuments });

describe("rankConjureCandidates", () => {
  it("lists strikes from ground she can spare", () => {
    const ranked = rankConjureCandidates(
      board(
        monument("Empress Ruby Palace", "ruby", 20, "castle"),
        monument("S7", "ruby", 10, "outpost"),
        monument("S1", "player", 6, "outpost"),
      ),
    );
    expect(ranked.length).toBeGreaterThan(0);
    expect(ranked.every((c) => c.effect === "strike" || c.effect === "guard")).toBe(true);
    expect(ranked[0]!.from).toMatch(/S7|Empress/);
    expect(ranked[0]!.at).toBe("S1");
  });

  it("returns nothing while a truce blocks attacks", () => {
    expect(
      rankConjureCandidates(
        board(
          monument("S7", "ruby", 10, "outpost"),
          monument("S1", "player", 4, "outpost"),
        ),
        undefined,
        true,
      ),
    ).toEqual([]);
  });

  it("skips sources that cannot spare a garrison", () => {
    expect(
      rankConjureCandidates(
        board(
          monument("S7", "ruby", 1, "outpost"),
          monument("S1", "player", 4, "outpost"),
        ),
      ),
    ).toEqual([]);
  });
});

describe("decideRubyConjure", () => {
  it("picks a named bestiary strike on a softenable target", () => {
    const pick = decideRubyConjure(
      board(
        monument("S7", "ruby", 12, "outpost"),
        monument("Your Castle", "player", 8, "castle"),
      ),
      { ...initialRubyCognition(), desperation: 0.5 },
    );
    expect(pick).toMatchObject({ effect: "strike", from: "S7", at: "Your Castle" });
    expect(pick!.name.length).toBeGreaterThan(0);
    expect(pick!.power).toBeGreaterThanOrEqual(1);
  });

  it("is stable for the same board", () => {
    const field = board(
      monument("S7", "ruby", 12, "outpost"),
      monument("S1", "player", 5, "outpost"),
    );
    expect(decideRubyConjure(field)).toEqual(decideRubyConjure(field));
  });
});

describe("preferConjureOverMarch", () => {
  const candidate = {
    name: "Behemoth",
    effect: "strike" as const,
    power: 4,
    from: "S7",
    at: "S1",
    utility: 15,
    cost: 6,
  };

  it("takes a raise when she would otherwise wait", () => {
    expect(preferConjureOverMarch({ ...candidate, utility: 8 }, "wait")).toBe(true);
  });

  it("does not steal a march for a weak raise", () => {
    expect(preferConjureOverMarch({ ...candidate, utility: 8 }, "move_troops")).toBe(false);
  });

  it("steals a march when the raise is a solid play", () => {
    expect(preferConjureOverMarch(candidate, "move_troops")).toBe(true);
  });
});
