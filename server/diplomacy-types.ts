import type { RubyCognition } from "./ruby-cognition.js";

export type Party = "player" | "ruby";

// One vocabulary for every deal Ruby can strike. A ceasefire binds both sides for
// as long as the deal is active; the directional clauses name the party bound by
// them. Only ceasefire is resolved today — the rest are the schema the remaining
// deal types will be built on, not yet-working features.
export type Clause =
  | { kind: "ceasefire" }
  // `perTurn` tribute is owed again on every turn the deal is active, and `to`
  // is fixed when the terms are named so a turn can be advanced without the
  // board — the turn path must stay free of anything it would have to look up.
  | { kind: "tribute"; from: Party; troops: number; source?: string; perTurn?: boolean; to?: string }
  | { kind: "cede"; from: Party; monument: string }
  | { kind: "spare"; from: Party; monument: string }
  | { kind: "surrender"; from: Party }
  // Troops handed over and held for the life of a deal, not spent. Returned when
  // the terms run their course, forfeit when they are broken.
  //
  // It exists because `trustCeiling` only ever falls: once a player has broken
  // their word there is no way back into her good opinion, and without something
  // she can hold, a betrayer has nothing left to offer but words she has already
  // learned to discount. Collateral is how a deal stays possible after that.
  | { kind: "hostage"; from: Party; troops: number; source?: string; to?: string };

export type ClauseKind = Clause["kind"];
// Ongoing clauses constrain play while the deal is active. Immediate clauses
// resolve once, when the deal is accepted, and never bind a later turn.
// A tribute paid once resolves on acceptance; the same clause marked `perTurn`
// binds every turn the deal stands, so timing is a property of the clause and
// not only of its kind.
export const clauseTiming = (
  clause: ClauseKind | Clause,
): "ongoing" | "immediate" => {
  const kind = typeof clause === "string" ? clause : clause.kind;
  // A hostage is held for as long as the deal stands, which is the whole point
  // of one: it resolves at the end, in one direction or the other.
  if (kind === "ceasefire" || kind === "spare" || kind === "hostage") return "ongoing";
  if (typeof clause !== "string" && clause.kind === "tribute" && clause.perTurn)
    return "ongoing";
  return "immediate";
};

export type DealStatus =
  | "proposed"
  | "countered"
  | "rejected"
  | "active"
  | "honored"
  | "breached"
  | "expired";
export type Deal = {
  id: string;
  // `proposedBy` owns the terms currently awaiting a response. `openedBy`
  // preserves who began the conversation, so a Ruby counteroffer is never
  // presented as though the player had initiated it.
  proposedBy: Party;
  openedBy?: Party;
  clauses: Clause[];
  liftBlockade?: {target:string; until:number};
  expiry?: { endsAfterTurn: number };
  status: DealStatus;
  proposedOnTurn: number;
};

export type DiplomaticEventType =
  | "proposed"
  | "accepted"
  | "rejected"
  | "countered"
  | "delayed"
  | "expired"
  | "honored"
  | "breached";
export type DiplomaticEvent = {
  turn: number;
  dealId?: string;
  type: DiplomaticEventType;
  summary: string;
  cognitionDelta?: Partial<RubyCognition>;
};

// The only four answers Ruby may give. Everything downstream — the committed
// state, the audit event, her spoken line — is derived from one of these, so no
// path can invent an outcome the rules do not allow.
export type Outcome =
  // `collateral` is troops she requires held for the life of the pause. It is
  // her answer to a player she does not believe: the ceiling on trust only
  // falls, so without something she can hold there is nothing a betrayer can
  // say that would move her.
  | { kind: "accept"; duration: number; collateral?: number }
  | { kind: "counter"; duration: number; collateral?: number }
  | { kind: "reject" }
  | { kind: "delay" };

