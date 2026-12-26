import { describe, expect, it } from "vitest";
import {
  advanceDiplomacyTurn,
  attacksBlockedByTruce,
  breachCeasefire,
  ceasefireTurnsRemaining,
  treatyStatus,
  clauseTiming,
  evaluateTruceOffer,
  interpretDiplomacy,
  negotiateDiplomacy,
  priceTruce,
  chooseRubyTruceDuration,
  proposeRubyDeal,
  proposeRubyDealFromBrain,
  proposeShortTruce,
  readRubyDiplomaticAct,
  canOpenNegotiation,
  readDiplomacyState,
  validateDeal,
  verdictOutcome,
  type Deal,
  type DiplomacyState,
  type OfferContext,
} from "../server/diplomacy-engine";
import { initialRubyCognition } from "../server/ruby-cognition";
import type { BattleState } from "../server/sovereign-engine";
import { placeAliases } from "../server/place-names";

const board = (rubyTroops: number, playerTroops: number): BattleState => ({
  monuments: [
    {
      name: "Empress Ruby Palace",
      owner: "ruby",
      troops: rubyTroops,
      kind: "castle",
    },
    {
      name: "Your Castle",
      owner: "player",
      troops: playerTroops,
      kind: "castle",
    },
  ],
});
const tributeBoard = (): BattleState => ({
  monuments: [
    { name: "Empress Ruby Palace", owner: "ruby", troops: 8, kind: "castle" },
    { name: "Your Castle", owner: "player", troops: 10, kind: "castle" },
    {
      name: "S2",
      id: "S2",
      displayName: "Station S2",
      owner: "player",
      troops: 8,
      kind: "outpost",
    },
    {
      name: "H3",
      id: "H3",
      displayName: "Home H3",
      owner: "player",
      troops: 4,
      kind: "home",
    },
    {
      name: "S7",
      id: "S7",
      displayName: "Ruby Station S7",
      owner: "ruby",
      troops: 6,
      kind: "outpost",
    },
  ],
});
const fresh = (overrides: Partial<DiplomacyState> = {}): DiplomacyState => ({
  turn: 1,
  deals: [],
  history: [],
  memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
  ...overrides,
});
const ceasefire = (
  proposedOnTurn: number,
  endsAfterTurn: number,
  status: Deal["status"] = "active",
): Deal => ({
  id: `deal-${proposedOnTurn}-1`,
  proposedBy: "player",
  clauses: [{ kind: "ceasefire" }],
  expiry: { endsAfterTurn },
  status,
  proposedOnTurn,
});
const truced = (turn: number, endsAfterTurn: number) =>
  fresh({
    turn,
    deals: [ceasefire(Math.max(1, endsAfterTurn - 2), endsAfterTurn)],
  });
const truceSpans = [1, 2, 3];

describe("current treaty questions", () => {
  it("counts the last protected response and drops expired and unsigned offers", () => {
    const ask = (state: DiplomacyState) => treatyStatus("How long is our truce?", tributeBoard(), state);
    expect(ask(truced(1, 3))).toContain("3 more turns");
    expect(ask(truced(3, 3))).toContain("this last turn");
    expect(ask(truced(4, 3))).toContain("No active treaty");
    expect(ask(fresh({ deals: [ceasefire(1, 3, "proposed")] }))).toContain("No active treaty");
    expect(treatyStatus("Can we have a truce?", tributeBoard(), fresh())).toBeUndefined();
  });

  it("names the party bound and counts only unpaid installments", () => {
    const state = truced(2, 3);
    state.deals[0].clauses = [
      { kind: "spare", from: "player", monument: "H3" },
      { kind: "tribute", from: "player", source: "S2", troops: 2, perTurn: true },
    ];
    state.bridgePledges = [{ id: "oath", by: "player", bridgeIndex: 0, proposedOnTurn: 1, endsAfterTurn: 2, status: "active" }];
    const line = treatyStatus("Which deals are active?", tributeBoard(), state);
    expect(line).toContain("You must spare Home H3 for 2 more turns");
    expect(line).toContain("1 more payment of 2 from Station S2");
    expect(line).toContain("north bridge for this last turn");
  });
});

describe("interpretDiplomacy", () => {
  it("recognises an explicit surrender", () => {
    expect(interpretDiplomacy("I surrender.").type).toBe("surrender");
  });

  it("recognises each peace keyword", () => {
    for (const message of [
      "I propose a truce",
      "can we ceasefire",
      "cease-fire now",
      "let us have peace",
    ])
      expect(interpretDiplomacy(message).type).toBe("truce");
  });

  it("ignores messages with no peace intent", () => {
    for (const message of [
      "I will burn your outposts",
      "how many troops do you have",
      "",
    ])
      expect(interpretDiplomacy(message).type).toBe("unknown");
  });

  it("extracts explicit duration and derives an unspecified duration from the board", () => {
    expect(interpretDiplomacy("truce for 3 turns")).toMatchObject({ duration: 3 });
    expect(interpretDiplomacy("truce for 1 round")).toMatchObject({ duration: 1 });
    expect(interpretDiplomacy("truce for three turns")).toMatchObject({ duration: 3 });
    expect(interpretDiplomacy("truce for 3")).toMatchObject({ duration: 3 });
    expect(interpretDiplomacy("peace for one round")).toMatchObject({ duration: 1 });
    expect(interpretDiplomacy("truce please")).toMatchObject({ duration: chooseRubyTruceDuration({}) });
  });

  it("clamps durations outside the agreed one-to-three range", () => {
    expect(interpretDiplomacy("truce for 9 turns")).toMatchObject({ duration: 3 });
  });

  it("leaves ordinary conversation outside the tribute path", () => {
    expect(
      interpretDiplomacy(
        "Ruby, your troops at S2 look frightening.",
        tributeBoard(),
      ).type,
    ).toBe("unknown");
  });

  it("builds a deterministic tribute draft from compact monument IDs", () => {
    const intent = interpretDiplomacy(
      "I offer 4 troops from S2 if you spare H3 for 3 turns.",
      tributeBoard(),
    );
    expect(intent).toEqual({
      type: "tribute",
      direction: "offer",
      troops: 4,
      source: "S2",
      requestedSpare: "H3",
      duration: 3,
    });
  });

  it("grounds readable monument names to their stable IDs", () => {
    const intent = interpretDiplomacy(
      "I offer 4 troops from Station 2 if you protect Home 3 for 2 turns.",
      tributeBoard(),
    );
    expect(intent).toMatchObject({
      type: "tribute",
      source: "S2",
      requestedSpare: "H3",
      duration: 2,
    });
  });

  it("grounds my castle from battle metadata without a visible castle ID", () => {
    const intent = interpretDiplomacy(
      "I offer 4 troops from my castle if you protect H3 for 2 turns.",
      tributeBoard(),
    );
    expect(intent).toMatchObject({
      type: "tribute",
      source: "Your Castle",
      requestedSpare: "H3",
      duration: 2,
    });
  });

  it("reads her letter as the queen's place, and my letter as yours", () => {
    const board: BattleState = {
      monuments: [
        {
          name: "P-C",
          id: "P-C",
          displayName: "C",
          origin: "player",
          owner: "player",
          troops: 4,
          kind: "home",
          aliases: placeAliases("C", "player", "Ruby"),
        },
        {
          name: "R-A",
          id: "R-A",
          displayName: "A",
          origin: "ruby",
          owner: "ruby",
          troops: 3,
          kind: "outpost",
          aliases: placeAliases("A", "ruby", "Ruby"),
        },
      ],
    };
    expect(
      interpretDiplomacy(
        "I offer 2 troops from my C if you spare the queen's A for 3 turns.",
        board,
      ),
    ).toMatchObject({
      type: "tribute",
      source: "P-C",
      requestedSpare: "R-A",
      duration: 3,
    });
    expect(
      interpretDiplomacy("I want to attack the queen's A", board).type,
    ).toBe("unknown");
  });

  it("asks for only the missing tribute terms instead of guessing them", () => {
    const intent = interpretDiplomacy(
      "I offer troops from S2.",
      tributeBoard(),
    );
    expect(intent.type).toBe("tribute_clarify");
    if (intent.type === "tribute_clarify")
      expect(intent.missing).toEqual([
        "a troop amount",
        "what you want Ruby to spare",
        "a duration of 1 to 3 turns",
      ]);
  });

  it("reads a troop bribe for a truce as collateral, not a half-finished tribute", () => {
    expect(
      interpretDiplomacy(
        "I offer 1 troops from my H3 for a truce.",
        tributeBoard(),
      ),
    ).toMatchObject({
      type: "truce",
      collateral: 1,
      collateralSource: "H3",
    });
    expect(
      interpretDiplomacy(
        "I offer 2 troops from H3 as collateral for a 3 turn truce.",
        tributeBoard(),
      ),
    ).toMatchObject({
      type: "truce",
      collateral: 2,
      collateralSource: "H3",
      duration: 3,
    });
    const letterBoard: BattleState = {
      monuments: [
        {
          name: "P-J",
          id: "P-J",
          displayName: "J",
          origin: "player",
          owner: "player",
          troops: 4,
          kind: "home",
          aliases: placeAliases("J", "player", "Ruby"),
        },
        {
          name: "Empress Ruby Palace",
          owner: "ruby",
          troops: 8,
          kind: "castle",
        },
      ],
    };
    expect(
      interpretDiplomacy(
        "I offer 1 troops from my J for a truce.",
        letterBoard,
      ),
    ).toMatchObject({
      type: "truce",
      collateral: 1,
      collateralSource: "P-J",
    });
  });
});

