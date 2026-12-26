import { describe, expect, it } from "vitest";
import { interpretDiplomacy, negotiateDiplomacy, proposeRubyDealFromBrain } from "../server/diplomacy-engine";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";

const board: BattleState = { monuments: [
  { name: "Empress Ruby Palace", id: "R1", owner: "ruby", troops: 8, kind: "castle" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  { name: "S8", id: "S8", owner: "ruby", troops: 2, kind: "outpost" },
  { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
  { name: "H2", id: "H2", owner: "player", troops: 3, kind: "home" },
  { name: "Your Castle", id: "C1", owner: "player", troops: 8, kind: "castle" },
] } as never;
const fresh = () => ({ turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } });
const read = (message: string) => interpretDiplomacy(message, board);
const put = (message: string, state: unknown = fresh()) =>
  negotiateDiplomacy(board, message, state, initialRubyCognition());

describe("hearing a land offer however it is phrased", () => {
  // Word order is the wrong thing to lean on: the same deal is said in either
  // direction. Ownership is not.
  const sameDeal = [
    "I offer H1 in exchange for S7.",
    "I offer H1 for S7",
    "i give h1 in return for s7",
    "swap H1 for S7",
    "trade H1 for S7",
    "take H1 and give me S7",
    "you can have H1 if I get S7",
    "I will cede H1 if you hand over S7",
    "give me S7 and you can take H1",
  ];

  it("reads every one of these as the same exchange", () => {
    for (const message of sameDeal)
      expect(read(message)).toMatchObject({ type: "territory", offered: "H1", requested: "S7" });
  });

  it("reads a promise to spare as protection, not as a second gift", () => {
    expect(read("I offer H1 if you spare H2 for 2 turns")).toMatchObject({
      type: "territory", offered: "H1", protectedMonument: "H2", duration: 2,
    });
  });

  it("still hears the other kinds of offer it always heard", () => {
    expect(read("truce for 2 turns")).toMatchObject({ type: "truce", duration: 2 });
    expect(read("I surrender")).toMatchObject({ type: "surrender" });
    expect(read("I offer 4 troops from H1 if you spare H2 for 2 turns")).toMatchObject({ type: "tribute" });
  });

  it("does not mistake a tribute for a land deal", () => {
    // Troops changing hands is tribute however much ground is named around it.
    expect(read("I offer 4 troops from H1 if you spare H2 for 2 turns").type).not.toBe("territory");
  });
});

describe("a board shaped like the real one", () => {
  // The map assigns ids to homes and stations only, so real castles arrive with
  // `id: undefined`. Every fixture in the suite gave its castles an id, which is
  // why this passed everywhere and failed in the game.
  const realish: BattleState = { monuments: [
    { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
    { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
    { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
    { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  ] } as never;

  it("does not resolve an unnamed monument to a castle", () => {
    // `find(m => m.id === intent.protectedMonument)` with nothing named matched
    // the first monument whose id was also undefined — a castle — and the offer
    // was refused for trying to protect one.
    const offered = negotiateDiplomacy(realish, "trade H1 for S7", fresh(), initialRubyCognition());
    expect(offered.reply).not.toMatch(/for Ruby to protect/i);
    expect(offered.territoryTerms).toMatchObject({ youGive: "H1", rubyGives: "S7" });
  });

  it("seals and moves the ground on that board too", () => {
    const offered = negotiateDiplomacy(realish, "trade H1 for S7", fresh(), initialRubyCognition());
    const sealed = negotiateDiplomacy(realish, `__deal:${offered.territoryTerms!.dealId}:accept`, offered.state, initialRubyCognition());
    expect(sealed.territoryTransfer).toEqual(
      expect.arrayContaining([{ monument: "H1", to: "ruby" }, { monument: "S7", to: "player" }]),
    );
  });
});

describe("what a land offer actually does", () => {
  it("puts real terms on the table instead of dying as unknown", () => {
    // The handler for this existed, complete and tested, behind an early return
    // that sent every territory reading to "unknown". It was unreachable.
    const offered = put("I offer H1 in exchange for S7.");
    expect(offered.territoryTerms).toMatchObject({ youGive: "H1", rubyGives: "S7" });
    expect(offered.intent.type).toBe("territory");
  });

  it("moves the ground when the deal is sealed", () => {
    const offered = put("I offer H1 in exchange for S7.");
    const sealed = put(`__deal:${offered.territoryTerms!.dealId}:accept`, offered.state);
    expect(sealed.territoryTransfer).toEqual(
      expect.arrayContaining([
        { monument: "H1", to: "ruby" },
        { monument: "S7", to: "player" },
      ]),
    );
  });

  it("refuses ground the player does not hold, and says which", () => {
    const refused = put("I offer S7 in exchange for S8");
    expect(refused.territoryTerms).toBeUndefined();
    expect(refused.reply).toMatch(/I control S7.*Offer a home or outpost you control/i);
  });

  it("refuses to trade a castle", () => {
    expect(put("I offer my castle for S7").territoryTerms).toBeUndefined();
  });

  it("asks what she gives back rather than assuming", () => {
    const half = put("I will cede H1");
    expect(half.territoryTerms).toBeUndefined();
    expect(half.reply).toMatch(/what do you want in return/i);
  });

  it("records the exchange in the audit trail", () => {
    const offered = put("I offer H1 in exchange for S7.");
    expect(offered.state.history.at(-1)?.summary).toMatch(/H1 in exchange for S7/);
  });
});

describe("Ruby asking for ground of her own", () => {
  const realish: BattleState = { monuments: [
    { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
    { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
    { name: "H1", id: "H1", owner: "player", troops: 4, kind: "home" },
    { name: "S1", id: "S1", owner: "player", troops: 3, kind: "outpost" },
    { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  ] } as never;
  const demand = (act: Record<string, unknown>) =>
    proposeRubyDealFromBrain(realish, fresh(), initialRubyCognition(), act);

  it("lets her take ground by agreement rather than by force", () => {
    // The player could already offer land and nothing let her want any, so half
    // the exchange vocabulary only ran one way.
    const asked = demand({ act: "demand_territory", protect: "S1" });
    expect(asked?.territoryTerms).toMatchObject({ youGive: "S1", openedBy: "ruby" });
  });

  it("lets her offer something back for it", () => {
    expect(demand({ act: "demand_territory", protect: "S1", source: "S7" })?.territoryTerms)
      .toMatchObject({ youGive: "S1", rubyGives: "S7" });
  });

  it("refuses to demand ground that is not the player's", () => {
    expect(demand({ act: "demand_territory", protect: "S7" })).toBeUndefined();
  });

  it("refuses to demand or offer a castle", () => {
    // Losing a castle can end the match; a deal is not where that should happen.
    expect(demand({ act: "demand_territory", protect: "Your Castle" })).toBeUndefined();
    expect(demand({ act: "demand_territory", protect: "S1", source: "Empress Ruby Palace" })).toBeUndefined();
  });

  it("names nothing, gets nothing", () => {
    expect(demand({ act: "demand_territory" })).toBeUndefined();
  });

  it("moves the ground when the player gives it up", () => {
    const asked = demand({ act: "demand_territory", protect: "S1", source: "S7" })!;
    const sealed = negotiateDiplomacy(realish, `__deal:${asked.territoryTerms!.dealId}:accept`, asked.state, initialRubyCognition());
    expect(sealed.territoryTransfer).toEqual(
      expect.arrayContaining([{ monument: "S1", to: "ruby" }, { monument: "S7", to: "player" }]),
    );
  });
});