/**
 * Troops standing somewhere only because something was conjured to guard it.
 *
 * They are on a clock, and that clock is the point. A guard that added troops
 * for good was not a guard at all — it was free instant teleportation: three
 * troops left a castle and arrived at a home with no march, no travel time and
 * nothing to intercept, which is strictly better than the movement the whole
 * game is made of. It also made `endures` a field that was validated, clamped,
 * tested, and read by nobody.
 *
 * Kept beside the deals rather than inside them because a conjuring is not a
 * bargain — nobody agreed to it — but it lapses on exactly the same turn clock,
 * and duplicating that clock is how the two would drift apart.
 */
export type Ward = {
  at: string;
  troops: number;
  endsAfterTurn: number;
  by: Party;
};
// Ongoing effects are rules data, not client animation. They cross the same
// network/storage boundary as deals, so a burning monument cannot forget it on
// the next request.
export type ConjuredStatus = {
  kind: "burn";
  at: string;
  amount: number;
  endsAfterTurn: number;
  by: Party;
};

export type DiplomacyState = {
  turn: number;
  deals: Deal[];
  history: DiplomaticEvent[];
  lastProposalTurn?: number;
  lastOfferTurn?: number;
  wards?: Ward[];
  effects?: ConjuredStatus[];
  bridgePledges?: BridgePledge[];
  rumors?: Rumor[];
  threats?: Threat[];
  memory: {
    playerHonoredDeals: number;
    playerBrokeDeals: number;
    playerTruthfulRumors?: number;
    playerLiedRumors?: number;
  };
  /**
   * Monument she means to press after the player refused her opened terms.
   * Cleared once she answers on the board, or when new terms are sealed.
   */
  spiteTarget?: string;
};

export type BridgePledge = {
  id: string;
  by: Party;
  bridgeIndex: number;
  proposedOnTurn: number;
  endsAfterTurn: number;
  status: "active" | "honored" | "breached";
};

export type Rumor = {
  id: string;
  by: Party;
  kind: "attack" | "defend";
  target: string;
  proposedOnTurn: number;
  endsAfterTurn: number;
  // Marked by gameplay, then scored when it expires.
  status: "open" | "true" | "false";
};

export type Threat = {
  id: string;
  by: Party;
  protect: string;
  strike: string;
  proposedOnTurn: number;
  endsAfterTurn: number;
};
export type TributeDraft = {
  direction: "offer" | "demand";
  troops: number;
  source: string;
  requestedSpare: string;
  duration: number;
};
export type TributeTerms = {
  dealId: string;
  troops: number;
  source: string;
  protectedMonument: string;
  duration: number;
  countered: boolean;
  openedBy: Party;
  // Set when `troops` is owed on every turn of `duration` rather than once.
  perTurn?: boolean;
  /** What the player first asked — shown so a counter is visibly a reprice. */
  askedTroops?: number;
  askedDuration?: number;
  askedPerTurn?: boolean;
};
export type TruceTerms = {
  dealId: string;
  duration: number;
  countered: boolean;
  openedBy: Party;
  /** Troops she holds for the life of the truce, and where they march from. */
  collateral?: number;
  collateralSource?: string;
  /** Turns the player first asked for — the card shows the cut. */
  askedDuration?: number;
};
export type SurrenderTerms = { dealId: string; openedBy: Party };
// `dealId` is present on an installment of a standing tribute, so the map can
// say which terms went unpaid when one cannot be met.
export type TributeTransfer = { from: string; to: string; troops: number; dealId?: string };
export type TerritoryTerms = { dealId: string; youGive?: string; youSpare?: string; rubyGives?: string; protectedMonument?: string; duration?: number; openedBy?: Party };
export type TerritoryTransfer = { monument: string; to: Party };
export type QueenDiplomaticReading = { kind?: "tribute" | "territory" | "pledge" | "truce" | "surrender" | "accept" | "withdraw" | "question" | "banter" | "unknown"; troops?: number; source?: string; protectedMonument?: string; duration?: number; offered?: string; requested?: string; promised?: string; perTurn?: boolean };
/**
 * A second thing the player asked for that the reading threw away.
 *
 * `interpretDiplomacy` returns exactly one intent, which is right — a deal is
 * one thing — but a message can name two, and the half that loses was being
 * dropped in silence. "Truce for 2 turns and give me S7" was answered "I will
 * grant 2 turns of peace", and "I offer H1 for S7 and a truce for 2 turns" was
 * answered the same way: the player offered to hand over a home, and got a
 * pause instead, with nothing to tell them the exchange had not been heard.
 *
 * Returning what was dropped lets her ask instead, which is what the law here
 * requires — a committed change, a refusal that names its reason, or a
 * question, and never silence.
 *
 * Deliberately conservative. It fires only when the two halves belong to
 * different handlers, so the compound deals that already work — tribute for
 * protection, a truce with collateral, a pledge for ground — are untouched.
 */