describe("surrender", () => {
  it("requires a final confirmation before ending the battle", () => {
    const offered = negotiateDiplomacy(
      board(9, 9),
      "I surrender.",
      fresh(),
      initialRubyCognition(),
    );
    expect(offered.surrenderTerms).toBeDefined();
    expect(offered.state.deals[0].clauses).toEqual([
      { kind: "surrender", from: "player" },
    ]);

    const unconfirmed = negotiateDiplomacy(
      board(9, 9),
      "I accept.",
      offered.state,
      initialRubyCognition(),
    );
    expect(unconfirmed.battleOutcome).toBeUndefined();

    const sealed = negotiateDiplomacy(
      board(9, 9),
      "__confirm_surrender__",
      offered.state,
      initialRubyCognition(),
    );
    expect(sealed.battleOutcome).toBe("defeat");
    expect(sealed.dealAccepted?.status).toBe("active");
  });

  it("refuses a winning player's surrender during siege", () => {
    // 10 player / 4 ruby → siege, pressure on ruby; only she may open.
    const siegeBoard: BattleState = {
      monuments: [
        ...Array.from({ length: 9 }, (_, i) => ({
          name: `P${i}`,
          owner: "player" as const,
          troops: 3,
          kind: "home" as const,
        })),
        { name: "Your Castle", owner: "player", troops: 6, kind: "castle" },
        ...Array.from({ length: 3 }, (_, i) => ({
          name: `R${i}`,
          owner: "ruby" as const,
          troops: 3,
          kind: "outpost" as const,
        })),
        {
          name: "Empress Ruby Palace",
          owner: "ruby",
          troops: 8,
          kind: "castle",
        },
      ],
    };
    const refused = negotiateDiplomacy(
      siegeBoard,
      "I surrender.",
      fresh(),
      initialRubyCognition(),
    );
    expect(refused.surrenderTerms).toBeUndefined();
    expect(refused.reply).toMatch(/only I can offer to surrender|can’t surrender right now/i);
    expect(
      proposeRubyDealFromBrain(siegeBoard, fresh(), initialRubyCognition(), {
        act: "demand_surrender",
      }),
    ).toBeUndefined();
  });
});

describe("tribute negotiation", () => {
  it("quotes a single pikeman only after an honored sealed march",()=>{
    for(const sealedWord of [1,0,-1]){
      const board=tributeBoard(),before=structuredClone(board);
      const result=negotiateDiplomacy(board,"I offer 1 troop from my castle if you spare S2 for 1 turn.",
        fresh(),{...initialRubyCognition(),sealedWord});
      expect(result.tributeTerms).toMatchObject({troops:2-sealedWord,duration:1,protectedMonument:"S2",countered:sealedWord!==1});
      expect(board).toEqual(before);
    }
  });
  it("quotes two pikemen for one reply at an outpost, even against a confident rival", () => {
    const result = negotiateDiplomacy(tributeBoard(), "I offer 2 troops from my castle if you spare S2 for 1 turn.",
      fresh(), { ...initialRubyCognition(), confidence: .9 });
    expect(result.tributeTerms).toMatchObject({ troops: 2, duration: 1, protectedMonument: "S2", countered: false });
  });
  it("prices an offer into Ruby terms without moving troops before acceptance", () => {
    const result = negotiateDiplomacy(
      tributeBoard(),
      "I offer 4 troops from S2 if you spare H3 for 3 turns.",
      fresh(),
      initialRubyCognition(),
    );
    expect(result.tributeDraft).toEqual({
      direction: "offer",
      troops: 4,
      source: "S2",
      requestedSpare: "H3",
      duration: 3,
    });
    expect(result.tributeTerms).toMatchObject({
      troops: 6,
      source: "S2",
      protectedMonument: "H3",
      duration: 3,
      countered: true,
    });
    expect(result.state.deals[0].status).toBe("countered");
    expect(result.reply).toMatch(/You pay 6 troops from Station S2/);
    expect(result.reply).toMatch(/will not attack Home H3/);
  });

  it("does not turn a request to spare a bridge into a player pledge", () => {
    const state = fresh();
    const result = negotiateDiplomacy(tributeBoard(), "Spare the south bridge for four turns", state, initialRubyCognition());
    expect(result.reply).toContain("Ask for a truce");
    expect(result.state.bridgePledges).toEqual(state.bridgePledges);
    expect(interpretDiplomacy("I won't cross the south bridge")).toMatchObject({ type: "bridge_pledge", bridgeIndex: 1 });
  });

  it.each([
    "What does this deal cost?", "I don't accept.", "I accept if you pay me instead",
    "What if I refuse?", "Don't cancel the deal", "Deal?", "yes, but only 2 troops",
  ])("keeps the counteroffer open for %s", message => {
    const field = tributeBoard();
    const offered = negotiateDiplomacy(field, "I offer 4 troops from S2 if you spare H3 for 3 turns.", fresh(), initialRubyCognition());
    const review = negotiateDiplomacy(field, message, offered.state, offered.cognition);
    expect(review.tributeTransfer).toBeUndefined();
    expect(review.state.deals).toEqual(offered.state.deals);
    expect(review.reply).toMatch(/6 .*Station S2.*Home H3.*3 turns/i);
  });

  it.each(["__confirm_truce__", "__confirm_surrender__"])("never pays tribute for a stale %s", message => {
    const field = tributeBoard();
    const offered = negotiateDiplomacy(field, "I offer 4 troops from S2 if you spare H3 for 3 turns.", fresh(), initialRubyCognition());
    const result = negotiateDiplomacy(field, message, offered.state, offered.cognition);
    expect(result.tributeTransfer).toBeUndefined();
    expect(result.state.deals).toEqual(offered.state.deals);
    expect(result.reply).toMatch(/review the current offer/i);
  });

  it("activates accepted terms and returns the deterministic troop transfer", () => {
    const offered = negotiateDiplomacy(
      tributeBoard(),
      "I offer 6 troops from S2 if you spare H3 for 3 turns.",
      fresh(),
      initialRubyCognition(),
    );
    const accepted = negotiateDiplomacy(
      tributeBoard(),
      "I accept your tribute terms.",
      offered.state,
      initialRubyCognition(),
    );
    expect(accepted.dealAccepted?.status).toBe("active");
    expect(accepted.tributeTransfer).toEqual({
      from: "S2",
      to: "Empress Ruby Palace",
      troops: 6,
    });
    expect(accepted.reply).toMatch(/deal accepted/i);
  });

  it("keeps Ruby tribute terms open across turn advancement until the player decides", () => {
    const offered = negotiateDiplomacy(
      tributeBoard(),
      "I offer 4 troops from S2 if you spare H3 for 3 turns.",
      fresh(),
      initialRubyCognition(),
    );
    const advanced = advanceDiplomacyTurn(
      offered.state,
      initialRubyCognition(),
    );
    expect(advanced.state.deals[0].status).toBe("countered");
    expect(advanced.events).toEqual([]);
  });
});

describe("clause timing", () => {
  it("binds ongoing clauses to the life of the deal and resolves the rest at once", () => {
    expect(clauseTiming("ceasefire")).toBe("ongoing");
    expect(clauseTiming("spare")).toBe("ongoing");
    for (const kind of ["tribute", "cede", "surrender"] as const)
      expect(clauseTiming(kind)).toBe("immediate");
  });
});

describe("readDiplomacyState", () => {
  it("produces a usable state from nothing", () => {
    expect(readDiplomacyState(null)).toEqual({
      turn: 1,
      deals: [],
      history: [],
      lastProposalTurn: undefined,
      memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 },
    });
  });

  it("repairs out-of-range fields", () => {
    const state = readDiplomacyState({
      turn: -8,
      memory: { playerHonoredDeals: -3, playerBrokeDeals: 2.7 },
    });
    expect(state.turn).toBe(1);
    expect(state.memory).toEqual({
      playerHonoredDeals: 0,
      playerBrokeDeals: 2,
    });
  });

  it("discards a deal with no recognisable clause", () => {
    expect(
      readDiplomacyState({
        turn: 2,
        deals: [
          { id: "d1", clauses: [{ kind: "mind-control" }], status: "active" },
        ],
      }).deals,
    ).toEqual([]);
  });

  it("discards a deal with no id", () => {
    expect(
      readDiplomacyState({
        turn: 2,
        deals: [{ clauses: [{ kind: "ceasefire" }], status: "active" }],
      }).deals,
    ).toEqual([]);
  });

  it("caps a hand-edited expiry at the agreed three-turn maximum", () => {
    const state = readDiplomacyState({
      turn: 2,
      deals: [
        {
          id: "d1",
          clauses: [{ kind: "ceasefire" }],
          status: "active",
          proposedOnTurn: 2,
          expiry: { endsAfterTurn: 9999 },
        },
      ],
    });
    expect(state.deals[0].expiry).toEqual({ endsAfterTurn: 4 });
  });

  it("falls back to a proposed status when given an unknown one", () => {
    expect(
      readDiplomacyState({
        turn: 1,
        deals: [
          { id: "d1", clauses: [{ kind: "ceasefire" }], status: "victorious" },
        ],
      }).deals[0].status,
    ).toBe("proposed");
  });

  it("sanitises clause payloads rather than trusting them", () => {
    const state = readDiplomacyState({
      turn: 1,
      deals: [
        {
          id: "d1",
          status: "active",
          clauses: [{ kind: "tribute", from: "nobody", troops: -9 }],
        },
      ],
    });
    expect(state.deals[0].clauses[0]).toEqual({
      kind: "tribute",
      from: "player",
      troops: 0,
    });
  });

  it("drops a territorial clause that names no monument", () => {
    expect(
      readDiplomacyState({
        turn: 1,
        deals: [
          {
            id: "d1",
            status: "active",
            clauses: [{ kind: "cede", from: "ruby" }],
          },
        ],
      }).deals,
    ).toEqual([]);
  });

  it("keeps the audit history bounded", () => {
    const history = Array.from({ length: 200 }, (_, index) => ({
      turn: 1,
      type: "proposed",
      summary: `event ${index}`,
    }));
    const state = readDiplomacyState({ turn: 1, history });
    expect(state.history).toHaveLength(60);
    expect(state.history.at(-1)?.summary).toBe("event 199");
  });

  it("rebuilds a truce saved before the deal schema existed", () => {
    const state = readDiplomacyState({
      turn: 3,
      truce: { endsAfterTurn: 4, proposedBy: "player", duration: 2 },
    });
    expect(state.deals).toHaveLength(1);
    expect(state.deals[0].clauses).toEqual([{ kind: "ceasefire" }]);
    expect(state.deals[0].status).toBe("active");
    expect(ceasefireTurnsRemaining(state)).toBe(2);
  });

  it("marks a legacy truce that had already run out as honoured", () => {
    const state = readDiplomacyState({
      turn: 9,
      truce: { endsAfterTurn: 4, proposedBy: "player", duration: 2 },
    });
    expect(state.deals[0].status).toBe("honored");
    expect(attacksBlockedByTruce(state)).toBe(false);
  });
});

describe("ceasefire lifecycle", () => {
  it("covers exactly the agreed number of turns", () => {
    const turnOne = truced(1, 2);
    expect(attacksBlockedByTruce(turnOne)).toBe(true);
    expect(ceasefireTurnsRemaining(turnOne)).toBe(2);

    const turnTwo = advanceDiplomacyTurn(turnOne).state;
    expect(turnTwo.turn).toBe(2);
    expect(attacksBlockedByTruce(turnTwo)).toBe(true);

    const turnThree = advanceDiplomacyTurn(turnTwo).state;
    expect(turnThree.turn).toBe(3);
    expect(attacksBlockedByTruce(turnThree)).toBe(false);
    expect(turnThree.deals[0].status).toBe("honored");
  });

  it("announces the expiry once, on the turn hostilities resume", () => {
    const { events } = advanceDiplomacyTurn(truced(2, 2));
    expect(events).toHaveLength(1);
    expect(events[0].summary).toBe("TRUCE OVER — HOSTILITIES RESUME");
    expect(events[0].type).toBe("expired");
  });

  it("does not announce anything while the truce still holds", () => {
    expect(advanceDiplomacyTurn(truced(1, 3)).events).toEqual([]);
  });

  it("credits trust and the honoured tally when it runs to term", () => {
    const { state, cognition } = advanceDiplomacyTurn(
      truced(2, 2),
      initialRubyCognition(),
    );
    expect(cognition.trust).toBeGreaterThan(0);
    expect(state.memory.playerHonoredDeals).toBe(1);
  });

  it("records the parameter movement alongside the event", () => {
    const { events } = advanceDiplomacyTurn(
      truced(2, 2),
      initialRubyCognition(),
    );
    expect(events[0].cognitionDelta?.trust).toBeGreaterThan(0);
  });

  it("never credits the same deal twice", () => {
    const once = advanceDiplomacyTurn(truced(2, 2), initialRubyCognition());
    const twice = advanceDiplomacyTurn(once.state, once.cognition);
    expect(twice.state.memory.playerHonoredDeals).toBe(1);
    expect(twice.events).toEqual([]);
  });

  it("treats a one-turn truce as covering only the turn it was struck", () => {
    const struck = fresh({
      turn: 5,
      deals: [{ ...ceasefire(5, 5), clauses: [{ kind: "ceasefire" }] }],
    });
    expect(attacksBlockedByTruce(struck)).toBe(true);
    expect(attacksBlockedByTruce(advanceDiplomacyTurn(struck).state)).toBe(
      false,
    );
  });

  it("reports no block when there is no deal at all", () => {
    expect(attacksBlockedByTruce(fresh())).toBe(false);
    expect(attacksBlockedByTruce(undefined)).toBe(false);
    expect(ceasefireTurnsRemaining(fresh())).toBe(0);
  });
});

describe("breachCeasefire", () => {
  it("ends the deal and counts the betrayal", () => {
    const { state } = breachCeasefire(truced(1, 3), initialRubyCognition());
    expect(state.deals[0].status).toBe("breached");
    expect(state.memory.playerBrokeDeals).toBe(1);
    expect(attacksBlockedByTruce(state)).toBe(false);
  });

  it("costs the player trust and marks them treacherous", () => {
    const { cognition } = breachCeasefire(truced(1, 3), initialRubyCognition());
    expect(cognition.trust).toBeLessThan(0);
    expect(cognition.perceivedPlayerTreachery).toBeGreaterThan(0.35);
  });

  it("records the breach in the audit history", () => {
    const { state, events } = breachCeasefire(
      truced(1, 3),
      initialRubyCognition(),
    );
    expect(events[0].type).toBe("breached");
    expect(state.history.at(-1)?.type).toBe("breached");
  });

  it("is inert when no ceasefire is standing", () => {
    const before = fresh();
    const { state, events } = breachCeasefire(before, initialRubyCognition());
    expect(events).toEqual([]);
    expect(state.memory.playerBrokeDeals).toBe(0);
  });

  it("never leaves a breached deal creditable as honoured", () => {
    const { state, cognition } = breachCeasefire(
      truced(1, 3),
      initialRubyCognition(),
    );
    const advanced = advanceDiplomacyTurn(
      advanceDiplomacyTurn(state, cognition).state,
    );
    expect(advanced.state.memory.playerHonoredDeals).toBe(0);
  });
});

const calm = initialRubyCognition();
const noMemory = { playerHonoredDeals: 0, playerBrokeDeals: 0 };
const offer = (overrides: Partial<OfferContext> = {}): OfferContext => ({
  balance: 0,
  territoryEdge: 0,
  cognition: calm,
  memory: noMemory,
  ...overrides,
});

describe("priceTruce", () => {
  it("charges more for a longer pause", () => {
    expect(priceTruce(3, offer()).price).toBeGreaterThan(
      priceTruce(1, offer()).price,
    );
  });

  it("charges more the further ahead she is on troops and ground", () => {
    expect(priceTruce(2, offer({ balance: 8 })).price).toBeGreaterThan(
      priceTruce(2, offer()).price,
    );
    expect(priceTruce(2, offer({ territoryEdge: 4 })).price).toBeGreaterThan(
      priceTruce(2, offer()).price,
    );
  });

  it("charges more while the battle already flows her way", () => {
    expect(
      priceTruce(2, offer({ cognition: { ...calm, momentum: 0.4 } })).price,
    ).toBeGreaterThan(priceTruce(2, offer()).price);
  });

  it("raises what she will pay when she is desperate or squeezed", () => {
    expect(
      priceTruce(2, offer({ cognition: { ...calm, desperation: 0.8 } }))
        .tolerance,
    ).toBeGreaterThan(priceTruce(2, offer()).tolerance);
    expect(
      priceTruce(2, offer({ cognition: { ...calm, territorialPressure: 0.8 } }))
        .tolerance,
    ).toBeGreaterThan(priceTruce(2, offer()).tolerance);
  });

  it("lowers what she will pay when she is confident", () => {
    expect(
      priceTruce(2, offer({ cognition: { ...calm, confidence: 0.8 } }))
        .tolerance,
    ).toBeLessThan(priceTruce(2, offer()).tolerance);
  });

  it("weighs the player record of kept and broken deals", () => {
    expect(
      priceTruce(
        2,
        offer({ memory: { playerHonoredDeals: 2, playerBrokeDeals: 0 } }),
      ).tolerance,
    ).toBeGreaterThan(priceTruce(2, offer()).tolerance);
    expect(
      priceTruce(
        2,
        offer({ memory: { playerHonoredDeals: 0, playerBrokeDeals: 2 } }),
      ).tolerance,
    ).toBeLessThan(priceTruce(2, offer()).tolerance);
  });

  it("does not let a long record of either side run away with the price", () => {
    const many = priceTruce(
      2,
      offer({ memory: { playerHonoredDeals: 500, playerBrokeDeals: 0 } }),
    ).tolerance;
    const capped = priceTruce(
      2,
      offer({ memory: { playerHonoredDeals: 3, playerBrokeDeals: 0 } }),
    ).tolerance;
    expect(many).toBe(capped);
  });
});