export type DiplomaticIntent =
  | {
      type: "truce" | "surrender" | "accept" | "withdraw" | "review" | "unknown";
      duration?: number;
      confirmed?: boolean;
      dealId?: string;
      /** Monument the player chose to pay her tribute from. */
      payer?: string;
      /** Troops offered to be held for the life of the truce, and where from. */
      collateral?: number;
      collateralSource?: string;
    }
  | {
      type: "tribute" | "tribute_clarify";
      direction: "offer" | "demand";
      troops?: number;
      source?: string;
      requestedSpare?: string;
      duration?: number;
      // A rate rather than a sum: the same troops owed again every turn the
      // terms stand.
      perTurn?: boolean;
      missing?: string[];
    }
  | { type: "territory"; offered?: string; requested?: string; protectedMonument?: string; promised?: string; duration?: number }
  | { type: "bridge_request" }
  | { type: "bridge_pledge"; bridgeIndex?: number; duration?: number }
  | { type: "bridge_pledge_clarify"; missing?: string[] }
  | { type: "rumor"; kind?: "attack" | "defend"; target?: string; duration?: number }
  | { type: "rumor_clarify"; missing?: string[] }
  | { type: "threaten"; protect?: string; strike?: string; duration?: number }
  | { type: "threaten_clarify"; missing?: string[] };
export type DiplomacyResult = {
  intent: DiplomaticIntent;
  outcome?: Outcome;
  reply: string;
  state: DiplomacyState;
  cognition: RubyCognition;
  dealAccepted?: Deal;
  tributeDraft?: TributeDraft;
  tributeTerms?: TributeTerms;
  truceTerms?: TruceTerms;
  surrenderTerms?: SurrenderTerms;
  tributeTransfer?: TributeTransfer;
  battleOutcome?: "victory" | "defeat";
  /** Named session end — preferred over battleOutcome when present. */
  sessionOutcome?:
    | "total_conquest"
    | "sued_for_peace"
    | "terms_sealed"
    | "overrun"
    | "yielded";
  territoryTerms?: TerritoryTerms;
  territoryTransfer?: TerritoryTransfer[];
  // The sovereign's own explanation for opening terms. It is display-only;
  // the validated clauses above remain the sole authority for game state.
  offerWhy?: string;
};
export type DiplomacyAdvance = {
  state: DiplomacyState;
  cognition: RubyCognition;
  events: DiplomaticEvent[];
  // Installments falling due this turn on standing tribute. The engine says
  // what is owed; only the map knows whether it can be paid.
  tributeDue?: TributeTransfer[];
  // Troops marching home from terms that ran their course, in the same shape,
  // because a return is a transfer like any other — only the direction differs.
  hostagesReturned?: TributeTransfer[];
  // Conjured guards whose turns ran out. The troops they were holding leave the
  // ground they were holding it on.
  wardsLapsed?: Ward[];
  effectsDue?: ConjuredStatus[];
};