describe("evaluateTruceOffer", () => {
  it("only ever returns one of the four legal answers", () => {
    const legal = ["accept", "counter", "reject", "delay"];
    for (const requested of [1, 2, 3])
      for (const balance of [-20, -3, 0, 2, 5, 9, 30])
        for (const trust of [-1, 0, 0.5, 1])
          for (const momentum of [-1, 0, 0.6])
            for (const territoryEdge of [-4, 0, 4]) {
              const outcome = evaluateTruceOffer(
                requested,
                offer({
                  balance,
                  territoryEdge,
                  cognition: { ...calm, trust, momentum },
                }),
              );
              expect(legal).toContain(outcome.kind);
              if (outcome.kind === "accept" || outcome.kind === "counter")
                expect(truceSpans).toContain(outcome.duration);
            }
  });

  it("never counteroffers something longer than the player asked for", () => {
    for (const requested of [1, 2, 3])
      for (const balance of [0, 2, 4, 6, 8]) {
        const outcome = evaluateTruceOffer(requested, offer({ balance }));
        if (outcome.kind === "counter")
          expect(outcome.duration).toBeLessThan(requested);
      }
  });

  it("takes the offer outright when the player already holds the field", () => {
    expect(evaluateTruceOffer(3, offer({ balance: -12 })).kind).toBe("accept");
  });

  it("will not take an oathbreaker's word, but will take their troops", () => {
    // This was a flat refusal, and it was right while a player who had broken
    // faith had nothing to offer but words she had already discounted. With
    // collateral in the vocabulary, refusing outright would leave the clause
    // unreachable for the one player it exists for — so her price goes from
    // "no" to "security", which is a harder bargain than an honest player gets.
    const answer = evaluateTruceOffer(
      1,
      offer({ balance: -30, cognition: { ...calm, perceivedPlayerTreachery: 0.6 } }),
    );
    expect(answer.kind).not.toBe("reject");
    expect(answer).toMatchObject({ collateral: expect.any(Number) });
  });

  it("asks nothing of a player who has kept faith", () => {
    expect(evaluateTruceOffer(1, offer({ balance: -30, cognition: calm })))
      .not.toHaveProperty("collateral");
  });

  it("withholds an answer while the battle is swinging hard", () => {
    expect(
      evaluateTruceOffer(2, offer({ cognition: { ...calm, momentum: 0.8 } }))
        .kind,
    ).toBe("delay");
    expect(
      evaluateTruceOffer(2, offer({ cognition: { ...calm, momentum: -0.8 } }))
        .kind,
    ).toBe("delay");
  });

  it("prices a longer pause higher than a shorter one", () => {
    const edge = offer({ balance: 3, cognition: { ...calm, trust: 0.5 } });
    expect(evaluateTruceOffer(1, edge).kind).toBe("accept");
    expect(evaluateTruceOffer(3, edge).kind).toBe("counter");
  });

  it("buys peace when she is losing that she would refuse when winning", () => {
    const ahead = offer({ balance: 5 });
    expect(evaluateTruceOffer(2, ahead).kind).toBe("reject");
    expect(
      evaluateTruceOffer(2, {
        ...ahead,
        cognition: { ...calm, desperation: 0.9, territorialPressure: 0.7 },
      }).kind,
    ).toBe("accept");
  });

  it("turns cold when a confident queen is asked for the same terms", () => {
    const even = offer();
    expect(evaluateTruceOffer(2, even).kind).toBe("accept");
    expect(
      evaluateTruceOffer(2, {
        ...even,
        cognition: { ...calm, confidence: 0.9 },
      }).kind,
    ).toBe("reject");
  });

  it("remembers a broken deal even after suspicion has faded", () => {
    const even = offer();
    expect(evaluateTruceOffer(2, even).kind).toBe("accept");
    expect(
      evaluateTruceOffer(2, {
        ...even,
        memory: { playerHonoredDeals: 0, playerBrokeDeals: 2 },
      }).kind,
    ).toBe("reject");
  });
});

describe("counteroffers", () => {
  const countered = () =>
    negotiateDiplomacy(board(12, 9), "truce for 3 turns", fresh(), {
      ...initialRubyCognition(),
      trust: 0.5,
    });

  it("offers a shorter truce of her own rather than refusing", () => {
    const result = countered();
    expect(result.outcome).toEqual({ kind: "counter", duration: 1 });
    expect(result.state.deals.at(-1)?.status).toBe("countered");
    expect(result.state.deals.at(-1)?.proposedBy).toBe("ruby");
  });

  it("does not take effect until the player agrees", () => {
    expect(attacksBlockedByTruce(countered().state)).toBe(false);
  });

  it("comes into force the moment the player agrees", () => {
    const sealed = negotiateDiplomacy(
      board(12, 9),
      "__confirm_truce__",
      countered().state,
      initialRubyCognition(),
    );
    expect(sealed.dealAccepted?.status).toBe("active");
    expect(attacksBlockedByTruce(sealed.state)).toBe(true);
  });

  it("lets the player agree on the same turn it was offered", () => {
    const offered = countered().state;
    expect(offered.lastProposalTurn).toBe(offered.turn);
    expect(
      negotiateDiplomacy(
        board(12, 9),
        "__confirm_truce__",
        offered,
        initialRubyCognition(),
      )
        .dealAccepted,
    ).toBeDefined();
  });

  it("keeps the counteroffer open while the player decides", () => {
    const advanced = advanceDiplomacyTurn(
      countered().state,
      initialRubyCognition(),
    );
    expect(advanced.state.deals.at(-1)?.status).toBe("countered");
    expect(advanced.events).toEqual([]);
    expect(
      negotiateDiplomacy(
        board(12, 9),
        "__confirm_truce__",
        advanced.state,
        initialRubyCognition(),
      ).dealAccepted,
    ).toBeDefined();
  });

  it("records the counteroffer in the audit history", () => {
    expect(countered().state.history.map((event) => event.type)).toEqual([
      "proposed",
      "countered",
    ]);
  });

  it("carries the asked length so the player sees the cut", () => {
    const result = countered();
    expect(result.truceTerms).toMatchObject({
      askedDuration: 3,
      duration: 1,
      countered: true,
    });
  });

  it("cuts a long affordable ask when she is confident", () => {
    // Soft accept of a 3-turn pause taught the player to ask high. Confident
    // queens now counter shorter even when pricing says they could accept.
    const outcome = evaluateTruceOffer(3, offer({
      balance: -4,
      cognition: { ...calm, confidence: 0.5, desperation: 0 },
    }));
    expect(outcome).toEqual({ kind: "counter", duration: 2 });
  });

  it("marks accept-with-collateral as a countered card, not a soft yes", () => {
    const field: BattleState = {
      monuments: [
        { name: "Empress Ruby Palace", owner: "ruby", troops: 8, kind: "castle" },
        { name: "H1", owner: "player", troops: 6, kind: "home" },
        { name: "Your Castle", owner: "player", troops: 4, kind: "castle" },
      ],
    };
    const result = negotiateDiplomacy(
      field,
      "truce for 2 turns",
      fresh(),
      { ...initialRubyCognition(), perceivedPlayerTreachery: 0.6, desperation: 0.9 },
      { verdict: "accept", troops: 3 },
    );
    expect(result.truceTerms?.countered).toBe(true);
    expect(result.truceTerms?.collateral).toBe(3);
    expect(result.truceTerms?.askedDuration).toBe(2);
    expect(result.state.deals.at(-1)?.status).toBe("countered");
  });

  it("says so plainly when there is nothing to agree to", () => {
    const result = negotiateDiplomacy(
      board(9, 9),
      "agreed",
      fresh(),
      initialRubyCognition(),
    );
    expect(result.intent.type).toBe("accept");
    expect(result.dealAccepted).toBeUndefined();
    expect(result.reply).toMatch(/haven’t made an offer/i);
  });

  it("requires the terms card confirmation to activate a truce", () => {
    const result = negotiateDiplomacy(
      board(12, 9),
      "agreed",
      countered().state,
      initialRubyCognition(),
    );
    expect(result.dealAccepted).toBeUndefined();
    expect(result.reply).toMatch(/seal button/i);
  });

  it("reads a message naming a truce as a fresh proposal, not an agreement", () => {
    expect(interpretDiplomacy("yes, a truce").type).toBe("truce");
  });
});

describe("delay", () => {
  it("leaves no deal on the record but still spends the turn", () => {
    const result = negotiateDiplomacy(board(9, 9), "truce", fresh(), {
      ...initialRubyCognition(),
      momentum: 0.9,
    });
    expect(result.outcome?.kind).toBe("delay");
    expect(result.state.deals).toEqual([]);
    expect(result.state.lastProposalTurn).toBe(1);
    expect(result.state.history.map((event) => event.type)).toEqual([
      "proposed",
      "delayed",
    ]);
  });
});

describe("negotiateDiplomacy", () => {
  it("shows terms for an accepted truce before it becomes active", () => {
    const result = negotiateDiplomacy(
      board(9, 9),
      "truce for 2 turns",
      fresh(),
      initialRubyCognition(),
    );
    expect(result.truceTerms).toMatchObject({ duration: 2, countered: false });
    expect(result.state.deals.at(-1)?.clauses).toEqual([{ kind: "ceasefire" }]);
    expect(result.state.deals.at(-1)?.status).toBe("proposed");
    expect(attacksBlockedByTruce(result.state)).toBe(false);
  });

  it("refuses while she is comfortably ahead", () => {
    const result = negotiateDiplomacy(
      board(20, 4),
      "truce",
      fresh(),
      initialRubyCognition(),
    );
    expect(result.dealAccepted).toBeUndefined();
    expect(attacksBlockedByTruce(result.state)).toBe(false);
  });

  it("keeps a refused deal on the record as rejected", () => {
    const result = negotiateDiplomacy(
      board(20, 4),
      "truce",
      fresh(),
      initialRubyCognition(),
    );
    expect(result.state.deals.at(-1)?.status).toBe("rejected");
    expect(result.state.history.map((event) => event.type)).toEqual([
      "proposed",
      "rejected",
    ]);
  });

  it("records an accepted truce request as terms awaiting confirmation", () => {
    const result = negotiateDiplomacy(
      board(9, 9),
      "truce",
      fresh(),
      initialRubyCognition(),
    );
    expect(result.state.history.map((event) => event.type)).toEqual([
      "proposed",
      "proposed",
    ]);
  });

  it("softens from refusal to counteroffer to acceptance as trust is earned", () => {
    const ahead = board(12, 9);
    const answer = (trust: number) =>
      negotiateDiplomacy(ahead, "truce for 2 turns", fresh(), {
        ...initialRubyCognition(),
        trust,
      }).outcome?.kind;
    expect(answer(0)).toBe("reject");
    expect(answer(0.5)).toBe("counter");
    expect(answer(1)).toBe("accept");
  });

  it("refuses outright once she believes the player is treacherous", () => {
    expect(
      negotiateDiplomacy(board(9, 9), "truce", fresh(), {
        ...initialRubyCognition(),
        perceivedPlayerTreachery: 0.8,
      }).dealAccepted,
    ).toBeUndefined();
  });

  it("allows only one proposal per turn", () => {
    const first = negotiateDiplomacy(
      board(20, 4),
      "truce",
      fresh(),
      initialRubyCognition(),
    );
    const second = negotiateDiplomacy(
      board(9, 9),
      "truce",
      first.state,
      initialRubyCognition(),
    );
    expect(second.dealAccepted).toBeUndefined();
    expect(second.reply).toMatch(/one offer per turn/i);
  });

  it("declines to renegotiate while a truce already stands", () => {
    const result = negotiateDiplomacy(
      board(9, 9),
      "truce",
      truced(2, 3),
      initialRubyCognition(),
    );
    expect(result.dealAccepted).toBeUndefined();
    expect(result.reply).toMatch(/truce stands/i);
  });

  it("asks for clarification instead of guessing at an unclear message", () => {
    const result = negotiateDiplomacy(
      board(9, 9),
      "your walls look weak",
      fresh(),
      initialRubyCognition(),
    );
    expect(result.intent.type).toBe("unknown");
    expect(result.state.lastProposalTurn).toBeUndefined();
    expect(result.state.history).toEqual([]);
  });

  it("never lets a rejection disturb the truce that is already active", () => {
    const active = truced(2, 4);
    expect(
      negotiateDiplomacy(board(30, 1), "truce", active, initialRubyCognition())
        .state.deals,
    ).toEqual(active.deals);
  });

  it("gives every deal in a battle its own id", () => {
    const first = negotiateDiplomacy(
      board(20, 4),
      "truce",
      fresh(),
      initialRubyCognition(),
    ).state;
    const second = negotiateDiplomacy(
      board(20, 4),
      "truce",
      { ...first, turn: 2 },
      initialRubyCognition(),
    ).state;
    expect(new Set(second.deals.map((deal) => deal.id)).size).toBe(
      second.deals.length,
    );
  });
});

describe("validateDeal", () => {
  const field: BattleState = {
    monuments: [
      { name: "Empress Ruby Palace", owner: "ruby", troops: 6, kind: "castle" },
      { name: "Ruby Outpost 1", owner: "ruby", troops: 2, kind: "outpost" },
      { name: "Your Castle", owner: "player", troops: 5, kind: "castle" },
    ],
  };
  const deal = (
    clauses: Deal["clauses"],
    overrides: Partial<Deal> = {},
  ): Deal => ({
    id: "d1",
    proposedBy: "player",
    clauses,
    status: "proposed",
    proposedOnTurn: 1,
    ...overrides,
  });

  it("passes a plain ceasefire with nothing standing against it", () => {
    expect(validateDeal(deal([{ kind: "ceasefire" }]), field, fresh())).toEqual(
      { ok: true },
    );
  });

  it("refuses a second ceasefire while one already stands", () => {
    const result = validateDeal(
      deal([{ kind: "ceasefire" }]),
      field,
      truced(1, 3),
    );
    expect(result).toEqual({ ok: false, reason: "we already have a truce" });
  });

  it("refuses terms naming a monument that is not on the field", () => {
    expect(
      validateDeal(
        deal([{ kind: "cede", from: "player", monument: "Cloud Fortress" }]),
        field,
        fresh(),
      ).ok,
    ).toBe(false);
  });

  it("refuses to cede ground the party does not hold", () => {
    expect(
      validateDeal(
        deal([{ kind: "cede", from: "player", monument: "Ruby Outpost 1" }]),
        field,
        fresh(),
      ).ok,
    ).toBe(false);
    expect(
      validateDeal(
        deal([{ kind: "cede", from: "ruby", monument: "Ruby Outpost 1" }]),
        field,
        fresh(),
      ).ok,
    ).toBe(true);
  });

  it("refuses tribute larger than the party can pay", () => {
    expect(
      validateDeal(
        deal([{ kind: "tribute", from: "player", troops: 500 }]),
        field,
        fresh(),
      ).ok,
    ).toBe(false);
    expect(
      validateDeal(
        deal([{ kind: "tribute", from: "player", troops: 4 }]),
        field,
        fresh(),
      ).ok,
    ).toBe(true);
  });

  it("refuses a deal that both pauses the war and ends it", () => {
    expect(
      validateDeal(
        deal([{ kind: "ceasefire" }, { kind: "surrender", from: "player" }]),
        field,
        fresh(),
      ).ok,
    ).toBe(false);
  });

  it("refuses two clauses fighting over the same monument", () => {
    expect(
      validateDeal(
        deal([
          { kind: "cede", from: "ruby", monument: "Ruby Outpost 1" },
          { kind: "spare", from: "player", monument: "Ruby Outpost 1" },
        ]),
        field,
        fresh(),
      ).ok,
    ).toBe(false);
  });

  it("refuses a surrender from a side that holds nothing", () => {
    const routed: BattleState = {
      monuments: [
        { name: "Your Castle", owner: "player", troops: 5, kind: "castle" },
      ],
    };
    expect(
      validateDeal(deal([{ kind: "surrender", from: "ruby" }]), routed, fresh())
        .ok,
    ).toBe(false);
  });

  it("refuses a deal that expires before it begins", () => {
    expect(
      validateDeal(
        deal([{ kind: "ceasefire" }], {
          proposedOnTurn: 5,
          expiry: { endsAfterTurn: 2 },
        }),
        field,
        fresh(),
      ).ok,
    ).toBe(false);
  });

  it("refuses a deal carrying no clause at all", () => {
    expect(validateDeal(deal([]), field, fresh()).ok).toBe(false);
  });
});

describe("proposeRubyDeal", () => {
  const losing = {
    ...initialRubyCognition(),
    desperation: 0.8,
    territorialPressure: 0.6,
  };
  const field = board(4, 16);

  it("opens a negotiation herself when the battle is going against her", () => {
    const offer = proposeRubyDeal(field, fresh(), losing);
    expect(offer?.state.deals.at(-1)?.proposedBy).toBe("ruby");
    expect(offer?.state.deals.at(-1)?.status).toBe("proposed");
  });

  it("stays silent while she is winning", () => {
    expect(
      proposeRubyDeal(board(20, 3), fresh(), initialRubyCognition()),
    ).toBeUndefined();
  });

  it("stays silent while a truce already stands", () => {
    expect(proposeRubyDeal(field, truced(1, 3), losing)).toBeUndefined();
  });

  it("does not talk over terms already on the table", () => {
    const first = proposeRubyDeal(field, fresh(), losing);
    expect(proposeRubyDeal(field, first!.state, losing)).toBeUndefined();
  });

  it("does not replace terms that are still awaiting a player decision", () => {
    const first = proposeRubyDeal(field, fresh(), losing)!;
    const lapsed = advanceDiplomacyTurn(first.state, losing).state;
    expect(proposeRubyDeal(field, lapsed, losing)).toBeUndefined();
    expect(
      proposeRubyDeal(field, { ...lapsed, turn: lapsed.turn + 3 }, losing),
    ).toBeUndefined();
  });

  it("refuses to deal with a player she believes broke faith", () => {
    expect(
      proposeRubyDeal(field, fresh(), {
        ...losing,
        perceivedPlayerTreachery: 0.6,
      }),
    ).toBeUndefined();
  });

  it("asks for the longest pause her own pricing allows", () => {
    expect(proposeRubyDeal(field, fresh(), losing)?.outcome).toEqual({
      kind: "counter",
      duration: 3,
    });
  });

  it("takes effect only once the player agrees", () => {
    const offer = proposeRubyDeal(field, fresh(), losing)!;
    expect(attacksBlockedByTruce(offer.state)).toBe(false);
    const sealed = negotiateDiplomacy(
      field,
      "__confirm_truce__",
      offer.state,
      losing,
    );
    expect(attacksBlockedByTruce(sealed.state)).toBe(true);
  });

  it("keeps her offer available until the player decides", () => {
    const offer = proposeRubyDeal(field, fresh(), losing)!;
    const { state, events } = advanceDiplomacyTurn(offer.state, losing);
    expect(state.deals.at(-1)?.status).toBe("proposed");
    expect(events).toEqual([]);
  });

  it("records the offer in the audit history", () => {
    expect(
      proposeRubyDeal(field, fresh(), losing)?.state.history.at(-1)?.type,
    ).toBe("proposed");
  });
});

describe("chooseRubyTruceDuration", () => {
  const calm = initialRubyCognition();
  const desperate = {
    ...initialRubyCognition(),
    desperation: 0.8,
    territorialPressure: 0.6,
  };

  it("prefers the shortest affordable pause when she is calm", () => {
    expect(chooseRubyTruceDuration(board(10, 10), fresh(), calm)).toBe(1);
  });

  it("favors a longer pause when she is desperate", () => {
    expect(
      chooseRubyTruceDuration(board(4, 16), fresh(), desperate),
    ).toBe(3);
  });

  it("honors an explicit prefer when she can afford it", () => {
    expect(
      chooseRubyTruceDuration(board(10, 10), fresh(), calm, { prefer: 2 }),
    ).toBe(2);
  });

  it("does not force prefer=1 when none was asked", () => {
    expect(
      chooseRubyTruceDuration(board(4, 16), fresh(), desperate, {
        favorLong: true,
      }),
    ).toBe(3);
  });
});

describe("proposeShortTruce", () => {
  it("prices the pause instead of always offering two turns", () => {
    const calm = proposeShortTruce(board(10, 10), fresh(), initialRubyCognition());
    expect(calm?.intent).toMatchObject({ type: "truce", duration: 1 });
    expect(calm?.reply).toMatch(/truce for 1 round/);
  });

  it("stays short even when she is desperate — favorLong is off on this path", () => {
    const offer = proposeShortTruce(board(4, 16), fresh(), {
      ...initialRubyCognition(),
      desperation: 0.8,
      territorialPressure: 0.6,
    });
    expect(offer?.intent).toMatchObject({ type: "truce", duration: 1 });
  });

  it("names the chosen duration in her line", () => {
    const offer = proposeShortTruce(board(10, 10), fresh(), initialRubyCognition())!;
    const duration =
      offer.intent && "duration" in offer.intent
        ? offer.intent.duration
        : undefined;
    expect(offer.reply).toContain(`${duration} round`);
  });
});

describe("proposeRubyDealFromBrain", () => {
  // Keep this near-even so demand_surrender stays legal under endgame gates
  // (she cannot demand while the player is the one sieging her).
  const field: BattleState = { monuments: [
    { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
    { name: "R1", owner: "ruby", troops: 5, kind: "outpost" },
    { name: "S1", owner: "player", troops: 5, kind: "outpost" },
    { name: "H1", owner: "player", troops: 4, kind: "home" },
    { name: "Your Castle", owner: "player", troops: 6, kind: "castle" },
  ] };
  const mind = initialRubyCognition();
  const open = () => fresh();

  it("says nothing when Ruby chooses silence", () => {
    expect(proposeRubyDealFromBrain(field, open(), mind, { act: "none" })).toBeUndefined();
    expect(proposeRubyDealFromBrain(field, open(), mind, undefined)).toBeUndefined();
  });

  it("opens the truce she asked for, at the length she named", () => {
    const offer = proposeRubyDealFromBrain(field, open(), mind, { act: "propose_truce", duration: 3 });
    expect(offer?.truceTerms?.duration).toBe(3);
    expect(offer?.state.deals.at(-1)?.proposedBy).toBe("ruby");
    expect(offer?.state.deals.at(-1)?.status).toBe("proposed");
  });

  it("rejects a model truce outside the agreed range without silently changing its terms", () => {
    expect(proposeRubyDealFromBrain(field, open(), mind, { act: "propose_truce", duration: 99 })).toBeUndefined();
  });

  it("demands the surrender she called for", () => {
    const offer = proposeRubyDealFromBrain(field, open(), mind, { act: "demand_surrender" });
    expect(offer?.surrenderTerms).toBeDefined();
    expect(offer?.intent.type).toBe("surrender");
  });

  it("does not gate her choice behind a confidence threshold", () => {
    // The old table refused surrender below fixed cognition levels. The judgement
    // is hers now; a beaten-looking queen may still demand it and look foolish.
    const meek = { ...initialRubyCognition(), confidence: -1, momentum: -1, desperation: 1 };
    expect(proposeRubyDealFromBrain(field, open(), meek, { act: "demand_surrender" })).toBeDefined();
  });

  it("builds the tribute she named against real monuments", () => {
    const offer = proposeRubyDealFromBrain(field, open(), mind, { act: "demand_tribute", source: "S1", protect: "H1", troops: 3, duration: 2 });
    expect(offer?.tributeTerms).toMatchObject({ troops: 3, source: "S1", protectedMonument: "H1", duration: 2 });
  });

  it("refuses tribute naming ground the player does not hold", () => {
    expect(proposeRubyDealFromBrain(field, open(), mind, { act: "demand_tribute", source: "Empress Ruby Palace", protect: "H1", troops: 2 })).toBeUndefined();
    expect(proposeRubyDealFromBrain(field, open(), mind, { act: "demand_tribute", source: "Cloud Fortress", protect: "H1", troops: 2 })).toBeUndefined();
  });

  it("never lets a tribute demand empty a garrison", () => {
    const offer = proposeRubyDealFromBrain(field, open(), mind, { act: "demand_tribute", source: "S1", protect: "H1", troops: 500 });
    expect(offer).toBeUndefined();
  });

  it("refuses to draw tribute from a monument holding a single troop", () => {
    const thin: BattleState = { monuments: [...(field.monuments ?? []).filter(m => m.name !== "S1"), { name: "S1", owner: "player", troops: 1, kind: "outpost" }] };
    expect(proposeRubyDealFromBrain(thin, open(), mind, { act: "demand_tribute", source: "S1", protect: "H1", troops: 1 })).toBeUndefined();
  });

  it("stays silent while a truce stands or her terms are already out", () => {
    expect(proposeRubyDealFromBrain(field, truced(1, 3), mind, { act: "demand_surrender" })).toBeUndefined();
    const first = proposeRubyDealFromBrain(field, open(), mind, { act: "propose_truce", duration: 1 })!;
    expect(proposeRubyDealFromBrain(field, first.state, mind, { act: "demand_surrender" })).toBeUndefined();
  });

  it("leaves her terms standing until the player answers them", () => {
    // Pending terms are a decision gate: the card holds the turn, so an offer
    // does not quietly lapse the way an unanswered counteroffer once did.
    const first = proposeRubyDealFromBrain(field, open(), mind, { act: "propose_truce", duration: 1 })!;
    const next = advanceDiplomacyTurn(first.state, mind).state;
    expect(next.deals.at(-1)?.status).toBe("proposed");
    expect(canOpenNegotiation(next)).toBe(false);
  });

  it("will not open again for three turns once her terms are off the table", () => {
    expect(canOpenNegotiation(fresh({ turn: 2, lastOfferTurn: 1 }))).toBe(false);
    expect(proposeRubyDealFromBrain(field, fresh({ turn: 2, lastOfferTurn: 1 }), mind, { act: "propose_truce" })).toBeUndefined();
    expect(canOpenNegotiation(fresh({ turn: 4, lastOfferTurn: 1 }))).toBe(true);
  });

  it("records every act she opens in the audit history", () => {
    for (const act of [{ act: "propose_truce" as const }, { act: "demand_surrender" as const }, { act: "demand_tribute" as const, source: "S1", protect: "H1", troops: 2 }])
      expect(proposeRubyDealFromBrain(field, open(), mind, act)?.state.history.at(-1)?.type).toBe("proposed");
  });

  it("puts terms on the table without them taking effect", () => {
    const offer = proposeRubyDealFromBrain(field, open(), mind, { act: "propose_truce", duration: 2 })!;
    expect(attacksBlockedByTruce(offer.state)).toBe(false);
  });
});

describe("readRubyDiplomaticAct", () => {
  it("falls back to silence for anything it does not recognise", () => {
    for (const raw of [null, undefined, "truce", { act: "nuke_them" }, {}])
      expect(readRubyDiplomaticAct(raw).act).toBe("none");
  });

  it("keeps the terms the model named", () => {
    expect(readRubyDiplomaticAct({ act: "demand_tribute", troops: "3", duration: 2, source: " S1 ", protect: "H1", why: "Their line is open.", goal: "Bleed their centre before the next assault", goalTarget: " H1 " }))
      .toEqual({ act: "demand_tribute", troops: 3, duration: 2, source: "S1", protect: "H1", why: "Their line is open.", goal: "Bleed their centre before the next assault", goalTarget: "H1" });
  });

  it("keeps her explanation separate from the terms it validates", () => {
    const offer = proposeRubyDealFromBrain(board(9, 6), fresh(), initialRubyCognition(), {
      act: "propose_truce",
      duration: 2,
      why: "My homes need time to recover.",
    });
    expect(offer?.offerWhy).toBe("My homes need time to recover.");
    expect(offer?.truceTerms?.duration).toBe(2);
  });

  it("shortens an overlong explanation without leaving a broken word", () => {
    const why = "A ".repeat(120) + "convergence";
    expect(readRubyDiplomaticAct({ act: "propose_truce", why }).why).toMatch(/…$/);
    expect(readRubyDiplomaticAct({ act: "propose_truce", why }).why).not.toMatch(/converg…$/);
  });

  it("keeps a diplomatic aim descriptive and trims it at a word boundary", () => {
    const goal = "Press the eastern line until their castle is exposed and then converge".repeat(4);
    const act = readRubyDiplomaticAct({ act: "demand_tribute", goal, goalTarget: "H1" });
    expect(act.goal).toMatch(/…$/);
    expect(act.goal).not.toMatch(/conver…$/);
    expect(act.goalTarget).toBe("H1");
  });
});

describe("verdictOutcome", () => {
  it("takes Ruby's plain answers at her word", () => {
    expect(verdictOutcome({ verdict: "accept" }, 3)).toEqual({ kind: "accept", duration: 3 });
    expect(verdictOutcome({ verdict: "reject" }, 3)).toEqual({ kind: "reject" });
    expect(verdictOutcome({ verdict: "delay" }, 3)).toEqual({ kind: "delay" });
  });

  it("holds a counteroffer to something shorter than was asked", () => {
    expect(verdictOutcome({ verdict: "counter", duration: 1 }, 3)).toEqual({ kind: "counter", duration: 1 });
    expect(verdictOutcome({ verdict: "counter", duration: 9 }, 3)).toEqual({ kind: "counter", duration: 2 });
  });

  it("discards a counteroffer it cannot represent rather than reshaping it", () => {
    // Countering a one-turn truce has nowhere to go, so pricing answers instead.
    expect(verdictOutcome({ verdict: "counter", duration: 1 }, 1)).toBeUndefined();
    expect(verdictOutcome({ verdict: "counter" }, 3)).toBeUndefined();
  });

  it("ignores anything that is not a verdict", () => {
    for (const raw of [null, undefined, "accept", {}, { verdict: "capitulate" }]) expect(verdictOutcome(raw, 2)).toBeUndefined();
  });
});

describe("negotiateDiplomacy answering with Ruby's verdict", () => {
  const even = () => board(9, 9);
  const crushing = () => board(30, 2);

  it("accepts terms pricing alone would have refused", () => {
    // Acceptance puts terms in front of the player to seal; it does not silently
    // start the truce, so the check is that she agreed, not that it is running.
    expect(negotiateDiplomacy(crushing(), "truce for 3 turns", fresh(), initialRubyCognition()).outcome?.kind).toBe("reject");
    const answered = negotiateDiplomacy(crushing(), "truce for 3 turns", fresh(), initialRubyCognition(), { verdict: "accept" });
    expect(answered.outcome).toEqual({ kind: "accept", duration: 3 });
    expect(answered.truceTerms?.duration).toBe(3);
    expect(answered.state.deals.at(-1)?.expiry).toEqual({ endsAfterTurn: 3 });
  });

  it("refuses terms pricing alone would have taken", () => {
    expect(negotiateDiplomacy(even(), "truce for 2 turns", fresh(), initialRubyCognition()).outcome?.kind).toBe("accept");
    const answered = negotiateDiplomacy(even(), "truce for 2 turns", fresh(), initialRubyCognition(), { verdict: "reject" });
    expect(answered.outcome?.kind).toBe("reject");
    expect(attacksBlockedByTruce(answered.state)).toBe(false);
  });

  it("opens her counteroffer for the player to seal", () => {
    const answered = negotiateDiplomacy(even(), "truce for 3 turns", fresh(), initialRubyCognition(), { verdict: "counter", duration: 1 });
    expect(answered.state.deals.at(-1)).toMatchObject({ status: "countered", proposedBy: "ruby" });
    expect(answered.truceTerms?.duration).toBe(1);
  });

  it("withholds an answer when she says she is not ready", () => {
    const answered = negotiateDiplomacy(even(), "truce for 2 turns", fresh(), initialRubyCognition(), { verdict: "delay" });
    expect(answered.outcome?.kind).toBe("delay");
    expect(answered.state.deals).toEqual([]);
    expect(answered.state.history.map(event => event.type)).toEqual(["proposed", "delayed"]);
  });

  it("falls back to pricing when her model says nothing usable", () => {
    for (const raw of [undefined, {}, { verdict: "nonsense" }])
      expect(negotiateDiplomacy(even(), "truce for 2 turns", fresh(), initialRubyCognition(), raw).outcome?.kind).toBe("accept");
  });

  it("still records the deal and audit trail whoever decided it", () => {
    const answered = negotiateDiplomacy(crushing(), "truce for 2 turns", fresh(), initialRubyCognition(), { verdict: "accept" });
    expect(answered.state.deals.at(-1)?.clauses).toEqual([{ kind: "ceasefire" }]);
    expect(answered.state.history.length).toBeGreaterThan(0);
    for (const event of answered.state.history) expect(event.turn).toBe(1);
  });

  it("does not let a verdict bypass the one-proposal-per-turn gate", () => {
    const first = negotiateDiplomacy(even(), "truce for 2 turns", fresh(), initialRubyCognition(), { verdict: "reject" });
    const second = negotiateDiplomacy(even(), "truce for 2 turns", first.state, initialRubyCognition(), { verdict: "accept" });
    expect(second.reply).toMatch(/one offer per turn/i);
    expect(attacksBlockedByTruce(second.state)).toBe(false);
  });
});

describe("Ruby answering tribute herself", () => {
  const offered = "I offer 4 troops from S2 if you spare H3 for 3 turns.";
  const answer = (verdict: unknown) => negotiateDiplomacy(tributeBoard(), offered, fresh(), initialRubyCognition(), verdict);

  it("takes their number when she says yes, rather than her own price", () => {
    // Pricing alone counters at 6; accepting means she took the 4 they offered.
    expect(answer(undefined).tributeTerms?.troops).toBe(6);
    expect(answer({ verdict: "accept" }).tributeTerms).toMatchObject({ troops: 4, countered: false });
  });

  it("names her own price when she counters", () => {
    expect(answer({ verdict: "counter", troops: 5 }).tributeTerms).toMatchObject({ troops: 5, countered: true });
  });

  it("never lets her price empty the paying garrison", () => {
    expect(answer({ verdict: "counter", troops: 999 }).tributeTerms).toBeUndefined();
  });

  it("refuses the trade outright when she says no", () => {
    const refused = answer({ verdict: "reject" });
    expect(refused.tributeTerms).toBeUndefined();
    expect(refused.state.deals).toEqual([]);
    expect(refused.state.history.at(-1)?.type).toBe("rejected");
  });

  it("withholds an answer when she is not ready", () => {
    const held = answer({ verdict: "delay" });
    expect(held.tributeTerms).toBeUndefined();
    expect(held.state.history.at(-1)?.type).toBe("delayed");
  });

  it("falls back to her price list when the model says nothing usable", () => {
    for (const raw of [undefined, {}, { verdict: "haggle" }])
      expect(answer(raw).tributeTerms?.troops).toBe(6);
  });

  it("shows the haggle delta when she counters the troop price", () => {
    const countered = answer({ verdict: "counter", troops: 6 });
    expect(countered.tributeTerms).toMatchObject({
      askedTroops: 4,
      askedDuration: 3,
      troops: 6,
      countered: true,
    });
  });

  it("can shorten the protect window as a worse rate", () => {
    const cut = answer({ verdict: "counter", troops: 5, duration: 1 });
    expect(cut.tributeTerms).toMatchObject({
      duration: 1,
      askedDuration: 3,
      troops: 5,
      countered: true,
    });
    expect(cut.reply).toMatch(/soft|not enough|for 1/i);
  });

  it("can flip a lump sum into a standing rate", () => {
    const rate = answer({ verdict: "counter", troops: 6, perTurn: true });
    expect(rate.tributeTerms?.perTurn).toBe(true);
    expect(rate.tributeTerms?.countered).toBe(true);
    expect(rate.tributeTerms?.askedTroops).toBe(4);
    expect(rate.reply).toMatch(/every turn|standing/i);
  });
});

describe("Ruby's own wording reaching the player", () => {
  const spoken = "Your word bought this, not your troops.";

  it("says her line rather than the canned one when she refuses a truce", () => {
    const refused = negotiateDiplomacy(board(30, 2), "truce for 2 turns", fresh(), initialRubyCognition(), { verdict: "reject", reply: spoken });
    expect(refused.reply).toBe(spoken);
  });

  it("gives her line whole when she agrees, and the card carries the instruction", () => {
    // The engine used to append "Review the terms and seal them if you agree."
    // to every line that came with terms, which made it the most repeated
    // sentence in the game — and it said nothing the player could not already
    // see, since the card sits directly under the message with an ACCEPT button
    // on it. Her words are hers; the call to action belongs to the card.
    const agreed = negotiateDiplomacy(board(9, 9), "truce for 2 turns", fresh(), initialRubyCognition(), { verdict: "accept", reply: spoken });
    expect(agreed.reply).toBe(spoken);
    expect(agreed.truceTerms).toBeDefined();
  });

  it("says her line when she refuses tribute", () => {
    const refused = negotiateDiplomacy(tributeBoard(), "I offer 4 troops from S2 if you spare H3 for 3 turns.", fresh(), initialRubyCognition(), { verdict: "reject", reply: spoken });
    expect(refused.reply).toBe(spoken);
  });

  it("falls back to the approved wording when she gave no line", () => {
    expect(negotiateDiplomacy(board(30, 2), "truce for 2 turns", fresh(), initialRubyCognition(), { verdict: "reject" }).reply)
      .toContain("I have more troops.");
  });
});

describe("proposal ownership and exact responses", () => {
  it("preserves that a player opened an offer even when Ruby supplies the terms", () => {
    const tribute = negotiateDiplomacy(
      tributeBoard(),
      "I offer 4 troops from S2 if you spare H3 for 3 turns.",
      fresh(),
      initialRubyCognition(),
      { verdict: "counter", troops: 5 },
    );
    const truce = negotiateDiplomacy(
      board(9, 9),
      "truce for 2 turns",
      fresh(),
      initialRubyCognition(),
      { verdict: "accept" },
    );
    expect(tribute.tributeTerms?.openedBy).toBe("player");
    expect(truce.truceTerms?.openedBy).toBe("player");
  });

  it("marks a surrender demand as Ruby's proposal and refuses only that exact deal", () => {
    const offered = proposeRubyDealFromBrain(
      board(9, 9),
      fresh(),
      initialRubyCognition(),
      { act: "demand_surrender" },
    )!;
    expect(offered.surrenderTerms?.openedBy).toBe("ruby");
    const refused = negotiateDiplomacy(
      board(9, 9),
      `__deal:${offered.surrenderTerms!.dealId}:reject`,
      offered.state,
      initialRubyCognition(),
    );
    expect(refused.battleOutcome).toBeUndefined();
    expect(refused.state.deals.at(-1)?.status).toBe("rejected");
    expect(refused.state.history.at(-1)?.summary).toMatch(/refused Ruby/i);
  });

  it("accepts a matching Ruby surrender demand only through its exact deal command", () => {
    const offered = proposeRubyDealFromBrain(
      board(9, 9),
      fresh(),
      initialRubyCognition(),
      { act: "demand_surrender" },
    )!;
    const accepted = negotiateDiplomacy(
      board(9, 9),
      `__deal:${offered.surrenderTerms!.dealId}:accept`,
      offered.state,
      initialRubyCognition(),
    );
    expect(accepted.battleOutcome).toBe("defeat");
  });
});

describe("dangerous deals she opens", () => {
  const field: BattleState = {
    monuments: [
      { name: "Empress Ruby Palace", owner: "ruby", troops: 12, kind: "castle" },
      { name: "S1", owner: "player", troops: 8, kind: "outpost" },
      { name: "H1", owner: "player", troops: 3, kind: "home" },
      { name: "Your Castle", owner: "player", troops: 6, kind: "castle" },
    ],
  };

  it("cools her mind and marks spite when the player refuses her tribute", () => {
    const offered = proposeRubyDealFromBrain(
      field,
      fresh(),
      initialRubyCognition(),
      { act: "demand_tribute", source: "S1", protect: "H1", troops: 4, duration: 2 },
    )!;
    const before = initialRubyCognition();
    const refused = negotiateDiplomacy(
      field,
      `__deal:${offered.tributeTerms!.dealId}:reject`,
      offered.state,
      before,
    );
    expect(refused.cognition.grievance).toBeGreaterThan(before.grievance);
    expect(refused.state.spiteTarget).toBe("H1");
    expect(refused.reply).toContain("I may attack Home H1 next.");
    expect(refused.state.history.at(-1)?.cognitionDelta).toBeDefined();
  });

  it("does not spite the player for withdrawing their own proposal", () => {
    const opened = negotiateDiplomacy(
      field,
      "I offer 3 troops from S1 if you spare H1 for 2 turns.",
      fresh(),
      initialRubyCognition(),
    );
    expect(opened.tributeTerms?.openedBy).toBe("player");
    const before = opened.cognition;
    const withdrawn = negotiateDiplomacy(
      field,
      `__deal:${opened.tributeTerms!.dealId}:reject`,
      opened.state,
      before,
    );
    expect(withdrawn.cognition.grievance).toBe(before.grievance);
    expect(withdrawn.state.spiteTarget).toBeUndefined();
  });

  it("clears spite once her terms are accepted", () => {
    const offered = proposeRubyDealFromBrain(
      field,
      fresh({ spiteTarget: "H1" }),
      initialRubyCognition(),
      { act: "demand_tribute", source: "S1", protect: "H1", troops: 3, duration: 2 },
    )!;
    // Fresh offer overwrites deals; seed spite on the offered state instead.
    const pending = {
      ...offered.state,
      spiteTarget: "H1",
    };
    const sealed = negotiateDiplomacy(
      field,
      `__deal:${offered.tributeTerms!.dealId}:accept`,
      pending,
      initialRubyCognition(),
    );
    expect(sealed.dealAccepted).toBeDefined();
    expect(sealed.state.spiteTarget).toBeUndefined();
  });

  it("attaches collateral to a truce she opens while confident", () => {
    const confident = {
      ...initialRubyCognition(),
      confidence: 0.5,
      perceivedPlayerTreachery: 0.3,
    };
    const offer = proposeRubyDealFromBrain(field, fresh(), confident, {
      act: "propose_truce",
      duration: 2,
    });
    expect(offer?.truceTerms?.collateral).toBeGreaterThanOrEqual(2);
    expect(offer?.truceTerms?.collateralSource).toBeTruthy();
  });

  it("fallback tribute protects a contested home, not free soft ground", () => {
    const ahead = {
      ...initialRubyCognition(),
      confidence: 0.4,
      aggression: 0.9,
    };
    const rich: BattleState = {
      monuments: [
        { name: "Empress Ruby Palace", owner: "ruby", troops: 20, kind: "castle" },
        { name: "S7", owner: "ruby", troops: 6, kind: "outpost" },
        { name: "S8", owner: "ruby", troops: 6, kind: "outpost" },
        { name: "S9", owner: "ruby", troops: 6, kind: "outpost" },
        { name: "H9", owner: "ruby", troops: 4, kind: "home" },
        { name: "S1", owner: "player", troops: 10, kind: "outpost" },
        { name: "H1", owner: "player", troops: 2, kind: "home" },
        { name: "H2", owner: "player", troops: 8, kind: "home" },
        { name: "Your Castle", owner: "player", troops: 4, kind: "castle" },
      ],
    };
    const offer = proposeRubyDeal(rich, fresh(), ahead);
    expect(offer?.tributeTerms?.protectedMonument).toBe("H1");
    expect(offer?.reply).toMatch(/will not attack H1/i);
    expect(offer?.reply).toMatch(/you choose/i);
    expect(offer?.reply).toMatch(/sends them to/i);
    expect(offer?.reply).not.toMatch(/protected/i);

    const refused = negotiateDiplomacy(rich, "no", offer!.state, ahead).state;
    expect(refused.deals.at(-1)?.status).toBe("rejected");
    const tied: BattleState = {
      monuments: rich.monuments!.map(site => site.name === "H2" ? { ...site, troops: 2 } : site),
    };
    const later = { ...refused, turn: refused.turn + 6 };
    expect(proposeRubyDeal(tied, refused, ahead)).toBeUndefined();
    expect(proposeRubyDeal(tied, later, ahead)?.tributeTerms?.protectedMonument).toBe("H2");
    expect(proposeRubyDeal(rich, later, ahead)?.tributeTerms?.protectedMonument).toBe("H1");
  });

  it("lets the player choose which monument pays", () => {
    const ahead = {
      ...initialRubyCognition(),
      confidence: 0.4,
      aggression: 0.9,
    };
    const rich: BattleState = {
      monuments: [
        { name: "Empress Ruby Palace", displayName: "Ruby's Palace", owner: "ruby", troops: 20, kind: "castle" },
        { name: "S7", owner: "ruby", troops: 6, kind: "outpost" },
        { name: "S8", owner: "ruby", troops: 6, kind: "outpost" },
        { name: "S9", owner: "ruby", troops: 6, kind: "outpost" },
        { name: "H9", owner: "ruby", troops: 4, kind: "home" },
        { name: "S1", displayName: "Your North Outpost", owner: "player", troops: 10, kind: "outpost" },
        { name: "H1", displayName: "Your North Dwelling", owner: "player", troops: 2, kind: "home" },
        { name: "H2", displayName: "Your South Dwelling", owner: "player", troops: 8, kind: "home" },
        { name: "Your Castle", owner: "player", troops: 4, kind: "castle" },
      ],
    };
    const offer = proposeRubyDeal(rich, fresh(), ahead)!;
    expect(offer.tributeTerms?.source).not.toBe("H2");
    const typed = negotiateDiplomacy(rich, "I accept", offer.state, ahead);
    expect(typed.tributeTransfer).toBeUndefined();
    expect(typed.reply).toMatch(/choose which site pays/i);
    const sealed = negotiateDiplomacy(
      rich,
      `__deal:${offer.tributeTerms!.dealId}:accept:H2`,
      offer.state,
      ahead,
    );
    expect(sealed.tributeTransfer?.from).toBe("H2");
    expect(sealed.reply).toMatch(/Your South Dwelling/);
    expect(sealed.reply).toMatch(/Ruby's Palace/);
    expect(sealed.reply).toMatch(/will not attack Your North Dwelling/);
  });
});

it("accepts a map label as the source of an offer", () => {
  const monuments = ["A","B"].map(name => ({name, kind:"outpost" as const, owner:"player" as const, troops:6}));
  expect(interpretDiplomacy("I offer 5 troops from Outpost B if you spare Outpost A for 3 turns.", {monuments}))
    .toMatchObject({type:"tribute", source:"B", requestedSpare:"A", troops:5, duration:3});
});

it("answers a two-site bargaining question without taking it as a pledge", () => {
  const battle: BattleState = {
    liveContext: {nextTarget:"P-A"},
    monuments: ["N","A","I"].map((name,i) => ({
      name: (i ? "P-" : "R-") + name, displayName:name, kind:"outpost",
      owner:i ? "player" : "ruby", troops:3, aliases:placeAliases(name,i ? "player" : "ruby","Ruby"),
    })),
  };
  const state = fresh();
  expect(treatyStatus("Why should I spare N if you threaten A?",battle,state))
    .toContain("Sparing Outpost N alone won’t protect Outpost A. I’m aiming for Outpost A.");
  expect(treatyStatus("I'll spare N if you spare A.",battle,state)).toBeUndefined();
  expect(treatyStatus("Will you spare A if I spare N?",battle,state)).toBeUndefined();
  expect(treatyStatus("Should I spare N?",battle,state)).toBeUndefined();
});

it("charges more to keep buying the same crossing through the opponent's last move", () => {
  const offer = (turns: number, state = fresh()) => negotiateDiplomacy(
    {...tributeBoard(), playerTurnsLeft:turns}, "I offer 2 troops from Your Castle if you spare S2 for 1 turn.",
    state, initialRubyCognition(),
  );
  const first = offer(9);
  expect(first.tributeTerms?.troops).toBe(2);
  const paid = fresh();
  paid.deals.push({...first.state.deals[0], status:"honored"});
  expect(offer(7,paid).tributeTerms?.troops).toBe(3);
  expect(offer(3,paid).tributeTerms?.troops).toBe(4);
});

it("keeps the planned last attack when behind, even if offered enough troops", () => {
  const state = {...tributeBoard(), playerTurnsLeft:3, liveContext:{plannedAttack:"S2"}};
  const offer = (cap: number) => negotiateDiplomacy(state,
    "I offer 4 troops from Your Castle if you spare S2 for 1 turn.", fresh(), initialRubyCognition(), undefined, cap);
  expect(offer(0).tributeTerms).toBeUndefined();
  expect(offer(0).reply).toContain("I need the points");
  expect(offer(Infinity).tributeTerms).toBeDefined();
});
