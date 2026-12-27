import {orderSignal} from "./orderSignal";
import { ConvoyOffer, type Invitation } from "./ConvoyOffer";
import {FieldRanks,PriceIcon,resourceIcon,groupOf,orderSymbol,orderNames,type RanksView} from "./FieldRanks";
import {mobileCompanies} from "./mobile-companies";
import { expeditionField } from "./expedition-field";
import { createPortal } from "react-dom";
import { battalions, Expedition, type Field, type Dispatch, type Order } from "../../server/expedition";
import { fieldOrders, FieldReport } from "./FieldReport";
import { campaignResults } from "../campaignProgress";
import { playerPromisedBridges } from "../../server/diplomacy-engine";
import {playerResponse,trainingPriority} from "../../server/player-response";
import {fieldCover, fieldReaction, fieldWarning, fieldTerms, resolveField, rescueAfter, type FieldHistory, type FieldWarning} from "../../server/soverin/field-events";
import { frontierFor } from "../../server/frontiers"
import { CourtMoment } from "./CourtMoment";
import {composeCourtReply,socialReply} from "../courtWriter";
import { rulerReply } from "../../server/rival-dialogue";
import { PracticeLetter, RoyalScroll, SealRecord } from "./RoyalScroll";
import { offerSpeech } from "../offerDialogue";
import { courtConduct, answerSeal, pendingVow, sealError, settleVow, SEALS, type RoyalLetter, type Vow } from "../royalLetters";
import { offerQuestion } from "../../server/offer-questions";
import type { Deal as PendingDeal } from "../../server/diplomacy-types";
import { PLAYER_RESULT_MS, rivalMayRespond, PLAYER_TURNS, MATCH_TURN_LIMIT, WINGS_AT, playerTurnsRemaining } from "../../server/battle-clock";
import { marchDialogue, rememberLetter, type MarchLetter } from "../marchDialogue";
import { enrichLetter } from "../courtReader";
import { unfinishedLetter } from "../../server/letter-integrity";
import { marchQuestion, fieldExchange, fieldPrompts, type FieldThread, courtPrompt, showCourtPrompt, type CourtNotice, defenseNote, scoreDetail, convoyReply, rivalCanConcede, battleLosses, battleReport, comebackAdvice, requiredCapture, finalMoveAdvice, troopCount } from "../battleReport";
import { battleHudPosition } from "./battleHudPosition";
import { rivalLearning } from "../playerLearning";
import { localRuby } from "../localRuby";
import { mapFrame, mapLoading, checkpoint } from "../playtestSession";
import { createPracticeSpotlight } from "./PracticeSpotlight";
import { createOrderFocus } from "./OrderFocus";
import { createBattleObserver } from "../../server/battle-observation";
import { healingRecruits, marchingTroops, archerTroops, readyArrows as arrowsReady, canFireArrows, transferableTroops } from "../../server/troop-rules";
import { animateArcherShot, archerReleasePoint } from "./ArcherAnimation";
import { ARROW_DRAW_SECONDS } from "./battle-combat-fx";
import { createAmbientBird } from './AmbientBird';
﻿import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import * as THREE from "three";
import rubyCalculatingPortrait from "../assets/ruby-calculating.png";
import rubyDesperatePortrait from "../assets/ruby-desperate.png";
import rubyFuriousPortrait from "../assets/ruby-furious.png";
import rubyHuntingPortrait from "../assets/ruby-hunting.png";
import rubyJudgingPortrait from "../assets/ruby-judging.png";
import {
  addHomeCastle,
  addHomeHouse,
  addHomeOutpost,
  addSpearScout,
  addStationVariant,
  addTroopCount,
  addTroopProductionRing,
  setMonumentPill,
  castlePaletteFor,
  fillHomeCastle,
  setTroopCount,
  setTroopProductionProgress,
  updateFieldMarkerPresentation,
} from "./KingdomModels";
import { buildCreature, updateCreature } from "./ConjuredModels";
import { drawnAs, sanitizeCreatureSpec, type CreatureSpec } from "../../server/bestiary";
import { applyConjuring } from "../../server/apply-conjuring";
import { burnTickDamage } from "../../server/conjured-effects";
import { costOfPower } from "../../server/conjuring";
import {
  applyRubyEvent,
  applyRubyCognitionDelta,
  readRubyCognition,
  updateRubyBattleAssessment,
  type RubyCognition,
} from "../../server/ruby-cognition";
import {
  validateDeal,
  activeProtectedMonuments,
  protectionCost,
  keepsLastAttack,
  activeStandingTributes,
  activeWards,
  playerPromisedMonuments,
  rangedAttackBlocked,
  advanceDiplomacyTurn,
  missedTribute,
  attacksBlockedByTruce,
  ceasefireTurnsRemaining,
  readDiplomacyState,
  standingRubyOffer,
  type Deal,
  type DiplomacyState,
  type DiplomaticEvent,
  type SurrenderTerms,
  type TerritoryTerms,
  type TributeTerms,
  type TruceTerms,
} from "../../server/diplomacy-engine";
import { canInitiate, borderOffers, explainBorder, sealBorder, type BorderOffer } from "../../server/border-pact";
import { readMind, whatItCost, type RubyMind } from "../../server/ruby-mind";
import { matchStory, type MatchStory } from "../../server/match-story";
import {
  isSessionOutcome,
  resolveSessionOutcome,
  sessionOutcomeMeta,
  type SessionOutcome,
} from "../../server/session-outcome";
import { resolveEndgame } from "../../server/session-endgame";
import {
  resolveDirectorBeat,
  type DirectorBeat,
  type DirectorBeatSnapshot,
} from "../../server/director-beats";
import { composeCauseEffect } from "../../server/sovereign-brief";
import {
  forecastPlayer,
  readMarchEvents,
  type MarchEvent,
  type ThreatForecast,
} from "../../server/player-trajectory";
import {
  openForecast,
  readForecastRecord,
  resolveForecast,
  type ForecastAttempt,
  type OpenForecast,
} from "../../server/forecast-record";
import { planRivalPotion } from "../rivalPotions";
import { createForecastField } from "../forecastField";
import { createIntentField } from "../intentField";
import { rankCandidates } from "../../server/ruby-candidates";
import {negotiateDiplomacy, counterTruce, truceTerms as readTruceTerms} from "../../server/diplomacy-engine";
import { afterAttack, readBattleState } from "../../server/sovereign-engine";
import { readAnticipationDemo } from "../demo/anticipationDemo";
import { AnticipationRead, type AnticipationView } from "./AnticipationRead";
import { gemUses, gemRewards } from "../gemHelp";
import { readPlayerProfile } from "../playerProfile";
import { BattleManual } from "./BattleManual";
import { BattleEndCard, type ScoreChange } from "./BattleEndCard";
import { BattleFieldMap, type FieldMark } from "./BattleFieldMap";
import {
  explainChatMarchFailure,
  marchClarificationChoices,
  parseChatMarch, smallerMarchPreview, looksLikeMarch,
  type MarchChoice,
} from "../../server/chat-march";
import {
  letterMonumentId,
  type PlaceSite,
  nameBattlePlaces,
  placeAliases,
  placeCompass,
} from "../../server/place-names";
import {
  applyCampaignMatch,
  courtReputation, visitingReputation,
  loadCampaignProgress,
  readDoctrineDrift,
  type CampaignDelta,
} from "../campaignProgress";
import { playerNotesForPlayer } from "../../server/player-model";
import { primeMusic, readMusicState, setMusicVolume, stopMusic, toggleMusic } from "../music";
import {
  recordRivalry,
  resumeRivalry,
  rivalryAtMatchOpen,
  rivalryStance,
} from "../../server/ruby-rivalry";
import { loadStoredRivalry, saveStoredRivalry } from "../rivalryStorage";
import {
  inOpponentVoice,
  retaliationWeight,
  initialCognitionFor,
  opponentProfile,
  rivalVoice,
  type OpponentId,
} from "../../server/rival-profiles";
import { canPlayerMove, orderRoute, matchedSites, rivalCanLaunch } from "../../server/battle-rules";
import {
  marchRoute,
  MOVE_RANGE,
  marchHeight,
  passableEdge,
  hexCenter,
  pointHex,
  hexKey,
  inBounds,
  RIVER_BRIDGES,
  bridgePoint,
  type Hex,
} from "../../server/hex-board";
import { createHexGrid } from "./HexGrid";
import { fitMonumentToHex } from "./HexMonument";
import { createGroundRim, createHexMarker, footprintGeometry, foundationHeight, selectedHexColor } from "./HexGeometry";
import { DealLocation } from "./DealLocations";
import { createDealHighlights } from "./DealHighlights";
import { createBattleLook, dispatchLocation, LIGHT_NAMES } from "../visual-preview/battle-look";
import { createMoveDestinations } from './MoveDestinations';
import { loadBattleHexLayout } from "../battleHexLayout";
import { readMapDraft } from "../mapArrangement";
import {
  createBattleMapEditor,
  type BattleMapEditor,
  type MapEditorSelection,
  type MapEditorStatus,
} from './BattleMapEditor';
import {
  STRONGHOLD_ROLE_META,
  STRONGHOLD_ROLES, shrineRefill, type SpentPotion,
  sitePoints, CASTLE_POINTS, STRONGHOLD_SCORE_BONUS,
  type StrongholdRole,
} from "../../server/stronghold-roles";
import { createQueenResidence } from './RubyQueenResidence';
import { createHomeTroopPicker } from './HomeTroopPicker';
import { rulers, worldRealms as realms, battleGeography, scale as islandScale, atlasCenter, atlasZoom } from './island-terrain';
import { createSupplyCart } from './SupplyCart';
import { convoyInvitation, advanceSupplyEvents, applySupplyReward, initialSupplyState, supplyCapacity, type SupplySite } from '../../server/soverin/supply-events';
import {
  chooseRubyHomeTroops,
  homeTroopKind,
  produceHomeTroop,
  setHomeTroopChoice,
  clampProductionTickSeconds,
  defaultProductionClock,
  homeAcceptsProduction,
  HOME_TROOP_CAP,
  OUTPOST_TROOP_CAP,
  recruitmentStep,
  tickProduction,
} from "../../server/battle-production";
import {
  controlsEveryMonument as sideControlsEveryMonument,
  marchCapacity,
  resolveClash,
} from "../../server/battle-combat";
import {
  applyMoveBreaches,
  breachConfirmCopy,
  evaluateMoveBreach,
} from "../../server/battle-breach";
import {
  buildPendingWarFx,
  conquestFinishFromOwners,
  resolveCaptureAftermath,
  shouldApplyTerritoryTransfer,
} from "../../server/battle-capture";
import {
  expandBattleRoster,
  formatArmySummary,
  marchBonuses,
  resolveMarch,
  scoutsAlone,
  trainedArmyCount,
  troopDressColor,
  troopMarchScale,
} from "../../server/battle-army";
import { GAME_DATA } from "../../server/game-data";
import {
  createIceEnclosure,
  spawnArcherVolley,
  spawnLancerCharge,
  spawnPikemanClash,
  spawnPotionThrow,
  spawnFieldFront,
  spawnScoutDash,
  tickCombatFx,
  type FxHandle,
  type PotionKind,
} from "./battle-combat-fx";
import {
  addCivFogBank,
  addCivHaze,
  installCivLights, focusKingdomSun,
  installCivSky,
  layCivPerimeterWalls,
  layCivTerrain,
  plantCivForest,
  sampleCivGround,
  scatterCivDetails,
} from "./civ-battlefield";
import {
  isBuildingMaterial,
  buildCivEmptyPlot,
  buildCivRubyPalace,
  buildCivWingBuilding,
  WING_METADATA,
  type WingBuildingType,
} from "./civ-buildings";
import { layCivRiver, riverCenterX, riverHalfWidth } from "./civ-river";
import { batchScouts } from "./scout-batches";
import { loadRiverCrossingArt, poseDuel, type RiverCrossingArt } from "./river-crossing-art";
import type { BattleRenderer } from "./battle-renderer";
import { keepSignal, buildKingdomDistricts, buildRegionalKeep, LANDMARK_SHADOW_LAYER, loadKingdomArt, rubyMasonry, type KingdomArt } from "./kingdom-art";
import { nearKingdomRoad, kingdomRoads, kingdomRoadX, layKingdomRoads, type KingdomSite } from "./kingdom-roads";
import { cameraBlend, mapResolution } from "./map-resolution";
import { atlasDepth, cameraFloor, siteRay } from "./atlas-camera";
import { atlasHaze, campaignWeather, fieldPressure } from "./campaign-weather";
import { practiceGrounds } from "./practice-grounds";
import { canopyByRealm, createKingdomScenery } from "./kingdom-scenery";
import { mountKingdomLife } from "./kingdom-life";
import { addKingdomKeepDetails, batchKeep } from "./kingdom-keep-details";
import { loadKingdomTroops, type KingdomTroops } from "./kingdom-troops";
import { createGemFx } from "../gemFx";
import { createStrongholdVisuals } from "./StrongholdVisuals";
import { createStrongholdAudio } from "../strongholdAudio";
import { potionIconKind } from "../icons3d";
import { Icon3D } from "./Icon3D";
import { BattleText, FieldCoach, type ScoutReport } from "./FieldCoach";
import { BattleGuide, sessionLessonSeen, guideAlreadySeen, markGuideSeen, type GuideStage } from "./BattleGuide";
import {
  BATTLE_GEMS,
  surrenderCost,
  matchRewardBreakdown,
  type MatchResult,
  type MatchRewardMods,
} from "../../server/kingdom-economy";
import { createRubyQueenFigure, type RubyQueenFigure } from "./RubyQueenFigure";
import {
  garrisonBonusFor,
  garrisonFill,
  nextProducedTroop,
  playerHomeIntervalSeconds,
} from "../../server/battle-buildings";
import { stationCombatBonus } from "../../server/battle-station-bonuses";
import {
  applyRageToAttackers,
  initialConquestUpgrades,
} from "../../server/conquest-upgrades";
import { queenExpression, type QueenExpression } from "../../server/queen-expression";
import { decorBuilderItems, landmarkKey, landmarkTarget, landmarkTroops } from "./BuilderMonumentPreview";
import { buildBuilderMonumentGroup } from "./builderMonumentMesh";
import { getActiveLandmark, getBuilderMap } from "../builderMapSession";
import { readBattleArmy } from "../battleArmySession";
import { readBattleBuildings } from "../battleBuildingsSession";
import {
  readBattleLoadout,
  readOwnedPotions,
  POTION_METADATA_MAP,
} from "../battleLoadoutSession";
import {
  cloneLoadout,
  loadoutToastLabels,
} from "../../server/battle-loadout";
import {
  beginPlaytestMatch,
  endPlaytestMatch,
  logPlaytestCommand,
  noteOpponentDecision,
  logBoardClick,
  logPlaytestSession,
  notePlaytestTurnStart,
  notePlaytestTurnEnd,
  playtestQuotaApplies,
  playtestQuotaExhausted,
  playtestTesterId,
} from "../playtestLedger";
import { markPlaytestFeedbackPending } from "../playtestFeedback";
import {
  appendMatchFrame,
  appendMatchOrder,
  closeMatchTrajectory,
  openMatchTrajectory,
  type MatchMonumentRow,
  type MatchTrajectoryFile,
} from "../../server/match-trajectory";
import { readStateFrame, readStateFrameWindow } from "../../server/soverin/state-frame";
import { recordBuildingAttack } from "../../server/battle-pressure";
import { downloadMatchTrajectory } from "../matchTrajectoryDownload";
import {
  PRACTICE_POTION_STEP, PRACTICE_LETTER_STEP, PRACTICE_CONVOY_STEP,
  PRACTICE_WAIT_STEPS, PRACTICE_CHAT_STEP,
  PRACTICE_LAST_STEP,
  PracticeGuide,
} from "./PracticeGuide";
import { diplomaticStinger, playLobbySfx, readSfxEnabled, toggleSfx } from "../sfx";
import { SfxMark } from "./SfxMark";
import { looksLikeDragon, playDragonStrike, preloadDragon } from "../dragonStrike";
import { spawnMonumentImpact, type MonumentImpact } from "../monumentImpact";
import {
  createGuardSilhouette,
  createWardBanner,
  createWardGlow,
  refreshWardBanner,
  createBattleParticles,
  spawnDamagePop,
  spawnMarchRibbon,
  tickWardGlow,
  type BattleFxTick,
} from "../battleFx";

const queenPortraits: Record<QueenExpression, string> = {
  OBSERVING: rubyJudgingPortrait,
  CALCULATING: rubyCalculatingPortrait,
  JUDGING: rubyJudgingPortrait,
  HUNTING: rubyHuntingPortrait,
  FURIOUS: rubyFuriousPortrait,
  DESPERATE: rubyDesperatePortrait,
};

// Smooth shading — Civ-style painterly field, not faceted low-poly toys.
const material = (color: number, emissive = 0) =>
  new THREE.MeshStandardMaterial({
    color,
    emissive,
    emissiveIntensity: emissive ? 0.22 : 0,
    roughness: 0.72,
    metalness: 0.04,
    flatShading: false,
  });

// Battle continuity is intentionally in-memory only. It lasts while this page
// remains open, but disappears on a full reload or when the tab is closed.
let battleDiplomacyMemory: { diplomacy?: unknown; cognition?: unknown; mind?: unknown } | null = null;
const loadBattleDiplomacy = () => {
  const saved = battleDiplomacyMemory;
  return saved
    ? {
        diplomacy: readDiplomacyState(saved.diplomacy),
        cognition: readRubyCognition(saved.cognition),
        mind: readMind(saved.mind),
      }
    : null;
};
const saveBattleDiplomacy = (
  diplomacy: DiplomacyState,
  cognition: RubyCognition,
  mind: RubyMind,
) => {
  battleDiplomacyMemory = { diplomacy, cognition, mind };
};
const clearBattleDiplomacy = () => {
  battleDiplomacyMemory = null;
};

// What she remembers of *you*, kept apart from what she remembers of a battle.
// The key above is cleared whenever a match ends or begins, because the
// battlefield itself is not persisted and restoring a match in progress would
// drop its deals onto a fresh board. This one is never cleared by either.
// What each opponent remembers of *you*, keyed so a feud with Cinder does not
// open Marigold colder than she earned.
// What each opponent remembers of *you*, keyed so a feud with Cinder does not
// open Marigold colder than she earned. Hydrated from storage so a refresh does
// not erase last match's broken faith.
const loadRivalry = (opponent: OpponentId) => {
  const base = initialCognitionFor(opponent);
  const freshTester = playtestQuotaApplies() && !playtestQuotaExhausted();
  if (freshTester) return rivalryAtMatchOpen(undefined, true, base);
  return rivalryAtMatchOpen(loadStoredRivalry(opponent), false, base);
};

// Ruby reasons over eighteen parameters. The panel used to list all eighteen,
// which is a readout of the implementation rather than a picture of an opponent —
// a player cannot hold that many bars in their head, and most of them barely move.
// These are the ones that change what she does to you, under names that say what
// they mean without needing the model explained.
const rubyMindTraits: Array<[keyof RubyCognition, string]> = [
  ["aggression", "Aggression"],
  ["honor", "Honor"],
  ["pride", "Pride"],
];
const rubyMindReadings: Array<[keyof RubyCognition, string]> = [
  ["trust", "Trust"],
  // Shown beside trust because it is only legible next to it: the gap between the
  // two is what a betrayal permanently cost.
  ["trustCeiling", "Trust ceiling"],
  ["grievance", "Anger"],
  ["confidence", "Confidence"],
  ["desperation", "Desperation"],
];
// Still tracked, still feeding her decisions, deliberately not on screen:
// caution, opportunism, vindictiveness, suspicion, territorial pressure, momentum,
// and her four readings of the player. Running a parameter is not a reason to
// display it. `mindReport` and the diplomatic record are how the rest of her
// interior reaches the player — in words, at the moment it matters.
// Newest first: the last thing that happened is the thing being reacted to.
const recentDiplomacy = 8;

const mindScalePercent = (value: number, fixedTrait: boolean) =>
  Math.max(0, Math.min(100, fixedTrait ? value * 100 : (value + 1) * 50));
const formatMindValue = (value: number, fixedTrait: boolean) =>
  `${!fixedTrait && value > 0 ? "+" : ""}${Math.round(value * 100)}`;
/** Shared match turn pool — each player turn and each Ruby turn spends one. */

const SUDDEN_DEATH_TURNS = 3;
const FIELD_CHAT_SIZE_KEY = "skirmish.fieldChatSize";
const DEFAULT_FIELD_CHAT_SIZE = { w: 330, logH: 140 };
const readFieldChatSize = () => {
  try {
    const raw = localStorage.getItem(FIELD_CHAT_SIZE_KEY);
    if (!raw) return DEFAULT_FIELD_CHAT_SIZE;
    const parsed = JSON.parse(raw) as { w?: unknown; logH?: unknown };
    const w = Number(parsed.w);
    const logH = Number(parsed.logH);
    if (!Number.isFinite(w) || !Number.isFinite(logH)) return DEFAULT_FIELD_CHAT_SIZE;
    return {
      w: Math.min(560, Math.max(280, Math.round(w))),
      logH: Math.min(480, Math.max(140, Math.round(logH))),
    };
  } catch {
    return DEFAULT_FIELD_CHAT_SIZE;
  }
};
type BattleStats = {
  monumentsCaptured: number;
  troopsMarched: number;
  troopsLost: number;
  troopsKilled: number;
  peakTerritory: number;
};
// The player-facing slice of a turn's reasoning. This is deliberately not the
// raw cognition object: it is the aim, the board-grounded reason, and only the
// few memories that explain why this turn is different from the last one.
type SovereignBrief = {
  goal?: string;
  target?: string;
  observations: string[];
  remembers: string[];
  reason?: string;
  action?: string;
  swing?: number;
};
// The bridge between what the player said and what the ruler actually did with
// it. This remains a display-only trace: terms, transfers, and memory are all
// still authored by the server response that produced it.
type ThoughtSignal = {
  player: string;
  interpretation: string;
  outcome: string;
  kind: string;
  pending?: boolean;
};
const intentDisplay = (intent?: string) => ({
  tribute: "TRIBUTE",
  truce: "TRUCE",
  surrender: "SURRENDER",
  territory: "BORDER OFFER",
  pledge: "OATH",
  accept: "ACCEPTANCE",
  withdraw: "REFUSAL",
  question: "QUESTION",
  banter: "CHALLENGE",
  conjure: "CONJURING",
  march: "MARCH",
}[intent ?? ""] ?? "SPEECH");
const emptyBattleStats = (): BattleStats => ({
  monumentsCaptured: 0,
  troopsMarched: 0,
  troopsLost: 0,
  troopsKilled: 0,
  peakTerritory: 0,
});
type FieldMessage = {
  diplomatic?: boolean;
  policy?:string;
  sealed?: boolean;
  tone?: string;
  location?:{name:string;remaining:number;show:()=>void};
  routine?: boolean;
  suggested?: boolean;
  from: "you" | "ruby";
  text: string;
  kind: "speech" | "action" | "event";
  choices?: MarchChoice[];
};

const routineReport = (message: FieldMessage) => message.routine ||
  message.kind === "action" && !message.choices && /^(ACTION — |Round [0-9]+ · Reinforcements|ARCHERS — |MARCH — )/.test(message.text);

// Appending a turn only needs to render the new lines and any changed choices.
const FieldChatRow = memo(function FieldChatRow({ message, index, onChoice, rivalName, playerChatName }: {
  message: FieldMessage;
  index: number;
  onChoice: (index: number, message: string) => void;
  rivalName: string;
  playerChatName: string;
}) {
  return (
    <div>
      <p
        className={
          message.kind === "action"
            ? "ruby-chat-action"
            : message.kind === "event"
              ? "ruby-chat-event"
              : ""
        }
      >
        <b
          className={
            message.kind === "event"
              ? "ruby-chat-event-label"
              : message.kind === "action"
                ? "ruby-chat-order-label"
                : message.from === "ruby"
                  ? "ruby-chat-ruby-label"
                  : "ruby-chat-you-label"
          }
        >
          {message.kind === "event"
            ? "EVENT"
            : message.kind === "action"
              ? "ORDER"
              : message.from === "ruby"
                ? rivalName.toUpperCase()
                : playerChatName.toUpperCase()}
          :
        </b>{" "}
        {message.from === "ruby" ? <BattleText text={message.text.replace(/^ACTION — /, "")} /> : message.text}
      </p>
      {message.location && <div className="ruby-chat-choices"><button type="button" onClick={message.location.show}>
        Locate {message.location.name}
      </button></div>}
      {message.choices?.length ? (
        <div className="ruby-chat-choices">
          {message.choices.map((choice) => (
            <button
              type="button"
              key={choice.message}
              onClick={() => onChoice(index, choice.message)}
            >
              {choice.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
});

function loadBattleArt() {
  const classic = new URLSearchParams(window.location.search).get("art") === "classic";
  function optional<T>(label: string, load: () => Promise<T>) {
    return classic ? Promise.resolve(null) : load().catch(error => {
      console.warn(label + " could not load.", error);
      return null;
    });
  }
  return [
    optional("Kingdom art", () => loadKingdomArt({ battleShadows: true })),
    optional("Battle troop art", loadRiverCrossingArt),
    optional("Specialist troop art", loadKingdomTroops),
  ] as const;
}

// Each battle mutates and disposes its own models. Hand off each decoded set only once.
let preparedArt: ReturnType<typeof loadBattleArt> | undefined;
let expiry: number | undefined;
const startRenderer = () => import("./battle-renderer").then(module => module.createBattleRenderer());
let preparedRenderer: Promise<BattleRenderer> | undefined;
export function prepareBattleArt(entering = false) {
  // Only allocate a GPU context once the player has committed to the match.
  if (entering && !preparedRenderer) {
    const pending = startRenderer();
    preparedRenderer = pending;
    void pending.catch(() => {
      if (preparedRenderer === pending) preparedRenderer = undefined;
    });
  }
  const art = preparedArt ??= loadBattleArt();
  window.clearTimeout(expiry);
  expiry = window.setTimeout(() => {
    preparedArt = undefined;
    void preparedRenderer?.then(renderer => renderer.dispose(), () => {});
    preparedRenderer = undefined;
    for (const promise of art) void promise.then(asset => asset?.dispose());
  }, 30000);
}

function takeBattleAssets() {
  window.clearTimeout(expiry);
  const renderer = preparedRenderer ?? startRenderer();
  preparedRenderer = undefined;
  const art = preparedArt ?? loadBattleArt();
  preparedArt = undefined;
  return [renderer, ...art] as const;
}

type AskRuler = (deal:PendingDeal,text:string,sheet:NonNullable<Parameters<typeof offerQuestion>[4]>)=>Promise<string|undefined>;
function OfferQuestions({deal, profile, place, surrender, ask, canWithdraw}: {
  canWithdraw?:boolean;
  ask:AskRuler;
  deal: PendingDeal; profile: ReturnType<typeof opponentProfile>; place:(id:string)=>string; surrender:string;
}) {
  const [draft,setDraft] = useState("");
  const [answer,setAnswer] = useState("");
  const [waiting,setWaiting]=useState(false);
  const [asked,setAsked]=useState("");
  const questions=deal.clauses.map(c=>({
    ceasefire:"Can I still reinforce?",spare:"Which site is protected?",hostage:"When do my pikemen return?",
    tribute:"How much do I pay?",cede:"Which site changes hands?",surrender:"What will surrender cost?",
  })[c.kind]);
  if (canWithdraw && !deal.liftBlockade && deal.clauses.some(c=>c.kind==="ceasefire"))
    questions.unshift("I’ll lift my blockade for a truce.");
  questions.push("What if I refuse?", "What's in it for you?");
  return <details className="ruby-offer-questions">
    <summary>Ask about these terms</summary>
    {!draft && !waiting && <div className="ruby-term-drafts">
      {[...new Set(questions)].filter(q=>q && q!==asked).slice(0,2).map(q=>
        <button key={q} type="button" onClick={()=>setDraft(q)}>{q}</button>)}
    </div>}
    <form onSubmit={async event => {
      event.preventDefault();
      const text=draft.trim();
      if (!text || waiting) return;
      const incomplete=unfinishedLetter(text);
      if (incomplete) return setAnswer(incomplete);
      setWaiting(true);
      try {
        const line=await ask(deal,text,{place,surrender,previous:answer});
        if (!line) return setAnswer("The terms changed. Check the offer before asking again.");
        setAnswer(line);
        setAsked(text);
        setDraft("");
      } catch {
        setAnswer("Send that again. I missed it.");
      } finally { setWaiting(false); }
    }}>
      <input aria-label="Question about terms" maxLength={180} placeholder="Ask a question or propose a change" value={draft} readOnly={waiting}
        onChange={event=>setDraft(event.target.value)} />
      <button type="submit" disabled={waiting || !draft.trim()}>Ask</button>
    </form>
    <p role="status">{waiting ? profile.shortName+" is considering your words…" : answer && profile.shortName + " · " + answer}</p>
  </details>;
}

export const RubyBattleMap = ({
  onBack,
  onRematch,
  onFirstFrame,
  startIntro = true,
  visualPreview = false,
  homeRealm = "",
  opponent = "Empress Ruby",
  portrait,
  practice = false,
  guided = false,
  firstRunPractice = false,
  filmGuideStart = 0,
  filmSidePanel,
  filmSidePanelOpen,
  filmChatOpen,
  filmTurnsLeft,
  filmRubyDragon = false,
  filmMontage = false,
  filmSeedChat = false,
  onMatchComplete,
  returnToKingdom,
  onStartRealMatch,
  boughtPotions,
  shopOwned = [],
  gemBalance,
}: {
  boughtPotions?: string[];
  shopOwned?: string[];
  /** The player's gem purse, shown in the battle HUD. */
  gemBalance?: number;
  onBack: () => void;
  onRematch?: () => void;
  onFirstFrame?: () => void;
  startIntro?: boolean;
  visualPreview?: boolean;
  homeRealm?: string;
  opponent?: OpponentId;
  portrait?: string;
  /** No campaign write — teach the field first. */
  practice?: boolean;
  /** Scripted lesson. Never calls the queen and never spends the match. */
  guided?: boolean;
  firstRunPractice?: boolean;
  /** Jump the guided lesson to this step once the field is ready (film takes). */
  filmGuideStart?: number;
  /** Live-match panel presets for film hashes (diplomatic record only). */
  filmSidePanel?: "record";
  filmSidePanelOpen?: boolean;
  filmChatOpen?: boolean;
  /** Start the turn counter mid-match for film framing. */
  filmTurnsLeft?: number;
  /**
   * Film take: on her first turn she raises a Dragon strike on Your Castle
   * through the real conjure/VFX path (not the lobby lab).
   */
  filmRubyDragon?: boolean;
  /**
   * Film take: continue from the post-dragon board and autoplay the remaining
   * turns at speed (marches/captures visible, no queen API).
   */
  filmMontage?: boolean;
  /** Film take: prefill Field Chat with realistic player and queen dialogue. */
  filmSeedChat?: boolean;
  /** Fires once when the session locks — campaign unlocks listen here. */
  onMatchComplete?: (result: MatchResult, mods?: MatchRewardMods) => number;
  returnToKingdom?: boolean;
  onStartRealMatch?: () => void;
}) => {
  const profile = opponentProfile(opponent);
  const region = frontierFor(opponent);
  const rivalFill = region ? "#" + region.color.toString(16).padStart(6,"0") : opponent === "Queen Marigold" ? "#a9630b" : opponent === "Duke Bramble" ? "#176453"
    : opponent === "Lord Cinder" ? "#b4461d" : undefined;
  const voice = profile.pronouns;
  const Voice = voice.subject === "he" ? "He" : "She";
  const [openingLine] = useState(() => {
    const history = loadRivalry(opponent);
    const stance = rivalryStance(history, Voice);
    if (guided || practice || !homeRealm.trim()) return stance.openingLine;
    const realm = homeRealm.trim();
    const ambush = history.playedTurns.find(turn => turn.truceEnded && turn.took);
    if (ambush && stance.kind !== "betrayed") return `Last time, ${realm} attacked as soon as our truce ended. I’ll be ready this time.`;
    if (stance.kind === "honored") return `${realm} kept its promise last time. Want to make a deal before we move?`;
    if (stance.kind === "betrayed") return `I remember the promise ${realm} broke. Today I’ll need more than words.`;
    if (!history.playedTurns.length) {
      if (profile.archetype === "guardian") return `Welcome, ${realm}. I protect my outposts first. Want a truce?`;
      if (profile.archetype === "trader") return `Welcome, ${realm}. Leave an outpost empty and I’ll take it.`;
      if (profile.archetype === "raider") return `Welcome, ${realm}. I’ll take your outposts and attack again from there.`;
    }
    return `Welcome, ${realm}. ${stance.openingLine}`;
  });
  // src/demo/anticipationDemo.ts call site 2 of 3 (read once; the hash cannot
  // change mid-match, and the effect closes over this).
  const [demo] = useState(readAnticipationDemo);
  const [arranging] = useState(() => new URLSearchParams(window.location.search).get('arrange') === '1');
  const editorRef = useRef<BattleMapEditor | null>(null);
  const [editorStatus,setEditorStatus] = useState<MapEditorStatus>({message:'Loading the current map…',canUndo:false,ready:false});
  const [editorSelection, setEditorSelection] = useState<MapEditorSelection>(null);
  const chatStackRef = useRef<HTMLDivElement>(null);
  const openArrangement = (enabled: boolean) => {
    const url = new URL(window.location.href);
    if (enabled) url.searchParams.set('arrange','1'); else url.searchParams.delete('arrange');
    if (enabled) { window.open(url.href,'_blank','noopener'); return; }
    window.location.assign(url.href);
  };
  const mountRef = useRef<HTMLDivElement>(null);
  const introReadyRef = useRef(false);
  const armMatchRef = useRef<() => void>(() => {});
  const onMatchCompleteRef = useRef(onMatchComplete);
  const savingsRef = useRef(gemBalance);
  savingsRef.current = gemBalance;
  const surrenderDialog = useRef<HTMLDialogElement>(null);
  const surrenderRef = useRef<(() => void) | undefined>(undefined);
  const fee = surrenderCost(gemBalance ?? 0);
  const surrenderNotice = `You pay ${fee} gems and lose this battle. No rewards or unlocks.`;
  const practiceRef = useRef(practice);
  const guidedRef = useRef(guided);
  const filmGuideStartRef = useRef(filmGuideStart);
  const filmRubyDragonRef = useRef(filmRubyDragon);
  const filmMontageRef = useRef(filmMontage);
  const filmSeedChatRef = useRef(filmSeedChat);
  const onStartRealMatchRef = useRef(onStartRealMatch);
  const onGuidedMarchRef = useRef<() => void>(() => {});
  const finalizeMatchTrajectoryRef = useRef<
    (result: NonNullable<MatchTrajectoryFile["result"]>) => void
  >(() => {});
  onMatchCompleteRef.current = onMatchComplete;
  const [captureGems, setCaptureGems] = useState(0);
  // "+N" pop beside the gem counter each time gems are earned.
  const [gemGain, setGemGain] = useState<{ amount: number; key: number }>();
  const gemCounterRef = useRef<HTMLButtonElement>(null);
  practiceRef.current = practice;
  guidedRef.current = guided && !arranging;
  filmGuideStartRef.current = filmGuideStart;
  filmRubyDragonRef.current = filmRubyDragon;
  filmMontageRef.current = filmMontage;
  filmSeedChatRef.current = filmSeedChat;
  onStartRealMatchRef.current = onStartRealMatch;
  const spotlightPractice = guided && !filmGuideStart;
  const [guideStep, setGuideStep] = useState(0);
  const [previewedPracticeStep, setPreviewedPracticeStep] = useState(-1);
  const [practiceMarching, setPracticeMarching] = useState(false);
  // Guided open: look at the field, then dim everything but Rowan’s card.
  const [lessonFocus, setLessonFocus] = useState<"look" | "dim" | "off">(
    guided ? "look" : "off",
  );
  const guideStepRef = useRef(0);
  const lessonAdvanceRef = useRef<(step: number) => void>(() => {});
  const lessonClearRef = useRef<() => void>(() => {});
  const practiceProtectionChoice = useRef<(choice: "accept" | "refuse") => boolean>(() => false);
  const lessonMarchHook = useRef<() => void>(() => {});
  const lessonMoveAllowedRef = useRef<
    (source: THREE.Object3D, destination: THREE.Object3D) => boolean
  >(() => true);
  onGuidedMarchRef.current = () => {
    lessonMarchHook.current();
  };
  const [chatOpen, setChatOpen] = useState(filmChatOpen ?? guided);
  const [lessonHint, setLessonHint] = useState("");
  const [chatSize] = useState(() => readFieldChatSize());
  const [showPanCoach, setShowPanCoach] = useState(false);
  const [visualLight, setVisualLight] = useState<number | null>(null);
  const [visualDispatch, setVisualDispatch] = useState(false);
  const visualState = useRef({ visualLight, visualDispatch });
  visualState.current = { visualLight, visualDispatch };
  const locateVisualDispatch = useRef<() => void>(() => {});

  const filmLivePreset =
    filmSidePanel !== undefined ||
    filmSidePanelOpen !== undefined ||
    filmChatOpen !== undefined ||
    filmTurnsLeft !== undefined ||
    filmRubyDragon ||
    filmMontage;
  const [reputation] = useState(() => practice || demo || filmLivePreset || visualPreview ? undefined : courtReputation(opponent));
  // First real match: Rowan (a guide character, not the Queen) walks the
  // player through three steps. Until Ruby's first move lands, only Retreat
  // is on screen.
  const guideTester = playtestQuotaApplies() ? playtestTesterId() : undefined;
  const [report, setReport] = useState<ScoutReport>();
  const [autoCoach] = useState(() => {
    try { return sessionLessonSeen() && !sessionStorage.getItem("skirmish.live-coach.v1") && !sessionStorage.getItem("skirmish.vale-complete.v1"); }
    catch { return sessionLessonSeen(); }
  });
  const [guideStage, setGuideStage] = useState<GuideStage>(() =>
    !guided && !practice && !demo && !filmLivePreset && !guideAlreadySeen(guideTester) ? "waiting" : "off",
  );
  const guideStageRef = useRef(guideStage);
  guideStageRef.current = guideStage;
  const [hudReveal, setHudReveal] = useState(false);
  /** Field-side helpers the render effect provides for the guide. */
  const guideSceneRef = useRef<{
    highlight: (kind: "home" | "outpost" | null) => void;
    focus: (kind: "home" | "outpost" | "realm") => void;
    selectTrainingHome: () => void;
    trainingArchers: () => boolean;
  } | undefined>(undefined);
  /** Things that happen on the field that the guide reacts to. */
  const guideEventRef = useRef<(event: "player-turn" | "reinforced" | "attacked") => void>(() => {});
  guideEventRef.current = (event) => {
    const stage = guideStageRef.current;
    if (event === "player-turn" && stage === "waiting") {
      // Let the opening march land before showing the home controls.
      window.setTimeout(() => setGuideStage((now) => (now === "waiting" ? "homes" : now)), 900);
    } else if ((event === "reinforced" || event === "attacked") &&
        (stage === "homes" || stage === "move" || stage === "archers")) {
      setGuideStage("attack");
    } else if (event === "attacked" && stage === "attack") {
      setGuideStage("convoy");
    }
  };
  const nextGuideStage = () => setGuideStage(stage => {
    if (stage === "homes") return guideSceneRef.current?.trainingArchers() ? "archers" : "move";
    if (stage === "move" || stage === "archers") return "attack";
    if (stage === "attack") return "convoy";
    if (stage === "convoy") return "units";
    if (stage === "units") return "letters";
    return "leaving";
  });
  useEffect(() => {
    const field = guideSceneRef.current;
    if (guideStage === "homes") {
      field?.highlight("home");
      field?.focus("home");
      field?.selectTrainingHome();
    } else if (guideStage === "move" || guideStage === "attack") {
      field?.highlight(guideStage === "move" ? "home" : "outpost");
      field?.focus("realm");
    } else field?.highlight(null);
    if (guideStage !== "leaving") return;
    // He drops off the screen, then the rest of the HUD fades in.
    markGuideSeen(guideTester);
    const gone = window.setTimeout(() => {
      setGuideStage("off");
      setHudReveal(true);
    }, 950);
    return () => window.clearTimeout(gone);
  }, [guideStage, guideTester]);
  useEffect(() => {
    if (!hudReveal) return;
    const done = window.setTimeout(() => setHudReveal(false), 1400);
    return () => window.clearTimeout(done);
  }, [hudReveal]);
  const playerChatName = readPlayerProfile().username.trim() || "You";
  const [showHistory,setShowHistory] = useState(false);
  const [borderOpen,setBorderOpen] = useState<string>();
  const [moreChat, setMoreChat] = useState(false);
  const [chatDraft, setChatDraft] = useState("");
  const [letters,setLetters]=useState<RoyalLetter[]>([]);
  const [royalDraft,setRoyalDraft]=useState("");
  const [vow,setVow]=useState<Vow>("personal");
  const [sealIssue,setSealIssue]=useState("");
  const [warningSite,setWarningSite]=useState("");
  const sealRef=useRef<(text:string,vow:Vow,target?:string)=>void>(()=>{});
  const [dispatch,setDispatch]=useState<{id:string;draft:string;answer?:RoyalLetter;issue?:string}>();
  const [fieldAlert,setFieldAlert]=useState<{event:FieldWarning;icon:string;title:string;linkTitle?:string;advice:string;source?:string;focus:()=>void}>();
  const [pendingNotice,setPendingNotice]=useState<CourtNotice>();
  const askRulerRef=useRef<AskRuler>(async()=>undefined);
  const dispatchRef=useRef<(notice:CourtNotice,text:string)=>void>(()=>{});
  const [letterView, setLetterView] = useState<"convoy" | "menu" | "truce" | "protection" | "guard" | "feint" | "letter" | "royal" | "log">("menu");
  const [truceLength, setTruceLength] = useState(1);
  const [letterSite, setLetterSite] = useState("");
  const [tributeTerms, setTributeTerms] = useState<TributeTerms>();
  const [tributePayer, setTributePayer] = useState<string>();
  const [truceTerms, setTruceTerms] = useState<TruceTerms>();
  const [surrenderTerms, setSurrenderTerms] = useState<SurrenderTerms>();
  const [territoryTerms, setTerritoryTerms] = useState<TerritoryTerms>();
  const [openTermSheet, setOpenTermSheet] = useState<"tribute" | "surrender" | "territory" | "truce">();
  const dealPreviewRef = useRef<string | undefined>(undefined);
  const dealLocateRef = useRef<(id: string) => void>(() => {});
  const previewDealPlace = (id?: string) => { dealPreviewRef.current = id; };
  const locateDealPlace = (id: string) => {
    previewDealPlace(id);
    dealLocateRef.current(id);
  };
  const [playerVolley, setPlayerVolley] = useState(false);
  const [queenEvaluating, setQueenEvaluating] = useState(false);

  const [battleResult, setBattleResult] = useState<MatchResult>();
  const [finishedReplay, setFinishedReplay] = useState<MatchTrajectoryFile>();
  const [sessionOutcome, setSessionOutcome] = useState<SessionOutcome>();
  const [endHoldings, setEndHoldings] = useState({player:0,ruby:0});
  const [endReward, setEndReward] = useState<number>();
  const [endRewardLines, setEndRewardLines] = useState<string[]>([]);
  const [scoreChanges, setScoreChanges] = useState<ScoreChange[]>([]);
  const [decisiveSite, setDecisiveSite] = useState<string>();
  const [suddenDeath, setSuddenDeath] = useState(false);
  const [suddenDeathLeft, setSuddenDeathLeft] = useState(0);
  const [campaignDelta, setCampaignDelta] = useState<CampaignDelta>();
  const [endWins, setEndWins] = useState<number>();
  const [battleConclusion, setBattleConclusion] = useState<
    "conquest" | "time" | "surrender" | "terms" | "rival_surrender"
  >();
  const [turnsLeft, setTurnsLeft] = useState(
    () => filmTurnsLeft ?? MATCH_TURN_LIMIT,
  );
  const turnsLeftRef = useRef(filmTurnsLeft ?? MATCH_TURN_LIMIT);
  const suggestedDeal = useRef("");
  useEffect(() => {
    const draft = suggestedDeal.current;
    if (draft) setChatDraft(text => text === draft ? "" : text);
    suggestedDeal.current = "";
  }, [turnsLeft]);
  const [battleStats, setBattleStats] = useState<BattleStats>(emptyBattleStats);
  const [battleStory, setBattleStory] = useState<MatchStory>();
  // The audit trail has always been complete and persisted; nothing showed it.
  const [diplomacyLog, setDiplomacyLog] = useState<DiplomacyState>();
  const awaitingDecision = Boolean(
    diplomacyLog && standingRubyOffer(diplomacyLog),
  );
  // Share of the field. The win condition is holding every monument, so this is
  // the honest measure of who is closer to it — anything cleverer could show you
  // "ahead" while further from actually winning.
  const [scoreOpen, setScoreOpen] = useState(false);
  const [holdings, setHoldings] = useState({ player: 0, ruby: 0, playerCastles: 0, rubyCastles: 0, playerSites: 0, rubySites: 0 });
  const [fieldMarks, setFieldMarks] = useState<FieldMark[]>([]);
  const fieldPost=fieldAlert && fieldMarks.find(mark=>mark.id===fieldAlert.event.target);
  const relayPost=fieldAlert?.event.link && fieldMarks.find(mark=>mark.id===fieldAlert.event.link);
  const [potionResult, setPotionResult] = useState<{line: string} | null>(null);
  useEffect(() => {
    if (!potionResult) return;
    const timer = window.setTimeout(() => setPotionResult(null), 3200);
    return () => window.clearTimeout(timer);
  }, [potionResult]);

  // Mid-match Director toast — face + one line, then it leaves. Chat can be closed.
  const [directorToast, setDirectorToast] = useState<{
    line: string;
    face: string;
    leaving?: boolean;
  } | null>(null);
  const presentDirectorBeatRef = useRef<(beat: DirectorBeat) => void>(() => {});
  // Real monument names for the quick chips to build real sentences from. A chip
  // that cannot name live ground is not shown at all, rather than offering a
  // sentence the engine would refuse.
  const [negotiables, setNegotiables] = useState<{
    spare?: number;
    reliefFrom?: string;
    payPhrase?: string;
    protectPhrase?: string;
    duration?: number;
    threatenedSite?: string;
    pressure?: string;
    castleDanger?: boolean;
    guard?: { label: string; id: string };
    rivalLabel?: string;
    feintSites?: string[];
  }>({});
  // What she has worked out about how you play. The same observations her own
  // briefing is built from, so the panel cannot show a different Ruby than the
  // one making the decisions.
  const [boughtPotionsList, setBoughtPotionsList] = useState<string[]>(() => {
    if (boughtPotions && boughtPotions.length > 0) return boughtPotions;
    return readOwnedPotions();
  });
  // Keep each drag target in its original slot through use and shrine refills.
  const [potionSlots, setPotionSlots] = useState(boughtPotionsList);
  const boughtPotionsListRef = useRef<string[]>(boughtPotionsList);
  boughtPotionsListRef.current = boughtPotionsList;
  const [queenPotions, setQueenPotions] = useState<string[]>(() => {
    const stock = ["HEALING POTION", "RAPID FIRE POTION", "FIRE POTION", "FREEZE POTION"];
    stock.splice(Math.floor(Math.random() * stock.length), 1);
    return stock;
  });
  const queenPotionsRef = useRef<string[]>(queenPotions);
  queenPotionsRef.current = queenPotions;

  const spentPotionsRef = useRef<SpentPotion[]>([]);
  const spentQueenPotionsRef = useRef<SpentPotion[]>([]);
  const lastShrineRechargeTurnRef = useRef<{ player: number; ruby: number }>({
    player: -1,
    ruby: -1,
  });

  const [draggingPotion, setDraggingPotion] = useState<{
    hint?: string;
    name: string;
    index: number;
    x: number;
    y: number;
  } | null>(null);
  const [hoveredPotionId, setHoveredPotionId] = useState<string | null>(null);

  const [armedPotion, setArmedPotion] = useState<typeof draggingPotion>(null);
  const armedRef = useRef<typeof draggingPotion>(null);
  const potionTargeting = useRef<(name: string | undefined, focus: boolean) => void>(() => {});
  const dragPotionName = draggingPotion?.name;
  const armedPotionName = armedPotion?.name;
  useEffect(() => {
    potionTargeting.current(dragPotionName ?? armedPotionName, !dragPotionName && !!armedPotionName);
  }, [dragPotionName, armedPotionName]);
  useEffect(() => {
    armedRef.current = armedPotion;
    if (!armedPotion) return;
    const cancel = () => setArmedPotion(null);
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") cancel(); };
    const outside = (e: PointerEvent) => {
      if (e.target instanceof Element && !e.target.closest(".ruby-player-potion-badge") &&
          !(e.target instanceof HTMLCanvasElement && mountRef.current?.contains(e.target))) cancel();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("blur", cancel);
    window.addEventListener("pointerdown", outside, true);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("pointerdown", outside, true);
    };
  }, [armedPotion]);

  const previewPotion = useRef<(name: string, x: number, y: number) => string>(() => "");
  const tryPotion = useRef<(name: string) => string>(() => "");
  const applyPlayerPotionRef = useRef<
    (potionName: string, clientX?: number, clientY?: number, demo?: THREE.Object3D) => boolean
  >(() => false);
  const executeQueenPotionRef = useRef<(potionName?: string, reserve?: number, refill?: string) => void>(() => {});

  useEffect(() => {
    if (!draggingPotion) return;
    // The effect runs once per drag. Keep the original pointer position for taps.
    const handlePointerMove = (e: PointerEvent) => {
      const hint = previewPotion.current(draggingPotion.name, e.clientX, e.clientY);
      setDraggingPotion((prev) => (prev ? { ...prev, hint, x: e.clientX, y: e.clientY } : null));
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (draggingPotion) {
        if (Math.hypot(e.clientX - draggingPotion.x, e.clientY - draggingPotion.y) < 6) {
          setHoveredPotionId(`player-${draggingPotion.index}`);
          if (!guided && activeTurnRef.current === "player" && !battleResult)
            setArmedPotion(previous => previous?.index === draggingPotion.index ? null : draggingPotion);
        } else {
          setArmedPotion(null);
          applyPlayerPotionRef.current(draggingPotion.name, e.clientX, e.clientY);
        }
        setDraggingPotion(null);
      }
    };
    const cancel = () => setDraggingPotion(null);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    return () => {
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
    };
  }, [draggingPotion?.name]);
  const [herRead, setHerRead] = useState<string[]>([]);
  const [anticipationRead, setAnticipationRead] = useState<AnticipationView>();
  const [forecastVisible, setForecastVisible] = useState(false);
  const forecastVisibleRef = useRef(false);
  const [sovereignBrief, setSovereignBrief] = useState<SovereignBrief>({
    observations: [],
    remembers: [],
  });
  const [briefPulse, setBriefPulse] = useState(false);
  const [thoughtSignal, setThoughtSignal] = useState<ThoughtSignal>();
  const [manualOpen, setManualOpen] = useState<boolean | "gems">(false);
  // Diplomatic record, plus the cause-and-effect brief already computed for this match.
  const [sidePanelOpen, setSidePanelOpen] = useState(
    filmSidePanelOpen ?? !guided,
  );
  // Campaign doctrine drift — same line the session-open screen shows.
  const briefDoctrine = readDoctrineDrift(opponent);
  const causeEffect = composeCauseEffect({
    doctrine: briefDoctrine,
    goal: sovereignBrief.goal,
    reason: sovereignBrief.reason,
    target: sovereignBrief.target,
    observations: sovereignBrief.observations,
    action: sovereignBrief.action,
  });
  // How much of the record the player has not looked at. Without it the panel
  // is somewhere things quietly happen — she can break a promise while it is
  // collapsed and nothing would say so.
  const [readRecord, setReadRecord] = useState(0);
  const recordLength = diplomacyLog?.history.length ?? 0;
  const unreadRecord = Math.max(0, recordLength - readRecord);
  useEffect(() => {
    let repeatStart: number | undefined;
    let repeatTimer: number | undefined;
    const handleBattleButtonClick = (event: MouseEvent) => {
      const target = event.target instanceof Element
        ? event.target.closest("button")
        : null;
      if (!target?.closest(".ruby-battle-map")) return;
      // Enter submits the chat form through its button without a deliberate
      // button press. The message watcher supplies the message sound, so do
      // not add a generic click cue here.
      if (target.closest(".ruby-chat-compose")) return;
      if (target.classList.contains("ruby-end-turn-early")) {
        playLobbySfx("panel-open");
        return;
      }
      if (target.closest(".ruby-side-tabs") && !target.classList.contains("ruby-side-collapse")) {
        playLobbySfx("tab-switch");
        return;
      }
      if (target.classList.contains("ruby-side-collapse")) {
        playLobbySfx("panel-open");
        return;
      }
      if (target.classList.contains("ruby-chat-title")) {
        playLobbySfx("panel-open");
        return;
      }
      if (target.hasAttribute("data-confirm")) return;
      if (
        target.classList.contains("ruby-selection-control") ||
        target.hasAttribute("data-adjust")
      ) {
        playLobbySfx("panel-open");
        return;
      }
      playLobbySfx("click");
    };
    const stopMoveTroopsRepeat = () => {
      if (repeatStart !== undefined) window.clearTimeout(repeatStart);
      if (repeatTimer !== undefined) window.clearInterval(repeatTimer);
      repeatStart = undefined;
      repeatTimer = undefined;
    };
    const handleBattleButtonPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element
        ? event.target.closest("button")
        : null;
      const repeatsMoveSound = target?.classList.contains("ruby-selection-control") && target.textContent?.trim() === "MOVE TROOPS";
      const repeatsCountSound = target?.hasAttribute("data-adjust");
      if (!repeatsMoveSound && !repeatsCountSound) return;
      stopMoveTroopsRepeat();
      repeatStart = window.setTimeout(() => {
        playLobbySfx("panel-open");
        repeatTimer = window.setInterval(() => playLobbySfx("panel-open"), 110);
      }, 320);
    };
    window.addEventListener("click", handleBattleButtonClick, true);
    window.addEventListener("pointerdown", handleBattleButtonPointerDown, true);
    window.addEventListener("pointerup", stopMoveTroopsRepeat, true);
    window.addEventListener("pointercancel", stopMoveTroopsRepeat, true);
    window.addEventListener("blur", stopMoveTroopsRepeat);
    return () => {
      stopMoveTroopsRepeat();
      window.removeEventListener("click", handleBattleButtonClick, true);
      window.removeEventListener("pointerdown", handleBattleButtonPointerDown, true);
      window.removeEventListener("pointerup", stopMoveTroopsRepeat, true);
      window.removeEventListener("pointercancel", stopMoveTroopsRepeat, true);
      window.removeEventListener("blur", stopMoveTroopsRepeat);
    };
  }, []);
  useEffect(() => {
    if (sidePanelOpen) setReadRecord(recordLength);
  }, [sidePanelOpen, recordLength]);
  const [sfxOn, setSfxOn] = useState(() => readSfxEnabled());
  const [musicOn, setMusicOn] = useState(() => readMusicState().on);
  useEffect(() => {
    const lobbyVolume = readMusicState().volume;
    setMusicVolume(Math.min(lobbyVolume, 0.22));
    const removeMusicGestureListeners = primeMusic();
    return () => {
      removeMusicGestureListeners?.();
      setMusicVolume(lobbyVolume);
    };
  }, []);
  const [rubyMind, setRubyMind] = useState<RubyCognition>(() =>
    initialCognitionFor(opponent),
  );
  // Short-lived percent deltas after betrayal / loss so HER MIND does not look
  // static when the numbers actually moved.
  const [mindFlash, setMindFlash] = useState<
    Partial<Record<keyof RubyCognition, string>>
  >({});
  const mindFlashClearRef = useRef(0);
  // The terms cards are intentionally one-step decisions. These constants keep
  // the legacy confirmation markup unreachable while the card is simplified.
  const confirmTribute = false;
  const confirmTruce = false;
  // A proposal remains on screen while its answer is in flight. The battle stays
  // locked until the authoritative response arrives, so a failed request cannot
  // turn an unanswered demand into a free player turn.
  const submitProposal = (message: string) => {
    if (queenEvaluating || playerVolley || activeTurnRef.current !== "player") return;
    chatHandlerRef.current?.(message);
  };
  // A player can open negotiations and still need to confirm the rival's reply.
  const pendingId = diplomacyLog && standingRubyOffer(diplomacyLog)?.id;
  const herDealOnTable = (terms?: {dealId: string}) => terms && terms.dealId === pendingId;
  const termDocuments = [
    herDealOnTable(tributeTerms)
      ? { id: "tribute" as const, title: "TRIBUTE" }
      : undefined,
    herDealOnTable(surrenderTerms)
      ? { id: "surrender" as const, title: "SURRENDER" }
      : undefined,
    herDealOnTable(territoryTerms)
      ? { id: "territory" as const, title: "GROUND" }
      : undefined,
    herDealOnTable(truceTerms)
      ? { id: "truce" as const, title: "TRUCE" }
      : undefined,
  ].filter((document): document is { id: "tribute" | "surrender" | "territory" | "truce"; title: string } => Boolean(document));
  useEffect(() => {
    setTributePayer(undefined);
  }, [tributeTerms?.dealId]);
  // Open her sheet when a new live offer lands; clear the sheet when nothing stands.
  useEffect(() => {
    if (pendingId) setChatOpen(false);
    if (herDealOnTable(tributeTerms)) {
      setOpenTermSheet("tribute");
      return;
    }
    if (herDealOnTable(surrenderTerms)) {
      setOpenTermSheet("surrender");
      return;
    }
    if (herDealOnTable(territoryTerms)) {
      setOpenTermSheet("territory");
      return;
    }
    if (herDealOnTable(truceTerms)) {
      setOpenTermSheet("truce");
      return;
    }
    setOpenTermSheet(undefined);
  }, [
    pendingId,
    tributeTerms?.dealId,
    tributeTerms?.openedBy,
    tributeTerms?.countered,
    truceTerms?.dealId,
    truceTerms?.openedBy,
    truceTerms?.countered,
    surrenderTerms?.dealId,
    surrenderTerms?.openedBy,
    territoryTerms?.dealId,
    territoryTerms?.openedBy,
  ]);
  useEffect(() => {
    const pending = diplomacyLog && standingRubyOffer(diplomacyLog);
    if (pending) {
      // A replacement offer must not leave the previous document taking priority.
      setTributeTerms(terms => terms?.dealId === pending.id ? terms : undefined);
      setTruceTerms(terms => terms?.dealId === pending.id ? terms : undefined);
      setSurrenderTerms(terms => terms?.dealId === pending.id ? terms : undefined);
      setTerritoryTerms(terms => terms?.dealId === pending.id ? terms : undefined);
      return;
    }
    setTributeTerms(undefined);
    setTruceTerms(undefined);
    setSurrenderTerms(undefined);
    setTerritoryTerms(undefined);
    setOpenTermSheet(undefined);
  }, [diplomacyLog]);
  useEffect(() => {
    dealPreviewRef.current = undefined;
  }, [openTermSheet, tributeTerms?.dealId, truceTerms?.dealId, territoryTerms?.dealId, surrenderTerms?.dealId]);
  const dealRecipient = (dealId: string, kind: "tribute" | "hostage") => {
    const clause = diplomacyLog?.deals.find(deal => deal.id === dealId)?.clauses.find(clause => clause.kind === kind);
    return clause && (clause.kind === "tribute" || clause.kind === "hostage") && clause.to
      ? clause.to : fieldMarks.find(mark => mark.kind === "castle" && mark.owner === "ruby")?.id;
  };
  const dealPlace = (value?: string) => <DealLocation marks={fieldMarks} value={value} rubyName={profile.shortName}
    onPreview={previewDealPlace} onLocate={locateDealPlace} />;
  const [chatMessages, setChatMessages] = useState<FieldMessage[]>([
    {
      from: "ruby",
      text: openingLine,
      kind: "speech",
    },
  ]);
  // The battle loop is installed once, so state captured in its closure is the
  // opening render forever. Chat must use a live ref or every request carries
  // only Ruby's opening line instead of the conversation the player sees.
  const chatMessagesRef = useRef(chatMessages);
  const chatSoundLengthRef = useRef(chatMessages.length);
  useEffect(() => {
    chatMessagesRef.current = chatMessages;
    if (chatMessages.length > chatSoundLengthRef.current) {
      chatMessages.slice(chatSoundLengthRef.current).forEach((message) => {
        if (message.from !== "ruby" || routineReport(message)) return;
        // Ruby's marked action/event messages get a more pronounced pitch so
        // orders and treaty changes are distinguishable from ordinary speech.
        playLobbySfx("cancel", {
          playbackRate: message.kind === "speech" ? 1.38 : 1.72,
        });
      });
    }
    chatSoundLengthRef.current = chatMessages.length;
  }, [chatMessages]);
  const [activeTurn, setActiveTurn] = useState<"ruby" | "player">("ruby");
  useEffect(() => {
    if (activeTurn !== "player" || battleResult) setArmedPotion(null);
  }, [activeTurn, battleResult]);
  const [suggestionNotice, setSuggestionNotice] = useState("");
  const lastTurnWarning = useRef<() => string>(() => "");
  useEffect(() => {
    setSuggestionNotice(activeTurn === "player" && turnsLeft === 1 && !suddenDeath ? lastTurnWarning.current() : "");
  }, [activeTurn, turnsLeft, suddenDeath, boughtPotionsList]);
  const activeTurnRef = useRef<"ruby" | "player">("ruby");
  const expression = queenExpression({
    cognition: rubyMind,
    isTakingTurn: activeTurn === "ruby",
    isConsideringPlayer: queenEvaluating,
    isAwaitingPlayerAnswer: awaitingDecision,
  });
  // The 3D genie Queen on her palace mirrors the HUD mood (eye fire, smoke agitation).
  const queenFigureRef = useRef<RubyQueenFigure | null>(null);
  const queenMoodTagRef = useRef<HTMLDivElement>(null);
  const expressionRef = useRef(expression);
  expressionRef.current = expression;
  useEffect(() => {
    queenFigureRef.current?.setMood(expression);
  }, [expression]);
  const acceptWinRef = useRef<(() => void) | undefined>(undefined);
  const suggestRef = useRef<(() => void) | undefined>(undefined);
  const [ranks,setRanks]=useState<RanksView>();
  const ordersRef = useRef<{choose:(group?:string,id?:string)=>void;issue:(order:Order)=>void; locate:(id:string)=>void}|undefined>(undefined);
  const endTurnRef = useRef<(() => void) | undefined>(undefined);
  const chatHandlerRef = useRef<((message: string) => void) | undefined>(undefined);
  const [invitation, setInvitation] = useState<Invitation>();
  const chatLogRef = useRef<HTMLDivElement>(null);
  const cameFromGuideRef = useRef(false);
  useEffect(() => {
    // Clock runs as soon as the field opens — no pre-match briefing.
    introReadyRef.current = startIntro;
    if (startIntro) armMatchRef.current();
  }, [startIntro]);
  useEffect(() => {
    // Practice is the opening of Ruby's match. When the lesson ends, the
    // same field becomes the real match — clock, quota, and her turn.
    if (guided) {
      cameFromGuideRef.current = true;
      return;
    }
    if (!cameFromGuideRef.current) return;
    armMatchRef.current();
  }, [guided]);
  useEffect(() => {
    if (!guided) {
      setLessonFocus("off");
      return;
    }
    if (spotlightPractice) return;
    // Marches are typed here — chat stays open from the first beat.
    setChatOpen(true);
    // Film jumps (e.g. Field Chat beat) skip the look/dim intro.
    if (filmGuideStart > 0) {
      setLessonFocus("off");
      return;
    }
    setLessonFocus("look");
    const timer = window.setTimeout(() => {
      setLessonFocus((phase) => (phase === "look" ? "dim" : phase));
    }, 800);
    return () => window.clearTimeout(timer);
  }, [guided, filmGuideStart, spotlightPractice]);
  useEffect(() => {
    if (guided && lessonFocus === "dim") {
      playLobbySfx("panel-open", { volume: 0.28, playbackRate: 1.2 });
    }
  }, [guided, lessonFocus]);
  useEffect(() => {
    activeTurnRef.current = activeTurn;
  }, [activeTurn]);
  useEffect(() => {
    const log = chatLogRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [chatMessages, chatOpen, showHistory, letterView]);
  useEffect(() => {
    let leaveTimer: number | undefined;
    let clearTimer: number | undefined;
    presentDirectorBeatRef.current = (beat) => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(clearTimer);
      setDirectorToast({
        line: beat.line,
        face: portrait ?? queenPortraits[beat.face],
        leaving: false,
      });
      leaveTimer = window.setTimeout(() => {
        setDirectorToast((current) =>
          current ? { ...current, leaving: true } : null,
        );
      }, 2200);
      clearTimer = window.setTimeout(() => setDirectorToast(null), 2800);
    };
    return () => {
      window.clearTimeout(leaveTimer);
      window.clearTimeout(clearTimer);
    };
  }, [portrait]);
  useEffect(() => {
    if (!startIntro) return;
    // Film takes (montage especially) — no pan coach overlay on camera.
    if (filmLivePreset) return;
    let idleTimer: number | undefined;

    const resetIdle = () => {
      setShowPanCoach(false);
      if (idleTimer) window.clearTimeout(idleTimer);
      if (!guidedRef.current)
        idleTimer = window.setTimeout(() => setShowPanCoach(true), 30000);
    };
    const inputs: [
      "pointerdown" | "wheel" | "keydown" | "touchstart",
      ...Array<"pointerdown" | "wheel" | "keydown" | "touchstart">,
    ] = ["pointerdown", "wheel", "keydown", "touchstart"];
    inputs.forEach((event) =>
      window.addEventListener(event, resetIdle, { passive: true }),
    );
    resetIdle();
    return () => {
      if (idleTimer) window.clearTimeout(idleTimer);
      inputs.forEach((event) => window.removeEventListener(event, resetIdle));
    };
  }, [startIntro, filmLivePreset]);
  const [battlePresentation, setBattlePresentation] = useState<{
    renderer: BattleRenderer;
    kingdomArt: KingdomArt | null;
    riverArt: RiverCrossingArt | null;
    kingdomTroops: KingdomTroops | null;
  }>();
  const [firstFrameReady, setFirstFrameReady] = useState(false);
  const [battleLoadFailed, setBattleLoadFailed] = useState(false);
  useEffect(() => {
    mapLoading();
    let active = true;
    // Skip renderer creation for an effect retired during the same commit.
    const start = () => {
      if (!active) return;
      void Promise.allSettled(takeBattleAssets()).then(([renderer, kingdom, troops, specialists]) => {
        const kingdomArt = kingdom.status === "fulfilled" ? kingdom.value : null;
        const riverArt = troops.status === "fulfilled" ? troops.value : null;
        const kingdomTroops = specialists.status === "fulfilled" ? specialists.value : null;
        if (active && renderer.status === "fulfilled") {
          setBattlePresentation({ renderer: renderer.value, kingdomArt, riverArt, kingdomTroops });
          return;
        }
        if (renderer.status === "fulfilled") renderer.value.dispose();
        kingdomArt?.dispose();
        riverArt?.dispose();
        kingdomTroops?.dispose();
        if (active && renderer.status === "rejected") {
          console.error("Battle renderer could not start.", renderer.reason);
          setBattleLoadFailed(true);
          onFirstFrame?.(); // Uncover the error and retry controls.
        }
      });
    };
    void Promise.resolve().then(start);
    return () => { active = false; };
  }, []);
  useEffect(() => {
    if (!mountRef.current || !battlePresentation) return;
    const host = mountRef.current;
    const { renderer, kingdomArt, riverArt, kingdomTroops } = battlePresentation;
    let pendingReveal: (() => void) | undefined = () => {
      if (spotlightPractice) setChatOpen(false);
      setFirstFrameReady(true);
      onFirstFrame?.();
    };
    const reportDeviceLoss = renderer.onDeviceLost.bind(renderer);
    renderer.onDeviceLost = info => {
      if (info.reason === "destroyed") return;
      reportDeviceLoss(info);
      retired = true;
      rivalEngine.close();
      window.clearTimeout(loadWorld);
      islandLoad.abort();
      island?.dispose();
      void renderer.setAnimationLoop(null);
      setBattleLoadFailed(true);
      onFirstFrame?.();
    };
    const addFieldScout = (...args: Parameters<typeof addSpearScout>) => {
      const [parent, x, z, surface, rotation, color, troop = "pikeman"] = args;
      const scout = addSpearScout(parent, x, z, surface, rotation, color, troop, !!riverArt);
      const owner = color === troopDressColor(troop, "ruby") ? "ruby" : "player";
      riverArt?.scout(scout, troop, owner, color);
      kingdomTroops?.dress(scout, troop, owner);
      return scout;
    };
    preloadDragon();
    // Declared before scene setup — director/march helpers close over this and
    // publishHoldings runs mid-init. A later `let` left those calls in the TDZ
    // (minified as `Cannot access 'qr' before initialization`).
    let battleFinished = false;
    const rivalEngine = localRuby(noteOpponentDecision);
    let retired = false;
    const scene = new THREE.Scene();
    const forecastField = createForecastField(scene);
    const intentField = createIntentField(scene, host);
    const reducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const camera = new THREE.OrthographicCamera(-24, 24, 13.5, -13.5, 0.1, 350);
    camera.position.set(24, 29, 27);
    camera.lookAt(0, 0, 0);
    renderer.domElement.dataset.renderer = renderer.isWebGPU ? "webgpu" : "webgl2";
    const resolution = mapResolution(renderer);
    renderer.shadowMap.enabled = true;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const skyDome = installCivSky(scene, renderer);
    host.appendChild(renderer.domElement);
    host.style.position = "relative";
    const selectionLayer = document.createElement("div");
    Object.assign(selectionLayer.style, {
      position: "absolute",
      inset: "0",
      zIndex: "19",
      pointerEvents: "none",
    });
    host.appendChild(selectionLayer);
    const practiceSpotlight = spotlightPractice ? createPracticeSpotlight(selectionLayer, camera) : undefined;
    const activeRealm = rulers.indexOf(opponent) + 1;
    const biome = guided || arranging ? undefined : realms[activeRealm].biome;
    const makeSelectionButton = (label: string) => {
      const button = document.createElement("button");
      button.className = "ruby-selection-control";
      button.textContent = label;
      Object.assign(button.style, {
        position: "absolute",
        display: "none",
        pointerEvents: "auto",
        border: "0",
        borderRadius: "9px",
        background: "#fff",
        boxShadow: "0 3px #a9a9a9",
        color: "#532b45",
        padding: "7px 10px",
        font: "800 10px Arial",
        letterSpacing: ".7px",
        transform: "translate(-50%,-50%)",
      });
      selectionLayer.appendChild(button);
      return button;
    };
    const troopsButton = makeSelectionButton("MOVE TROOPS");
    const attackButton = makeSelectionButton("ATTACK");
    const closeBridgeButton = makeSelectionButton("CLOSE BRIDGE");
    Object.assign(attackButton.style, {
      position: "static",
      display: "block",
      transform: "none",
      background: "#c84b58",
      boxShadow: "0 3px #8b2d38",
      color: "#fff",
    });
    Object.assign(closeBridgeButton.style, {
      position: "static",
      display: "block",
      transform: "none",
      background: "#f0b850",
      boxShadow: "0 3px #aa6d39",
      color: "#4a1c2c",
    });
    const selectionToolbar = document.createElement("div");
    selectionToolbar.className='ruby-selection-toolbar';
    Object.assign(selectionToolbar.style, {
      position: "absolute",
      zIndex: "6",
      display: "none",
      alignItems: "center",
      gap: "10px",
      pointerEvents: "auto",
      transform: "translate(-50%,-50%)",
    });
    selectionLayer.appendChild(selectionToolbar);
    const wingTooltip = document.createElement("div");
    wingTooltip.className = "ruby-wing-tooltip";
    Object.assign(wingTooltip.style, {
      position: "absolute",
      zIndex: "30",
      display: "none",
      pointerEvents: "none",
      transform: "translate(-50%, -125%)",
      background: "rgba(18, 12, 26, 0.95)",
      border: "2px solid #ffd700",
      boxShadow: "0 8px 24px rgba(0,0,0,0.7), 0 0 10px rgba(255,215,0,0.3)",
      borderRadius: "10px",
      padding: "9px 13px",
      color: "#fff",
      fontFamily: "system-ui, -apple-system, sans-serif",
      maxWidth: "240px",
      textAlign: "center",
      transition: "opacity 0.12s ease",
    });
    selectionLayer.appendChild(wingTooltip);
    const selectionName = document.createElement("b");
    selectionName.className = "ruby-selection-name";
    const moveStatus = document.createElement('span');
    moveStatus.className='ruby-move-status';
    moveStatus.setAttribute('role','status');
    moveStatus.hidden=true;
    selectionToolbar.appendChild(moveStatus);
    const troopTypeBar = document.createElement("div");
    Object.assign(troopTypeBar.style, {
      display: "none",
      alignItems: "center",
      gap: "5px",
      flexWrap: "wrap",
      maxWidth: "280px",
    });
    const deselectButton = document.createElement("button");
    deselectButton.className = "ruby-selection-control ruby-selection-close";
    deselectButton.textContent = "✕";
    deselectButton.title = "Deselect";
    deselectButton.type = "button";
    deselectButton.setAttribute("aria-label", "Deselect");
    deselectButton.addEventListener("click", () => clearSelection());
    selectionToolbar.append(selectionName, troopsButton, attackButton, closeBridgeButton, deselectButton);
    const homeTroopPicker = createHomeTroopPicker((kind) => {
      if (!selectedBuilding || battleFinished || guidedRef.current || arranging || activeTurnRef.current !== "player" || fieldOrdersLocked()) return;
      if (!setHomeTroopChoice(selectedBuilding.userData, "player", kind)) return;
      refreshHomeTroopPicker();
      if (["homes", "move", "archers"].includes(guideStageRef.current)) {
        setGuideStage(kind === "archer" ? "archers" : "move");
      }
    });
    selectionToolbar.append(homeTroopPicker.element);
    Object.assign(troopsButton.style, {
      position: "static",
      display: "block",
      transform: "none",
    });
    const TROOP_PICK_ORDER = [
      "pikeman",
      "archer",
      "lancer",
      "scout",
      "medic",
    ] as const;
    const TROOP_PICK_LABEL: Record<(typeof TROOP_PICK_ORDER)[number], string> = {
      pikeman: "PIKE",
      archer: "ARCH",
      lancer: "LANC",
      scout: "SCOUT",
      medic: "MED",
    };
    let selectedTroopFilter: string | null = null;
    const combatFx: FxHandle[] = [];
    let conquestUpgrades = initialConquestUpgrades();
    const potionPainters: (() => void)[] = [];
    // The player monument a Smoke potion hides from Ruby's next march.
    let smokeScreen: THREE.Object3D | null = null;
    const hexCss = (n: number) =>
      `#${(n & 0xffffff).toString(16).padStart(6, "0")}`;
    const troopIdleTint: Record<(typeof TROOP_PICK_ORDER)[number], string> = {
      pikeman: "#d7e4f2",
      archer: "#d3ebdd",
      lancer: "#e2d8f0",
      scout: "#d5ebf2",
      medic: "#f3e8df",
    };
    const stylePickButton = (
      button: HTMLButtonElement,
      on: boolean,
      troopId?: string,
    ) => {
      // Do not force display here — refreshTroopTypeBar hides zero-count types.
      const idle =
        troopId && troopId in troopIdleTint
          ? troopIdleTint[troopId as (typeof TROOP_PICK_ORDER)[number]]
          : "#fff";
      Object.assign(button.style, {
        position: "static",
        transform: "none",
        border: "0",
        borderRadius: "8px",
        padding: "6px 8px",
        font: "800 9px Arial",
        letterSpacing: ".4px",
        cursor: "pointer",
        background: on ? "#ffe59b" : idle,
        boxShadow: on
          ? "0 3px #c9a227"
          : `0 3px ${troopId ? hexCss(troopDressColor(troopId, "player")) : "#a9a9a9"}`,
        color: "#532b45",
      });
    };
    const troopTypeButtons = new Map<string, HTMLButtonElement>();
    const troopTip = (id: string) => {
      const troop = GAME_DATA.troops.find((row) => row.id === id);
      if (!troop) return id;
      const against = troop.counters
        .map((counterId) => GAME_DATA.troops.find((row) => row.id === counterId)?.name)
        .filter(Boolean);
      return against.length
        ? `${troop.name} · strong vs ${against.join(", ")}`
        : troop.name;
    };
    for (const id of TROOP_PICK_ORDER) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ruby-selection-control";
      button.dataset.troopId = id;
      button.title = troopTip(id);
      stylePickButton(button, false, id);
      button.addEventListener("click", (event) => {
        event.stopPropagation();
        selectedTroopFilter = selectedTroopFilter === id ? null : id;
        for (const [troopId, other] of troopTypeButtons) {
          stylePickButton(other, selectedTroopFilter === troopId, troopId);
        }
        if (selectedTroopFilter) {
          const tip = troopTip(selectedTroopFilter);
          showBriefToast(
            selectedTroopFilter === "medic"
              ? "Medic · joins the march; soft in a fight"
              : `March ${tip.split(" · ")[0]}s only`,
            0,
          );
        }
        if (selectedBuilding) {
          const count = marchingScouts.filter(
            (scout) =>
              scout.userData.station === selectedBuilding &&
              !scout.userData.moving &&
              scout.userData.faction === "player" &&
              (!selectedTroopFilter ||
                (scout.userData.troopId ?? "pikeman") === selectedTroopFilter),
          ).length;
          updateMoveButton(count);
        }
      });
      troopTypeBar.appendChild(button);
      troopTypeButtons.set(id, button);
    }
    const refreshTroopTypeBar = (_building: THREE.Object3D | null) => {
      troopTypeBar.style.display = "none";
    };
    const moveMenu = document.createElement("div");
    Object.assign(moveMenu.style, {
      position: "absolute",
      zIndex: "6",
      display: "none",
      pointerEvents: "auto",
      minWidth: "142px",
      padding: "7px",
      borderRadius: "10px",
      background: "#4b2033",
      boxShadow: "0 4px 0 #281522",
      color: "#fff",
    });
    selectionLayer.appendChild(moveMenu);
    const orderFocus = createOrderFocus(selectionLayer, camera, scene);
    const moveModal = document.createElement("div");
    moveModal.className = "ruby-order-confirm";
    moveModal.hidden = true;
    moveModal.setAttribute("role", "dialog");
    moveModal.setAttribute("aria-label", "Confirm troop order");
    selectionLayer.appendChild(moveModal);
    const orderStatus = document.createElement("div");
    orderStatus.className = "ruby-order-status";
    orderStatus.style.setProperty("--open-chat-inset", (chatSize.w + 30) + "px");
    orderStatus.setAttribute("role", "status");
    selectionLayer.appendChild(orderStatus);
    // Reserve the turn controls without reading their layout on each frame.
    let toolsWidth = 0, toolsHeight = 0, turnWidth = 0, turnHeight = 0, moodHalfWidth = 0, moodHeight = 0;
    const turnPanel = host.parentElement?.querySelector(".ruby-top-right");
    const toolsPanel = host.parentElement?.querySelector(".ruby-top-left");
    const labelBounds = new ResizeObserver(entries => {
      for (const { target, contentRect } of entries) {
        if (target === turnPanel) {
          turnWidth = contentRect.width + 24;
          turnHeight = contentRect.height + 24;
        } else if (target === toolsPanel) {
          toolsWidth = contentRect.width + 24;
          toolsHeight = contentRect.height + 24;
        } else {
          moodHalfWidth = contentRect.width / 2;
          moodHeight = contentRect.height;
        }
      }
    });
    if (toolsPanel) labelBounds.observe(toolsPanel);
    if (turnPanel) labelBounds.observe(turnPanel);
    if (queenMoodTagRef.current) labelBounds.observe(queenMoodTagRef.current);
    let forecastInset = 0;
    const chatBounds = new ResizeObserver(([{ contentRect }]) => {
      const inset = Math.ceil(contentRect.width) + 30;
      forecastInset = contentRect.height > 80 ? inset : 0;
      orderStatus.style.setProperty("--chat-inset", inset + "px");
    });
    if (chatStackRef.current) chatBounds.observe(chatStackRef.current);
    let orderStatusTimer = 0;
    const showOrderStatus = (phase: "moving" | "resolved" | "rejected", line: string) => {
      window.clearTimeout(orderStatusTimer);
      orderStatus.dataset.phase = phase;
      orderStatus.textContent = line;
      if (phase !== "moving") orderStatusTimer = window.setTimeout(() => {
        orderStatus.textContent = "";
      }, 6000);
    };
    const truceStatus = document.createElement("b");
    truceStatus.className = "ruby-truce-status";
    truceStatus.style.display = "none";
    (turnPanel ?? selectionLayer).appendChild(truceStatus);
    const guardStatus = document.createElement("b");
    guardStatus.className = "ruby-truce-status ruby-guard-status";
    guardStatus.style.display = "none";
    selectionLayer.appendChild(guardStatus);
    const tributeStatus = document.createElement("b");
    tributeStatus.className = "ruby-truce-status ruby-tribute-status";
    tributeStatus.style.display = "none";
    selectionLayer.appendChild(tributeStatus);
    const feudStatus = document.createElement("b");
    feudStatus.className = "ruby-truce-status ruby-feud-status";
    feudStatus.style.display = "none";
    selectionLayer.appendChild(feudStatus);
    const endgameStatus = document.createElement("b");
    endgameStatus.className = "ruby-truce-status ruby-endgame-status";
    endgameStatus.style.display = "none";
    selectionLayer.appendChild(endgameStatus);
    const sun = installCivLights(scene);
    const daySun = new THREE.Color(0xffe7c1), duskSun = new THREE.Color(0xffc48c);
    const dayFog = new THREE.Color(0xb6d0e0), duskFog = new THREE.Color(0xcbba9b), nightFog = new THREE.Color(0x354770);
    if (kingdomArt) {
      sun.position.set(-37, 65, 52);
      sun.target.position.set(-24, 0, 0);
      scene.add(sun.target);
      sun.intensity = 2.22;
      sun.shadow.camera.layers.enable(LANDMARK_SHADOW_LAYER);
      sun.shadow.camera.left = -67;
      sun.shadow.camera.right = 67;
      sun.shadow.camera.bottom = -50;
      sun.shadow.camera.top = 54;
      sun.shadow.camera.far = 163;
      sun.shadow.normalBias = .035;
      sun.shadow.mapSize.set(2048, 2048);
      sun.shadow.autoUpdate = false;
      sun.shadow.needsUpdate = true;
      if (scene.fog instanceof THREE.FogExp2) scene.fog.density = .00265;
      renderer.toneMappingExposure = 1.12;
    }
    const battleLook = visualPreview ? createBattleLook(scene, skyDome, sun, renderer) : undefined;
    const world = new THREE.Group();
    // Identity roots must not force every fixed mesh to recompute its world matrix.
    scene.matrixAutoUpdate = world.matrixAutoUpdate = false;
    scene.add(world);
    const hexGrid = createHexGrid();
    scene.add(hexGrid);
    const mapPosition = (object: THREE.Object3D) => {
      const p = object.getWorldPosition(new THREE.Vector3());
      return { x: p.x, z: p.z };
    };
    const garrisonOf=(building:THREE.Object3D)=>({
      troops:Number(building.userData.troops)||0,roster:(building.userData.roster as string[])??[],
      troopKind:building.userData.troopKind,spawnTroopKind:building.userData.spawnTroopKind,
      arrowsSpent:building.userData.arrowsSpent as number | undefined,
      archerCooldownMs:Math.max(0,(Number(building.userData.archerCooldownUntil)||0)-Date.now()),
      // The battle protocol tests for a positive value. The turn handoff clears it.
      frozenMs:building.userData.frozenFor && building.userData.frozenFor === building.userData.owner ? 1 : 0,
    });
    const archerWait = (sites: THREE.Object3D[]) => {
      const reload = Math.min(...sites.map(garrisonOf).filter(g => !g.frozenMs).map(g => g.archerCooldownMs));
      return Number.isFinite(reload)
        ? `Archers reload in ${Math.max(1, Math.ceil(reload / 1000))}s.`
        : "Your archers are frozen this turn.";
    };
    const asMover = (building: THREE.Object3D) => ({
      id: String(
        building.userData.monumentId ?? building.userData.buildingName ?? "",
      ),
      position: mapPosition(building),
      owner: building.userData.owner as "player" | "ruby",
      kind: building.userData.monumentKind as "home" | "outpost" | "castle",
      originOwner: building.userData.originOwner as "player" | "ruby",
    });
    let activeArrowVolleys=0;
    let observeCurrentBattle = () => {};

    const marchingScouts: THREE.Group[] = [],
      playerScouts: THREE.Group[] = [];
    const releaseScoutBatches = riverArt && batchScouts(scene, marchingScouts, camera,
      (["player", "ruby"] as const).flatMap(owner =>
        ["archer", "pikeman"].map(troop => addFieldScout(new THREE.Group(), 0, 0, material, 0,
          troopDressColor(troop, owner), troop))));
    // Only actual civilization monuments are eligible for battle selection. Terrain,
    // roads, trees, troops, and decoration deliberately never enter this list.
    const selectableBuildings: THREE.Object3D[] = [];
    const badgePoint = new THREE.Vector3();
    const badgeScale = new THREE.Vector3();
    const badgeBounds: DOMRect[] = [];
    const badgePool: DOMRect[] = [];
    const projectBadges = () => {
      badgeBounds.length = 0;
      const rect = host.getBoundingClientRect();
      const pixels = rect.height * camera.zoom / (camera.top - camera.bottom);
      for (const site of selectableBuildings) {
        if (!site.visible) continue;
        const badge = site.children.find(child => child.visible && child.userData.fieldTroops);
        if (!badge) continue;
        badge.getWorldPosition(badgePoint).applyMatrix4(camera.matrixWorldInverse);
        const w = camera.projectionMatrix.elements[11] * badgePoint.z + camera.projectionMatrix.elements[15];
        if (w <= 0) continue;
        badgePoint.applyMatrix4(camera.projectionMatrix);
        if (Math.abs(badgePoint.x) > 1.1 || Math.abs(badgePoint.y) > 1.1) continue;
        const bounds = badgePool[badgeBounds.length] ??= new DOMRect();
        const scale = badgeScale.setFromMatrixScale(badge.matrixWorld);
        bounds.width = scale.x * pixels / w + 10;
        bounds.height = scale.y * pixels / w + 10;
        bounds.x = rect.left + (1 + badgePoint.x) * rect.width / 2 - bounds.width / 2;
        bounds.y = rect.top + (1 - badgePoint.y) * rect.height / 2 - bounds.height / 2;
        badgeBounds.push(bounds);
      }
    };
    const playerMapItems = getBuilderMap();
    const validPlayerItem = (item: { type?: string; x?: number; z?: number }) =>
      typeof item.x === "number" && typeof item.z === "number";
    // Both sides field the same number of homes and the same number of stations.
    // The two placement patterns further down must stay this long.
    const sitesPerSide = 6;
    // Player monuments are numbered first so H1 and S1 are always the player's,
    // whatever they did or did not build.
    let nextPlayerHomeId = 0,
      nextPlayerStationId = 0,
      nextRubyHomeId = sitesPerSide,
      nextRubyStationId = sitesPerSide;
    const monumentTypeLabel = (kind: string) =>
      kind === "outpost" ? "Station" : kind === "home" ? "Home" : "Castle";
    const describeMonument = (
      kind: string,
      id: string | undefined,
      owner: "player" | "ruby",
      fallback: string,
    ) =>
      kind === "castle"
        ? fallback
        : `${owner === "ruby" ? `${profile.shortName} ` : ""}${monumentTypeLabel(kind)} ${id}`;
    const registerBuilding = <T extends THREE.Object3D>(
      building: T,
      name = `${profile.shortName} monument`,
      owner: "player" | "ruby" = "ruby",
    ) => {
      const monumentKind = name.includes("Outpost")
          ? "outpost"
          : name.includes("Home") || name.includes("House")
            ? "home"
            : "castle",
        monumentId =
          monumentKind === "home"
            ? `H${owner === "player" ? ++nextPlayerHomeId : ++nextRubyHomeId}`
            : monumentKind === "outpost"
              ? `S${owner === "player" ? ++nextPlayerStationId : ++nextRubyStationId}`
              : undefined;
      building.userData.buildingName = monumentId ?? name;
      building.userData.displayName = describeMonument(
        monumentKind,
        monumentId,
        owner,
        name,
      );
      building.userData.monumentId = monumentId;
      building.userData.monumentTypeLabel = monumentTypeLabel(monumentKind);
      building.userData.owner = owner;
      building.userData.originOwner = owner;
      building.userData.monumentKind = monumentKind;
      building.userData.monumentNumber = name.match(/\d+/)?.[0] || "";
      building.userData.troops = 0;
      building.userData.roster = [] as string[];
      if (monumentKind === "outpost") building.userData.troopCap = OUTPOST_TROOP_CAP;
      if (monumentKind === "home") building.userData.troopCap = HOME_TROOP_CAP;
      // Guided open: castles stay up; homes and outposts drop in on a beat.
      if (
        guidedRef.current &&
        (monumentKind === "home" || monumentKind === "outpost")
      ) {
        building.visible = false;
        building.userData.lessonHidden = true;
        building.position.y = -5;
      }
      selectableBuildings.push(building);
      return building;
    };
    const troopLabel = (count: number) => `${count} troop${count === 1 ? "" : "s"}`;
    const formatMonumentTitle = (building: THREE.Object3D, includeRole = true) => {
      const base =
        (building.userData.displayName as string | undefined) ??
        (building.userData.buildingName as string);
      const role = building.userData.strongholdRole as StrongholdRole | undefined;
      const kind = building.userData.monumentKind;
      const title = /^[a-z]\d*$/i.test(base) && kind ? `${kind[0].toUpperCase() + kind.slice(1)} ${base}` : base;
      return role && includeRole ? `${title} · ${STRONGHOLD_ROLE_META[role].label}` : title;
    };
    // Civ-style rolling grassland (textured heightmap) — not two flat color plates.
    const terrain = layCivTerrain(world, Boolean(riverArt), kingdomArt ?? undefined, biome, biome ? activeRealm : 0);
    const heightAt = (x: number, z: number) => sampleCivGround(terrain, x, z);
    // Winding river through no-man's land (flagged fieldGround, so it stays in
    // world space when Ruby's realm is gathered and turned below).
    const civRiver = layCivRiver(world, kingdomArt?.bridge ?? riverArt?.bridge, renderer.battleMaterials.river, biome ? activeRealm : 0);
    const bridgeSeals = RIVER_BRIDGES.map((bridge, index) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xc74452,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(bridge.span + 1.1, bridge.width + 1.25),
        mat,
      );
      mesh.name = `bridge-seal-${index}`;
      mesh.rotation.x = -Math.PI / 2;
      mesh.rotation.y = bridge.angle;
      mesh.position.set(bridge.x, 0.72, bridge.z);
      mesh.renderOrder = 3;
      civRiver.group.add(mesh);

      const rim = new THREE.Mesh(
        new THREE.PlaneGeometry(bridge.span + 1.55, bridge.width + 1.65),
        new THREE.MeshBasicMaterial({
          color: 0xffe59b,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          side: THREE.DoubleSide,
        }),
      );
      rim.name = `bridge-seal-rim-${index}`;
      rim.rotation.x = -Math.PI / 2;
      rim.rotation.y = bridge.angle;
      rim.position.set(bridge.x, 0.74, bridge.z);
      rim.renderOrder = 4;
      civRiver.group.add(rim);
      const label = document.createElement("span");
      label.className = "ruby-bridge-closed";
      label.hidden = true;
      selectionLayer.appendChild(label);
      return { mesh, rim, label, point: new THREE.Vector3() };
    });
    if (!kingdomArt) scatterCivDetails(world);
    const rubyFogBanks: THREE.Mesh[] = [];
    const rubyPalace = registerBuilding(
      new THREE.Group(),
      `${profile.displayName} Palace`,
    );
    rubyPalace.userData.troops = 9;
    // Each outpost and castle can only have troops of one kind (pikemen):
    rubyPalace.userData.roster = new Array(9).fill("pikeman");
    world.add(rubyPalace);
    const masonry = rivalFill ? { ...rubyMasonry, roof: new THREE.Color(rivalFill).getHex(), flag: new THREE.Color(rivalFill).getHex() } : rubyMasonry;
    const rivalKeep = rivalFill ? {
      ...castlePaletteFor("ruby"), foundation: 0x51443a, wall: 0x948673,
      battlement: 0xc1b191, roof: masonry.roof, flag: masonry.flag, pole: 0x473522,
    } : castlePaletteFor("ruby");
    const rivalStation = rivalFill ? {
      stone: rivalKeep.wall, wood: 0x604934, room: rivalKeep.battlement,
      roof: rivalKeep.roof, pole: rivalKeep.pole, flag: rivalKeep.flag,
    } : undefined;
    const rivalHouse = rivalFill ? { foundation: rivalKeep.foundation, walls: rivalKeep.battlement }
      : { foundation: 0x63303d, walls: 0xb84c57 };
    const buildRivalPalace = (group: THREE.Group) => {
      if (rivalFill) buildRegionalKeep(group, activeRealm);
      else buildCivRubyPalace(group, {crystal:rivalFill, hexFootprint:true, detailed: Boolean(kingdomArt), palette: kingdomArt ? masonry : undefined});
    };
    buildRivalPalace(rubyPalace);
    if (kingdomArt) batchKeep(rubyPalace);
    // Empress Ruby herself: a legless genie pouring out of the palace spire
    // (top of the gold crown mount that holds the royal ruby).
    const queenFigure = opponent === "Empress Ruby" ? createRubyQueenFigure({ fxParent: scene }) : null;
    if (queenFigure) {
      queenFigure.root.position.set(0, 12.2, 0);
      queenFigure.setMood(expressionRef.current);
      rubyPalace.add(queenFigure.root);
    }
    queenFigureRef.current = queenFigure;
    const queenTargetPoint = new THREE.Vector3();
    const queenTagPoint = new THREE.Vector3();
    // Reward gems burst out of the place that earned them and fly into the
    // gem counter. Practice and guided lessons pay nothing.
    const gemFx = createGemFx(scene, camera, () => {
      // Fly into the gem counter beside the objective banner.
      const counter = gemCounterRef.current;
      const view = host.getBoundingClientRect();
      if (!counter || !view.width || !view.height) return { x: 1.18, y: 1.22 };
      const box = counter.getBoundingClientRect();
      return {
        x: ((box.left + box.height / 2 - view.left) / view.width) * 2 - 1,
        y: -(((box.top + box.height / 2 - view.top) / view.height) * 2 - 1),
      };
    });
    const gemOrigin = new THREE.Vector3();
    let gemGainKey = 0, captures = 0;
    const burstGems = (from: THREE.Object3D | null | undefined, count: number) => {
      if (from) from.getWorldPosition(gemOrigin);
      else gemOrigin.set(0, 0, 0);
      gemFx.burst(gemOrigin, count);
    };
    const awardGems = (
      amount: number,
      from: THREE.Object3D | null | undefined,
      count: number,
    ) => {
      if (guidedRef.current || practiceRef.current || amount <= 0) return;
      burstGems(from, count);
      captures++;
      setCaptureGems(captures * BATTLE_GEMS.capture);
      setGemGain({ amount, key: ++gemGainKey });
    };
    const queenCastAt = (target: THREE.Object3D | null | undefined) => {
      if (!target) return;
      target.getWorldPosition(queenTargetPoint);
      queenFigure?.cast(queenTargetPoint);
    };
    addTroopCount(rubyPalace, 10.5, 9);
    let rubyOutpostNumber = 0;
    const addOutpost = (x: number, z: number, roof: number) => {
      const outpost = registerBuilding(
        new THREE.Group(),
        `${profile.shortName} Outpost ${++rubyOutpostNumber}`,
      );
      outpost.position.set(x, 0, z);
      world.add(outpost);
      addHomeOutpost(outpost, material, rivalStation ?? {
        stone: 0x713744,
        wood: 0x5a3038,
        room: 0x9b404c,
        roof,
        pole: 0x4a2731,
        flag: 0xc74452,
      });
    };
    // Ruby's realm uses these fixed sites. The player's realm is populated only
    // from the monuments actually saved in the current Map Builder session.
    // Fallback when the builder save is short. Same facing as the starter
    // village: positive Z looks toward Ruby, negative Z is behind the keep.
    const outpostPattern: [number, number, number][] = [
      [-12, 11, 0x6a203a],
      [-6, 14, 0x74223d],
      // The old centre-front site [0, 16] sat in the river. Its station now
      // takes the [6, 14] spot, and that one stands behind it at [6, 9].
      [6, 14, 0x80283f],
      [6, 9, 0x67203a],
      [12, 11, 0x74223d],
      [0, 9, 0x6a203a],
    ];
    // Her outposts stand on the side of the palace that faces the player.
    // Local +Z becomes world +X after the realm is turned, which is the
    // player's side of the field.
    const rubyOutpostSites: [number, number, number][] = [
      [-12, 11, 0x6a203a],
      [-6, 14, 0x74223d],
      [0, 16, 0x80283f],
      [6, 14, 0x67203a],
      [12, 11, 0x74223d],
      [0, 9, 0x6a203a],
    ];
    rubyOutpostSites.forEach(([x, z, roof]) => addOutpost(x, z, roof));
    // Occupied ruby villages: rounded homes, proper roofs, doors, windows, and small civic spaces.
    let rubyHomeNumber = 0;
    const addRubyHome = (
      x: number,
      z: number,
      roofColor = 0x6c203d,
      scale = 0.9,
    ) => {
      const home = registerBuilding(
        new THREE.Group(),
        `${profile.shortName} Home ${++rubyHomeNumber}`,
      );
      // Half spawn archers and the other half spawn normal troops (pikemen):
      home.userData.spawnTroopKind = rubyHomeNumber % 2 === 0 ? "archer" : "pikeman";
      home.position.set(x, 0.05, z);
      home.scale.setScalar(scale);
      world.add(home);
      addHomeHouse(home, material, rivalFill ? rivalKeep.roof : roofColor, rivalHouse);
    };
    // This remains Ruby's fixed home pattern; it is also used to give Ruby's
    // homes stable positions and IDs.
    const homePattern: [number, number, number][] = [
      [-11, -10, 0.94],
      [-5, -13, 0.88],
      [1, -14, 0.92],
      [7, -13, 0.94],
      [-12, -19, 0.9],
      [9, -19, 0.9],
    ];
    // Her homes sit behind the palace, away from the player.
    const rubyHomeSites: [number, number, number][] = [
      [-11, -10, 0.94],
      [-5, -13, 0.88],
      [1, -14, 0.92],
      [7, -13, 0.94],
      [-12, -19, 0.9],
      [9, -19, 0.9],
    ];
    rubyHomeSites.forEach(([x, z, s], i) =>
      addRubyHome(x, z, i % 2 ? 0x7a2542 : 0x5a2440, s),
    );
    const addRubyWell = (x: number, z: number) => {
      const well = new THREE.Group();
      well.position.set(x, 0.35, z);
      world.add(well);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.2, 0.36, 10),
        material(0x713744),
      );
      base.position.y = 0.18;
      well.add(base);
      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(0.82, 0.98, 0.6, 10),
        material(0xad6261),
      );
      wall.position.y = 0.56;
      well.add(wall);
      const rubyWater = new THREE.Mesh(
        new THREE.CircleGeometry(0.68, 12),
        material(0xff4762, 0xff4762),
      );
      rubyWater.rotation.x = -Math.PI / 2;
      rubyWater.position.y = 0.9;
      well.add(rubyWater);
      [-0.74, 0.74].forEach((px) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.08, 0.1, 2, 6),
          material(0x58303a),
        );
        post.position.set(px, 1.6, 0);
        well.add(post);
      });
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.28, 0.92, 4),
        material(0x69233d),
      );
      roof.position.y = 2.67;
      roof.rotation.y = Math.PI / 4;
      well.add(roof);
    };
    void addRubyWell;
    const addLantern = (x: number, z: number) => {
      const post = new THREE.Group();
      post.position.set(x, 0.34, z);
      world.add(post);
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.06, 1.45, 6),
        material(0x4a2231),
      );
      pole.position.y = 0.72;
      post.add(pole);
      const light = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.18),
        material(0xffc55b, 0xffb339),
      );
      light.position.y = 1.5;
      post.add(light);
    };
    void addLantern;
    const addStable = (x: number, z: number) => {
      const stable = new THREE.Group();
      stable.position.set(x, 0.35, z);
      world.add(stable);
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(3.6, 0.18, 2.8),
        material(0x6a3942),
      );
      floor.position.y = 0.09;
      stable.add(floor);
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(3.35, 2.25, 0.16),
        material(0x984850),
      );
      back.position.set(0, 1.2, -1.25);
      stable.add(back);
      [
        [-1.45, -1.1],
        [1.45, -1.1],
        [-1.45, 1.1],
        [1.45, 1.1],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.13, 2.7, 6),
          material(0x4c2932),
        );
        post.position.set(px, 1.35, pz);
        stable.add(post);
      });
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(2.55, 1.45, 4),
        material(0x67213b),
      );
      roof.position.y = 3.08;
      roof.rotation.y = Math.PI / 4;
      stable.add(roof);
      [-0.65, 0.65].forEach((px) => {
        const horse = new THREE.Mesh(
          new THREE.SphereGeometry(0.46, 7, 6),
          material(0x733847),
        );
        horse.scale.set(1.35, 0.75, 0.75);
        horse.position.set(px, 0.72, 0.12);
        stable.add(horse);
        const head = new THREE.Mesh(
          new THREE.SphereGeometry(0.2, 6, 5),
          material(0x562b37),
        );
        head.position.set(px + 0.55, 1.05, 0.12);
        stable.add(head);
      });
    };
    const addWindmill = (x: number, z: number) => {
      const mill = new THREE.Group();
      mill.position.set(x, 0.35, z);
      world.add(mill);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.15, 1.4, 2.8, 8),
        material(0xad5058),
      );
      base.position.y = 1.4;
      mill.add(base);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 1.5, 6),
        material(0x64203b),
      );
      roof.position.y = 3.55;
      mill.add(roof);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.23, 0.23, 0.24, 8),
        material(0xf1bd63),
      );
      hub.position.set(0, 2.75, 1.18);
      hub.rotation.x = Math.PI / 2;
      mill.add(hub);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.28, 1.58, 0.09),
          material(i % 2 ? 0xe9b44f : 0x72253e),
        );
        blade.position.set(
          Math.sin((i * Math.PI) / 2) * 0.67,
          2.75 + Math.cos((i * Math.PI) / 2) * 0.67,
          1.23,
        );
        blade.rotation.z = (-i * Math.PI) / 2;
        mill.add(blade);
      }
    };
    const addEmberFarm = (x: number, z: number) => {
      const soil = new THREE.Mesh(
        new THREE.PlaneGeometry(5.2, 3.7),
        material(0x6b2b36),
      );
      soil.rotation.x = -Math.PI / 2;
      soil.position.set(x, 0.07, z);
      world.add(soil);
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 6; col++) {
          const crop = new THREE.Mesh(
            new THREE.ConeGeometry(0.1, 0.58, 5),
            material((row + col) % 3 ? 0xc54755 : 0xf2a449),
          );
          crop.position.set(x - 1.65 + col * 0.66, 0.34, z - 1.05 + row * 0.68);
          world.add(crop);
        }
      [
        [0, -1.85, 5.3, 0.12],
        [0, 1.85, 5.3, 0.12],
        [-2.65, 0, 0.12, 3.8],
        [2.65, 0, 0.12, 3.8],
      ].forEach(([dx, dz, w, d]) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(w, 0.14, d),
          material(0x4e2932),
        );
        rail.position.set(x + dx, 0.46, z + dz);
        world.add(rail);
      });
    };
    const addMarket = (x: number, z: number) => {
      const market = new THREE.Group();
      market.position.set(x, 0.35, z);
      world.add(market);
      const table = new THREE.Mesh(
        new THREE.BoxGeometry(2.7, 0.7, 1.2),
        material(0x69333c),
      );
      table.position.y = 0.72;
      market.add(table);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(2.0, 0.65, 4),
        material(0x6e203c),
      );
      canopy.position.y = 2.5;
      canopy.rotation.y = Math.PI / 4;
      market.add(canopy);
      [
        [-1.1, -0.45],
        [1.1, -0.45],
        [-1.1, 0.45],
        [1.1, 0.45],
      ].forEach(([px, pz]) => {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.08, 2.05, 5),
          material(0x4a2731),
        );
        pole.position.set(px, 1.3, pz);
        market.add(pole);
      });
      [-0.65, 0, 0.65].forEach((px, i) => {
        const gem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.22),
          material(i === 1 ? 0xf2be5a : 0xe13f59),
        );
        gem.position.set(px, 1.2, 0);
        market.add(gem);
      });
    };
    const addForge = (x: number, z: number) => {
      const forge = new THREE.Group();
      forge.position.set(x, 0.35, z);
      world.add(forge);
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(1.22, 1.4, 1.75, 8),
        material(0x743946),
      );
      body.position.y = 0.95;
      forge.add(body);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.6, 1.25, 6),
        material(0x3f2631),
      );
      roof.position.y = 2.4;
      forge.add(roof);
      const chimney = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.27, 1.45, 7),
        material(0x502b34),
      );
      chimney.position.set(0.55, 3.05, 0);
      forge.add(chimney);
      const door = new THREE.Mesh(
        new THREE.CircleGeometry(0.36, 7),
        material(0xffa147, 0xff7b35),
      );
      door.position.set(0, 0.88, 1.24);
      door.rotation.y = Math.PI;
      forge.add(door);
    };
    const addWatchPost = (x: number, z: number) => {
      const post = new THREE.Group();
      post.position.set(x, 0.35, z);
      world.add(post);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.28, 0.36, 8),
        material(0x623540),
      );
      base.position.y = 0.18;
      post.add(base);
      for (let i = 0; i < 4; i++) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.09, 0.12, 2.55, 6),
          material(0x4a2831),
        );
        leg.position.set(
          Math.cos((i * Math.PI) / 2) * 0.7,
          1.55,
          Math.sin((i * Math.PI) / 2) * 0.7,
        );
        post.add(leg);
      }
      const deck = new THREE.Mesh(
        new THREE.CylinderGeometry(1.08, 1.08, 0.18, 8),
        material(0xa94b55),
      );
      deck.position.y = 2.78;
      post.add(deck);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.35, 1.1, 6),
        material(0x62213a),
      );
      roof.position.y = 3.45;
      post.add(roof);
    };
    void addStable;
    void addWindmill;
    void addEmberFarm;
    void addMarket;
    void addForge;
    void addWatchPost;
    let playerLeftPlot: THREE.Group | null = null;
    let playerRightPlot: THREE.Group | null = null;
    let rubyLeftPlot: THREE.Group | null = null;
    let rubyRightPlot: THREE.Group | null = null;

    type ActiveWing = {
      group: THREE.Group;
      type: WingBuildingType;
      owner: "player" | "ruby";
      name: string;
      icon: string;
      perkTitle: string;
      perkDescription: string;
    };
    const activeWings: ActiveWing[] = [];
    let citadelWingsSpawned = false;

    let spawnCitadelWings: () => void = () => {};
    const hasWing = (owner: "player" | "ruby", type: WingBuildingType): boolean =>
      activeWings.some((w) => w.owner === owner && w.type === type);

    // Ruby's complete realm is one movable unit. Shift it to the far side before creating your civilization
    // at the original, near-side position.
    const rubyRealm = new THREE.Group();
    world.children.slice().forEach((child) => {
      if (child.userData.fieldGround) return;
      rubyRealm.add(child);
    });
    world.add(rubyRealm);
    rubyRealm.position.x = -47;
    rubyRealm.rotation.y = Math.PI / 2;
    // Two empty building spaces to the left and right of Queen Palace (half castle size)
    rubyLeftPlot = buildCivEmptyPlot(rubyRealm, "ruby", {hexFootprint:true});
    rubyLeftPlot.position.set(-12.5, 0, 0);
    rubyLeftPlot.userData.emptySpace = "ruby-left";
    rubyRightPlot = buildCivEmptyPlot(rubyRealm, "ruby", {hexFootprint:true});
    rubyRightPlot.position.set(12.5, 0, 0);
    rubyRightPlot.userData.emptySpace = "ruby-right";
    [
      [-7, -5],
      [-5, -7],
      [-2, -7],
      [2, -7],
      [5, -6],
      [7, -3],
      [-7, 0],
      [-6, 4],
      [6, 4],
    ].forEach(([x, z], index) => {
      const rubyTroopId = (rubyPalace.userData.roster as string[])[index] ?? "pikeman";
      const scout = addFieldScout(
        rubyRealm,
        x,
        z,
        material,
        index * 0.2,
        troopDressColor(rubyTroopId, "ruby"),
      );
      scout.userData.station = rubyPalace;
      scout.userData.faction = "ruby";
      scout.userData.troopId = rubyTroopId;
      marchingScouts.push(scout);
    });
    // Build one home realm only. The previous preliminary green realm survived beneath
    // the crimson battlefield version and duplicated castles, paths, and trees.
    const homeX = 0,
      homeZ = 1;
    const homeWell = () => {
      const g = new THREE.Group();
      g.position.set(homeX + 2.25, 0.35, homeZ - 12.15);
      world.add(g);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.04, 1.22, 0.38, 10),
        material(0x9b988c),
      );
      base.position.y = 0.19;
      g.add(base);
      const wall = new THREE.Mesh(
        new THREE.CylinderGeometry(0.82, 0.98, 0.62, 10),
        material(0xb9b4a8),
      );
      wall.position.y = 0.58;
      g.add(wall);
      const water = new THREE.Mesh(
        new THREE.CircleGeometry(0.69, 12),
        material(0x86b6c5),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.92;
      g.add(water);
      [-0.74, 0.74].forEach((px) => {
        const post = new THREE.Mesh(
          new THREE.BoxGeometry(0.15, 2.05, 0.15),
          material(0x825f42),
        );
        post.position.set(px, 1.64, 0);
        g.add(post);
      });
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.27, 0.95, 4),
        material(0x7a94a7),
      );
      roof.position.y = 2.75;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
    };
    const homeWindmill = () => {
      const g = new THREE.Group();
      g.position.set(homeX + 10, 0.35, homeZ - 13);
      world.add(g);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.35, 2.75, 8),
        material(0xf1d58c),
      );
      base.position.y = 1.38;
      g.add(base);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.45, 1.45, 6),
        material(0x4d80b8),
      );
      roof.position.y = 3.5;
      g.add(roof);
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.22, 0.22, 8),
        material(0x7a563d),
      );
      hub.position.set(0, 2.72, 1.12);
      hub.rotation.x = Math.PI / 2;
      g.add(hub);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 1.72, 0.08),
          material(i % 2 ? 0xf1ca50 : 0x4d80b8),
        );
        blade.position.set(
          Math.sin((i * Math.PI) / 2) * 0.72,
          2.72 + Math.cos((i * Math.PI) / 2) * 0.72,
          1.16,
        );
        blade.rotation.z = (-i * Math.PI) / 2;
        g.add(blade);
      }
    };
    const homeFarm = () => {
      const fx = homeX + 5,
        fz = homeZ - 11,
        soil = new THREE.Mesh(
          new THREE.PlaneGeometry(5.1, 3.6),
          material(0x887052),
        );
      soil.rotation.x = -Math.PI / 2;
      soil.position.set(fx, 0.13, fz);
      world.add(soil);
      for (let row = 0; row < 4; row++)
        for (let col = 0; col < 6; col++) {
          const crop = new THREE.Mesh(
            new THREE.ConeGeometry(0.1, 0.58, 5),
            material((row + col) % 4 ? 0x7ea459 : 0xd2ba4d),
          );
          crop.position.set(
            fx - 1.65 + col * 0.68,
            0.4,
            fz - 1.05 + row * 0.72,
          );
          world.add(crop);
        }
      [
        [0, -1.8, 5.2, 0.13],
        [0, 1.8, 5.2, 0.13],
        [-2.6, 0, 0.13, 3.7],
        [2.6, 0, 0.13, 3.7],
      ].forEach(([dx, dz, w, d]) => {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(w, 0.14, d),
          material(0x86634a),
        );
        rail.position.set(fx + dx, 0.48, fz + dz);
        world.add(rail);
      });
      const cottage = new THREE.Mesh(
        new THREE.CylinderGeometry(1.05, 1.2, 1.55, 8),
        material(0xe0bd78),
      );
      cottage.position.set(fx - 3.4, 1.13, fz + 1.1);
      world.add(cottage);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(1.5, 1.55, 7),
        material(0xc85b43),
      );
      roof.position.set(fx - 3.4, 2.68, fz + 1.1);
      world.add(roof);
    };
    const homeStable = () => {
      const g = new THREE.Group();
      g.position.set(homeX - 6, 0.35, homeZ + 7);
      world.add(g);
      const floor = new THREE.Mesh(
        new THREE.BoxGeometry(3.35, 0.18, 2.65),
        material(0x9b7b58),
      );
      floor.position.y = 0.09;
      g.add(floor);
      const back = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 2.2, 0.18),
        material(0xb18d63),
      );
      back.position.set(0, 1.2, -1.2);
      g.add(back);
      [
        [-1.42, -1.08],
        [1.42, -1.08],
        [-1.42, 1.08],
        [1.42, 1.08],
      ].forEach(([px, pz]) => {
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.14, 2.65, 6),
          material(0x72513a),
        );
        post.position.set(px, 1.33, pz);
        g.add(post);
      });
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(2.5, 1.5, 4),
        material(0x6f8fa0),
      );
      roof.position.y = 3.12;
      roof.rotation.y = Math.PI / 4;
      g.add(roof);
      [-0.65, 0.65].forEach((px) => {
        const horse = new THREE.Mesh(
          new THREE.SphereGeometry(0.46, 8, 6),
          material(0x8a5d43),
        );
        horse.scale.set(1.35, 0.78, 0.78);
        horse.position.set(px, 0.72, 0.1);
        g.add(horse);
      });
    };
    const homeMarket = () => {
      const g = new THREE.Group();
      g.position.set(homeX + 12, 0.35, homeZ + 11);
      world.add(g);
      const table = new THREE.Mesh(
        new THREE.BoxGeometry(2.65, 0.7, 1.15),
        material(0x8b674b),
      );
      table.position.y = 0.65;
      g.add(table);
      const canopy = new THREE.Mesh(
        new THREE.ConeGeometry(2, 0.62, 4),
        material(0x718fa3),
      );
      canopy.position.y = 2.52;
      canopy.rotation.y = Math.PI / 4;
      g.add(canopy);
      [
        [-1.1, -0.45],
        [1.1, -0.45],
        [-1.1, 0.45],
        [1.1, 0.45],
      ].forEach(([px, pz]) => {
        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.08, 2.05, 5),
          material(0x765139),
        );
        pole.position.set(px, 1.3, pz);
        g.add(pole);
      });
    };
    const homeLamp = (x: number, z: number) => {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.06, 1.35, 6),
        material(0x5e4b3b),
      );
      pole.position.set(x, 0.98, z);
      world.add(pole);
      const light = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.15),
        material(0xf2d77b, 0xf2d77b),
      );
      light.position.set(x, 1.65, z);
      world.add(light);
    };
    const homeCampfire = () => {
      const fire = new THREE.Group();
      fire.position.set(homeX - 12.3, 0.34, homeZ - 10.6);
      world.add(fire);
      const ash = new THREE.Mesh(
        new THREE.CylinderGeometry(0.72, 0.86, 0.12, 10),
        material(0x5b554c),
      );
      ash.position.y = 0.08;
      fire.add(ash);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI * 2) / 8,
          stone = new THREE.Mesh(
            new THREE.DodecahedronGeometry(0.22, 0),
            material(i % 2 ? 0x8d887d : 0xa6a091),
          );
        stone.position.set(Math.cos(a) * 0.82, 0.18, Math.sin(a) * 0.82);
        stone.scale.set(1, 0.58, 0.8);
        fire.add(stone);
      }
      [-0.42, 0.42].forEach((offset, index) => {
        const log = new THREE.Mesh(
          new THREE.CylinderGeometry(0.12, 0.16, 1.45, 6),
          material(0x71442f),
        );
        log.rotation.z = Math.PI / 2;
        log.rotation.y = index ? Math.PI / 2 : 0;
        log.position.set(0, 0.25, offset);
        fire.add(log);
      });
      const ember = new THREE.Mesh(
        new THREE.SphereGeometry(0.36, 7, 5),
        material(0xff983d, 0xff983d),
      );
      ember.scale.y = 0.32;
      ember.position.y = 0.34;
      fire.add(ember);
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.4, 0.76, 6),
        material(0xe85c2e),
      );
      flame.position.y = 0.69;
      fire.add(flame);
      const inner = new THREE.Mesh(
        new THREE.ConeGeometry(0.19, 0.48, 6),
        material(0xffdc63),
      );
      inner.position.set(0.04, 0.72, 0.02);
      fire.add(inner);
    };
    const homeTrainingFence = () => {
      const tx = homeX + 8,
        tz = homeZ + 6,
        ground = new THREE.Mesh(
          new THREE.CircleGeometry(2.05, 12),
          material(0xbda978),
        );
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(tx, 0.13, tz);
      world.add(ground);
      for (let i = 0; i < 7; i++) {
        const a = (i * Math.PI * 2) / 7,
          post = new THREE.Mesh(
            new THREE.BoxGeometry(0.15, 0.65, 0.15),
            material(0x7c583d),
          );
        post.position.set(
          tx + Math.cos(a) * 1.85,
          0.45,
          tz + Math.sin(a) * 1.85,
        );
        world.add(post);
      }
      for (const [px, pz] of [
        [-0.48, 0],
        [0.55, 0.35],
      ]) {
        const dummy = new THREE.Mesh(
          new THREE.CylinderGeometry(0.07, 0.09, 1.2, 6),
          material(0x765139),
        );
        dummy.position.set(tx + px, 0.75, tz + pz);
        world.add(dummy);
        const target = new THREE.Mesh(
          new THREE.SphereGeometry(0.28, 7, 6),
          material(0xd7ba73),
        );
        target.position.set(tx + px, 1.42, tz + pz);
        world.add(target);
      }
    };
    homeWell();
    homeWindmill();
    homeFarm();
    homeStable();
    homeMarket();
    homeCampfire();
    homeTrainingFence();
    [
      [-2, 6],
      [2, 6],
      [-12, 5],
      [-12, -8],
      [12, -5],
      [7, 12],
    ].forEach(([dx, dz]) => homeLamp(homeX + dx, homeZ + dz));
    const homeWindRotors: THREE.Group[] = [];
    // Replace the old static mill entirely, so there is one four-blade rotor rather than two overlapping fans.
    world.children.slice().forEach((child) => {
      if (
        Math.abs(child.position.x - (homeX + 10)) < 0.1 &&
        Math.abs(child.position.z - (homeZ - 13)) < 0.1
      )
        world.remove(child);
    });
    const mill = new THREE.Group();
    mill.position.set(homeX + 10, 0.35, homeZ - 13);
    world.add(mill);
    const millBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.35, 2.75, 8),
      material(0xf1d58c),
    );
    millBase.position.y = 1.38;
    mill.add(millBase);
    const millRoof = new THREE.Mesh(
      new THREE.ConeGeometry(1.45, 1.45, 6),
      material(0x4d80b8),
    );
    millRoof.position.y = 3.5;
    mill.add(millRoof);
    const millDoor = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.9),
      material(0x65452e),
    );
    millDoor.position.set(0, 0.78, -1.36);
    mill.add(millDoor);
    const rotor = new THREE.Group();
    rotor.position.set(0, 2.72, 1.16);
    mill.add(rotor);
    const rotorHub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.24, 8),
      material(0x7a563d),
    );
    rotorHub.rotation.x = Math.PI / 2;
    rotor.add(rotorHub);
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 1.72, 0.08),
        material(i % 2 ? 0xf1ca50 : 0x4d80b8),
      );
      blade.position.set(
        Math.sin((i * Math.PI) / 2) * 0.72,
        Math.cos((i * Math.PI) / 2) * 0.72,
        0.06,
      );
      blade.rotation.z = (-i * Math.PI) / 2;
      rotor.add(blade);
    }
    homeWindRotors.push(rotor);
    const homeBirds: {
      actor: ReturnType<typeof createAmbientBird>;
      group: THREE.Group;
      phase: number;
      z: number;
      altitude: number;
    }[] = [];
    [
      [-66, -7, 0],
      [-58, -12, 1.4],
      [-61, 5, 2.8],
      [-52, 10, 4.1],
    ].forEach(([x, z, phase]) => {
      const actor=createAmbientBird(phase),bird=actor.group;
      bird.position.set(x,10+(phase%3)*1.2,z);scene.add(bird);
      homeBirds.push({
        actor,
        group: bird,
        phase,
        z,
        altitude: 10 + (phase % 3) * 1.2,
      });
    });
    const rubySheep: {
      group: THREE.Group;
      cx: number;
      cz: number;
      phase: number;
    }[] = [];
    const addSheep = (x: number, z: number, phase: number) => {
      const sheep = new THREE.Group();
      world.add(sheep);
      const body = new THREE.Mesh(
        new THREE.SphereGeometry(0.43, 9, 7),
        material(0xf4d7d2),
      );
      body.scale.set(1.3, 0.82, 0.82);
      body.position.y = 0.55;
      sheep.add(body);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 7, 5),
        material(0x703745),
      );
      head.position.set(0.48, 0.62, 0);
      sheep.add(head);
      for (const [lx, lz] of [
        [-0.24, -0.22],
        [-0.24, 0.22],
        [0.24, -0.22],
        [0.24, 0.22],
      ]) {
        const leg = new THREE.Mesh(
          new THREE.CylinderGeometry(0.035, 0.045, 0.38, 5),
          material(0x4a2831),
        );
        leg.position.set(lx, 0.2, lz);
        sheep.add(leg);
      }
      rubySheep.push({ group: sheep, cx: x, cz: z, phase });
    };
    addSheep(-15, -10, 0);
    addSheep(-15, -10, 2.1);
    addSheep(13, 8, 1.1);
    addSheep(13, 8, 3.3);
    // Remove the legacy hand-authored player settlement. The player side is
    // rebuilt below from the Map Builder save instead of mixing old content
    // with the current layout.
    world.children
      .slice()
      .filter((child) => !child.userData.fieldGround && child !== rubyRealm)
      .forEach((child) => world.remove(child));
    const playerCastle = registerBuilding(
      addHomeCastle(world, material, homeX, homeZ, kingdomArt ? { wall: 0xcac2a9, roof: 0x416487, flag: 0x376d9d } : {}, true),
      "Your Castle",
      "player",
    );
    if (kingdomArt) batchKeep(playerCastle);
    // Two empty building spaces to the left and right of Player Castle (half castle size)
    playerLeftPlot = buildCivEmptyPlot(world, "player", {hexFootprint:true});
    playerLeftPlot.position.set(homeX, 0, homeZ - 11.2);
    playerLeftPlot.rotation.y = -Math.PI / 2;
    playerLeftPlot.userData.emptySpace = "player-left";
    playerRightPlot = buildCivEmptyPlot(world, "player", {hexFootprint:true});
    playerRightPlot.position.set(homeX, 0, homeZ + 11.2);
    playerRightPlot.rotation.y = -Math.PI / 2;
    playerRightPlot.userData.emptySpace = "player-right";
    const trainedBag = readBattleArmy();
    const playerRoster = expandBattleRoster(trainedBag);
    // Lobby shop loadout — copy for this match so ward charges drain locally.
    let matchLoadout = cloneLoadout(readBattleLoadout());
    for (let i = 0; i < matchLoadout.bonusTroops; i++) {
      playerRoster.push("pikeman");
    }
    const kingdomBuildings = readBattleBuildings();
    for (const troopId of garrisonFill(
      kingdomBuildings,
      "castle",
      garrisonBonusFor(kingdomBuildings, "castle"),
    )) {
      playerRoster.push(troopId);
    }
    // Each outpost and castle can only have troops of one kind (pikemen):
    const playerCastleRoster = new Array(Math.max(playerRoster.length, 5)).fill("pikeman");
    playerCastle.userData.troops = playerCastleRoster.length;
    playerCastle.userData.roster = playerCastleRoster;
    // Show the gate from Blue's opening camera.
    playerCastle.rotation.y = kingdomArt ? 0 : -Math.PI / 2;
    addTroopCount(playerCastle, 9.8, playerCastleRoster.length);
    const addTruceMarker = (building: THREE.Object3D, y: number) => {
      const canvas = document.createElement("canvas");
      canvas.width = 96;
      canvas.height = 96;
      const context = canvas.getContext("2d")!;
      const crest = new Path2D("M25 86V12 Q38 6 53 15 T85 15 L85 53 Q68 62 53 53 T25 50");
      context.lineJoin = "round";
      context.lineWidth = 9;
      context.strokeStyle = "#382319";
      context.stroke(crest);
      context.fillStyle = "#fff6df";
      context.fill(crest);
      context.lineWidth = 4;
      context.strokeStyle = "#ffdb8d";
      context.stroke(crest);
      const marker = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: new THREE.CanvasTexture(canvas),
          transparent: true,
          depthTest: false,
          depthWrite: false,
        }),
      );
      marker.position.set(0, y, 0);
      marker.scale.set(1.45, 1.45, 1);
      marker.visible = false;
      marker.userData.truceMarker = true;
      building.add(marker);
      return marker;
    };
    const truceMarkers = [
      addTruceMarker(rubyPalace, 12),
      addTruceMarker(playerCastle, 12),
    ];
    const castleRing: [number, number][] = [
      [-7, -5],
      [-5, -7],
      [-2, -7],
      [2, -7],
      [5, -6],
      [7, -3],
      [-7, 0],
      [-6, 4],
      [6, 4],
    ];
    playerRoster.forEach((troopId, index) => {
      const slot = castleRing[index % castleRing.length];
      const ring = Math.floor(index / castleRing.length);
      const x = slot[0] * (1 + ring * 0.22);
      const z = slot[1] * (1 + ring * 0.22);
      const scout = addFieldScout(
        world,
        homeX + x,
        homeZ + z,
        material,
        -Math.PI / 2 + index * 0.2,
        troopDressColor(troopId, "player"),
        troopId,
      );
      scout.userData.station = playerCastle;
      scout.userData.faction = "player";
      scout.userData.troopId = troopId;
      marchingScouts.push(scout);
      playerScouts.push(scout);
    });
    let playerHouseNumber = 0,
      playerOutpostNumber = 0;
    // The player's realm is laid out in its own frame and turned a quarter turn,
    // which is the same transform the Map Builder save goes through. Ruby's
    // pattern therefore lands mirrored rather than rotated onto her opponent.
    const playerPlacement = (localX: number, localZ: number) => ({
      x: homeX - localZ,
      z: homeZ + localX,
    });
    const builderItems = (type: string) =>
      playerMapItems.filter((item) => validPlayerItem(item) && item.type === type);
    // Matched against Ruby's own pattern so both realms field the same counts —
    // see `matchedSites`, which is where that rule is asserted.
    const playerSites = (type: string, pattern: [number, number, number][]) =>
      matchedSites(
        builderItems(type).map((item) => playerPlacement(item.x as number, item.z as number)),
        pattern.map(([localX, localZ]) => playerPlacement(localX, localZ)),
      );
    const spreadFromKeep = (x: number, z: number, scale: number) => ({
      x: homeX + (x - homeX) * scale,
      z: homeZ + (z - homeZ) * scale,
    });
    playerSites("house", homePattern).forEach(({ x, z }, index) => {
      const placed = spreadFromKeep(x, z, 1.18);
      const g = new THREE.Group();
      g.position.set(placed.x, 0, placed.z);
      g.rotation.y = -Math.PI / 2;
      world.add(g);
      // Half spawn archers and the other half spawn normal troops (pikemen):
      const spawnTroopKind = index % 2 === 0 ? "archer" : "pikeman";
      g.userData.spawnTroopKind = spawnTroopKind;
      registerBuilding(g, `House ${++playerHouseNumber}`, "player");
      addHomeHouse(g, material, index % 2 ? 0xc85b43 : 0x627492);
    });
    // Every unlocked station skin from the builder counts as a battle outpost —
    // not only the free station1 shell.
    const builtStations = playerMapItems.filter(
      (item) => validPlayerItem(item) && String(item.type).startsWith("station"),
    );
    const stationPositions = matchedSites(
      builtStations.map((item) =>
        playerPlacement(item.x as number, item.z as number),
      ),
      outpostPattern.map(([localX, localZ]) => playerPlacement(localX, localZ)),
    );
    stationPositions.forEach(({ x, z }, index) => {
      const placed = spreadFromKeep(x, z, 1.32);
      // Keep stations (including builder-placed ones) off the river: slide
      // any that would touch the water back onto the player's bank.
      const dryX = riverCenterX(placed.z) + riverHalfWidth(placed.z) + 2.4;
      if (placed.x < dryX && placed.x > riverCenterX(placed.z) - riverHalfWidth(placed.z) - 2.4)
        placed.x = dryX;
      const skin =
        index < builtStations.length
          ? String(builtStations[index].type)
          : "station1";
      const variant = Number(skin.slice(7)) || 1;
      const g = new THREE.Group();
      g.position.set(placed.x, 0, placed.z);
      g.rotation.y = -Math.PI / 2;
      world.add(g);
      registerBuilding(g, `Outpost ${++playerOutpostNumber}`, "player");
      g.userData.stationSkin = skin;
      addStationVariant(g, material, variant);
    });
    // Resolve the saved board once, before names, garrisons and AI snapshots.
    world.updateMatrixWorld(true);
    const sidePlots = [rubyLeftPlot, rubyRightPlot, playerLeftPlot, playerRightPlot].filter((plot): plot is THREE.Group => Boolean(plot));
    sidePlots.forEach(plot => {
      plot.userData.owner = String(plot.userData.emptySpace).startsWith('ruby') ? 'ruby' : 'player';
      plot.userData.originOwner = plot.userData.owner;
      plot.userData.hexSiteKind = 'wing';
    });
    const layoutObjects = [...selectableBuildings, ...sidePlots];
    const hexLayout = loadBattleHexLayout(layoutObjects.map((building, index) => ({
      key: `${building.userData.originOwner}:${building.userData.monumentKind ?? 'wing'}:${index}`,
      owner: building.userData.originOwner as "player" | "ruby",
      kind: String(building.userData.monumentKind ?? 'wing'),
      position: mapPosition(building),
    })));
    layoutObjects.forEach((building, index) => {
      const placement = hexLayout.sites[index];
      const previous = building.getWorldPosition(new THREE.Vector3());
      const next = new THREE.Vector3(placement.position.x, previous.y, placement.position.z);
      const delta = next.clone().sub(previous);
      building.position.copy(building.parent!.worldToLocal(next));
      building.userData.hex = placement.hex;
      building.userData.hexFootprint = placement.footprint;
      building.userData.layoutKey = placement.key;
      if (placement.role) building.userData.strongholdRole = placement.role;
      else delete building.userData.strongholdRole;
      fitMonumentToHex(building);
      for (const scout of marchingScouts.filter(scout => scout.userData.station === building)) {
        const point = scout.getWorldPosition(new THREE.Vector3()).add(delta);
        scout.position.copy(scout.parent!.worldToLocal(point));
        scout.userData.scoutBaseX = scout.position.x;
        scout.userData.scoutBaseZ = scout.position.z;
      }
    });
    function keepStandards(group: THREE.Object3D, owner: "player" | "ruby", rival: boolean) {
      const regional = rival && !!rivalFill;
      for (const side of [-1, 1]) {
        kingdomArt?.banner(group, owner, side * (regional ? 2.36 : 1.73), regional ? 2.82 : 5.2,
          regional ? 3.7 : 2.65, regional ? 1.46 : 2.05, rivalFill, rival);
      }
    }
    const crossingOutposts = new Set<THREE.Object3D>();
    if (kingdomArt) {
      if (!rivalFill) addKingdomKeepDetails(rubyPalace, "ruby", true, realms[activeRealm].color);
      addKingdomKeepDetails(playerCastle, "player");
      for (const plot of sidePlots) kingdomArt.dressArchitecture(plot);
      for (const building of selectableBuildings) {
        const { monumentKind, owner } = building.userData;
        if (monumentKind === "outpost" || monumentKind === "home") {
          kingdomArt.dressLandmark(building, monumentKind, owner, rivalFill, biome ? activeRealm : 0);
          if (monumentKind === "outpost") crossingOutposts.add(building);
        } else {
          kingdomArt.dressArchitecture(building);
          keepStandards(building, owner, building === rubyPalace);
        }
      }
    }
    const protectedSites: KingdomSite[] = layoutObjects.map(building => ({
      ...mapPosition(building),
      owner: building.userData.originOwner,
      radius: building.userData.monumentKind === "castle" ? 6.7 : 2.75,
    }));
    const roads = kingdomArt ? kingdomRoads(protectedSites, biome ? activeRealm : 1) : [];
    // Keep saved landmarks clear of playable sites and reserve their ground before adding scenery.
    const landmarks: KingdomSite[] = [];
    let millSails: THREE.Object3D | undefined;
    if (!guided && !arranging) {
      const placed = new Set<string>();
      for (const item of playerMapItems) {
        if (placed.has(item.type) || !decorBuilderItems.some(entry => entry.type === item.type && !entry.ward)) continue;
        const target = playerPlacement(item.x, item.z);
        const cx = THREE.MathUtils.clamp(target.x, -12, 20);
        const cz = THREE.MathUtils.clamp(target.z, -22, 22);
        for (let i = 0; i < 512; i++) {
          const distance = Math.sqrt(i) * .85;
          const x = cx + Math.cos(i * 2.4) * distance;
          const z = cz + Math.sin(i * 2.4) * distance;
          if (x < -14 || x > 23 || Math.abs(z) > 25 || nearKingdomRoad(x,z,roads,1.25) ||
              [...protectedSites,...landmarks].some(site => Math.hypot(x-site.x,z-site.z) < site.radius + 1.6)) continue;
          const model = buildBuilderMonumentGroup(item.type,item.x,item.z);
          model.position.set(x,heightAt(x,z),z);
          // Face the banner and mill toward the opening camera.
          if (item.type === "windmill") millSails = model.getObjectByName("mill-sails");
          if (item.type !== "bannerpost" && item.type !== "windmill") model.rotation.y -= Math.PI / 2;
          model.scale.multiplyScalar(.85);
          world.add(model);
          landmarks.push({x,z,radius:1.6});
          placed.add(item.type);
          break;
        }
      }
      if (placed.size) renderer.domElement.setAttribute("aria-label", "Blue landmarks — " + [...placed].join(", "));
    }
    protectedSites.push(...landmarks);
    const districts = kingdomArt ? buildKingdomDistricts(world, kingdomArt, protectedSites, roads, heightAt, camera, biome ? activeRealm : 1) : undefined;
    if (districts) roads.push(...districts.paths);
    const removeRoads = kingdomArt ? layKingdomRoads(world, roads, heightAt, kingdomArt.track, kingdomArt.trackNormal) : undefined;
    const scenerySites = [...protectedSites, ...(districts?.sites ?? [])];
    const practiceCamp = guided && kingdomArt ? practiceGrounds(world, kingdomArt, scenerySites, roads, heightAt) : undefined;
    const weather = kingdomArt && !guided && !arranging && !battleLook && !filmLivePreset
      ? campaignWeather(scene, sun, terrain.material, reducedMotion, opponent) : undefined;
    const scenery = kingdomArt ? createKingdomScenery(world, { seed: guided ? 13887 : biome ? 81573 + (activeRealm - 1) * 7919 : undefined, canopyColors: biome ? canopyByRealm[activeRealm] : undefined, autumn: guided, biome, foliage: weather?.foliage, heightAt, occupied: scenerySites, roads, art: kingdomArt }) : undefined;
    const kingdomLife = kingdomArt && !arranging ? mountKingdomLife(world, {
      doorways: guided ? undefined : districts?.paths, heightAt, sites: scenerySites, roadX: (z, side) => kingdomRoadX(z, side, biome ? activeRealm : 1), reducedMotion,
    }) : undefined;
    const strongholdVisuals = createStrongholdVisuals(selectableBuildings, crossingOutposts);
    const strongholdAudio = createStrongholdAudio(host, !practice && !guided && !arranging);
    const hexOccupants = new Map<string, THREE.Object3D>();
    const queenResidence = queenFigure ? createQueenResidence(queenFigure,rubyPalace,scene) : null;
    const mapEditor = arranging ? createBattleMapEditor({
      initial:hexLayout,draft:readMapDraft(hexLayout),objects:layoutObjects,scouts:marchingScouts,
      scene,camera,canvas:renderer.domElement,onStatus:setEditorStatus,onSelect:setEditorSelection,
    }) : null;
    editorRef.current = mapEditor;
    selectableBuildings.forEach(building => {
      if (rivalFill) building.userData.rivalFill = rivalFill;
      if (rivalFill || building.userData.strongholdRole) setTroopCount(building, building.userData.troops ?? 0);
      (building.userData.hexFootprint as Hex[]).forEach(hex => hexOccupants.set(hexKey(hex), building));
    });
    // Per-station combat bonuses from the builder skin (garrison / march / defense).
    const seedGarrison = (outpost: THREE.Object3D, troopId: string) => {
      const cap = Number(outpost.userData.troopCap) || OUTPOST_TROOP_CAP;
      if ((outpost.userData.troops as number) >= cap) return;
      const roster = (outpost.userData.roster as string[]) ?? [];
      // At each outpost and castle you can only have troops of one kind:
      if (roster.length > 0 && roster[0] !== troopId) return;
      roster.push(troopId);
      outpost.userData.roster = roster;
      outpost.userData.troops = roster.length;
      setTroopCount(outpost, roster.length);
      const angle = (roster.length - 1) * 2.399;
      const scout = addFieldScout(
        outpost.parent ?? world,
        outpost.position.x + Math.cos(angle) * 2.4,
        outpost.position.z + Math.sin(angle) * 1.9,
        material,
        angle,
        troopDressColor(troopId, "player"),
        troopId,
      );
      scout.userData.station = outpost;
      scout.userData.faction = "player";
      scout.userData.troopId = troopId;
      marchingScouts.push(scout);
      playerScouts.push(scout);
    };
    const playerOutposts = selectableBuildings.filter(
      (building) =>
        building.userData.owner === "player" &&
        building.userData.monumentKind === "outpost",
    );
    playerOutposts.forEach((outpost, outIndex) => {
      const skinBonus = stationCombatBonus(
        String(outpost.userData.stationSkin ?? "station1"),
      );
      // Each outpost holds only one troop kind:
      const outpostKind = outIndex % 2 === 0 ? "pikeman" : "archer";
      for (let i = 0; i < skinBonus.garrisonBonus; i++) {
        seedGarrison(outpost, outpostKind);
      }
    });
    // Lobby buildings with siteKind outpost (barracks, stable) put free garrison
    // on the fight outposts — keep each outpost's single kind consistent.
    {
      const bonus = garrisonBonusFor(kingdomBuildings, "outpost");
      for (let i = 0; i < bonus && playerOutposts.length; i++) {
        const op = playerOutposts[i % playerOutposts.length];
        const existingKind = (op.userData.roster as string[])?.[0] ?? "pikeman";
        seedGarrison(op, existingKind);
      }
    }
    // Names come from the overhead field after both realms are placed. The
    // place keeps its name when it is captured. The color on the map changes.
    world.updateMatrixWorld(true);
    const placeSites = selectableBuildings.flatMap<PlaceSite>((building) => {
      const kind = building.userData.monumentKind as string;
      const origin = building.userData.originOwner as string;
      if (kind !== "home" && kind !== "outpost" && kind !== "castle") return [];
      if (origin !== "player" && origin !== "ruby") return [];
      const point = new THREE.Vector3();
      building.getWorldPosition(point);
      building.userData.mapX = point.x;
      building.userData.mapZ = point.z;
      return [{ key: building.uuid, kind, origin, x: point.x, z: point.z }];
    });
    const placeNames = nameBattlePlaces(placeSites, profile.shortName);
    for (const building of selectableBuildings) {
      const display = placeNames.get(building.uuid);
      if (!display) continue;
      const origin = building.userData.originOwner === "ruby" ? "ruby" : "player";
      const id = letterMonumentId(origin, display);
      building.userData.displayName = display;
      building.userData.monumentId = id;
      building.userData.buildingName = id;
      building.userData.aliases = placeAliases(display, origin, profile.shortName);
      setMonumentPill(building, placeCompass(display), origin);
    }
    // Saved layouts support a single site, even when several landmarks are built.
    const active = getActiveLandmark();
    const support = !guided && !practice && !arranging && active &&
      decorBuilderItems.find(item => item.type === active && (!item.ward || shopOwned.includes(landmarkKey(item.type))));
    if (support) {
      const site = selectableBuildings.find(b => b.userData.owner === "player" && b.userData.displayName === support.site);
      if (site) {
        if (support.ward) site.userData.potionWard = true;
        const before = site.userData.troops ?? 0;
        for (let i = 0; i < landmarkTroops(support); i++) {
          seedGarrison(site, site.userData.roster?.[0] ?? site.userData.spawnTroopKind ?? "pikeman");
        }
        site.userData.guardCount = site.userData.troops - before;
        if (site.userData.troops > before) site.userData.guardSource = support.label.toLowerCase();
      }
    }
    const wardActive = (site: THREE.Object3D) => site.userData.owner === "player" && !!site.userData.potionWard;
    const wardDetail = (site: THREE.Object3D) => !site.userData.potionWard ? "" : wardActive(site)
      ? "Ward blocks Fire and Freeze. Troops and arrows can still hit."
      : "Retake this site to restore your ward.";
    // Rectangular perimeter around the entire battleground
    const minX = -84;
    const maxX = 36;
    const minZ = -38;
    const maxZ = 38;
    const rim: [number, number][] = [
      [minX, minZ],
      [maxX, minZ],
      [maxX, maxZ],
      [minX, maxZ],
    ];
    const shroudOuter: [number, number][] = [
      [-118, -78],
      [112, -78],
      [112, 76],
      [-118, 76],
    ];
    const trace = (
      path: THREE.Shape | THREE.Path,
      points: [number, number][],
    ) => {
      path.moveTo(points[0][0], -points[0][1]);
      points.slice(1).forEach(([x, z]) => path.lineTo(x, -z));
      path.closePath();
    };
    const shroudShape = new THREE.Shape();
    trace(shroudShape, shroudOuter);
    const playableHole = new THREE.Path();
    trace(playableHole, rim);
    shroudShape.holes.push(playableHole);
    const shroud = new THREE.Mesh(
      new THREE.ShapeGeometry(shroudShape),
      new THREE.MeshStandardMaterial({
        color: 0x4a5a40,
        emissive: 0x1a2818,
        emissiveIntensity: 0.15,
        roughness: 1,
        flatShading: false,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    );
    shroud.rotation.x = -Math.PI / 2;
    shroud.position.y = 0.02;
    // Omit shroud so distant terrain, forests, and mountain ranges render cleanly
    // world.add(shroud);
    if (!kingdomArt) {
      layCivPerimeterWalls(world, { minX, maxX, minZ, maxZ });
      plantCivForest(world, rim);
      addCivHaze(world, rim);
    }
    // Mountains removed for performance: a drifting fog bank fills the land
    // beyond the walls instead.
    const fogBank = kingdomArt ? null : addCivFogBank(world, { minX, maxX, minZ, maxZ }, renderer.battleMaterials.fog);
    void rubyFogBanks;
    const resize = () => {
      const { width, height } = host.getBoundingClientRect();
      if (width < 2 || height < 2) return;
      const half = 13.5,
        aspect = width / height;
      camera.left = -half * aspect;
      camera.right = half * aspect;
      camera.top = half;
      camera.bottom = -half;
      resolution.resize(width, height);
      camera.updateProjectionMatrix();
    };
    resize();
    window.addEventListener("resize", resize);
    const yaw = Math.atan2(27, 24),
      height = 29;
    const selectionRaycaster = new THREE.Raycaster();
    let selectedBuilding: THREE.Object3D | null = null,
      lastSelectedArcherBuilding: THREE.Object3D | null = null,
      selectionRing: THREE.Mesh | null = null,
      moveMode = false;
    const hoverFill = createHexMarker('node', 0xffe6a2, true);
    const hoverBorder = createHexMarker('node', 0xffe6a2);
    hoverFill.name = 'hover-hex-fill';
    hoverBorder.name = 'hover-hex-outline';
    hoverFill.visible = hoverBorder.visible = false;
    scene.add(hoverFill, hoverBorder);
    const hoverPointer = new THREE.Vector2();
    const hoverRaycaster = new THREE.Raycaster();
    const hoverPlane = new THREE.Plane(new THREE.Vector3(0,1,0), -0.12);
    const hoverPoint = new THREE.Vector3();
    const hoverCameraMatrix = new THREE.Matrix4();
    const hoverProjectionMatrix = new THREE.Matrix4();
    let hoverActive = false, hoverDirty = true;
    let hoveredBuilding: THREE.Object3D | null = null;
    const siteTip = wingTooltip.cloneNode(false) as HTMLDivElement;
    siteTip.className = "ruby-site-tooltip";
    Object.assign(siteTip.style, {fontSize:"14px", whiteSpace:"pre-line", width:"max-content", maxWidth:"212px"});
    selectionLayer.appendChild(siteTip);
    let tipSite: THREE.Object3D | null = null, tipAt = 0, potionTipUntil = 0;
    function siteRoster(site: THREE.Object3D) {
      const units = garrisonOf(site);
      const bag: Record<string,number> = {};
      for (let i=0; i<units.troops; i++) {
        const id = units.roster[i] ?? units.troopKind ?? units.spawnTroopKind ?? "pikeman";
        bag[id] = (bag[id] ?? 0) + 1;
      }
      return formatArmySummary(bag) || (units.troops ? troopLabel(units.troops) : "No defenders");
    }
    function updateSiteTip(time: number, width: number, height: number) {
      const site = hoverActive && liveStarted && !guidedRef.current && !selectedBuilding && !battleFinished &&
        activeTurnRef.current === "player" && moveModal.hidden && !dragging && !exploringWorld() &&
        time >= potionTipUntil && !armedRef.current &&
        wingTooltip.style.display === "none" && hoveredBuilding?.visible ? hoveredBuilding : null;
      if (tipSite !== site) {
        tipSite = site;
        tipAt = time + .22;
        siteTip.style.display = "none";
      }
      if (!site || time < tipAt) return;
      tipAt = time + .15;
      const d = site.userData;
      const role = d.strongholdRole as StrongholdRole | undefined;
      const benefit = role === "shrine" ? "The owner gets a spent potion back every other turn."
        : role && STRONGHOLD_ROLE_META[role].blurb;
      const guardTurns = wardBanners.get(d.monumentId ?? d.buildingName)?.userData.turnsLeft;
      const text = `${d.owner === "player" ? "Blue" : profile.shortName} · ${formatMonumentTitle(site)}
${siteRoster(site)}${d.potionWard ? "\n" + wardDetail(site) : ""}${garrisonOf(site).frozenMs ? " · Frozen for one turn. Can’t move or shoot." : archerTroops(garrisonOf(site)) ? " · Arrows ready: " + arrowsReady(garrisonOf(site)) : ""}${benefit ? "\n" + benefit : ""}${guardTurns ? `\nTemporary guards leave in ${guardTurns} ${guardTurns === 1 ? "turn" : "turns"}.` : ""}${d.guardSource ? "\nYour " + d.guardSource + " gave this site " + (d.guardCount === 2 ? "two extra troops" : "one extra troop") + " at the start of battle." : ""}`;
      if (siteTip.textContent !== text) siteTip.textContent = text;
      const x = (1 + hoverPointer.x) * width / 2;
      const y = (1 - hoverPointer.y) * height / 2;
      siteTip.style.left = `${Math.min(width-126,Math.max(126,x))}px`;
      siteTip.style.top = `${y}px`;
      siteTip.style.transform = y > 170 ? "translate(-50%, calc(-100% - 18px))" : "translate(-50%, 24px)";
      siteTip.style.display = "block";
    }
    // Troop banners render above terrain. Resolve overlapping banners by their centers.
    const siteHit = (caster: THREE.Raycaster) => {
      const hits = caster.intersectObjects(selectableBuildings.filter(building => building.visible), true);
      let banner: THREE.Intersection | undefined;
      let nearest = Infinity;
      for (const hit of hits) {
        if (!hit.object.visible || !hit.object.userData.fieldTroops || !hit.uv) continue;
        const distance = (hit.uv.x - .5) ** 2 + (hit.uv.y - .5) ** 2;
        if (distance < nearest) {
          banner = hit;
          nearest = distance;
        }
      }
      const hit = banner ?? hits.find(({object}) =>
        object instanceof THREE.Mesh && (object.visible || object.userData.riverPickSurface));
      if (!hit) return;
      let building: THREE.Object3D | null = hit.object;
      while (building && !building.userData.monumentKind) building = building.parent;
      if (building) return {building, distance:hit.distance, point:hit.point};
    };
    let lastHover = 0;
    const refreshHexHover = (time: number) => {
      if (!hoverActive || (!hoverDirty && resolution.constrained && time - lastHover < .05)) return;
      if (hoverDirty || !hoverCameraMatrix.equals(camera.matrixWorldInverse) || !hoverProjectionMatrix.equals(camera.projectionMatrix)) {
        lastHover = time;
        hoverDirty = false;
        hoverCameraMatrix.copy(camera.matrixWorldInverse);
        hoverProjectionMatrix.copy(camera.projectionMatrix);
        siteRay(hoverRaycaster, hoverPointer, camera);
        const hit = siteHit(hoverRaycaster);
        hoveredBuilding = hit?.building ?? null;
        let hex: Hex;
        if (hit) {
          const object = hit.building;
          hex = pointHex({x:hit.point.x,z:hit.point.z});
          if (object) {
            const footprint = object.userData.hexFootprint as Hex[];
            if (!footprint.some(cell => hexKey(cell) === hexKey(hex))) {
              hex = [...footprint].sort((a,b) => {
                const pa=hexCenter(a), pb=hexCenter(b);
                return Math.hypot(pa.x-hit.point.x,pa.z-hit.point.z)-Math.hypot(pb.x-hit.point.x,pb.z-hit.point.z);
              })[0];
            }
          }
        } else {
          if (!hoverRaycaster.ray.intersectPlane(hoverPlane, hoverPoint)) {
            hoverFill.visible = hoverBorder.visible = false;
            return;
          }
          hex = pointHex({x:hoverPoint.x,z:hoverPoint.z});
          hoveredBuilding = hexOccupants.get(hexKey(hex)) ?? null;
        }
        const centre = hexCenter(hex);
        const visible = !spotlightPractice && inBounds(centre);
        hoverFill.visible = hoverBorder.visible = visible;
        if (!visible) return;
        const baseY = hoveredBuilding ? foundationHeight(hoveredBuilding) : .12;
        hoverFill.position.set(centre.x,baseY+0.06,centre.z);
        hoverBorder.position.copy(hoverFill.position);
        hoverFill.userData.hex = {...hex};
        hoverFill.userData.building = hoveredBuilding?.userData.monumentId ?? null;
      }
      const selected = Boolean(hoveredBuilding && hoveredBuilding === selectedBuilding);
      const moveAvailable = Boolean(moveMode && hoveredBuilding && moveDestinations.has(hoveredBuilding));
      const color = selected ? selectedHexColor(hoveredBuilding!.userData.owner)
        : moveMode && hoveredBuilding ? moveAvailable ? (hoveredBuilding.userData.owner==='player' ? 0x52ff9b : 0xffa24b) : 0x87939f
        : 0xffe6a2;
      hoverFill.material.color.setHex(color);
      hoverBorder.material.color.setHex(color);
      hoverFill.material.opacity = selected ? 0.4 : 0.18;
      renderer.domElement.style.cursor = hoveredBuilding ? (moveMode && !moveAvailable ? 'not-allowed' : 'pointer') : 'grab';
    };
    let applySelection: (b: THREE.Object3D) => void = () => {};
    const rapidFire = { player: false, ruby: false };
    const activeFrozen: Array<{
      building: THREE.Object3D;
      iceGroup: THREE.Group;
    }> = [];

    const releaseIceEnclosure = (iceGroup: THREE.Group) => {
      iceGroup.removeFromParent();
      for (const child of iceGroup.children) if (child instanceof THREE.InstancedMesh) child.dispose();
      disposeObjectTree(iceGroup);
    };
    const thawAfterTurn = (side?: "player" | "ruby") => {
      for (let index = activeFrozen.length - 1; index >= 0; index--) {
        const item = activeFrozen[index]!;
        if (item.building.userData.frozenFor === side || item.building.userData.owner !== item.building.userData.frozenFor) {
          releaseIceEnclosure(item.iceGroup);
          delete item.building.userData.frozenFor;
          setTroopCount(item.building, item.building.userData.troops);
          activeFrozen.splice(index, 1);
        }
      }
    };
    const freezeBuilding = (building: THREE.Object3D) => {
      building.userData.frozenFor = building.userData.owner;
      setTroopCount(building, building.userData.troops);
      if (activeFrozen.some(f => f.building === building)) return;
      activeFrozen.push({ building, iceGroup: createIceEnclosure(building) });
      playLobbySfx("monument-place", { volume: 0.75 });
    };

    const activeCooldowns: Array<{
      building: THREE.Object3D;
      until: number;
      total: number;
      badge: {
        sprite: THREE.Sprite;
        texture: THREE.CanvasTexture;
        lastSec: number;
        drawBadge: (sec: number, total: number) => void;
      };
    }> = [];

    const createArcherCooldownBadge = (
      building: THREE.Object3D,
      options?: { team?: "player" | "ruby"; buffed?: boolean },
    ) => {
      const canvas = document.createElement("canvas");
      canvas.width = 180;
      canvas.height = 70;
      const texture = new THREE.CanvasTexture(canvas);
      texture.minFilter = THREE.LinearFilter;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: texture,
          transparent: true,
          depthTest: false,
          depthWrite: false,
        }),
      );
      sprite.scale.set(2.4, 0.95, 1);
      const kind = building.userData.monumentKind;
      const yPos = kind === "outpost" ? 4.8 : kind === "castle" ? 6.5 : 3.6;
      sprite.position.set(0, yPos, 0);
      sprite.renderOrder = 45;
      building.add(sprite);

      const team = options?.team === "ruby" ? "ruby" : "player";
      const buffed = Boolean(options?.buffed);

      const drawBadge = (secondsLeft: number, totalSeconds: number) => {
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.clearRect(0, 0, 180, 70);
        ctx.save();
        const x = 10, y = 10, w = 160, h = 50, r = 24;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        ctx.fillStyle = "rgba(24, 14, 36, 0.92)";
        ctx.fill();
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = buffed ? "#ffe59b" : "#d0b26f";
        ctx.stroke();

        const progress = Math.max(0, Math.min(1, secondsLeft / totalSeconds));
        const barW = Math.max(4, 136 * (1 - progress));
        ctx.beginPath();
        if (typeof (ctx as any).roundRect === "function") {
          (ctx as any).roundRect(22, 48, barW, 4, 2);
        } else {
          ctx.rect(22, 48, barW, 4);
        }
        ctx.fillStyle =
          team === "player"
            ? buffed
              ? "#8de0ff"
              : "#62c8ff"
            : buffed
              ? "#ff8693"
              : "#ff4d64";
        ctx.fill();

        ctx.font = "900 24px -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";
        ctx.fillStyle = "#fff4bc";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(`➶ ${arrowsReady(garrisonOf(building))} · ${secondsLeft}s`, 90, 31);

        if (buffed) {
          // Tiny gilded spark at the corner so the armoury buff reads
          // without needing to parse the numbers.
          ctx.globalAlpha = 0.9;
          ctx.fillStyle = "rgba(255,236,176,0.95)";
          ctx.beginPath();
          ctx.moveTo(152, 18);
          ctx.lineTo(162, 25);
          ctx.lineTo(152, 32);
          ctx.lineTo(142, 25);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        texture.needsUpdate = true;
      };

      return { sprite, texture, lastSec: -1, drawBadge };
    };
    const homeTroopCap = HOME_TROOP_CAP;
    const protectionMarkers = selectableBuildings.map((building) => {
      const canvas = document.createElement("canvas");
      canvas.width = 88;
      canvas.height = 88;
      const context = canvas.getContext("2d")!;
      const crest = new Path2D("M44 6 L77 18 Q78 64 44 82 Q10 64 11 18 Z M44 23V61 M28 37H60");
      context.lineJoin = "round";
      context.lineWidth = 9;
      context.strokeStyle = "#382319";
      context.stroke(crest);
      context.fillStyle = "#204971";
      context.fill(crest);
      context.lineWidth = 4;
      context.strokeStyle = "#ffdb8d";
      context.stroke(crest);
      const marker = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: new THREE.CanvasTexture(canvas),
          transparent: true,
          depthTest: false,
          depthWrite: false,
        }),
      );
      marker.position.set(0, 5.1, 0);
      marker.scale.set(1.15, 1.15, 1);
      marker.visible = false;
      building.add(marker);
      return { building, marker };
    });
    clearBattleDiplomacy();
    // Film presets must not inherit a feud from another tab/segment in this tab.
    // She opens the match knowing what she knows about the player and nothing
    // about the field, which does not exist yet. Everything not named here — the
    // ledger, her standing goal, both budgets, confidence, desperation,
    // territorial pressure and momentum — deliberately starts from nothing.
    const opening = resumeRivalry(
      loadRivalry(opponent),
      initialCognitionFor(opponent),
    );
    let diplomacyState: DiplomacyState = {
      turn: 1,
      deals: [],
      history: [],
      memory: opening.dealRecord,
    };
    let rubyCognition = reputation ? applyRubyCognitionDelta(opening.cognition, reputation.kept
      ? { trust: .05 * profile.fixedTraits.honor }
      : { suspicion: .08, trust: -.05 }) : opening.cognition;
    const visiting=practice || demo || filmLivePreset || visualPreview ? undefined : visitingReputation(opponent);
    if (visiting) {
      const weight=.16*visiting.strength;
      rubyCognition=applyRubyCognitionDelta(rubyCognition,visiting.conduct==="bluffing"
        ? {suspicion:weight,perceivedPlayerTreachery:weight}
        : visiting.conduct==="provocative" ? {grievance:weight*profile.fixedTraits.vindictiveness}
        : {trust:weight*profile.fixedTraits.honor});
    }
    // Her continuity — perception snapshot, episodes, standing goal, ledger, chat
    // budget. The server rebuilds it every turn but only from what it is sent, so
    // if this is not held here and returned with the next request every turn
    // arrives as her first: no memory, no goal, an empty ledger.
    let rubyMindState: RubyMind = readMind({
      memory: { episodes: opening.episodes },
      // How they played last time, so she does not relearn their habits from zero.
      player: { turns: opening.playedTurns },
    });
    // Only when a shown value actually changes.
    //
    // This ran on the 100ms tick and handed React a fresh object every time, so
    // the whole component re-rendered ten times a second to redraw bars that had
    // not moved. Cognition drifts continuously toward what the board says, but
    // the panel rounds to whole percent, so most of those ticks were identical.
    // Comparing what is displayed rather than what is stored cuts the re-renders
    // to the handful of moments something visibly changes.
    let shownMind = "";
    let priorMindPercents: number[] | null = null;
    const publishRubyMind = (opts?: { flash?: boolean }) => {
      const keys = [...rubyMindTraits, ...rubyMindReadings].map(([key]) => key);
      const percents = keys.map((key) => Math.round(rubyCognition[key] * 100));
      const shown = percents.join(",");
      if (shown === shownMind && !opts?.flash) return;
      if (opts?.flash && priorMindPercents) {
        const deltas: Partial<Record<keyof RubyCognition, string>> = {};
        keys.forEach((key, index) => {
          const delta = percents[index]! - priorMindPercents![index]!;
          if (delta !== 0) deltas[key] = `${delta > 0 ? "+" : ""}${delta}`;
        });
        if (Object.keys(deltas).length) {
          setMindFlash(deltas);
          window.clearTimeout(mindFlashClearRef.current);
          mindFlashClearRef.current = window.setTimeout(
            () => setMindFlash({}),
            2800,
          );
        }
      }
      priorMindPercents = percents;
      shownMind = shown;
      setRubyMind({ ...rubyCognition });
    };
    publishRubyMind();
    // The rivalry record is written continuously rather than when a match ends,
    // because a player who breaks a truce and then closes the tab should still be
    // met by a queen who remembers it.
    // Published only where the record actually changes. The cognition panel above
    // refreshes on a 100ms tick, and the record has no reason to.
    let lastRead = "";
    const publishHerRead = () => {
      const notes = playerNotesForPlayer(rubyMindState.player);
      const key = notes.join("|");
      if (key === lastRead) return;
      lastRead = key;
      setHerRead(notes);
    };
    let warning:FieldWarning|undefined;
    const coverFor=(event:FieldWarning,state:DiplomacyState)=>fieldCover(event,ceasefireTurnsRemaining(state)>0,activeProtectedMonuments(state));
    let patrolStoodDown=false;
    const publishDiplomacy = () => {
      setDiplomacyLog({ ...diplomacyState });
      if (warning) {
        patrolStoodDown=!!coverFor(warning,diplomacyState);
        kingdomLife?.alert(patrolStoodDown ? undefined : warning.kind);
      }
    };
    publishDiplomacy();
    // Per-match observations, not inferred captures. Failed attacks and staging
    // marches matter too. No transcript or raw weights enter this predictor.
    let marchEvents: MarchEvent[] = [];
    let marchSequence = 0;
    const learning = rivalLearning(opponent);
    let preference: unknown;
    const learns = () => liveStarted && !guidedRef.current && !practiceRef.current && !demo && !filmLivePreset && !visualPreview && !filmMontageRef.current;
    let currentForecast: ThreatForecast | undefined;
    let observedForecast: AnticipationView["observed"];
    let lostSite: string | undefined;
    let counterResponse: string | undefined;
    // The claim standing against the player's next attack, and every claim
    // already answered by one. Kept apart from the forecast itself so a read
    // cannot be scored against a board the player never saw.
    let openClaim: OpenForecast | undefined;
    let forecastRecord: ForecastAttempt[] = [];
    const volleyTargets: string[] = [];
    const fireTargets: string[] = [];
    // src/demo/anticipationDemo.ts call site 2 of 3. Observations only: the
    // forecast, the countermove and the scoring all still run live.
    if (demo) {
      marchEvents = readMarchEvents(demo.playerEvents);
      marchSequence = marchEvents.at(-1)?.seq ?? 0;
      forecastRecord = readForecastRecord(demo.forecastRecord);
    }
    // `mindReport` has always travelled back from the turn service, but the
    // map threw it away. The player could see moods and orders, never the aim
    // that connected them. Keep the brief compact and derived from the same
    // validated mind that returns on the next turn.
    let lastSovereignBrief = "";
    let briefSnapshot: SovereignBrief = { observations: [], remembers: [] };
    const publishSovereignBrief = (
      rawReport?: unknown,
      action?: string,
      reason?: string,
    ) => {
      const report = rawReport && typeof rawReport === "object"
        ? rawReport as { goal?: unknown; goalTarget?: unknown; observations?: unknown; remembers?: unknown; swing?: unknown }
        : {};
      const goal = typeof report.goal === "string" && report.goal.trim()
        ? report.goal.trim().slice(0, 160)
        : rubyMindState.plan?.goal ?? briefSnapshot.goal;
      const target = typeof report.goalTarget === "string" && report.goalTarget.trim()
        ? report.goalTarget.trim().slice(0, 96)
        : rubyMindState.plan?.target ?? briefSnapshot.target;
      const remembers = Array.isArray(report.remembers)
        ? report.remembers.filter((memory): memory is string => typeof memory === "string" && Boolean(memory.trim())).slice(-3)
        : briefSnapshot.remembers.length
          ? briefSnapshot.remembers
          : rubyMindState.memory.episodes.slice(-3).map((episode) => episode.summary);
      const observations = Array.isArray(report.observations)
        ? report.observations.filter((observation): observation is string => typeof observation === "string" && Boolean(observation.trim())).slice(0, 3)
        : briefSnapshot.observations;
      const nextReason =
        typeof reason === "string" && reason.trim()
          ? reason.trim().slice(0, 260)
          : briefSnapshot.reason;
      const nextAction =
        typeof action === "string" && action ? action : briefSnapshot.action;
      const next: SovereignBrief = {
        ...(goal ? { goal } : {}),
        ...(target ? { target } : {}),
        observations,
        remembers,
        ...(nextReason ? { reason: nextReason } : {}),
        ...(nextAction ? { action: nextAction } : {}),
        ...(Number.isFinite(Number(report.swing))
          ? { swing: Number(report.swing) }
          : briefSnapshot.swing !== undefined
            ? { swing: briefSnapshot.swing }
            : {}),
      };
      const key = JSON.stringify(next);
      if (key === lastSovereignBrief) return;
      lastSovereignBrief = key;
      briefSnapshot = next;
      setSovereignBrief(next);
      setBriefPulse(true);
      window.setTimeout(() => setBriefPulse(false), 1400);
    };
    // Rematch opens with what she carried — banner + brief remember list. Chat
    // closed still proves it: the banner sits on the map.
    const stance = rivalryStance(loadRivalry(opponent), Voice);
    if (stance.banner) {
      feudStatus.textContent = stance.banner;
      feudStatus.style.display = "block";
      feudStatus.style.opacity = "1";
      feudStatus.style.transition = "opacity 3s ease-out";
      window.setTimeout(() => {
        feudStatus.style.opacity = "0";
        window.setTimeout(() => {
          feudStatus.style.display = "none";
        }, 3000);
      }, 2000);
    }
    publishSovereignBrief(
      {
        remembers: opening.episodes.map((episode) => episode.summary),
      },
      undefined,
      stance.kind === "fresh" ? undefined : stance.posture,
    );
    if (stance.kind !== "fresh") publishRubyMind({ flash: true });
    publishHerRead();
    // Counted on the same tick as everything else but only published when a
    // monument has actually changed hands, so the bar does not re-render 10 times
    // a second to say the same thing.
    let lastHoldings = "";
    let lastFieldKey = "";
    let lastEndgameKey = "";
    let surrenderOnTable = false;
    let playerEverBehind = false;
    const tacticsUsed = new Set<string>();
    let suddenDeathActive = false;
    let suddenDeathRemaining = 0;
    const markTactic = (tactic: string) => {
      tacticsUsed.add(tactic);
    };
    let expedition: Expedition | undefined;
    let playerTurnNumber = 0;
    let previousGap: number | undefined, openingGap: number | undefined;
    let openingRoute: {from: THREE.Object3D; to: THREE.Object3D} | undefined;
    let rivalAction = "";
    let thread: FieldThread | undefined;
    let lastRivalReason = "";
    let lastPlayerMarch = "", lastRivalMove = "", recruitsThisRound = "";
    let playerResultUntil = 0;
    const losses: {site: string, result: string}[] = [];
    const rivalOrders: {site:string; reason:string; attack:boolean; capture:boolean; result:string}[] = [];
    let playerCapture = "", rivalCapture = "", captureForce = "", volleyResult = "";
    let nextRivalTarget: string | undefined;
    let prediction: {target: THREE.Object3D; attack: boolean; launch?: string} | undefined;
    let intentVersion = 0;
    let publishRubyIntent = (_brief = false, _refresh = false) => {};
    let resolveSuddenDeathIfBroken = () => {};
    const monumentScore = (building: THREE.Object3D) =>
      sitePoints(building.userData.monumentKind,building.userData.strongholdRole);
    const castlesHeld=(owner:string)=>selectableBuildings.filter(b=>b.userData.monumentKind==="castle" && b.userData.owner===owner).length;
    const sideMonumentScore = (owner: "player" | "ruby") =>
      selectableBuildings
        .filter((building) => building.userData.owner === owner)
        .reduce((sum, building) => sum + monumentScore(building), 0);
    const playerMonumentCount = () => sideMonumentScore("player");
    const rubyMonumentCount = () => sideMonumentScore("ruby");
    const holdsStronghold = (owner: "player" | "ruby", role: StrongholdRole) =>
      selectableBuildings.some(
        (building) =>
          building.userData.owner === owner &&
          building.userData.strongholdRole === role,
      );
    const publishEndgame = () => {
      const player = playerMonumentCount();
      const ruby = rubyMonumentCount();
      const endgame = resolveEndgame({
        player,
        ruby,
        pendingSurrender: surrenderOnTable,
      });
      const key = `${endgame.phase}|${endgame.banner ?? ""}|${surrenderOnTable ? 1 : 0}`;
      if (key === lastEndgameKey) return;
      lastEndgameKey = key;
      if (endgame.banner && endgame.phase !== "siege") {
        endgameStatus.textContent = endgame.banner;
        endgameStatus.title = endgame.detail ?? "";
        endgameStatus.style.display = "block";
      } else {
        endgameStatus.textContent = "";
        endgameStatus.title = "";
        endgameStatus.style.display = "none";
      }
    };
    // Director toast: compare board/deal snapshots; most ticks stay quiet.
    let beatPrev: DirectorBeatSnapshot | undefined;
    let lastBeatTurn: number | undefined;
    let toastBusy = false;
    let toastBusyTimer: number | undefined;
    const directorSnapshot = (
      extra?: { faithBroken?: boolean },
    ): DirectorBeatSnapshot => {
      const player = playerMonumentCount();
      const ruby = rubyMonumentCount();
      const endgame = resolveEndgame({
        player,
        ruby,
        pendingSurrender: surrenderOnTable,
      });
      return {
        turn: diplomacyState.turn,
        player,
        ruby,
        endgamePhase: endgame.phase,
        sharedTurns: turnsLeftRef.current, rubyCastles: castlesHeld("ruby"),
        pressureOn: endgame.pressureOn,
        termsOnTable:
          surrenderOnTable || Boolean(standingRubyOffer(diplomacyState)),
        faithBroken: Boolean(extra?.faithBroken),
      };
    };
    const considerDirectorBeat = (extra?: { faithBroken?: boolean }) => {
      const next = directorSnapshot(extra);
      if (toastBusy || battleFinished) {
        beatPrev = { ...next, faithBroken: false };
        return;
      }
      const beat = resolveDirectorBeat(beatPrev, next, { lastBeatTurn });
      beatPrev = { ...next, faithBroken: false };
      // The offer already opens its terms and marks Field Chat.
      if (!beat || beat.id === "field_flips" || beat.id === "terms_on_table" || beat.id === "you_push" || beat.id === "pressure_on_you") return;
      lastBeatTurn = next.turn;
      toastBusy = true;
      window.clearTimeout(toastBusyTimer);
      toastBusyTimer = window.setTimeout(() => {
        toastBusy = false;
      }, 2800);
      presentDirectorBeatRef.current(beat);
    };
    const publishField = () => {
      const fieldKey = selectableBuildings
        .map((building) => `${building.userData.displayName}:${building.userData.owner}:${building.userData.troops}:${marchingTroops(garrisonOf(building))}`)
        .join("|");
      if (fieldKey === lastFieldKey) return;
      lastFieldKey = fieldKey;
      setFieldMarks(
        selectableBuildings.flatMap((building) => {
          const kind = building.userData.monumentKind as string;
          if (kind !== "home" && kind !== "outpost" && kind !== "castle") return [];
          return [{
            id: String(building.userData.monumentId ?? building.userData.buildingName),
            name: String(building.userData.displayName ?? ""),
            x: Number(building.userData.mapX) || 0,
            z: Number(building.userData.mapZ) || 0,
            kind,
            owner: building.userData.owner === "ruby" ? "ruby" as const : "player" as const,
            side: building.userData.originOwner === "ruby" ? "ruby" as const : "player" as const,
            troops: Number(building.userData.troops) || 0,
            transferableTroops: transferableTroops(garrisonOf(building)),
          }];
        }),
      );
    };
    const changes: ScoreChange[] = [];
    const scoreSnapshot = (player: number, ruby: number) => ({
      player, ruby,
      playerCastles: castlesHeld("player"), rubyCastles: castlesHeld("ruby"),
      playerSites: selectableBuildings.filter(b => b.userData.owner === "player").length,
      rubySites: selectableBuildings.filter(b => b.userData.owner === "ruby").length,
    });
    let pendingScore: typeof holdings | undefined;
    const revealScore = () => {
      if (pendingScore) setHoldings(pendingScore);
      pendingScore = undefined;
    };
    const publishHoldings = (site?: string, onArrival = false) => {
      observeCurrentBattle();
      publishField();
      const player = playerMonumentCount();
      const ruby = rubyMonumentCount();
      if (player < ruby) playerEverBehind = true;
      const counted = `${player}/${ruby}`;
      if (counted !== lastHoldings) {
        lastHoldings = counted;
        changes.push({ player, ruby, site });
        pendingScore = scoreSnapshot(player, ruby);
        if (!onArrival) revealScore();
        publishEndgame();
        considerDirectorBeat();
        resolveSuddenDeathIfBroken();
        return;
      }
      publishEndgame();
    };
    publishHoldings();
    // Baseline after first count so the opening layout is not a toast.
    beatPrev = directorSnapshot();
    const loadoutLabels = loadoutToastLabels(matchLoadout);
    const showBriefToast = (line: string, delayMs: number) => {
      window.setTimeout(() => {
        setDirectorToast({
          line,
          face: line.startsWith(profile.shortName + " ") ? portrait ?? queenPortraits.OBSERVING : "",
          leaving: false,
        });
        window.setTimeout(() => {
          setDirectorToast((current) =>
            current?.line === line ? { ...current, leaving: true } : current,
          );
        }, 2200);
        window.setTimeout(() => {
          setDirectorToast((current) =>
            current?.line === line ? null : current,
          );
        }, 2800);
      }, delayMs);
    };

    let rivalPotion = "";
    const rivalCasts: {kind:PotionKind; site:string; reason:string}[] = [];
    const shrineRefills = {player: 0, ruby: 0};
    const restoredPotions: string[] = [];
    let reusedPotions = 0;
    const rechargeShrinePotion = (owner: "player" | "ruby") => {
      if (!holdsStronghold(owner, "shrine")) return;
      const turn = diplomacyState.turn;
      const spent = owner === "player" ? spentPotionsRef.current : spentQueenPotionsRef.current;
      const refill = shrineRefill(spent, turn, lastShrineRechargeTurnRef.current[owner]);
      if (!refill) return;
      spent.splice(spent.indexOf(refill), 1);
      const restored = refill.name;
      const nowSec = performance.now() * 0.001;
      const shrine = selectableBuildings.find(
        (building) =>
          building.userData.owner === owner &&
          building.userData.strongholdRole === "shrine",
      );
      if (shrine) shrine.userData.strongholdPulseUntil = nowSec + 1.1;

      lastShrineRechargeTurnRef.current[owner] = turn;
      shrineRefills[owner]++;
      const label = POTION_METADATA_MAP[restored]?.name ?? restored;
      const notice = `${owner === "ruby" ? profile.shortName : "Blue"} regained ${label} by holding ${shrine ? formatMonumentTitle(shrine) : "the Shrine"}.`;
      const routine = shrineRefills[owner] > 1;
      setChatMessages(messages => [...messages, {from: "ruby", kind: "event", text: notice, routine}]);


      if (owner === "player") {
        restoredPotions.push(restored);
        setPotionResult({line: `The Shrine restored your ${label}.`});
        setBoughtPotionsList((prev) => [...prev, restored]);
      } else {
        // Ruby's next action is queued off the ref; update it immediately.
        const next = [...queenPotionsRef.current, restored];
        queenPotionsRef.current = next;
        setQueenPotions(next);
        return restored;
      }
    };
    if (loadoutLabels.length > 0) {
      showBriefToast(`Starting bonuses · ${loadoutLabels.join(" · ")}`, 900);
    }
    const armySummaryLine = formatArmySummary(trainedBag);
    if (trainedArmyCount(trainedBag) > 0 && armySummaryLine) {
      // Stagger after loadout so the two opening toasts do not collide.
      showBriefToast(
        `Army · ${armySummaryLine}`,
        loadoutLabels.length > 0 ? 2100 : 900,
      );
    }
    // What the quick chips can honestly offer right now. Ground changes hands
    // constantly, so these are re-read whenever holdings are, and a chip whose
    // ground is gone disappears with it.
    let supplyState = initialSupplyState();
    const expectsConvoy = (site: THREE.Object3D) => supplyState.events.some(event =>
      event.status === "warning" && event.target === (site.userData.monumentId ?? site.userData.buildingName));
    const plannedAttack = () => prediction?.attack
      ? prediction.target.userData.monumentId ?? prediction.target.userData.buildingName : undefined;
    // Count a warning as a choice only when the player could actually respond.
    const reliefSource = (target: THREE.Object3D) => {
      if (target.userData.owner !== "player" || target.userData.troops >= (target.userData.troopCap ?? Infinity)) return;
      const blocked = bridgeBlockedHexes();
      const to = {...asMover(target), ...garrisonOf(target)};
      let best: THREE.Object3D | undefined;
      for (const site of selectableBuildings) {
        if (site === target || !site.visible || site.userData.owner !== "player" ||
            (best && best.userData.troops >= site.userData.troops)) continue;
        if (canPlayerMove({...asMover(site), ...garrisonOf(site)}, to, undefined, blocked)) best = site;
      }
      return best;
    };
    let lastNegotiables = "", protectionQuote = "";
    const publishNegotiables = () => {
      if (guidedRef.current) return; // Rowan supplies the practice offer.
      const phrase = (building: THREE.Object3D) =>
        building.userData.monumentKind === "castle" ? "my castle" : formatMonumentTitle(building, false);
      const label = (building: THREE.Object3D) =>
        String(building.userData.displayName ?? building.userData.monumentId ?? "");
      const mine = selectableBuildings.filter((building) => building.userData.owner === "player");
      const notCastle = (building: THREE.Object3D) => building.userData.monumentKind !== "castle";
      // A source must be able to send something and still hold itself, which is
      // what the engine checks; offering a home down to its last troop would be
      // refused the moment the player pressed send.
      const protectedSites = activeProtectedMonuments(diplomacyState);
      const candidates = mine.filter(building => notCastle(building)
        && !protectedSites.includes(building.userData.monumentId ?? building.userData.buildingName));
      const planned = !attacksBlockedByTruce(diplomacyState) && candidates.find(b =>
        nextRivalTarget && (b.userData.monumentId ?? b.userData.buildingName) === nextRivalTarget);
      const threatened = prediction?.attack && candidates.includes(prediction.target)
        ? prediction.target : planned || candidates.find(expectsConvoy);
      const available = (site: THREE.Object3D) => transferableTroops(garrisonOf(site));
      const payFrom = mine.filter(site => site !== threatened && available(site) > 0)
        .sort((a,b) => available(b) - available(a))[0];
      const protect = threatened ?? candidates.filter(site => site !== payFrom)
        .sort((a, b) => Number(!!b.userData.strongholdRole) - Number(!!a.userData.strongholdRole)
          || a.userData.troops - b.userData.troops)[0];
      const rival = selectableBuildings.find(building => building.userData.owner === "ruby" && notCastle(building));
      const spare = payFrom ? transferableTroops(garrisonOf(payFrom)) : 0;
      const price = (turns: number) => protectionCost(protect?.userData.monumentKind, turns, rubyCognition,
        diplomacyState.deals, protect?.userData.monumentId ?? protect?.userData.buildingName, turnsLeftRef.current);
      const truce = attacksBlockedByTruce(diplomacyState);
      const lastMove = turnsLeftRef.current === 1 && !suddenDeathActive;
      const refused = keepsLastAttack(turnsLeftRef.current, playerMonumentCount() >= rubyMonumentCount(),
        plannedAttack(), protect?.userData.monumentId ?? protect?.userData.buildingName);
      const duration = protect && !refused && !truce && !lastMove && price(1) <= spare ? 1 : undefined;
      const reliefFrom = threatened && reliefSource(threatened);
      const castle = mine.find(site => !notCastle(site));
      const guardTarget = prediction?.attack && candidates.includes(prediction.target) ? prediction.target : planned || undefined;
      const guardId = guardTarget?.userData.monumentId as string | undefined;
      const guard = !truce && !lastMove && castle && available(castle) >= costOfPower(2) && guardTarget && guardId &&
        /^[a-z]\d*$/i.test(guardId) && Number(guardTarget.userData.troopCap) - Number(guardTarget.userData.troops) >= 2 &&
        !activeWards(diplomacyState).some(ward => ward.at === guardId)
        ? {label: formatMonumentTitle(guardTarget,false), id:guardId} : undefined;
      const blocked = bridgeBlockedHexes();
      const feintSites = !truce && !lastMove && diplomacyState.turn >= 3
        ? selectableBuildings.filter(site => site.userData.owner === "ruby" && notCastle(site))
          .filter(site => mine.some(from => available(from) > 0 && canPlayerMove(asMover(from), asMover(site), undefined, blocked)))
          .map(site => formatMonumentTitle(site, false))
        : [];
      const risk = !truce && prediction?.attack && prediction.target.visible &&
        prediction.target.userData.owner === "player" && !protectedSites.includes(asMover(prediction.target).id)
        ? prediction.target : undefined;
      const next = {
        castleDanger: risk?.userData.monumentKind === "castle",
        pressure: risk && risk !== castle ? formatMonumentTitle(risk, false) : undefined,
        // What that source can actually spare. Homes open the match holding one
        // or two troops, so a fixed offer of two made the chip vanish for the
        // whole early game — which is exactly when a player is looking for what
        // they are allowed to say.
        duration, spare: duration ? price(duration) : undefined,
        payPhrase: payFrom && phrase(payFrom),
        protectPhrase: protect && phrase(protect),
        reliefFrom: reliefFrom ? formatMonumentTitle(reliefFrom,false) : undefined,
        threatenedSite: threatened && (duration || (prediction?.attack && reliefFrom && !truce && !lastMove)) ? formatMonumentTitle(threatened,false) : undefined,
        guard,
        rivalLabel: rival && label(rival),
        feintSites,
      };
      protectionQuote = truce ? "Our truce already protects every site."
        : lastMove ? "This is your last move. Save your troops in case the score is tied."
        : refused && protect ? `I need the points from ${formatMonumentTitle(protect,false)}. I won’t give up that attack for troops.`
        : duration && protect && payFrom
        ? `Send ${next.spare} ${next.spare===1?"pikeman":"pikemen"} from ${formatMonumentTitle(payFrom,false)}. I won’t attack ${formatMonumentTitle(protect,false)} on my next ${duration === 1 ? "turn" : duration + " turns"}. Go back to Diplomacy to review the offer.`
        : protect ? `One turn of protection for ${formatMonumentTitle(protect,false)} costs ${price(1)} ${price(1)===1?"pikeman":"pikemen"}. You can spare ${spare} from a single site.`
        : "You need a site to protect and another site to pay from.";
      const key = `${next.castleDanger}|${next.pressure}|${next.duration}|${next.spare}|${next.payPhrase}|${next.protectPhrase}|${next.threatenedSite}|${next.reliefFrom}|${next.rivalLabel}|${guard?.id}|${feintSites.join(",")}`;
      if (key === lastNegotiables) return;
      lastNegotiables = key;
      setNegotiables(next);
    };
    const matchStats = emptyBattleStats();
    // One downloadable match file: opening board, each order, board after, result.
    let matchTrajectory: MatchTrajectoryFile | undefined;
    let lastSupplyDiplomacyTurn = -1;
    let matchTrajectoryOpenedAt = 0;
    let pendingTypedOrder: string | undefined;
    let stateFrameWindow: unknown[] = [];
    const snapshotMatchBoard = (): MatchMonumentRow[] =>
      selectableBuildings.map((building) => {
        const troops = Number(building.userData.troops) || 0;
        const roster = ((building.userData.roster as string[]) ?? [])
          .slice(0, troops)
          .map((id) => (typeof id === "string" && id.trim() ? id.trim() : "pikeman"));
        while (roster.length < troops) roster.push("pikeman");
        return {
          name: String(
            building.userData.monumentId ?? building.userData.buildingName ?? "",
          ),
          ...(typeof building.userData.displayName === "string" &&
          building.userData.displayName
            ? { displayName: String(building.userData.displayName) }
            : {}),
          position: mapPosition(building),
          owner: building.userData.owner as "player" | "ruby",
          ...(wardActive(building) ? {blocksFireAndFreeze:true} : {}),
          ...(building.userData.originOwner === "player" ||
          building.userData.originOwner === "ruby"
            ? { origin: building.userData.originOwner as "player" | "ruby" }
            : {}),
          ...(typeof building.userData.monumentKind === "string"
            ? { kind: String(building.userData.monumentKind) }
            : {}),
          troops,
          ...(roster.length > 0 ? { roster } : {}),
          ...(building.userData.monumentKind === "home"
            ? { spawnTroopKind: homeTroopKind(building.userData) }
            : {}),
          ...(Number(building.userData.attackCount) > 0
            ? { attackCount: Math.floor(Number(building.userData.attackCount)) }
            : {}),
          ...(Number(building.userData.heldCount) > 0
            ? { heldCount: Math.floor(Number(building.userData.heldCount)) }
            : {}),
        };
      });

    const recordStateFrame = (actor: "player" | "ruby", raw?: unknown) => {
      const parsed = readStateFrame(raw);
      if (!parsed) return;
      stateFrameWindow = readStateFrameWindow([...stateFrameWindow, parsed]);
      if (!matchTrajectory) return;
      matchTrajectory = appendMatchFrame(matchTrajectory, {
        atMs: Math.max(0, Date.now() - matchTrajectoryOpenedAt),
        actor,
        turn: parsed.turn,
        frame: parsed,
      });
    };
    finalizeMatchTrajectoryRef.current = (result) => {
      if (!matchTrajectory) return;
      const closed = closeMatchTrajectory(matchTrajectory, {
        result,
        closing: snapshotMatchBoard(),
      });
      matchTrajectory = undefined;
      pendingTypedOrder = undefined;
      setFinishedReplay(closed);
    };
    matchStats.peakTerritory = playerMonumentCount();
    const publishBattleStats = () => setBattleStats({ ...matchStats });
    publishBattleStats();
    const recordCombatLoss = (owner: string, amount: number) => {
      if (battleFinished || amount <= 0) return;
      if (owner === "player") matchStats.troopsLost += amount;
      else if (owner === "ruby") matchStats.troopsKilled += amount;
      publishBattleStats();
    };
    const recordPeakTerritory = () => {
      matchStats.peakTerritory = Math.max(
        matchStats.peakTerritory,
        playerMonumentCount(),
      );
    };

    type BridgeClosure = {
      closedUntilTurn: number;
      cooldownUntilTurn: number;
      by?: "player" | "ruby";
    };
    const bridgeClosures: BridgeClosure[] = RIVER_BRIDGES.map(() => ({
      closedUntilTurn: -1,
      cooldownUntilTurn: -1,
    }));
    const nearestBridgeIndex = (point: { x: number; z: number }) =>
      RIVER_BRIDGES.reduce(
        (best, bridge, index) =>
          Math.abs(bridge.z - point.z) < Math.abs(RIVER_BRIDGES[best]!.z - point.z)
            ? index
            : best,
        0,
      );
    const bridgeBlockedHexes = (turn = diplomacyState.turn): ReadonlySet<string> => {
      const blocked = new Set<string>();
      bridgeClosures.forEach((closure, index) => {
        if (turn >= closure.closedUntilTurn) return;
        const bridge = RIVER_BRIDGES[index]!;
        // Block the deck cells. marchRoute honours blocked cells on deck waypoints.
        const deck = Array.from({ length: 9 }, (_, i) =>
          bridgePoint(bridge, (i / 8 - 0.5) * bridge.span),
        );
        deck.forEach((p) => blocked.add(hexKey(pointHex(p))));
        blocked.add(hexKey(pointHex({ x: bridge.x, z: bridge.z })));
      });
      return blocked;
    };
    publishNegotiables();
    const closeBridgeFrom = (owner: "player" | "ruby", at: THREE.Object3D) => {
      if (at.userData.strongholdRole !== "bridge_head") return false;
      const bridgeIndex = nearestBridgeIndex(mapPosition(at));
      const closure = bridgeClosures[bridgeIndex]!;
      const turn = diplomacyState.turn;
      if (turn < closure.closedUntilTurn) return false;
      if (turn < closure.cooldownUntilTurn) return false;
      closure.by = owner;
      // Two full diplomacy turns, measured by the deterministic turn counter.
      closure.closedUntilTurn = turn + 2;
      // Prevent spam. Cooldown begins once the bridge reopens.
      closure.cooldownUntilTurn = closure.closedUntilTurn + 3;
      const nowSec = performance.now() * 0.001;
      selectableBuildings
        .filter((building) => building.userData.strongholdRole === "bridge_head")
        .filter((building) => nearestBridgeIndex(mapPosition(building)) === bridgeIndex)
        .forEach((building) => (building.userData.strongholdPulseUntil = nowSec + 1.25));
      return true;
    };

    const updateBridgeSeals = (time: number) => {
      const turn = diplomacyState.turn;
      bridgeSeals.forEach(({ mesh, rim, label, point }, index) => {
        const closure = bridgeClosures[index]!;
        const closed = turn < closure.closedUntilTurn;
        const show = closed && !exploringWorld();
        if (label.hidden === show) label.hidden = !show;
        if (show) {
          mesh.getWorldPosition(point).project(camera);
          const remaining = closure.closedUntilTurn - turn;
          const text = remaining === 1 ? "Closed this turn" : `Closed for ${remaining} turns`;
          if (label.textContent !== text) label.textContent = text;
          label.style.left = `${50 + point.x * 50}%`;
          label.style.top = `${50 - point.y * 50}%`;
        }
        const pulse = closed ? 0.55 + 0.45 * Math.sin(time * 3.2 + index) : 0;
        (mesh.material as THREE.MeshBasicMaterial).opacity = closed ? 0.16 + pulse * 0.12 : 0;
        (rim.material as THREE.MeshBasicMaterial).opacity = closed ? 0.18 + pulse * 0.16 : 0;
        const swell = closed ? 1 + pulse * 0.015 : 1;
        mesh.scale.set(swell, swell, 1);
        rim.scale.set(swell, swell, 1);
      });
    };

    const persist = () => {
      saveBattleDiplomacy(diplomacyState, rubyCognition, rubyMindState);
    };
    // A feud is what a finished match taught her. Saving it while the board is
    // still in play made a refresh, or the lesson, open the real match on an
    // accusation about a truce that never stood.
    const rememberRivalry = () => {
      if (practiceRef.current || guidedRef.current) return;
      saveStoredRivalry(opponent, recordRivalry(rubyCognition, diplomacyState, rubyMindState));
    };
    // Expiry and breach are both decided by the engine now, which reports them as
    // audit events. The map only renders what it is told happened.
    const postDiplomaticEvents = (events: DiplomaticEvent[]) => {
      if (liveStarted && !guidedRef.current) for (const event of events) logPlaytestCommand("diplomacy", { type: event.type });
      const stinger = diplomaticStinger(events);
      if (stinger) playLobbySfx(stinger);
      if (events.length)
        setChatMessages((messages) => [
          ...messages,
          // The engine names what ended; the map used to rewrite one case of it
          // here, which is why the record and the chat disagreed about the
          // same event.
          ...events.map((event) => ({
            from: "ruby" as const,
            diplomatic: true,
            text: event.summary.replace(/\b[PR]-[A-Z]\d*\b/g, id => calledPlace(id)),
            kind: "event" as const,
          })),
        ]);
      if (events.some((event) => event.type === "breached")) {
        considerDirectorBeat({ faithBroken: true });
      }
    };
    const calledPlace = (id?: string) => {
      const building = selectableBuildings.find(
        (item) => (item.userData.monumentId ?? item.userData.buildingName) === id,
      );
      return building ? formatMonumentTitle(building, false) : (id ?? "that place");
    };
    const syncTruceStatus = () => {
      const remaining = ceasefireTurnsRemaining(diplomacyState),
        active = remaining > 0;
      truceStatus.style.display = active ? "block" : "none";
      truceStatus.textContent = `TRUCE ACTIVE · ${remaining} ROUND${remaining === 1 ? "" : "S"} LEFT`;
      truceMarkers.forEach((marker) => (marker.visible = active));
      const protectedNames = [...activeProtectedMonuments(diplomacyState), ...playerPromisedMonuments(diplomacyState)];
      protectionMarkers.forEach(
        ({ building, marker }) =>
          (marker.visible = protectedNames.includes(
            (building.userData.monumentId ??
              building.userData.buildingName) as string,
          )),
      );
      const taxes = activeStandingTributes(diplomacyState);
      if (taxes.length) {
        const lead = taxes[0]!;
        const extra = taxes.length > 1 ? ` +${taxes.length - 1}` : "";
        tributeStatus.style.display = "block";
        tributeStatus.textContent = `You pay ${lead.troops} per round from ${calledPlace(lead.source)} to protect ${calledPlace(lead.protect)}. ${lead.turnsLeft} round${lead.turnsLeft === 1 ? "" : "s"} left${extra}.`;
      } else {
        const protectedSites = activeProtectedMonuments(diplomacyState);
        tributeStatus.style.display = protectedSites.length ? "block" : "none";
        tributeStatus.textContent = protectedSites.length ? `${profile.shortName} agreed to spare ${protectedSites.map(calledPlace).join(", ")}.` : "";
      }
    };
    let chatInFlight = false;
    const fieldOrdersLocked = () => chatInFlight || Boolean(standingRubyOffer(diplomacyState));
    const battleObserver = createBattleObserver();
    const observeBattle = () => battleObserver.observe(
      selectableBuildings.map(building => ({ name: String(building.userData.monumentId ?? building.userData.buildingName), owner: String(building.userData.owner), ...garrisonOf(building) })),
      diplomacyState.turn,
      { activeTurn: activeTurnRef.current, turnsLeft: turnsLeftRef.current, diplomacy: diplomacyState, marches: marchEvents.slice(-1), lastAction: chatMessagesRef.current.filter(message => message.kind === 'action').slice(-1) },
    );
    observeCurrentBattle = () => { observeBattle(); };
    let priorRubyTerritory: Set<THREE.Object3D> | undefined;
    let lastAssessment = "";
    const refreshRubyCognition = () => {
      let boardSwing = false;
      const rubyHomes = homes().filter(
          (home) => home.userData.owner === "ruby",
        ),
        playerHomes = homes().filter(
          (home) => home.userData.owner === "player",
        ),
        rubyTroops = selectableBuildings
          .filter((building) => building.userData.owner === "ruby")
          .reduce(
            (sum, building) => sum + (building.userData.troops as number),
            0,
          ),
        playerTroops = selectableBuildings
          .filter((building) => building.userData.owner === "player")
          .reduce(
            (sum, building) => sum + (building.userData.troops as number),
            0,
          );
      const rubyTerritory = new Set(selectableBuildings.filter(building => building.userData.owner === "ruby"));
      if (priorRubyTerritory) {
        if ([...rubyTerritory].some(building => !priorRubyTerritory!.has(building))) {
          rubyCognition = applyRubyEvent(rubyCognition, "ruby_capture"); boardSwing = true;
        }
        if ([...priorRubyTerritory].some(building => !rubyTerritory.has(building))) {
          rubyCognition = applyRubyEvent(rubyCognition, "ruby_loss"); boardSwing = true;
        }
      }
      priorRubyTerritory = rubyTerritory;
      observeBattle();
      // The 100 ms HUD tick must not invalidate pending replies or erase emotion while the board is idle.
      const assessment = [playerTurnNumber, rubyTroops, playerTroops, rubyHomes.length, playerHomes.length].join("/");
      if (!boardSwing && assessment === lastAssessment) return;
      lastAssessment = assessment;
      rubyCognition = updateRubyBattleAssessment(
        rubyCognition,
        rubyTroops,
        playerTroops,
        rubyHomes.length,
        playerHomes.length,
      );
      publishRubyMind(boardSwing ? { flash: true } : undefined);
    };
    const updateMoveButton = (count: number) => {
      if (selectedBuilding) {
        const garrison = garrisonOf(selectedBuilding);
        const pikemen = marchingTroops(garrison);
        const archers = archerTroops(garrison);
        const role = selectedBuilding.userData.owner === "player" ? "Origin" : "Target";
        const defenders = (garrison.roster ?? []).filter(id => id !== "pikeman" && id !== "archer");
        const units = [pikemen && `${pikemen} ${pikemen === 1 ? "pikeman" : "pikemen"}`,
          archers && `${archers} ${archers === 1 ? "archer" : "archers"}`].filter(Boolean);
        selectionName.textContent = `${role} · ${formatMonumentTitle(selectedBuilding)} · ${units.join(" · ") || "No troops"}`;
        if (archers) selectionName.textContent += ` · Arrows ready: ${arrowsReady(garrison)}`;
        if (defenders.length) selectionName.textContent += " · " + defenders.join(", ");
        troopsButton.style.display = selectedBuilding.userData.owner === "player" && pikemen > 0 ? "inline-flex" : "none";
        attackButton.style.display = selectedBuilding.userData.owner === "player" && archers > 0 ? "inline-flex" : "none";
      }
      const disabled = count === 0 || !selectedBuilding || marchingTroops(garrisonOf(selectedBuilding))===0;
      troopsButton.title=disabled?"Only pikemen can move. Archers can only attack.":"Move pikemen";
      troopsButton.disabled = disabled;
      Object.assign(
        troopsButton.style,
        disabled
          ? {
              background: "#a7a3a3",
              boxShadow: "0 3px #6f6b6b",
              color: "#e7e7e7",
              cursor: "not-allowed",
            }
          : {
              background: "#fff",
              boxShadow: "0 3px #a9a9a9",
              color: "#532b45",
              cursor: "pointer",
            },
      );
      if (selectedBuilding) {
        const isRuby = selectedBuilding.userData.owner === "ruby";
        const playerArchers = selectableBuildings.filter((b) => {
          if (b.userData.owner !== "player") return false;
          const tr = Number(b.userData.troops) || 0;
          if (tr <= 0) return false;
          const ros = (b.userData.roster as string[]) ?? [];
          const k = ros[0] ?? (b.userData.spawnTroopKind || "");
          return archerTroops(garrisonOf(b)) > 0;
        });

        const readyArchers = playerArchers.filter(
          (b) => canFireArrows(garrisonOf(b)),
        );

        if (isRuby) {
          if (readyArchers.some(source => !arrowOrderBlock(source, selectedBuilding!))) {
            attackButton.style.display = "inline-flex";
            attackButton.disabled = false;
            attackButton.title = "Fire arrows at this site.";
            Object.assign(attackButton.style, {
              background: "#c84b58",
              boxShadow: "0 3px #8b2d38",
              color: "#fff",
              cursor: "pointer",
            });
          } else if (playerArchers.length > 0) {
            attackButton.disabled = true;
            attackButton.title = archerWait(playerArchers);
            Object.assign(attackButton.style, {
              background: "#a7a3a3",
              boxShadow: "0 3px #6f6b6b",
              color: "#e7e7e7",
              cursor: "not-allowed",
            });
          } else {
            attackButton.disabled = true;
            attackButton.title = "No archers available! Train archers in your houses to attack.";
            Object.assign(attackButton.style, {
              background: "#a7a3a3",
              boxShadow: "0 3px #6f6b6b",
              color: "#e7e7e7",
              cursor: "not-allowed",
            });
          }
        } else {
          const roster = (selectedBuilding.userData.roster as string[]) ?? [];
          const kind = roster[0] ?? (selectedBuilding.userData.spawnTroopKind || "");
          const isArcher = archerTroops(garrisonOf(selectedBuilding)) > 0;
          const onCooldown = (Number(selectedBuilding.userData.archerCooldownUntil) || 0) > Date.now();
          const canAttack = selectedBuilding.userData.owner === "player" && canFireArrows(garrisonOf(selectedBuilding)) && !activeArrowVolleys;
          if (canAttack) lastSelectedArcherBuilding = selectedBuilding;
          attackButton.disabled = !canAttack;
          if (garrisonOf(selectedBuilding).frozenMs) {
            attackButton.title = "This site is frozen this turn.";
          } else if (onCooldown && !canAttack) {
            const left = Math.ceil(((Number(selectedBuilding.userData.archerCooldownUntil) || 0) - Date.now()) / 1000);
            attackButton.title = `Archers recovering: ${left}s remaining`;
          } else {
            attackButton.title = isArcher
              ? "Choose an enemy site to fire at."
              : "Only archers can attack with arrows";
          }
          Object.assign(
            attackButton.style,
            canAttack
              ? {
                  background: "#c84b58",
                  boxShadow: "0 3px #8b2d38",
                  color: "#fff",
                  cursor: "pointer",
                }
              : {
                  background: "#a7a3a3",
                  boxShadow: "0 3px #6f6b6b",
                  color: "#e7e7e7",
                  cursor: "not-allowed",
                },
          );
        }
      }

      // Bridge action: close the nearest bridge deck for a few turns.
      if (
        !selectedBuilding ||
        selectedBuilding.userData.owner !== "player" ||
        selectedBuilding.userData.strongholdRole !== "bridge_head"
      ) {
        closeBridgeButton.disabled = true;
        closeBridgeButton.textContent = "CLOSE BRIDGE";
        closeBridgeButton.title = "";
        return;
      }
      const bridgeIndex = nearestBridgeIndex(mapPosition(selectedBuilding));
      const closure = bridgeClosures[bridgeIndex]!;
      const turn = diplomacyState.turn;
      const closed = turn < closure.closedUntilTurn;
      const cooling = !closed && turn < closure.cooldownUntilTurn;
      const turnBlocked =
        battleFinished ||
        fieldOrdersLocked() ||
        activeArrowVolleys ||
        (!guidedRef.current && activeTurnRef.current !== "player");
      const canClose = !turnBlocked && !closed && !cooling;
      closeBridgeButton.disabled = !canClose;
      closeBridgeButton.textContent = closed
        ? "BRIDGE CLOSED"
        : cooling
          ? "BRIDGE RESTING"
          : "CLOSE FOR 2 TURNS · ENDS TURN";
      closeBridgeButton.title = closed
        ? `Opens in ${Math.max(1, closure.closedUntilTurn - turn)} turn${closure.closedUntilTurn - turn === 1 ? "" : "s"}.`
        : cooling
          ? `Ready in ${Math.max(1, closure.cooldownUntilTurn - turn)} turn${closure.cooldownUntilTurn - turn === 1 ? "" : "s"}.`
          : "Both sides lose this crossing for 2 turns. This ends your turn.";
      Object.assign(
        closeBridgeButton.style,
        canClose
          ? {
              background: "#f0b850",
              boxShadow: "0 3px #aa6d39",
              color: "#4a1c2c",
              cursor: "pointer",
            }
          : {
              background: "#a7a3a3",
              boxShadow: "0 3px #6f6b6b",
              color: "#e7e7e7",
              cursor: "not-allowed",
            },
      );
    };
    const homes = () =>
      selectableBuildings.filter(
        (building) => building.userData.monumentKind === "home",
      );
    homes().forEach((home) => addTroopProductionRing(home, 3.15));
    const spawnHomeTroops = (owner: "player" | "ruby", only?: THREE.Object3D) =>
      homes()
        .filter(
          (home) =>
            (!only || home === only) && home.userData.owner === owner &&
            (home.userData.troops as number) < homeTroopCap,
        )
        .forEach((home) => {
          const produced = produceHomeTroop(home.userData, owner, homeTroopCap);
          if (!produced) return;
          const { troopId, roster, troops: count } = produced;
          const angle = (count - 1) * 2.399,
            radius = 2.25,
            parent = home.parent ?? world,
            scout = addFieldScout(
              parent,
              home.position.x + Math.cos(angle) * radius,
              home.position.z + Math.sin(angle) * radius * 0.78,
              material,
              angle + (home.userData.owner === "player" ? Math.PI : 0),
              troopDressColor(troopId, home.userData.owner as "player" | "ruby"),
              troopId,
          );
          scout.userData.station = home;
          scout.userData.faction = home.userData.owner;
          scout.userData.troopId = troopId;
          home.userData.roster = roster;
          home.userData.troops = count;
          setTroopCount(home, count);
          marchingScouts.push(scout);
          if (home.userData.owner === "player") playerScouts.push(scout);
          if (selectedBuilding === home) updateMoveButton(count);
        });
    // Equal, now that both realms field the same number of homes.
    //
    // The player used to produce half again as fast as Ruby, which was a fair
    // handicap when she was given six homes and six stations and they were given
    // whatever happened to be in their Map Builder save — often nothing. Both
    // sides now start identical, so the same handicap just makes her weak.
    const basePlayerHomeIntervalSeconds = playerHomeIntervalSeconds(
      kingdomBuildings,
    );
    const baseRubyHomeIntervalSeconds = 12;
    let productionClock = defaultProductionClock(12);
    const timedTraining = () => !guidedRef.current && (filmLivePreset || visualPreview || demo || filmMontageRef.current);
    const damaged = new Set<THREE.Object3D>();
    const training = new Map<THREE.Object3D, number>();
    let completedRounds = 0;
    const roundsUntilRecruit = (home: THREE.Object3D) =>
      recruitmentStep(training.get(home) ?? 0, desiredHomeIntervalSeconds(home.userData.owner), true, false).rounds + Number(damaged.has(home));
    const refreshHomeTroopPicker = () => {
      homeTroopPicker.update(
        guidedRef.current || arranging || battleFinished ? null : selectedBuilding?.userData ?? null,
        !timedTraining() && selectedBuilding ? roundsUntilRecruit(selectedBuilding) :
          productionClock.playerIntervalSeconds - productionClock.playerElapsed,
        homeTroopCap,
        fieldOrdersLocked() || activeTurnRef.current !== "player", !timedTraining(), Boolean(selectedBuilding && damaged.has(selectedBuilding)),
      );
    };
    const updateRubyHomeChoices = () => {
      const sites = selectableBuildings.map(building => ({
        ...garrisonOf(building),
        id: String(building.userData.monumentId ?? building.userData.buildingName),
        owner: building.userData.owner,
        monumentKind: building.userData.monumentKind,
        position: mapPosition(building),
      }));
      for (const choice of chooseRubyHomeTroops(sites)) {
        const home = homes().find(building => String(building.userData.monumentId ?? building.userData.buildingName) === choice.id);
        if (home) setHomeTroopChoice(home.userData, "ruby", choice.troopKind);
      }
    };
    let granaryHeldPlayer = false;
    let granaryHeldRuby = false;
    const desiredHomeIntervalSeconds = (owner: "player" | "ruby") => {
      let seconds = owner === "player"
        ? basePlayerHomeIntervalSeconds
        : baseRubyHomeIntervalSeconds;
      if (hasWing(owner, "barracks")) seconds = Math.round(seconds * 0.75);
      if (holdsStronghold(owner, "granary")) seconds = Math.max(4, Math.round(seconds * 0.75));
      const force=expedition?.forces[owner];
      if (force && (!force.morale || !force.food)) seconds+=4;
      return seconds;
    };
    const syncHomeProductionIntervals = () => {
      const playerGranary = holdsStronghold("player", "granary");
      if (playerGranary !== granaryHeldPlayer) {
        granaryHeldPlayer = playerGranary;
        if (playerGranary) {
          const nowSec = performance.now() * 0.001;
          const granary = selectableBuildings.find(
            (building) =>
              building.userData.owner === "player" &&
              building.userData.strongholdRole === "granary",
          );
          if (granary) granary.userData.strongholdPulseUntil = nowSec + 1.15;
        }
      }
      const rubyGranary = holdsStronghold("ruby", "granary");
      if (rubyGranary !== granaryHeldRuby) {
        granaryHeldRuby = rubyGranary;
        if (rubyGranary) {
          const nowSec = performance.now() * 0.001;
          const granary = selectableBuildings.find(
            (building) =>
              building.userData.owner === "ruby" &&
              building.userData.strongholdRole === "granary",
          );
          if (granary) granary.userData.strongholdPulseUntil = nowSec + 1.15;
        }
      }
      const nextPlayer = desiredHomeIntervalSeconds("player");
      const nextRuby = desiredHomeIntervalSeconds("ruby");
      if (productionClock.playerIntervalSeconds !== nextPlayer) {
        const progress = productionClock.playerElapsed / Math.max(1, productionClock.playerIntervalSeconds);
        productionClock.playerIntervalSeconds = nextPlayer;
        productionClock.playerElapsed = Math.min(nextPlayer - 0.0001, progress * nextPlayer);
      }
      if (productionClock.rubyIntervalSeconds !== nextRuby) {
        const progress = productionClock.rubyElapsed / Math.max(1, productionClock.rubyIntervalSeconds);
        productionClock.rubyIntervalSeconds = nextRuby;
        productionClock.rubyElapsed = Math.min(nextRuby - 0.0001, progress * nextRuby);
      }
    };
    // Prime the clock with the correct starting intervals.
    syncHomeProductionIntervals();

    // Prepare one hidden model per early turn. Activate all four perks together.
    const preparedWings: ActiveWing[] = [];
    function* prepareWings() {
      const pool: WingBuildingType[] = [
        "hospital",
        "archery_range",
        "armory",
        "barracks",
        "guard_tower",
      ];
      function shuffle<T>(arr: T[]): T[] {
        const copy = [...arr];
        for (let i = copy.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [copy[i], copy[j]] = [copy[j]!, copy[i]!];
        }
        return copy;
      }

      const playerPicks = shuffle(pool).slice(0, 2);
      const rubyPicks = shuffle(pool).slice(0, 2);

      const spawnOnPlot = (
        plot: THREE.Group | null,
        type: WingBuildingType,
        owner: "player" | "ruby",
      ) => {
        if (!plot) return;
        const meta = WING_METADATA[type];
        const b = buildCivWingBuilding(plot, type, owner);
        batchKeep(b);
        kingdomArt?.dressArchitecture(b);
        b.position.set(0, 0.28, 0);
        b.visible = false;
        preparedWings.push({ group: b, type, owner, ...meta });
      };

      spawnOnPlot(playerLeftPlot, playerPicks[0]!, "player");
      yield;
      spawnOnPlot(playerRightPlot, playerPicks[1]!, "player");
      yield;
      spawnOnPlot(rubyLeftPlot, rubyPicks[0]!, "ruby");
      yield;
      spawnOnPlot(rubyRightPlot, rubyPicks[1]!, "ruby");
    }
    const wingPreparation = prepareWings();
    let preparedTurn = MATCH_TURN_LIMIT;
    spawnCitadelWings = () => {
      if (citadelWingsSpawned) return;
      citadelWingsSpawned = true;
      // Replays and debug starts can skip the preparation turns.
      for (const _ of wingPreparation) { /* finish remaining plots */ }
      for (const wing of preparedWings) {
        const { group, type, owner } = wing;
        group.visible = true;
        fitMonumentToHex(group.parent!);
        group.updateMatrixWorld(true);
        group.userData.wingInfo = { type, owner, ...WING_METADATA[type] };
        activeWings.push(wing);
      }

      syncHomeProductionIntervals();

      const additions = activeWings.filter(wing => wing.owner === "player").map(wing => wing.name);
      if (additions.length) showBriefToast(`Your castle gained ${additions.join(" and ")}.`, 3500);
      playLobbySfx("monument-place", { volume: 0.7 });
    };

    const playerRead=()=>playerResponse(rubyCognition,marchEvents);
    const prioritizeTraining=()=>{
      if (!learns() || !currentForecast || turnsLeftRef.current<=4) return;
      const forecast=currentForecast;
      const candidates=homes().filter(h=>h.userData.owner==="ruby" && !damaged.has(h) && h.userData.troops<homeTroopCap);
      const transfer=trainingPriority(candidates.map(home=>{
        const id=asMover(home).id;
        const chance=forecast.targets.find(t=>t.name===id)?.probability ?? 0;
        return {id,progress:training.get(home) ?? 0,threat:chance*forecast.attackProbability};
      }),playerRead().reserve);
      if(!transfer) return;
      for(const home of candidates) {
        const id=asMover(home).id;
        if(id===transfer.from || id===transfer.to)
          training.set(home,(training.get(home)??0)+(id===transfer.from ? -transfer.amount : transfer.amount));
      }
      logPlaytestCommand("training_priority",transfer);
    };
    const trainAfterRound = () => {
      if (timedTraining()) return;
      completedRounds++;
      syncHomeProductionIntervals();
      prioritizeTraining();
      recruitsThisRound = "";
      const gains = {player:0, ruby:0};
      const recruits = new Map<string, string[]>();
      for (const home of homes()) {
        const owner = home.userData.owner as "player" | "ruby";
        if (owner !== "player" && owner !== "ruby") continue;
        const step = recruitmentStep(training.get(home) ?? 0, desiredHomeIntervalSeconds(owner),
          damaged.has(home), home.userData.troops >= homeTroopCap);
        if (step.recruited) {
          const before = home.userData.troops;
          spawnHomeTroops(owner, home);
          if (home.userData.troops === before) continue;
          if (owner === "player") {
            const type = homeTroopKind(home.userData);
            const sites = recruits.get(type) ?? [];
            sites.push(String(home.userData.displayName));
            recruits.set(type, sites);
          }
          gains[owner]++;
          popDamage(home,1,"gain");
        }
        const open = home.userData.troops < homeTroopCap;
        training.set(home,open ? step.progress : 0);
        setTroopProductionProgress(home,step.progress,open);
      }
      if (completedRounds % 5 === 0) for (const [owner, castle] of [["player",playerCastle],["ruby",rubyPalace]] as const) {
        if (!castle || castle.userData.owner !== owner || !hasWing(owner,"hospital") ||
          damaged.has(castle) || castle.userData.troops >= 99) continue;
        castle.userData.roster.push("pikeman");
        setTroopCount(castle, ++castle.userData.troops);
        reconcileGarrison(castle);
        if (owner === "player") recruits.set("hospital", ["Castle"]);
        popDamage(castle,1,"gain");
        gains[owner]++;
      }
      damaged.clear();
      if (gains.player || gains.ruby) {
        publishField();
        const pikes = (recruits.get("pikeman")?.length ?? 0) + Number(recruits.has("hospital"));
        const bows = recruits.get("archer")?.length ?? 0;
        recruitsThisRound = [pikes && "+" + pikes + (pikes === 1 ? " pikeman" : " pikemen"),
          bows && "+" + bows + (bows === 1 ? " archer" : " archers")].filter(Boolean).join(" · ");
        const detail = [...recruits].map(([type, sites]) => type === "hospital" ? "Hospital +1 pikeman at Castle"
          : `+1 ${type} at ${sites.length === 1 ? "Home" : "each home"} ${sites.join(", ")}`);
        const text = [`Round ${completedRounds} · Reinforcements · Blue +${gains.player} · ${profile.shortName} +${gains.ruby}`, ...detail].join(" · ");
        setChatMessages(messages => [...messages,{from:"ruby",kind:"action",text}]);
        logPlaytestCommand("reinforcements", {round:completedRounds,...gains});
      }
      refreshHomeTroopPicker();
    };
    let lastProductionAt = performance.now();
    const updateHomeProduction = () => {
      if (battleFinished || !timedTraining()) return;
      const now = performance.now();
      syncHomeProductionIntervals();
      // Capped so that returning to a long-backgrounded tab produces one troop
      // and resumes, rather than dumping a whole army onto the board at once.
      const seconds = clampProductionTickSeconds((now - lastProductionAt) / 1000);
      lastProductionAt = now;
      const tick = tickProduction(productionClock, seconds);
      productionClock = tick.clock;
      if (tick.spawnRuby) spawnHomeTroops("ruby");
      if (tick.spawnPlayer) {
        spawnHomeTroops("player");
        if (guideStageRef.current === "move") guideSceneRef.current?.highlight("home");
      }
      refreshHomeTroopPicker();
      homes().forEach((home) => {
        if (!home.children.some(child => child.userData.troopProductionRing)) addTroopProductionRing(home, 3.15);
        const progress =
          home.userData.owner === "ruby" ? tick.rubyProgress : tick.playerProgress;
        const granaryHeld = holdsStronghold(
          home.userData.owner as "player" | "ruby",
          "granary",
        );
        setTroopProductionProgress(
          home,
          progress,
          homeAcceptsProduction(home.userData.troops as number, homeTroopCap),
          granaryHeld
            ? {
                accent: "#ffe59b",
                shadow: "#8b5a16",
              }
            : undefined,
        );
      });
    };
    let persistTick = 0;
    const homeSpawnInterval = window.setInterval(() => {
      if (arranging) return;
      updateHomeProduction();
      syncTruceStatus();
      refreshRubyCognition();
      publishHoldings();
      publishNegotiables();
      if (++persistTick % 5 === 0)
        persist();
    }, 100);
    const moveDestinations = createMoveDestinations(scene,selectionLayer);
    const dealHighlights = createDealHighlights(scene, selectionLayer);
    const troopMoves: {
      scout: THREE.Group;
      start: THREE.Vector3;
      end: THREE.Vector3;
      route?: THREE.Vector3[];
      started: number;
      duration: number;
      destination: THREE.Object3D;
      team: "player" | "ruby";
      outcome:
        | "reinforcement"
        | "attackerFalls"
        | "attackerArrives"
        | "tribute"
        | "fight";
      // Ordered bouts this scout must play on arrival. Empty means no duel.
      duels?: {
        defender: THREE.Group;
        attackerDies: boolean;
        defenderDies: boolean;
        slashSide: 1 | -1;
      }[];
      /** Fire rubble when this scout arrives (once per march wave). */
      impactOnArrive?: boolean;
      impactIntensity?: number;
      /** World-seconds when the last dust puff was dropped. */
      lastDustAt?: number;
      /** Shared ground ribbon for this wave; lead scout owns disposal. */
      ribbon?: ReturnType<typeof spawnMarchRibbon>;
      /** First scout of the wave releases deferred pops / capture morph. */
      leadWave?: boolean;
    }[] = [];
    const arrivalBobs: {
      scout: THREE.Group;
      started: number;
      duration: number;
    }[] = [];
    let cameraKick = 0;
    const battleFx: BattleFxTick[] = [];
    const particles = createBattleParticles();
    const { spawnMarchDust, spawnClashSparks } = particles;
    const troopFights: {
      attacker: THREE.Group;
      defender: THREE.Group;
      destination: THREE.Object3D;
      team: "player" | "ruby";
      attackerDies: boolean;
      defenderDies: boolean;
      slashSide: 1 | -1;
      started: number;
      duration: number;
      remaining: {
        defender: THREE.Group;
        attackerDies: boolean;
        defenderDies: boolean;
        slashSide: 1 | -1;
      }[];
      settle: "arrive" | "die";
      end: THREE.Vector3;
    }[] = [];
    const placeFightStance = (
      attacker: THREE.Group,
      defender: THREE.Group,
      destination: THREE.Object3D,
    ) => {
      const center = new THREE.Vector3();
      destination.getWorldPosition(center);
      const parent = attacker.parent ?? world;
      const local = parent.worldToLocal(center.clone());
      const midX = (attacker.position.x + defender.position.x) * 0.5;
      const midZ = (attacker.position.z + defender.position.z) * 0.5;
      const towardX = local.x - midX;
      const towardZ = local.z - midZ;
      const length = Math.hypot(towardX, towardZ) || 1;
      const nx = towardX / length;
      const nz = towardZ / length;
      // Pull them into a clear lane beside the monument, facing each other.
      const laneX = local.x - nx * 2.4;
      const laneZ = local.z - nz * 2.4;
      attacker.position.set(laneX - nz * 0.7, 0.03, laneZ + nx * 0.7);
      defender.position.set(laneX + nz * 0.7, 0.03, laneZ - nx * 0.7);
      attacker.rotation.y = Math.atan2(
        defender.position.x - attacker.position.x,
        defender.position.z - attacker.position.z,
      );
      defender.rotation.y = Math.atan2(
        attacker.position.x - defender.position.x,
        attacker.position.z - defender.position.z,
      );
      attacker.userData.moving = true;
      defender.userData.moving = true;
      attacker.userData.inFight = true;
      defender.userData.inFight = true;
    };
    const beginTroopFight = (
      move: (typeof troopMoves)[number],
      duels: NonNullable<(typeof troopMoves)[number]["duels"]>,
    ) => {
      const [first, ...rest] = duels;
      if (!first) return;
      // Troops arrive in their own time, not in bout order. Whoever reaches a
      // defender last lands the blow that kills it.
      const boutsLeft = Math.max(
        0,
        (Number(first.defender.userData.boutsLeft) || 1) - 1,
      );
      first.defender.userData.boutsLeft = boutsLeft;
      const defenderDies = first.defenderDies && boutsLeft === 0;
      placeFightStance(move.scout, first.defender, move.destination);
      const mid = move.scout.position.clone().lerp(first.defender.position, 0.5);
      mid.y = 1.25;
      const parent = move.scout.parent ?? world;
      battleFx.push(spawnClashSparks(parent, mid.clone(), move.team));
      cameraKick = Math.max(cameraKick, 0.32);
      playLobbySfx("troop-loss", {
        playbackRate: 1.15 + Math.random() * 0.35,
        volume: 0.88,
      });
      troopFights.push({
        attacker: move.scout,
        defender: first.defender,
        destination: move.destination,
        team: move.team,
        attackerDies: first.attackerDies,
        defenderDies,
        slashSide: first.slashSide,
        started: performance.now() * 0.001,
        duration: guidedRef.current ? .62 + Math.random() * .2 : .49 + Math.random() * .12,
        remaining: rest,
        settle: "arrive",
        end: move.end,
      });
    };
    const settleAttackerAfterFights = (
      fight: (typeof troopFights)[number],
      attackerDied: boolean,
    ) => {
      fight.attacker.userData.inFight = false;
      if (attackerDied) {
        removeScout(fight.attacker);
        return;
      }
      fight.attacker.userData.moving = false;
      fight.attacker.userData.station = fight.destination;
      fight.attacker.userData.scoutBaseX = fight.end.x;
      fight.attacker.userData.scoutBaseZ = fight.end.z;
      fight.attacker.position.copy(fight.end);
      fight.attacker.position.y = 0.03;
      fight.attacker.rotation.x = 0;
      fight.attacker.rotation.z = 0;
    };
    const destinationStillBusy = (destination: THREE.Object3D) =>
      troopMoves.some((pending) => pending.destination === destination) ||
      troopFights.some((pending) => pending.destination === destination);
    let pendingBoardMarch: { destination: THREE.Object3D; result: string } | undefined;
    let pendingPracticeMarch: THREE.Object3D | undefined;
    let practiceAttackResult = "";
    const rejectOrder = (reason: string) => {
      if (liveStarted && !guidedRef.current) logPlaytestCommand("order_rejected");
      showOrderStatus("rejected", `Order rejected · ${reason}`);
    };
    const arrowOrderBlock = (source: THREE.Object3D, target: THREE.Object3D) => {
      if (battleFinished || activeArrowVolleys || fieldOrdersLocked() || (!guidedRef.current && activeTurnRef.current !== "player"))
        return "Wait until you can give orders.";
      if (source.userData.owner !== "player" || target.userData.owner !== "ruby")
        return "Choose your archers and an enemy target.";
      if (garrisonOf(source).frozenMs) return "This site is frozen this turn.";
      if (!canFireArrows(garrisonOf(source))) return "These archers are unavailable or reloading.";
      if (rangedAttackBlocked(diplomacyState, "player", String(target.userData.monumentId)))
        return "A standing deal protects this target.";
      if (!target.userData.troops) return "This site is empty. Send pikemen to capture it.";
      return "";
    };
    const clearDestinationMode = () => {
      moveMode = false;
      moveModal.hidden = true;
      orderFocus.clear();
      moveDestinations.clear();
      moveStatus.hidden=true;
      troopsButton.textContent='MOVE TROOPS';
      troopsButton.setAttribute('aria-pressed','false');
    };
    const monumentMorphs: {
      building: THREE.Object3D;
      debris: THREE.Group;
      rising: THREE.Group;
      baseY: number;
      started: number;
      crumble: number;
      spring: number;
    }[] = [];
    const disposeObjectTree = (root: THREE.Object3D) => {
      root.traverse((node) => {
        if (node instanceof THREE.Mesh && !node.userData.kingdomTemplate) {
          node.geometry.dispose();
          const materials = Array.isArray(node.material)
            ? node.material
            : [node.material];
          materials.forEach((surface) => { if (!surface.userData.kingdomCoating && !isBuildingMaterial(surface)) surface.dispose(); });
        }
        if (node instanceof THREE.Sprite) {
          node.material.map?.dispose();
          node.material.dispose();
        }
      });
    };
    const finishMonumentMorph = (morph: (typeof monumentMorphs)[number]) => {
      morph.rising.scale.set(1, 1, 1);
      morph.rising.rotation.set(0, 0, 0);
      morph.rising.position.y = 0;
      fitMonumentToHex(morph.building);
      kingdomArt?.dressArchitecture(morph.building);
      morph.debris.parent?.remove(morph.debris);
      disposeObjectTree(morph.debris);
    };
    const convertCapturedMonument = (
      building: THREE.Object3D,
      owner: "player" | "ruby",
    ) => {
      const kind = building.userData.monumentKind as string;
      if (kind !== "castle" && kind !== "home" && kind !== "outpost") return;

      if (building.userData.frozenFor && building.userData.frozenFor !== owner) thawAfterTurn();
      // Letters are unique across the island. Ownership changes only the aliases.
      if (kind === "home" || kind === "outpost") {
        const letter = String(building.userData.displayName);
        building.userData.aliases = placeAliases(
          letter,
          owner,
          profile.shortName,
        );
      }

      // A second capture mid-morph finishes the last one so debris cannot stack.
      for (let index = monumentMorphs.length - 1; index >= 0; index--) {
        if (monumentMorphs[index].building !== building) continue;
        finishMonumentMorph(monumentMorphs[index]);
        monumentMorphs.splice(index, 1);
      }

      const parent = building.parent;
      if (!parent) return;
      const debris = new THREE.Group();
      debris.position.copy(building.position);
      debris.rotation.copy(building.rotation);
      debris.scale.copy(building.scale);
      parent.add(debris);
      building.children.slice().forEach((child) => {
        // Truce markers sit on the castles and are toggled by the diplomacy
        // clock — leave them on the building so a capture cannot orphan them.
        if (
          child.userData.strongholdVisual ||
          child.userData.truceMarker ||
          child.userData.monumentPill ||
          child.userData.fieldBadge ||
          child.userData.fieldTroops ||
          child.userData.fieldName
        )
          return;
        building.remove(child);
        debris.add(child);
      });

      const rising = new THREE.Group();
      rising.scale.setScalar(0.02);
      building.add(rising);

      if (kind === "castle") {
        if (building === rubyPalace && owner === 'ruby') {
          building.userData.hexBaseHeight = rivalFill ? .65 : .85;
          buildRivalPalace(rising);
        } else {
          building.userData.hexBaseHeight = 0.65;
          fillHomeCastle(rising, material, owner === "ruby" ? rivalKeep : castlePaletteFor(owner), true);
        }
        if (kingdomArt) batchKeep(rising);
      } else if (owner === "player") {
        if (kind === "home")
          addHomeHouse(rising, material, 0x627492);
        else {
          const variant =
            Number(String(building.userData.stationSkin ?? "station1").slice(7)) ||
            1;
          addStationVariant(rising, material, variant);
        }
      } else if (kind === "home") {
        addHomeHouse(rising, material, rivalFill ? rivalKeep.roof : 0x6c203d, rivalHouse);
      } else {
        const variant =
          Number(String(building.userData.stationSkin ?? "station1").slice(7)) ||
          1;
        addStationVariant(rising, material, variant, rivalStation ?? {
          stone: 0x713744,
          wood: 0x5a3038,
          room: 0x9b404c,
          roof: 0x6a203a,
          pole: 0x4a2731,
          flag: 0xc74452,
        });
      }
      if (kind === "home" || kind === "outpost") kingdomArt?.dressLandmark(rising, kind, owner, rivalFill, biome ? activeRealm : 0);
      else if (kingdomArt) {
        // Captured keeps which are rebuilt with the player castle silhouette
        // keep that silhouette even when Ruby's colors fly over them.
        const rivalPalace = building === rubyPalace && owner === "ruby";
        if (!rivalPalace || !rivalFill) addKingdomKeepDetails(rising, rivalPalace ? "ruby" : "player", true,
          rivalPalace ? realms[activeRealm].color : undefined);
        kingdomArt.dressArchitecture(rising);
        keepStandards(rising, owner, rivalPalace);
      }
      // House/station builders also stamp placards — keep those on the monument
      // root so zoom/distance presentation stays on one icon+letter / troop pair.
      const stray: THREE.Object3D[] = [];
      rising.traverse((child) => {
        if (
          child.userData.fieldBadge ||
          child.userData.fieldTroops ||
          child.userData.fieldName
        )
          stray.push(child);
      });
      for (const child of stray) child.parent?.remove(child);
      setTroopCount(building, building.userData.troops as number);
      setMonumentPill(
        building,
        placeCompass(String(building.userData.displayName ?? "")),
        owner,
      );

      monumentMorphs.push({
        building,
        debris,
        rising,
        baseY: debris.position.y,
        started: performance.now() * 0.001,
        crumble: 0.42,
        spring: 0.55,
      });
    };
    // Victory belongs to the side that holds the entire battlefield. Original
    // ownership is deliberately irrelevant: a captured Ruby monument that the
    // player still holds remains part of the player's kingdom, and vice versa.
    const controlsEveryMonument = (owner: "player" | "ruby") =>
      sideControlsEveryMonument(
        selectableBuildings.map((building) => building.userData.owner as "player" | "ruby"),
        owner,
      );
    const removeScout = (scout: THREE.Group) => {
      scout.parent?.remove(scout);
      const scoutIndex = marchingScouts.indexOf(scout);
      if (scoutIndex >= 0) marchingScouts.splice(scoutIndex, 1);
      const playerIndex = playerScouts.indexOf(scout);
      if (playerIndex >= 0) playerScouts.splice(playerIndex, 1);
    };
    // The troop count is authoritative, but the figurines are separate visual
    // objects. Give each one a faction and reconcile only after all animations
    // reaching a monument have settled, so a delayed combat frame cannot leave a
    // blue defender standing under a red garrison count (or vice versa).
    const keepGarrisonOnBank=(point:THREE.Vector3,building:THREE.Object3D,parent:THREE.Object3D)=>{
      const centre=building.getWorldPosition(new THREE.Vector3());
      const candidate=parent.localToWorld(point.clone());
      for(let attempt=0;attempt<20&&!passableEdge({x:centre.x,z:centre.z},{x:candidate.x,z:candidate.z});attempt++)candidate.lerp(centre,.2);
      point.copy(parent.worldToLocal(candidate));
    };
    const reconcileGarrison = (building: THREE.Object3D) => {
      const owner = building.userData.owner as "player" | "ruby";
      const stationed = marchingScouts.filter(
        (scout) => scout.userData.station === building && !scout.userData.moving,
      );
      stationed
        .filter((scout) => scout.userData.faction !== owner)
        .forEach(removeScout);
      const matching = marchingScouts.filter(
        (scout) =>
          scout.userData.station === building &&
          !scout.userData.moving &&
          scout.userData.faction === owner,
      );
      const expected = building.userData.troops as number;
      // A troop that lost its fight goes before one that did not, so the body
      // left standing is never one the clash already killed.
      matching.sort(
        (a, b) => Number(Boolean(a.userData.doomed)) - Number(Boolean(b.userData.doomed)),
      );
      while (matching.length > expected) removeScout(matching.pop()!);
      for (const scout of matching) {
        scout.userData.doomed = false;
        keepGarrisonOnBank(scout.position,building,scout.parent!);
        scout.userData.scoutBaseX=scout.position.x;scout.userData.scoutBaseZ=scout.position.z;
      }
      if (matching.length >= expected) return;
      const point = new THREE.Vector3();
      building.getWorldPosition(point);
      const parent = building.parent ?? world;
      const center = parent.worldToLocal(point.clone());
      const footprint = new THREE.Box3().setFromObject(building);
      const size = footprint.getSize(new THREE.Vector3());
      const radius = Math.max(size.x, size.z) * 0.62 + 1.15;
      for (let index = matching.length; index < expected; index++) {
        const angle = (index / Math.max(1, expected)) * Math.PI * 2 - Math.PI / 2;
        const roster = (building.userData.roster as string[]) ?? [];
        const troopId = roster[index] ?? "pikeman";
        if (!roster[index]) {
          roster.push(troopId);
          building.userData.roster = roster;
        }
        const scout = addFieldScout(
          parent,
          center.x + Math.cos(angle) * radius,
          center.z + Math.sin(angle) * radius * 0.78,
          material,
          angle,
          troopDressColor(troopId, owner),
          troopId,
        );
        scout.userData.station = building;
        keepGarrisonOnBank(scout.position,building,parent);
        scout.userData.faction = owner;
        scout.userData.troopId = troopId;
        scout.userData.scoutBaseX = scout.position.x;
        scout.userData.scoutBaseZ = scout.position.z;
        scout.userData.scoutBaseRotation = angle;
        scout.userData.scoutCurrentRotation = angle;
        marchingScouts.push(scout);
        if (owner === "player") playerScouts.push(scout);
      }
    };
    const volleyDamage = (source: THREE.Object3D, target: THREE.Object3D, count = arrowsReady(garrisonOf(source))) => {
      let damage = Math.min(count, Number(target.userData.troops) || 0);
      if (target.userData.monumentKind === "castle" && hasWing(target.userData.owner, "guard_tower") && damage > 1) damage--;
      const bridgeMitigated = target.userData.strongholdRole === "bridge_head" && damage > 1;
      return { damage: bridgeMitigated ? damage - 1 : damage, bridgeMitigated };
    };
    const reloadSeconds = (team: "player" | "ruby", armouryHeld = holdsStronghold(team, "armoury")) => {
      const hasRange = hasWing(team, "archery_range");
      const baseSec = hasRange ? 10 : 15;
      const armourySec = armouryHeld
        ? Math.max(4, Math.round(baseSec * 0.67))
        : baseSec;
      return rapidFire[team] ? Math.max(4, Math.round(armourySec * 0.5)) : armourySec;
    };
    const executeArrowAttack = (source:THREE.Object3D,target:THREE.Object3D,team:"player"|"ruby",arrowCount=arrowsReady(garrisonOf(source))) => {
      if(battleFinished||activeArrowVolleys||source.userData.owner!==team||target.userData.owner===team||!canFireArrows(garrisonOf(source)))return false;
      if(rangedAttackBlocked(diplomacyState, team, String(target.userData.monumentId)))return false;
      reconcileGarrison(source);
      const available=arrowsReady(garrisonOf(source));
      if (!Number.isInteger(arrowCount) || arrowCount < 1 || arrowCount > available) return false;
      const targetOwner=target.userData.owner as "player"|"ruby";
      const { damage, bridgeMitigated } = volleyDamage(source, target, arrowCount);
      const nowSec = performance.now() * 0.001;
      if (bridgeMitigated) target.userData.strongholdPulseUntil = nowSec + 0.95;
      if(team==="ruby")queenCastAt(target);else queenFigure?.flinch();
      const shooters=marchingScouts.filter(scout=>scout.userData.station===source&&!scout.userData.moving&&scout.userData.faction===team&&scout.userData.troopId==='archer').slice(0,arrowCount);
      if(!shooters.length)return false;
      const from=source.getWorldPosition(new THREE.Vector3()),targetPoint=target.getWorldPosition(new THREE.Vector3());targetPoint.y+=1.2;
      if (!manualView && !viewingRealms()) {
        // Frame both endpoints before release; hold this shot through the impacts.
        targetPanX=(from.x+targetPoint.x)/2;targetPanZ=(from.z+targetPoint.z)/2;
        targetZoom=Math.max(.40,Math.min(1.1,48/(Math.abs(from.x-targetPoint.x)+18),27/(Math.abs(from.z-targetPoint.z)+15)));
      }
      shooters.forEach((scout,index)=>combatFx.push(animateArcherShot(scout,targetPoint,ARROW_DRAW_SECONDS+index*.06)));
      activeArrowVolleys++;
      if (team === "player") setPlayerVolley(true);
      if(team==='player'){
        playerStruckThisTurn=true;
        markTactic("arrow");
        guideEventRef.current("attacked");
      }
      playLobbySfx('troop-move',{playbackRate:1.4,volume:.9});
      const arrowColor=team==='player'?0xffecb0:0xffa067;
      let lost=0;
      combatFx.push(spawnArcherVolley(scene,shooters.map(archerReleasePoint),targetPoint,arrowColor,{
        release:index=>archerReleasePoint(shooters[index]),
        impact:index=>{
          if(battleFinished||target.userData.owner!==targetOwner)return;
          const share=Math.floor(damage*(index+1)/shooters.length)-Math.floor(damage*index/shooters.length);
          const hit=Math.min(share,Number(target.userData.troops)||0);lost+=hit;
          recordCombatLoss(targetOwner,hit);
          target.userData.troops=Math.max(0,Number(target.userData.troops)-hit);
          ((target.userData.roster as string[] | undefined) ?? []).splice(0,hit);
          setTroopCount(target,target.userData.troops);reconcileGarrison(target);
          if(hit)playLobbySfx('troop-loss',{playbackRate:2,volume:.65});
          publishHoldings();refreshRubyCognition();
        },
        complete:()=>{
          activeArrowVolleys=Math.max(0,activeArrowVolleys-1);
          if (team === "player") {
            setPlayerVolley(false);
            if (lost && learns()) volleyTargets.push(asMover(target).id);
          }
          if(battleFinished)return;
          setChatMessages(messages=>[...messages,{from:team==='player'?'you':'ruby',kind:'action',text:`ACTION — ${team==='player'?'You':profile.shortName} fired ${arrowCount} arrow${arrowCount === 1 ? "" : "s"} from ${formatMonumentTitle(source)} at ${formatMonumentTitle(target)}, taking down ${troopLabel(lost)}.`}]);
          publishHoldings();publishNegotiables();refreshRubyCognition();persist();
          if (lost) {
            damaged.add(target);
            popDamage(target,lost);
          }
          if (team === "player") {
            showOrderStatus("resolved", `Volley at ${formatMonumentTitle(target)} complete · ${troopLabel(lost)} lost · ${target.userData.troops} left`);
            handTurnToRuby();
          } else {
            rivalAction = volleyResult = `${profile.shortName}’s archers hit ${formatMonumentTitle(target,false)}. You lost ${troopCount(lost)} but kept the site.`;
            if (lost) losses.push({site: formatMonumentTitle(target,false), result: volleyResult});
            passTurnToPlayer();
          }
        },
      }));
      // Cooldown on source location with floating countdown badge (10s if holding Archery Range, 15s standard; halved if Rapid Fire active)
      const armouryHeld = holdsStronghold(team, "armoury");
      const cooldownSec = reloadSeconds(team, armouryHeld);
      const cooldownMs = cooldownSec * 1000;
      const nowCooldown = Date.now();
      source.userData.arrowsSpent = archerTroops(garrisonOf(source)) - available + arrowCount;
      source.userData.archerCooldownUntil = nowCooldown + cooldownMs;
      setTroopCount(source, source.userData.troops);
      if (armouryHeld) {
        const armoury = selectableBuildings.find(
          (building) =>
            building.userData.owner === team &&
            building.userData.strongholdRole === "armoury",
        );
        if (armoury) armoury.userData.strongholdPulseUntil = nowSec + 1.05;
      }
      const existingIdx = activeCooldowns.findIndex((cd) => cd.building === source);
      if (existingIdx >= 0) {
        const old = activeCooldowns[existingIdx];
        source.remove(old.badge.sprite);
        old.badge.texture.dispose();
        old.badge.sprite.material.dispose();
        activeCooldowns.splice(existingIdx, 1);
      }
      const badge = createArcherCooldownBadge(source, { team, buffed: armouryHeld });
      badge.drawBadge(cooldownSec, cooldownSec);
      badge.lastSec = cooldownSec;
      activeCooldowns.push({
        building: source,
        until: nowCooldown + cooldownMs,
        total: cooldownSec,
        badge,
      });

      return true;
    };
    if (typeof window !== "undefined") {
      (window as any).__debugScene = scene;
      if (import.meta.env.DEV) (window as any).__debugBattleRenderer = renderer;
      if (import.meta.env.DEV) {
        (window as any).__debugSetRubyCastleOwner = (owner: 'player' | 'ruby') => {
          if (owner !== 'player' && owner !== 'ruby') return;
          rubyPalace.userData.owner=owner;
          convertCapturedMonument(rubyPalace,owner);
          publishHoldings();
        };
        (window as any).__debugQueenFigure = queenFigure;
      }
      (window as any).__debugGetHexScreenPos = (q: number, r: number, y = 0.2) => {
        const centre = hexCenter({q,r});
        const point = new THREE.Vector3(centre.x,y,centre.z).project(camera);
        const rect = host.getBoundingClientRect();
        return {x:rect.left+(point.x+1)*rect.width/2,y:rect.top+(1-point.y)*rect.height/2};
      };
      (window as any).__debugSelectBuilding = (targetName: string, preferredOwner?: string) => {
        const tn = (targetName || "").trim().toLowerCase();
        if (!tn) return null;
        const candidates = selectableBuildings.filter(building => !preferredOwner || building.userData.owner === preferredOwner);
        const b = candidates.find(building => building.userData.monumentId?.toLowerCase() === tn)
          ?? candidates.find(building => (
            (building.userData.displayName as string | undefined)?.toLowerCase() === tn ||
            (building.userData.buildingName as string | undefined)?.toLowerCase() === tn ||
            (building.userData.displayName as string | undefined)?.toLowerCase().includes(tn) ||
            (building.userData.buildingName as string | undefined)?.toLowerCase().includes(tn)),
        );
        if (b) {
          applySelection(b);
        }
        return b ? {
          name: b.userData.displayName,
          owner: b.userData.owner,
          troops: b.userData.troops,
          roster: b.userData.roster,
          spawnTroopKind: b.userData.spawnTroopKind,
          troopCap: b.userData.troopCap,
        } : null;
      };
      (window as any).__debugGetBuildings = () => {
        return selectableBuildings.map((b) => ({
          name: b.userData.displayName,
          id: b.userData.monumentId,
          owner: b.userData.owner,
          kind: b.userData.monumentKind,
          ...(wardActive(b) ? {blocksFireAndFreeze:true, wardVisible:b.getObjectByName("landmark-ward")?.visible, role:b.userData.strongholdRole} : {}),
          troops: b.userData.troops,
          roster: b.userData.roster,
          spawnTroopKind: b.userData.spawnTroopKind,
          troopCap: b.userData.troopCap,
        }));
      };
      (window as any).__debugTriggerWings = () => spawnCitadelWings();
      (window as any).__debugGetWings = () =>
        activeWings.map((w) => {
          const worldPos = new THREE.Vector3();
          w.group.getWorldPosition(worldPos);
          return {
            type: w.type,
            owner: w.owner,
            name: w.name,
            icon: w.icon,
            perkTitle: w.perkTitle,
            perkDescription: w.perkDescription,
            pos: {
              x: worldPos.x,
              y: worldPos.y,
              z: worldPos.z,
            },
          };
        });
      (window as any).__debugGetWingScreenPos = (owner: "player" | "ruby", index = 0) => {
        const wings = activeWings.filter((w) => w.owner === owner);
        const wing = wings[index];
        if (!wing) return null;
        const worldPos = new THREE.Vector3();
        wing.group.getWorldPosition(worldPos);
        worldPos.y += 1.5;
        worldPos.project(camera);
        const rect = host.getBoundingClientRect();
        return {
          clientX: Math.round(rect.left + ((worldPos.x + 1) * rect.width) / 2),
          clientY: Math.round(rect.top + ((-worldPos.y + 1) * rect.height) / 2),
          type: wing.type,
          name: wing.name,
          owner: wing.owner,
        };
      };
      (window as any).__debugAddPotion = (name: string) => {
        setPotionSlots(prev => prev.includes(name) ? prev : [...prev, name]);
        setBoughtPotionsList((prev) => (prev.includes(name) ? prev : [...prev, name]));
      };
      (window as any).__debugGetPotions = () => boughtPotionsListRef.current;
      (window as any).__debugExecuteAttack = (sourceName: string, targetName: string) => {
        const source = selectableBuildings.find(
          (b) =>
            b.userData.monumentId === sourceName ||
            b.userData.displayName === sourceName ||
            b.userData.buildingName === sourceName,
        );
        const target = selectableBuildings.find(
          (b) =>
            b.userData.monumentId === targetName ||
            b.userData.displayName === targetName ||
            b.userData.buildingName === targetName,
        );
        if (source && target) {
          return executeArrowAttack(source, target, "player");
        }
        return false;
      };
      (window as any).__debugTriggerQueenPotion = (name?: string) => executeQueenPotionRef.current(name);
      (window as any).__debugApplyPlayerPotion = (name: string, x?: number, y?: number) => applyPlayerPotionRef.current(name, x, y);
      (window as any).__debugGetQueenPotions = () => queenPotionsRef.current;
      (window as any).__debugSetQueenPotions = (list: string[]) => setQueenPotions(list);
    }
    const readyArchers = (team: "player" | "ruby") => {
        rapidFire[team] = true;
        for (const b of selectableBuildings) {
          if (b.userData.owner === team && b.userData.archerCooldownUntil) {
            delete b.userData.arrowsSpent;
            delete b.userData.archerCooldownUntil;
            setTroopCount(b, b.userData.troops);
          }
        }
        for (let i = activeCooldowns.length - 1; i >= 0; i--) {
          const cd = activeCooldowns[i]!;
          if (cd.building.userData.owner === team) {
            cd.building.remove(cd.badge.sprite);
            cd.badge.texture.dispose();
            cd.badge.sprite.material.dispose();
            activeCooldowns.splice(i, 1);
          }
        }
    };
    const potionKind = (name: string): PotionKind => {
      const icon = potionIconKind(name);
      return icon === "potion-rapid" ? "haste" : icon === "potion-fire" ? "fire" : icon === "potion-freeze" ? "freeze" : "heal";
    };
    function pickSite(clientX: number, clientY: number) {
      const rect = host.getBoundingClientRect();
      siteRay(selectionRaycaster,
        new THREE.Vector2(
          ((clientX - rect.left) / rect.width) * 2 - 1,
          -(((clientY - rect.top) / rect.height) * 2 - 1),
        ),
        camera,
      );
      const hit = siteHit(selectionRaycaster);
      if (hit) return hit;
      if (selectionRaycaster.ray.intersectPlane(hoverPlane, hoverPoint)) {
        const building = hexOccupants.get(hexKey(pointHex({x:hoverPoint.x,z:hoverPoint.z})));
        if (building?.visible) return {building, distance:selectionRaycaster.ray.origin.distanceTo(hoverPoint)};
      }
      return null;
    }
    const potionActionBlock = () => {
      if (activeTurnRef.current !== "player") return "Wait for your turn to use a potion.";
      if (!moveModal.hidden) return "Cancel the order before using a potion.";
      if (standingRubyOffer(diplomacyState)) return "Accept or reject the offer first.";
      if (chatInFlight) return `Wait for ${profile.shortName} to reply.`;
    };
    const potionSiteBlock = (site: THREE.Object3D, kind: PotionKind, demo = false) => {
      const hostile = kind === "fire" || kind === "freeze";
      if (site.userData.owner !== (hostile ? "ruby" : "player"))
        return hostile ? "Choose an enemy building." : "Choose a blue building.";
      if (!demo && hostile && rangedAttackBlocked(diplomacyState, "player", asMover(site).id))
        return "A deal protects this site.";
      const troops = Number(site.userData.troops) || 0;
      if (kind === "fire" && !troops) return "There are no defenders here.";
      if (kind === "heal" && troops >= (Number(site.userData.troopCap) || 99)) return "This site is full.";
      if (!demo && kind === "haste" && rapidFire.player && !selectableBuildings.some(b =>
        b.userData.owner === "player" && garrisonOf(b).archerCooldownMs > 0))
        return "Rapid Fire is active and your archers are ready.";
      if (!demo && kind === "freeze" && garrisonOf(site).frozenMs > 0) return "This site is already frozen.";
    };
    const potionRim = new THREE.MeshBasicMaterial({
      transparent: true, opacity: .94, depthWrite: false, depthTest: true, toneMapped: false,
    });
    const potionRings = ["node", "castle"].map(kind => {
      const batch = new THREE.InstancedMesh(footprintGeometry(kind, true, kind === "castle" ? .95 : .87),
        potionRim, selectableBuildings.length);
      batch.name = "Legal potion targets";
      batch.count = 0;
      batch.renderOrder = 32;
      batch.raycast = () => {};
      scene.add(batch);
      return batch;
    });
    const potionRingPose = new THREE.Object3D();
    potionTargeting.current = (name, focus) => {
      for (const batch of potionRings) batch.count = 0;
      if (!name || battleFinished) return;
      const blocked = potionActionBlock();
      if (blocked) {
        if (focus) setPotionResult({line: blocked});
        return;
      }
      const kind = potionKind(name);
      const targets = selectableBuildings.filter(site => site.visible && !potionSiteBlock(site, kind));
      if (!targets.length) {
        if (focus) setPotionResult({line: "No site can use this potion right now."});
        return;
      }
      const hostile = kind === "fire" || kind === "freeze";
      potionRim.color.setHex(kind === "freeze" ? 0x92ebff : hostile ? 0xff9846 : kind === "haste" ? 0xffdf60 : 0x75ffb5);
      const bounds = new THREE.Box3();
      let inView = false;
      for (const site of targets) {
        site.getWorldPosition(potionRingPose.position);
        const castle = site.userData.monumentKind === "castle";
        const batch = potionRings[castle ? 1 : 0];
        potionRingPose.position.y += foundationHeight(site) + .04;
        bounds.expandByPoint(potionRingPose.position);
        potionRingPose.updateMatrix();
        batch.setMatrixAt(batch.count++, potionRingPose.matrix);
        if (focus) {
          potionRingPose.position.project(camera);
          inView ||= Math.abs(potionRingPose.position.x) < .72 && Math.abs(potionRingPose.position.y) < .66;
        }
      }
      for (const batch of potionRings) {
        batch.instanceMatrix.needsUpdate = true;
        batch.computeBoundingSphere();
      }
      if (focus && (!inView || exploringWorld())) {
        frameBattlefield();
        if (camera.right < camera.top) {
          const center = bounds.getCenter(new THREE.Vector3());
          focusWorld(THREE.MathUtils.clamp(center.x, -76, 35), THREE.MathUtils.clamp(center.z, -37, 37), .36);
        }
      }
    };
    const potionDrop = (name: string, x?: number, y?: number, demo?: THREE.Object3D) => {
      const kind = potionKind(name);
      const hostile = kind === "fire" || kind === "freeze";
      const site = demo ?? (x != null && y != null && !exploringWorld() &&
        !document.elementFromPoint(x,y)?.closest(".ruby-potion-station,.field-coach,.ruby-chat-stack,.ruby-correspondence")
        ? pickSite(x,y)?.building : undefined);
      const blocked = demo ? undefined : potionActionBlock();
      if (blocked) return { hint: blocked };
      if (!site) return { hint: hostile ? "Choose an enemy building." : "Choose a blue building." };
      const invalid = potionSiteBlock(site, kind, !!demo);
      if (invalid) return { hint: invalid };
      const n = Number(site.userData.troops) || 0;
      const cap = Number(site.userData.troopCap) || 99;
      const effect = kind === "heal" ? cap - n === 1 ? "Add 1 pikeman." : "Add 2 pikemen."
        : kind === "fire" ? `${Math.max(0,n-2)} left. ${profile.shortName} keeps the site.`
        : kind === "freeze" ? !n ? "Empty now. Blocks moves and shots next turn."
          : `${n} stay to defend but can’t move or fire next turn.`
        : "Reload all blue archers.";
      if (kind === "fire" && !demo) {
        const blocked = bridgeBlockedHexes();
        const reachable = selectableBuildings.some(source => {
          if (!source.visible || source.userData.owner !== "player") return false;
          const march = describeMarch(source, site, blocked);
          return !march.reason && march.route && march.max > 0;
        });
        if (!reachable) return { site, hint: `${formatMonumentTitle(site)} · ${effect} No pikemen can reach it this turn.` };
      }
      return { site, hint: `${formatMonumentTitle(site)} · ${effect} You keep your turn.` };
    };
    const potionImpactPoint = (building: THREE.Object3D, kind: PotionKind) => {
      const point = building.getWorldPosition(new THREE.Vector3());
      const siteKind = building.userData.monumentKind;
      point.y += kind === "freeze" ? siteKind === "castle" ? 1 : .2
        : siteKind === "castle" ? 6.8 : siteKind === "outpost" ? 1.9 : .9;
      return point;
    };
    previewPotion.current = (name,x,y) => potionDrop(name,x,y).hint;
    applyPlayerPotionRef.current = (potionName, clientX, clientY, demo) => {
      if (battleFinished || (!demo && !boughtPotionsListRef.current.includes(potionName))) return false;
      const {site: targetBuilding, hint} = potionDrop(potionName, clientX, clientY, demo);
      if (!targetBuilding) { setPotionResult({line: hint + " You still have the potion."}); return false; }
      const kind = potionKind(potionName);
      const fromPos = playerCastle?.getWorldPosition(new THREE.Vector3()) ?? new THREE.Vector3(0, 0, 15);
      fromPos.y += 2;
      const toPos = potionImpactPoint(targetBuilding, kind);
      potionTipUntil = performance.now() / 1000 + (reducedMotion ? .55 : kind === "fire" ? 2.25 : 1.75);
      combatFx.push(spawnPotionThrow(scene, fromPos, toPos, kind, 0.8, reducedMotion, resolution.quality.weather, targetBuilding.userData.monumentKind === "castle"));
      markTactic("potion");

      const targetName = formatMonumentTitle(targetBuilding, false);
      let effect = "";

      if (kind === "heal") {
        const healTarget = (targetBuilding && targetBuilding.userData.owner === "player") ? targetBuilding : playerCastle;
        if (healTarget) {
          const cur = Number(healTarget.userData.troops) || 0;
          const cap = Number(healTarget.userData.troopCap) || 99;
          const next = cur + healingRecruits(cur, cap);
          healTarget.userData.troops = next;
          const ros = (healTarget.userData.roster as string[]) ?? [];
          for (let i = cur; i < next; i++) ros.push("pikeman");
          healTarget.userData.roster = ros;
          setTroopCount(healTarget, next);
          reconcileGarrison(healTarget);
          effect = `${targetName} gained ${next - cur} ${next - cur === 1 ? "pikeman" : "pikemen"}.`;
        }
      } else if (kind === "haste") {
        readyArchers("player");
        effect = "Your archers are ready. They reload faster for the rest of this battle.";
      } else if (kind === "fire") {
        const fireTarget = (targetBuilding && targetBuilding.userData.owner === "ruby") ? targetBuilding : (rubyPalace ?? targetBuilding);
        if (fireTarget) {
          const cur = Number(fireTarget.userData.troops) || 0;
          const next = Math.max(0, cur - 2);
          recordCombatLoss(fireTarget.userData.owner,cur-next);
          if (!demo && cur > next && learns()) fireTargets.push(asMover(fireTarget).id);
          if (cur > next) { damaged.add(fireTarget); popDamage(fireTarget,cur-next); }
          fireTarget.userData.roster?.splice(next);
          fireTarget.userData.troops = next;
          setTroopCount(fireTarget, next);
          reconcileGarrison(fireTarget);
          effect = `${targetName} lost ${cur - next} ${cur - next === 1 ? "defender" : "defenders"}.`;
        }
      } else if (kind === "freeze") {
        const freezeTarget = (targetBuilding && targetBuilding.userData.owner === "ruby") ? targetBuilding : (rubyPalace ?? targetBuilding);
        if (freezeTarget) {
          freezeBuilding(freezeTarget);
          effect = `${targetName} can’t move or fire next turn.`;
        }
      }

      // Rebuild the active controls and route markers from the new garrison.
      if (selectedBuilding && !demo) applySelection(selectedBuilding);
      playLobbySfx("conjured", { volume: 0.65 });
      if (demo) {
        showBriefToast(effect, 0);
        return true;
      }
      let follow = "";
      if (kind === "fire" && !attacksBlockedByTruce(diplomacyState)) {
        const {best} = attackOptions(targetBuilding, bridgeBlockedHexes(), true);
        if (best && forecastMarch(targetBuilding, best.count, targetBuilding.userData.troops).captured)
          follow = ` Capture with ${troopCount(best.count)} from ${formatMonumentTitle(best.source, false)}.`;
      }
      setPotionResult({line: effect + follow});
      const remaining = [...boughtPotionsListRef.current];
      remaining.splice(remaining.indexOf(potionName), 1);
      if (liveStarted && !guidedRef.current) logPlaytestCommand("potion_used", { potion: potionName });
      const restoredIndex = restoredPotions.indexOf(potionName);
      if (restoredIndex >= 0) {
        restoredPotions.splice(restoredIndex, 1);
        reusedPotions++;
      }
      spentPotionsRef.current.push({name: potionName, turn: diplomacyState.turn});
      boughtPotionsListRef.current = remaining;
      setBoughtPotionsList(remaining);
      // Replan from the changed board without advancing the turn or repeating diplomacy.
      if (playerTurnNumber > 0) publishRubyIntent(false, true);

      const potionLabel = POTION_METADATA_MAP[potionName]?.name ?? potionName;
      setChatMessages((messages) => [
        ...messages,
        {
          from: "you",
          text: `You used ${potionLabel}. ${effect}`,
          kind: "action",
        },
      ]);

      return true;
    };

    executeQueenPotionRef.current = (potionName?: string, reserve = 0, refill?: string) => {
      if (battleFinished) return;
      const currentQueenPotions = queenPotionsRef.current;
      if (!currentQueenPotions.length) return;

      const stock = potionName && currentQueenPotions.includes(potionName) ? [potionName] : currentQueenPotions;
      const blocked = bridgeBlockedHexes();
      const plan = planRivalPotion({
        playerTurnsLeft: turnsLeftRef.current,
        monuments: battleSites().filter((_,i) => selectableBuildings[i].visible),
        strongholdRoles: battleRoles(),
        blockedHexes: blocked, nextTurnBlockedHexes: blocked,
        protectedFromRuby: activeProtectedMonuments(diplomacyState),
        liveContext: { nextTarget: nextRivalTarget, rubyArmory: hasWing("ruby","armory"), playerArmory: hasWing("player","armory") },
      }, stock.map(potionKind), marchEvents, preference, attacksBlockedByTruce(diplomacyState), rapidFire.ruby, opponent);
      if (!plan || plan.value < reserve) return;
      const chosenPotion = stock[plan.index]!;
      const kind = potionKind(chosenPotion);
      const targetBuilding = selectableBuildings.find(b => (b.userData.monumentId ?? b.userData.buildingName) === plan.target.name);
      if (!targetBuilding || (wardActive(targetBuilding) && (kind === "fire" || kind === "freeze"))) return;
      const remaining = [...queenPotionsRef.current];
      remaining.splice(remaining.indexOf(chosenPotion), 1);
      spentQueenPotionsRef.current.push({name: chosenPotion, turn: diplomacyState.turn});
      queenPotionsRef.current = remaining;
      setQueenPotions(remaining);

      const fromPos = rubyPalace ? rubyPalace.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 0, -15);
      fromPos.y += 2.2;
      const toPos = potionImpactPoint(targetBuilding, kind);

      combatFx.push(spawnPotionThrow(scene, fromPos, toPos, kind, 0.9, reducedMotion, resolution.quality.weather, targetBuilding.userData.monumentKind === "castle"));
      queenCastAt(targetBuilding);

      const potionLabel = POTION_METADATA_MAP[chosenPotion]?.name ?? chosenPotion;
      const targetName = formatMonumentTitle(targetBuilding, false);
      let effect = "", potionSummary = "";

      if (kind === "heal" && targetBuilding && targetBuilding.userData.owner === "ruby") {
        const cur = Number(targetBuilding.userData.troops) || 0;
        const cap = Number(targetBuilding.userData.troopCap) || 99;
        const next = cur + healingRecruits(cur, cap);
        targetBuilding.userData.troops = next;
        const ros = (targetBuilding.userData.roster as string[]) ?? [];
        for (let i = cur; i < next; i++) ros.push("pikeman");
        targetBuilding.userData.roster = ros;
        setTroopCount(targetBuilding, next);
        reconcileGarrison(targetBuilding);
        potionSummary = `${profile.shortName} used Healing to add ${troopCount(next - cur)} at ${targetName}.`;
        effect = `${targetName} gained ${next - cur} ${next - cur === 1 ? "pikeman" : "pikemen"}.`;
      } else if (kind === "fire" && targetBuilding) {
        const cur = Number(targetBuilding.userData.troops) || 0;
        const next = Math.max(0, cur - 2);
        recordCombatLoss(targetBuilding.userData.owner,cur-next);
        if (cur > next) { damaged.add(targetBuilding); popDamage(targetBuilding,cur-next); }
        targetBuilding.userData.roster?.splice(next);
        targetBuilding.userData.troops = next;
        setTroopCount(targetBuilding, next);
        reconcileGarrison(targetBuilding);
        potionSummary = `${profile.shortName} used Fire to kill ${troopCount(cur - next)} at ${targetName}.`;
        effect = `${targetName} lost ${cur - next} ${cur - next === 1 ? "defender" : "defenders"}.`;
      } else if (kind === "freeze" && targetBuilding) {
        freezeBuilding(targetBuilding);
        effect = `Troops at ${targetName} can’t move or fire for one turn.`;
      } else if (kind === "haste") {
        readyArchers("ruby");
        effect = "Enemy archers can fire now and reload faster for the rest of this battle.";
      }

      rivalCasts.push({kind, site:targetName, reason:plan.reason});
      const line = refill === chosenPotion
        ? `${profile.shortName} used ${potionLabel} again after a Shrine refill. ${effect}`
        : refill ? `The Shrine restored ${POTION_METADATA_MAP[refill]?.name ?? refill}. ${profile.shortName} used ${potionLabel}. ${effect}`
        : `${profile.shortName} used ${potionLabel}. ${effect}`;
      rivalPotion = kind === "freeze" ? `${profile.shortName} froze ${targetName} for one turn.`
        : kind === "haste" ? `${profile.shortName} sped up archer reloads.`
        : potionSummary || line;
      if (kind === "fire") losses.push({site: targetName, result: rivalPotion});
      setChatMessages((messages) => [
        ...messages,
        {
          from: "ruby",
          text: line,
          kind: "action",
        },
      ]);
    };
    const moveTroops = (
      destination: THREE.Object3D,
      amount: number,
      source: THREE.Object3D | null = selectedBuilding,
      troopId?: string,
      decisionReason?: string,
    ) => {
      if (battleFinished || activeArrowVolleys || !source || amount < 1) return;
      if((troopId && troopId!=="pikeman")||marchingTroops(garrisonOf(source))<1){showBriefToast("Only pikemen can move. Archers fire from their current position.",0);return;}
      troopId="pikeman";
      amount=Math.min(amount,marchingTroops(garrisonOf(source)));
      const blocked = bridgeBlockedHexes();
      const from = asMover(source);
      const to = asMover(destination);
      const route = orderRoute(from, to, blocked);
      if (!route) {
        const open = orderRoute(from, to);
        showBriefToast(
          open
            ? "That bridge is closed. Find another crossing or take the bridge head."
            : "Too far to march. Choose nearby ground connected by land or a bridge.",
          2200,
        );
        return;
      }
      if (garrisonOf(source).frozenMs > 0) {
        showBriefToast("This site is frozen for this turn.", 2200);
        return;
      }
      const team = source.userData.owner as "player" | "ruby",
        sourceKind = source.userData.monumentKind as string,
        destinationTroops = destination.userData.troops as number,
        reinforcement = destination.userData.owner === team;

      if (team === "player" && Array.isArray((diplomacyState as any).rumors)) {
        const destinationName = String(
          destination.userData.monumentId ?? destination.userData.buildingName ?? "",
        );
        const destinationLabel = String(destination.userData.displayName ?? "");
        const sameTarget = (rumorTarget: string) => {
          const needle = rumorTarget.trim().toLowerCase();
          if (!needle) return false;
          const id = destinationName.trim().toLowerCase();
          if (id && id === needle) return true;
          const display = destinationLabel.trim().toLowerCase();
          return Boolean(display && display === needle);
        };
        diplomacyState = {
          ...(diplomacyState as any),
          rumors: (diplomacyState as any).rumors.map((rumor: any) => {
            if (!rumor || rumor.by !== "player" || rumor.status !== "open") return rumor;
            if (Number(rumor.endsAfterTurn) < Number((diplomacyState as any).turn || 0)) return rumor;
            if (rumor.kind === "attack" && !reinforcement && sameTarget(String(rumor.target ?? ""))) {
              return { ...rumor, status: "true" };
            }
            if (rumor.kind === "defend" && reinforcement && sameTarget(String(rumor.target ?? ""))) {
              return { ...rumor, status: "true" };
            }
            return rumor;
          }),
        };
        publishDiplomacy();
        persist();
      }
      if (
        team === "player" &&
        guidedRef.current &&
        !lessonMoveAllowedRef.current(source, destination)
      )
        return;
      if (team === "player" && !canPlayerMove(
        { ...asMover(source), ...garrisonOf(source) },
        { ...asMover(destination), ...garrisonOf(destination) },
      )) return;
      if (team === "ruby" && !reinforcement && !rivalCanLaunch(sourceKind, destination.userData.monumentKind, destination.userData.originOwner)) return;
      // At each outpost and castle you can only have troops of one kind:
      if (reinforcement && destinationTroops > 0) {
        const destRoster = (destination.userData.roster as string[]) ?? [];
        const destKind = destRoster[0] ?? (destination.userData.spawnTroopKind || "pikeman");
        const sendingKind = troopId ?? (source.userData.roster as string[])?.[0] ?? (source.userData.spawnTroopKind || "pikeman");
        if (destKind !== sendingKind) return;
      }
      reconcileGarrison(source);
      const capacity = routeCapacity(destination, amount, destinationTroops, reinforcement, team);
      const stationed = marchingScouts.filter(
        (scout) =>
          scout.userData.station === source &&
          !scout.userData.moving &&
          scout.userData.faction === team,
      );
      const marchType = "pikeman";
      const available = stationed
        .filter(
          (scout) =>
            !marchType || (scout.userData.troopId ?? "pikeman") === marchType,
        )
        .slice(0, Math.max(0, capacity));
      if (!available.length) return;
      // Ruby rears up and hurls her arcane surge at the monument she marches on;
      // she recoils when the player strikes at her realm.
      if (team === "ruby") queenCastAt(destination);
      else if (!reinforcement && destination.userData.owner === "ruby") queenFigure?.flinch();
      if (team === "player") {
        if (!reinforcement) guideEventRef.current("attacked");
        else guideEventRef.current("reinforced");
      }
      if (team === "player") {
        const target = String(
          destination.userData.monumentId ?? destination.userData.buildingName,
        );
        const kind = destination.userData.monumentKind as MarchEvent["targetKind"];
        if (kind === "home" || kind === "outpost" || kind === "castle") {
          const previous = marchEvents.at(-1);
          const couldFollow = () => {
            if (previous?.targetKind !== "outpost") return true;
            const post = selectableBuildings.find(b => (b.userData.monumentId ?? b.userData.buildingName) === previous.target);
            if (!post || post.userData.owner !== "player" || attacksBlockedByTruce(diplomacyState)) return false;
            const guards = garrisonOf(post);
            if (guards.frozenMs || !marchingTroops(guards)) return false;
            const origin = mapPosition(post);
            return selectableBuildings.some(b => b.userData.owner === "ruby" && marchRoute(origin, mapPosition(b), undefined, blocked));
          };
          const march: MarchEvent = {
            ...(!couldFollow() ? {previousBlocked:true} : {}),
            seq: ++marchSequence,
            ...(prediction?.launch && prediction.attack && !attacksBlockedByTruce(diplomacyState) &&
              !activeProtectedMonuments(diplomacyState).includes(plannedAttack()) && reliefSource(prediction.target) ? {warned: plannedAttack()} : {}),
            ...(lostSite && currentForecast?.targets.some(site => site.name === lostSite) &&
              !attacksBlockedByTruce(diplomacyState) ? { contested: lostSite } : {}),
            source: String(source.userData.monumentId ?? source.userData.buildingName),
            kind: reinforcement ? "reinforce" : "attack",
            target,
            targetKind: kind,
            commitment:
              available.length / Math.max(1, marchingTroops(garrisonOf(source))),
            resistance:
              destinationTroops /
              Math.max(1, destinationTroops + available.length),
          };
          lostSite = undefined;
          if (openClaim && march.kind === "attack") {
            observedForecast = {
              expected: openClaim.expected,
              actual: target,
              matched: openClaim.expected === target,
            };
          }
          if (liveStarted && !guidedRef.current && march.kind === "attack") logPlaytestCommand("prediction_check", { matched: openClaim ? openClaim.expected === target : null });
          // Scored before the march is folded in, so the claim is answered by
          // the attack it was actually made against rather than by the model it
          // feeds.
          forecastRecord = resolveForecast(forecastRecord, openClaim, march);
          if (reinforcement && warning && !coverFor(warning,diplomacyState)) {
            const response=fieldReaction(warning,march.source!,target,garrisonOf(source).troops,destinationTroops,available.length);
            if (response) march.fieldResponse=response;
          }
          marchEvents = readMarchEvents([...marchEvents, march]);
          if (learns()) {
            learning.observe(march, currentForecast?.targets);
            const settled=settleVow(sealed,rubyCognition,march.kind,formatMonumentTitle(destination,false),profile);
            if (settled) {
              rubyCognition=settled.mood;
              publishRubyMind({flash:true});
              sealed=settled.letters;
              setLetters(sealed);
              publishHerRead();
              setChatMessages(rows=>[...rows,{from:"ruby",kind:"event",text:settled.outcome}]);
            } else respondToMarch(march,destination);
          }
          counterResponse = undefined;
        }
      }
      playLobbySfx("troop-move", { volume: 0.82 });
      if (team === "player" && !reinforcement) playerStruckThisTurn = true;
      if (team === "player") {
        markTactic(reinforcement ? "march" : "march");
        if (spotlightPractice && guidedRef.current) {
          pendingPracticeMarch = destination;
          setPracticeMarching(true);
        } else onGuidedMarchRef.current();
        logPlaytestCommand("move_troops", {
          amount: available.length,
          reinforce: reinforcement,
          from: String(source.userData.displayName ?? source.userData.monumentId ?? ""),
          to: String(
            destination.userData.displayName ??
              destination.userData.monumentId ??
              "",
          ),
        });
      }
      const sourceRoster = [...((source.userData.roster as string[]) ?? [])];
      const marchingIds = available.map((scout) => {
        const id = (scout.userData.troopId as string | undefined) ?? "pikeman";
        const at = sourceRoster.indexOf(id);
        if (at >= 0) sourceRoster.splice(at, 1);
        else sourceRoster.shift();
        return id;
      });
      const defenderRoster = ((destination.userData.roster as string[]) ?? []).slice(
        0,
        destinationTroops,
      );
      while (defenderRoster.length < destinationTroops)
        defenderRoster.push("pikeman");
      // A live attack is fought troop by troop: an archer beats a pikeman, a
      // lancer beats an archer, and two of the same troop remove each other.
      // A march that does not take the ground does not come home, so a lost
      // fight still moves the number. Practice teaches the plain trade.
      // An armed Rage is spent on the player's next attack. It lends half
      // again as many troops, copies of the ones marching, with no bodies on
      // the road. They strike first and hold no ground.
      const typedFight = !reinforcement && !guidedRef.current;
      const bridgeDefenseBonus =
        typedFight && destination.userData.strongholdRole === "bridge_head" ? 1 : 0;
      if (bridgeDefenseBonus > 0) {
        const nowSec = performance.now() * 0.001;
        destination.userData.strongholdPulseUntil = nowSec + 0.95;
      }
      const { vanguard, rageStrikes } = marchBonuses(
        marchingIds, typedFight && hasWing(team, "armory"),
        typedFight && team === "player" && conquestUpgrades.rageArmed,
      );
      if (rageStrikes) {
        const spent = applyRageToAttackers(conquestUpgrades, marchingIds.length);
        conquestUpgrades = spent.state;
        potionPainters.forEach((paint) => paint());
      }
      const march = typedFight
        ? resolveMarch(marchingIds, defenderRoster, vanguard, {
            defenderBonus: bridgeDefenseBonus,
          })
        : undefined;
      // The plain trade: one arriving troop removes one defender and dies
      // doing it. A smaller force cuts the garrison and cannot take it.
      const clash = resolveClash(available.length, destinationTroops, reinforcement);
      // Scouts still remove defenders. They do not take the monument unless a
      // pikeman, or any other troop, marched with them.
      const scoutsDenied =
        !march && !reinforcement && clash.captured && scoutsAlone(marchingIds);
      const taken = march ? march.captured : clash.captured && !scoutsDenied;
      const attackerFalls = march
        ? march.attackerFalls
        : scoutsDenied
          ? available.length
          : clash.attackerFalls;
      const finalTroops = march
        ? march.finalTroops
        : scoutsDenied
          ? 0
          : clash.finalTroops;
      if (attackerFalls > 0) playLobbySfx("troop-loss", { playbackRate: 2 });
      const defendersLost = reinforcement
        ? 0
        : Math.max(0, destinationTroops - (taken ? 0 : finalTroops));
      destination.userData.clashReport = reinforcement ? "" :
        battleReport(formatMonumentTitle(destination, false), profile.shortName, team === "player", taken, finalTroops, attackerFalls, defendersLost, bridgeDefenseBonus > 0 && !destinationTroops);
      if (taken && !reinforcement && destination.userData.monumentKind==="castle")
        destination.userData.clashReport += " Three points changed hands. Recapture reverses it.";
      if (typedFight && !taken) {
        const note = defenseNote(!!bridgeDefenseBonus && destinationTroops > 0 && !finalTroops, defenderRoster.includes("archer"));
        if (note) destination.userData.clashReport += " " + note;
      }
      if (team === "player" && !guidedRef.current) {
        lastPlayerMarch = reinforcement
          ? `${formatMonumentTitle(destination,false)} had ${destinationTroops}. You added ${available.length}, bringing it to ${finalTroops}. Your score stays the same.`
          : `You sent ${available.length} against ${destinationTroops}. ${destination.userData.clashReport}`;
        if (!reinforcement && attackerFalls) losses.push({site: formatMonumentTitle(destination,false), result:lastPlayerMarch});
      }
      // War beats wait for arrival — click should not look like a spreadsheet.
      const pendingPops: { amount: number; kind: "loss" | "gain" }[] = [];
      if (defendersLost > 0) pendingPops.push({ amount: defendersLost, kind: "loss" });
      else if (attackerFalls > 0 && !reinforcement)
        pendingPops.push({ amount: attackerFalls, kind: "loss" });
      if (reinforcement && available.length > 0)
        pendingPops.push({ amount: available.length, kind: "gain" });
      if (team === "player") {
        matchStats.troopsMarched += available.length;
        if (!reinforcement) {
          matchStats.troopsLost += attackerFalls;
          matchStats.troopsKilled += Math.max(
            0,
            destinationTroops - (taken ? 0 : finalTroops),
          );
        }
      } else if (!reinforcement) {
        // A Ruby attack trades attackers for defending troops it removes.
        matchStats.troopsLost += Math.max(
          0,
          destinationTroops - (taken ? 0 : finalTroops),
        );
        matchStats.troopsKilled += attackerFalls;
      }
      destination.userData.troops = finalTroops;
      // Whoever is left keeps their own troop type: the attackers that won
      // when the ground is taken, the defenders that held when it is not.
      destination.userData.roster = reinforcement
        ? [...defenderRoster, ...marchingIds]
        : march
          ? march.roster.slice(0, finalTroops)
          : taken
            ? marchingIds.slice(attackerFalls, attackerFalls + finalTroops)
            : defenderRoster.slice(0, finalTroops);
      source.userData.roster = sourceRoster;
      // Attacks leave quiet pressure counts on the target. No map marks.
      if (!reinforcement) {
        const pressure = recordBuildingAttack(
          {
            attackCount: Number(destination.userData.attackCount) || 0,
            heldCount: Number(destination.userData.heldCount) || 0,
          },
          taken,
        );
        destination.userData.attackCount = pressure.attackCount;
        destination.userData.heldCount = pressure.heldCount;
      }
      // Morph + rubble wait until the wave hits — owner flips now so rules stay honest.
      if (team === "ruby") {
        rivalAction = reinforcement ? `${profile.shortName} sent ${troopCount(available.length)} to ${formatMonumentTitle(destination,false)}.` : destination.userData.clashReport;
        if (!reinforcement && defendersLost > 0)
          losses.push({site: formatMonumentTitle(destination, false), result: rivalAction});
      }
      if (taken) {
        if (team === "player") playerCapture = formatMonumentTitle(destination, false);
        else {
          rivalCapture = formatMonumentTitle(destination, false);
          captureForce = ` with ${troopCount(available.length)} from ${formatMonumentTitle(source,false)}`;
          if (vanguard.length && (destinationTroops || bridgeDefenseBonus)) captureForce += ". The Forge added one hit";
          lostSite = String(destination.userData.monumentId ?? destination.userData.buildingName);
        }
        destination.userData.owner = team;
        if (suddenDeathActive) setDecisiveSite(formatMonumentTitle(destination));
      }
      if (taken && team === "player") awardGems(BATTLE_GEMS.capture, destination, 5);
      const aftermath = resolveCaptureAftermath({
        captured: taken,
        team,
        ownersAfterFlip: selectableBuildings.map(
          (building) => building.userData.owner as "player" | "ruby",
        ),
      });
      if (aftermath && aftermath.monumentsCapturedDelta > 0) {
        matchStats.monumentsCaptured += aftermath.monumentsCapturedDelta;
        recordPeakTerritory();
      }
      if (!reinforcement && (taken || destinationTroops > finalTroops)) {
        damaged.add(destination);
        if (taken) training.delete(destination);
      }
      destination.userData.pendingWarFx = buildPendingWarFx({
        pops: pendingPops,
        finalTroops,
        capture: aftermath?.captureFx,
        finish: aftermath?.finish,
      });
      const impactOnArrive =
        !reinforcement &&
        !taken &&
        attackerFalls + (destinationTroops - finalTroops) > 0;
      const impactIntensity =
        destination.userData.monumentKind === "castle" ? 1.35 : 0.9;
      publishBattleStats();
      // Captured badges change color with the model and score at impact.
      if (!taken || !aftermath?.captureFx) setTroopCount(destination, finalTroops);
      source.userData.troops -= available.length;
      setTroopCount(source, source.userData.troops as number);
      publishHoldings(taken ? formatMonumentTitle(destination) : undefined,
        taken && team === "ruby" && !suddenDeathActive && !!aftermath?.captureFx);
      if (matchTrajectory) {
        const typed =
          team === "player" && pendingTypedOrder
            ? pendingTypedOrder
            : undefined;
        if (team === "player") pendingTypedOrder = undefined;
        matchTrajectory = appendMatchOrder(matchTrajectory, {
          atMs: Math.max(0, Date.now() - matchTrajectoryOpenedAt),
          actor: team,
          typed,
          from: String(
            source.userData.monumentId ?? source.userData.buildingName ?? "",
          ),
          to: String(
            destination.userData.monumentId ??
              destination.userData.buildingName ??
              "",
          ),
          amount: available.length,
          troops: marchingIds,
          reinforce: reinforcement,
          captured: taken,
          defendersBefore: destinationTroops,
          forge: typedFight && hasWing(team, "armory"),
          rage: rageStrikes > 0,
          bridge: bridgeDefenseBonus > 0,
          decisionReason,
          potion: team === "ruby" ? rivalPotion : undefined,
          board: snapshotMatchBoard(),
        });
      }
      if (selectedBuilding === source)
        updateMoveButton(source.userData.troops as number);
      const footprint = new THREE.Box3().setFromObject(destination),
        size = footprint.getSize(new THREE.Vector3()),
        radius = Math.max(size.x, size.z) * 0.62 + 1.15,
        total = destinationTroops + available.length,
        now = performance.now() * 0.001,
        destinationPoint = new THREE.Vector3();
      destination.getWorldPosition(destinationPoint);
      const fromWorld = new THREE.Vector3();
      source.getWorldPosition(fromWorld);
      if (
        !reinforcement &&
        marchingIds.some((id) => id === "pikeman")
      ) {
        const clashAt = destinationPoint.clone();
        clashAt.y += 0.2;
        combatFx.push(
          spawnPikemanClash(
            scene,
            clashAt,
            team === "player" ? 0x4d80b8 : 0xb83f50,
          ),
        );
      }
      if (
        !reinforcement &&
        marchingIds.some((id) => id === "archer")
      ) {
        const archerOrigins = available
          .filter((scout) => (scout.userData.troopId ?? "") === "archer")
          .slice(0, 6)
          .map((scout) => {
            const origin = new THREE.Vector3();
            scout.getWorldPosition(origin);
            origin.y += 1.4;
            return origin;
          });
        const volleyFrom =
          archerOrigins.length > 0
            ? archerOrigins
            : [fromWorld.clone().add(new THREE.Vector3(0, 1.6, 0))];
        const impact = destinationPoint.clone();
        impact.y += 1.2;
        combatFx.push(
          spawnArcherVolley(
            scene,
            volleyFrom,
            impact,
            team === "player" ? 0xf0e6c8 : 0xffb0a6,
          ),
        );
      }
      if (
        !reinforcement &&
        marchingIds.some((id) => id === "lancer")
      ) {
        const lancerOrigins = available
          .filter((scout) => (scout.userData.troopId ?? "") === "lancer")
          .slice(0, 6)
          .map((scout) => {
            const origin = new THREE.Vector3();
            scout.getWorldPosition(origin);
            origin.y += 1.25;
            return origin;
          });
        const chargeFrom =
          lancerOrigins.length > 0
            ? lancerOrigins
            : [fromWorld.clone().add(new THREE.Vector3(0, 1.4, 0))];
        const chargeTo = destinationPoint.clone();
        chargeTo.y += 1.1;
        combatFx.push(
          spawnLancerCharge(
            scene,
            chargeFrom,
            chargeTo,
            team === "player" ? 0xc9a0ff : 0xff8a9a,
          ),
        );
      }
      if (
        !reinforcement &&
        marchingIds.some((id) => id === "scout")
      ) {
        const scoutOrigins = available
          .filter((scout) => (scout.userData.troopId ?? "") === "scout")
          .slice(0, 6)
          .map((scout) => {
            const origin = new THREE.Vector3();
            scout.getWorldPosition(origin);
            origin.y += 1.1;
            return origin;
          });
        const dashFrom =
          scoutOrigins.length > 0
            ? scoutOrigins
            : [fromWorld.clone().add(new THREE.Vector3(0, 1.2, 0))];
        const dashTo = destinationPoint.clone();
        dashTo.y += 1.0;
        combatFx.push(
          spawnScoutDash(
            scene,
            dashFrom,
            dashTo,
            team === "player" ? 0x7ec8e3 : 0xff9aaa,
          ),
        );
      }
      if (rageStrikes) {
        // The bottle reaches the garrison ahead of the troops.
        const rageFrom = fromWorld.clone();
        rageFrom.y += 2.2;
        const rageTo = destinationPoint.clone();
        rageTo.y += 1.2;
        combatFx.push(spawnPotionThrow(scene, rageFrom, rageTo, "rage", .7, reducedMotion, resolution.quality.weather));
        showBriefToast(
          `Rage · ${rageStrikes} extra hit${rageStrikes === 1 ? "" : "s"}`,
          0,
        );
      }
      const waveRibbon = spawnMarchRibbon(
        world,
        fromWorld,
        destinationPoint,
        team,
        !reinforcement,
        route.points.map(p=>world.worldToLocal(new THREE.Vector3(p.x,marchHeight(p),p.z))),
      );
      // Seat each defender the clash names on a figurine at the destination,
      // matching troop type where one is free, so the bouts are played by the
      // bodies that fight them.
      const boutByAttacker = new Map<
        number,
        NonNullable<(typeof troopMoves)[number]["duels"]>[number]
      >();
      if (march) {
        const free = marchingScouts.filter(
          (scout) =>
            scout.userData.station === destination &&
            !scout.userData.moving &&
            !scout.userData.inFight &&
            !scout.userData.doomed &&
            scout.userData.faction !== team,
        );
        const seated = new Map<number, THREE.Group>();
        const seat = (defenderIndex: number) => {
          const known = seated.get(defenderIndex);
          if (known) return known;
          const wanted = defenderRoster[defenderIndex];
          const at = free.findIndex(
            (scout) => (scout.userData.troopId ?? "pikeman") === wanted,
          );
          const [scout] = free.splice(Math.max(0, at), 1);
          if (scout) seated.set(defenderIndex, scout);
          return scout;
        };
        const slain = new Set(march.slainDefenders);
        for (const defenderIndex of slain) {
          const scout = seat(defenderIndex);
          if (scout) scout.userData.doomed = true;
        }
        for (const duel of march.duels) {
          const defender = seat(duel.defenderIndex);
          if (!defender) continue;
          defender.userData.boutsLeft =
            (Number(defender.userData.boutsLeft) || 0) + 1;
          boutByAttacker.set(duel.attackerIndex, {
            defender,
            attackerDies: duel.attackerDies,
            // True on every bout against a defender that ends up dead. The
            // fight decides which arrival lands the killing blow.
            defenderDies: slain.has(duel.defenderIndex),
            slashSide: Math.random() < 0.5 ? 1 : -1,
          });
        }
      }
      available.forEach((scout, index) => {
        const bout = boutByAttacker.get(index);
        const start = scout.position.clone(),
          angle = (index / total) * Math.PI * 2 - Math.PI / 2,
          end = scout.parent!.worldToLocal(destinationPoint.clone()),
          variation = Math.abs(Math.sin((index + 1) * 12.9898));
        end.x += Math.cos(angle) * radius;
        end.z += Math.sin(angle) * radius * 0.78;
        keepGarrisonOnBank(end,destination,scout.parent!);
        scout.userData.moving = true;
        const marchScale = filmMontageRef.current ? 0.36 : guidedRef.current ? 1 : team === "ruby" && learns() ? 1.12 : 0.72;
        const baseDuration = (reinforcement ? 1.35 : 1.62) + variation * 0.42;
        troopMoves.push({
          scout,
          start,
          end,
          route: [
            start,
            scout.parent!.worldToLocal(source.getWorldPosition(new THREE.Vector3())),
            ...route.points.slice(1,-1).map(point=>scout.parent!.worldToLocal(new THREE.Vector3(point.x,marchHeight(point),point.z))),
            scout.parent!.worldToLocal(destinationPoint.clone()),
            end,
          ],
          started: now + (Math.min(index * .105, .56) + variation * .1) * marchScale,
          duration:
            (team === "player"
              ? baseDuration * matchLoadout.marchSpeedMul
              : baseDuration) *
            troopMarchScale(scout.userData.troopId as string | undefined) *
            marchScale,
          destination,
          team,
          outcome: reinforcement
            ? "reinforcement"
            : bout
              ? "fight"
              : (march ? march.fallen[index] : index < attackerFalls)
                ? "attackerFalls"
                : "attackerArrives",
          ...(bout ? { duels: [bout] } : {}),
          // First scout into the wall carries the rubble cue.
          ...(impactOnArrive && index === 0
            ? { impactOnArrive: true, impactIntensity }
            : {}),
          ...(index === 0
            ? { ribbon: waveRibbon, leadWave: true }
            : {}),
        });
      });
      return available.length;
    };
    // A sealed territorial exchange, applied to the board.
    //
    // The whole path for this already existed on the server — the parser reads
    // "I offer H3 in exchange for S2", `validateDeal` refuses ground the player
    // does not hold, and `negotiateDiplomacy` seals it and returns the
    // transfers — and nothing here ever read the field. The deal was struck, the
    // record said "Territorial exchange sealed", and the map never heard.
    //
    // Ownership moves through the same conversion the capture path uses, so a
    // ceded monument is restyled to its new owner exactly as a stormed one is.
    // Troops stay where they are: this is a change of banner, not a battle.
    const applyTerritoryTransfers = (
      transfers: { monument: string; to: "player" | "ruby" }[],
    ) => {
      let moved = 0;
      for (const transfer of transfers) {
        const building = selectableBuildings.find(
          (candidate) =>
            (candidate.userData.monumentId ?? candidate.userData.buildingName) ===
            transfer.monument,
        );
        if (
          !building ||
          !shouldApplyTerritoryTransfer(
            building.userData.owner as "player" | "ruby",
            transfer.to,
          )
        )
          continue;
        building.userData.owner = transfer.to;
        convertCapturedMonument(building, transfer.to);
        moved += 1;
        if (transfer.to === "player") awardGems(BATTLE_GEMS.capture, building, 5);
        if (transfer.to === "player") {
          matchStats.monumentsCaptured += 1;
          recordPeakTerritory();
        }
      }
      if (!moved) return;
      playLobbySfx("monument-place");
      publishHoldings();
      publishNegotiables();
      syncTruceStatus();
      // Ceding the last of a side's ground ends the match the same way taking it
      // by force does, or a player could sign the battle away and play on.
      const finish = conquestFinishFromOwners(
        selectableBuildings.map(
          (building) => building.userData.owner as "player" | "ruby",
        ),
      );
      if (finish) finishBattle(finish);
    };
    // Reports what happened rather than returning into silence: a standing
    // tribute asks this every turn, and an installment that quietly fails to
    // move is the one outcome the terms have no answer for.
    // Troops marching between monuments under a deal rather than an attack.
    //
    // `toward` is who receives them, because collateral goes out to her when a
    // truce is sealed and comes back when it runs its course, and a return is
    // the same march with the banners the other way round. Written as one
    // function so the two directions cannot drift apart.
    const marchUnderTerms = (
      from: string,
      to: string,
      amount: number,
      toward: "ruby" | "player" = "ruby",
    ): { paid: boolean; sourceHeld: boolean } => {
      const fromOwner = toward === "ruby" ? "player" : "ruby";
      const banner = toward === "ruby" ? 0xb83f50 : 0x4d80b8;
      const source = selectableBuildings.find(
          (building) =>
            (building.userData.monumentId ?? building.userData.buildingName) ===
            from,
        ),
        destination = selectableBuildings.find(
          (building) =>
            (building.userData.monumentId ?? building.userData.buildingName) ===
            to,
        );
      const sourceHeld = source?.userData.owner === fromOwner;
      if (
        !source ||
        !destination ||
        amount < 1 ||
        !sourceHeld ||
        (source.userData.troops as number) - amount < 1
      )
        return { paid: false, sourceHeld };
      // Diplomatic convoys can travel farther, but must use the same bridges.
      if(transferableTroops(garrisonOf(source))<amount)return {paid:false,sourceHeld};
      const blocked = bridgeBlockedHexes();
      const fromPos = mapPosition(source);
      const toPos = mapPosition(destination);
      const route=marchRoute(fromPos,toPos,100,blocked);
      if(!route)return {paid:false,sourceHeld};
      source.userData.troops -= amount;
      destination.userData.troops += amount;
      const sourceRoster = [...((source.userData.roster as string[]) ?? [])];
      const movedIds: string[] = [];
      for (let i = 0; i < amount; i++) {
        const at=sourceRoster.indexOf("pikeman");
        if(at>=0)sourceRoster.splice(at,1);
        movedIds.push("pikeman");
      }
      source.userData.roster = sourceRoster;
      destination.userData.roster = [
        ...((destination.userData.roster as string[]) ?? []),
        ...movedIds,
      ];
      setTroopCount(source, source.userData.troops as number);
      setTroopCount(destination, destination.userData.troops as number);
      const destinationPoint = new THREE.Vector3(),
        footprint = new THREE.Box3().setFromObject(destination),
        size = footprint.getSize(new THREE.Vector3()),
        radius = Math.max(size.x, size.z) * 0.62 + 1.15;
      destination.getWorldPosition(destinationPoint);
      const fromWorld = new THREE.Vector3();
      source.getWorldPosition(fromWorld);
      const waveRibbon = spawnMarchRibbon(
        world,
        fromWorld,
        destinationPoint,
        toward,
        false,
        route.points.map(p=>world.worldToLocal(new THREE.Vector3(p.x,marchHeight(p),p.z))),
      );
      const available = marchingScouts
        .filter(
          (scout) =>
            scout.userData.station === source && !scout.userData.moving && scout.userData.troopId === "pikeman",
        )
        .slice(0, amount);
      const sourceStart=world.worldToLocal(fromWorld.clone());
      for (let index = 0; index < amount; index++) {
        const scout =
          available[index] ??
          addFieldScout(
            world,
            sourceStart.x,
            sourceStart.z,
            material,
            -Math.PI / 2,
            banner,
            movedIds[index] ?? "pikeman",
          );
        if(!available[index])marchingScouts.push(scout);
        keepGarrisonOnBank(scout.position,source,scout.parent!);
        const body = scout.children.find(
          (child) => child instanceof THREE.Mesh,
        ) as THREE.Mesh | undefined;
        if (body) body.material = material(banner);
        riverArt?.scoutOwner(scout, toward);
        kingdomTroops?.recolor(scout, toward);
        scout.userData.faction = toward;
        const playerScoutIndex = playerScouts.indexOf(scout);
        if (toward === "ruby") {
          if (playerScoutIndex >= 0) playerScouts.splice(playerScoutIndex, 1);
        } else if (playerScoutIndex < 0) playerScouts.push(scout);
        const start = scout.position.clone(),
          angle = (index / amount) * Math.PI * 2 - Math.PI / 2,
          end = scout.parent!.worldToLocal(destinationPoint.clone());
        end.x += Math.cos(angle) * radius;
        end.z += Math.sin(angle) * radius * 0.78;
        keepGarrisonOnBank(end,destination,scout.parent!);
        scout.userData.moving = true;
        troopMoves.push({
          scout,
          start,
          end,
          started: performance.now() * 0.001 + index * 0.1,
          duration: Math.max(1.48,route.steps*.22),
          route:[start,...route.points.map(p=>scout.parent!.worldToLocal(new THREE.Vector3(p.x,marchHeight(p),p.z))),end],
          destination,
          team: toward,
          outcome: "reinforcement",
          ...(index === 0 ? { ribbon: waveRibbon, leadWave: true } : {}),
        });
      }
      return { paid: true, sourceHeld: true };
    };
    if(import.meta.env.DEV) {
      (window as any).__debugFillOutposts = () => {
        for (const site of selectableBuildings) {
          if (site.userData.monumentKind !== "outpost") continue;
          site.userData.troops = OUTPOST_TROOP_CAP;
          site.userData.roster = Array(OUTPOST_TROOP_CAP).fill("pikeman");
          setTroopCount(site, OUTPOST_TROOP_CAP);
          reconcileGarrison(site);
        }
        return marchingScouts.length;
      };
      (window as any).__debugFightCount = () => troopFights.length;
      (window as any).__debugMarch=(from:string,to:string,terms=false,amount=1)=>{
        const source=selectableBuildings.find(b=>b.userData.layoutKey===from)!;
        const target=selectableBuildings.find(b=>b.userData.layoutKey===to)!;
        if(terms)return marchUnderTerms(source.userData.monumentId,target.userData.monumentId,1,source.userData.owner==='player'?'ruby':'player');
        moveTroops(target,amount,source);return {moves:troopMoves.length,source:{owner:source.userData.owner,kind:source.userData.monumentKind,troops:source.userData.troops,position:mapPosition(source)},target:{owner:target.userData.owner,position:mapPosition(target)},route:orderRoute(asMover(source),asMover(target),bridgeBlockedHexes())?.steps};
      };
      (window as any).__debugMarches=()=>troopMoves.map(move=>({
        position:move.scout.getWorldPosition(new THREE.Vector3()).toArray(),
        route:move.route?.map(p=>move.scout.parent!.localToWorld(p.clone()).toArray()),
      }));
    }
    // Conjured things that are currently standing on the field. They are purely
    // visual — the board already moved when they were raised — so losing one to
    // a paused tab or a reload costs nothing.
    // `until` is a wall-clock second for a strike, which is over the moment it
    // lands. A guard has no `until`: it stands until the ward that pays for it
    // lapses, so the picture on the field and the rule in the state say the
    // same thing, and a player can look at a monument and see that it is held.
    const conjuredStandings: { group: THREE.Group; until?: number; warding?: string }[] = [];
    // Fires left by a burn conjuring. Rules live on diplomacy.effects; this is
    // only the picture so a blazing monument looks like one while it ticks.
    const monumentFires = new Map<string, THREE.Group>();
    const wardGlows = new Map<string, THREE.Group>();
    const wardBanners = new Map<string, THREE.Sprite>();
    const popDamage = (
      building: THREE.Object3D,
      amount: number,
      kind: "loss" | "gain" = "loss",
    ) => {
      if (amount < 1) return;
      const at = building.position.clone();
      at.y += 1.2;
      battleFx.push(spawnDamagePop(building.parent ?? world, at, amount, kind));
    };
    // Pops, capture morph, and end-card wait until the lead scout lands.
    const flushPendingWarFx = (destination: THREE.Object3D) => {
      const fx = destination.userData.pendingWarFx as
        | {
            pops: { amount: number; kind: "loss" | "gain" }[];
            capture?: { team: "player" | "ruby"; intensity: number };
            finish?: "victory" | "defeat";
            released: boolean;
          }
        | undefined;
      if (!fx || fx.released) return;
      fx.released = true;
      for (const pop of fx.pops) popDamage(destination, pop.amount, pop.kind);
      if (fx.capture) {
        if (fx.capture.team === "ruby") revealScore();
        convertCapturedMonument(destination, fx.capture.team);
        strikeMonument(destination, fx.capture.intensity);
        playLobbySfx("monument-place");
        cameraKick = Math.max(cameraKick, 0.45);
      } else if (fx.pops.length) {
        cameraKick = Math.max(cameraKick, 0.2);
      }
      // Hold the end card until scouts finish fighting at this monument.
      if (fx.finish) destination.userData.pendingFinish = fx.finish;
      delete destination.userData.pendingWarFx;
    };
    const releasePendingFinish = (destination: THREE.Object3D) => {
      if (destinationStillBusy(destination)) return;
      const finish = destination.userData.pendingFinish as
        | "victory"
        | "defeat"
        | undefined;
      if (!finish) return;
      delete destination.userData.pendingFinish;
      finishBattle(finish);
    };
    // Standing tribute must feel like a bleed: pop the loss on the paying
    // garrison so the tax is visible without reading chat.
    const bleedTribute = (from: string, to: string, amount: number) => {
      const result = marchUnderTerms(from, to, amount, "ruby");
      if (result.paid) {
        const source = selectableBuildings.find(
          (building) =>
            (building.userData.monumentId ?? building.userData.buildingName) ===
            from,
        );
        if (source) popDamage(source, amount, "loss");
        playLobbySfx("troop-loss", { playbackRate: 1.15, volume: 0.7 });
      }
      return result;
    };
    const lightMonumentFire = (building: THREE.Object3D) => {
      const at =
        (building.userData.monumentId ?? building.userData.buildingName) as string;
      if (!at || monumentFires.has(at)) return;
      const fire = new THREE.Group();
      fire.userData.kind = "monument-fire";
      fire.position.copy(building.position);
      fire.position.y += building.userData.monumentKind === "castle" ? 6.8 : building.userData.monumentKind === "outpost" ? 1.9 : .9;
      const ember = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 7, 5),
        material(0xff6a28, 0xff6a28),
      );
      ember.scale.set(1.1, 0.35, 1.1);
      ember.position.y = 0.35;
      fire.add(ember);
      const outer = new THREE.Mesh(
        new THREE.ConeGeometry(0.62, 1.35, 6),
        material(0xe85c2e, 0xe85c2e),
      );
      outer.position.y = 1.05;
      fire.add(outer);
      const inner = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.85, 6),
        material(0xffdc63, 0xffdc63),
      );
      inner.position.set(0.05, 1.15, 0.03);
      fire.add(inner);
      const spark = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.14),
        material(0xfff1a8, 0xfff1a8),
      );
      spark.position.set(-0.2, 1.55, 0.12);
      fire.add(spark);
      (building.parent ?? world).add(fire);
      monumentFires.set(at, fire);
    };
    const syncMonumentFires = () => {
      const burning = new Set(
        (diplomacyState.effects ?? [])
          .filter((effect) => effect.kind === "burn" && effect.endsAfterTurn >= diplomacyState.turn)
          .map((effect) => effect.at),
      );
      for (const [at, fire] of [...monumentFires.entries()]) {
        if (burning.has(at)) continue;
        fire.parent?.remove(fire);
        disposeObjectTree(fire);
        monumentFires.delete(at);
      }
      for (const at of burning) {
        if (monumentFires.has(at)) continue;
        const held = selectableBuildings.find(
          (building) =>
            (building.userData.monumentId ?? building.userData.buildingName) === at,
        );
        if (held) lightMonumentFire(held);
      }
    };
    const syncWardGlows = () => {
      const standing = activeWards(diplomacyState);
      const guarded = new Map(standing.map((ward) => [ward.at, ward.turnsLeft]));
      for (const [at, glow] of [...wardGlows.entries()]) {
        if (guarded.has(at)) continue;
        glow.parent?.remove(glow);
        for (const child of glow.children) if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          child.material.dispose();
        }
        wardGlows.delete(at);
      }
      for (const [at, banner] of [...wardBanners.entries()]) {
        if (guarded.has(at)) continue;
        banner.parent?.remove(banner);
        banner.material.map?.dispose();
        banner.material.dispose();
        wardBanners.delete(at);
      }
      for (const [at, turnsLeft] of guarded) {
        const held = selectableBuildings.find(
          (building) =>
            (building.userData.monumentId ?? building.userData.buildingName) === at,
        );
        if (!held) continue;
        if (!wardGlows.has(at)) wardGlows.set(at, createWardGlow(held));
        const existing = wardBanners.get(at);
        if (existing) refreshWardBanner(existing, turnsLeft);
        else wardBanners.set(at, createWardBanner(held, turnsLeft));
      }
      if (standing.length === 0) {
        guardStatus.style.display = "none";
        guardStatus.textContent = "";
      } else {
        const lead = standing[0]!;
        const extra = standing.length > 1 ? ` +${standing.length - 1}` : "";
        guardStatus.style.display = "block";
        guardStatus.textContent = `GUARD ON ${calledPlace(lead.at)} · ${lead.turnsLeft} TURN${lead.turnsLeft === 1 ? "" : "S"}${extra}`;
      }
    };
    const syncBattlefieldFx = () => {
      syncMonumentFires();
      syncWardGlows();
    };
    const dragonFlights: { update: (dt: number) => boolean }[] = [];
    const monumentImpacts: MonumentImpact[] = [];
    const strikeMonument = (
      building: THREE.Object3D,
      intensity = 1,
    ) => {
      const parent = building.parent ?? world;
      const at = building.position.clone();
      at.y += 1.2;
      const kind = building.userData.monumentKind as string;
      const owner = building.userData.owner as string;
      const stone =
        kind === "castle"
          ? owner === "ruby"
            ? 0x6c203d
            : 0x4a5568
          : owner === "ruby"
            ? 0x713744
            : 0x6a5a4a;
      const force = kind === "castle" ? intensity * 1.7 : intensity;
      monumentImpacts.push(
        spawnMonumentImpact(parent, at, {
          particles,
          building,
          intensity: force,
          stone,
          dust: kind === "castle" ? 0xc4a070 : 0xb8a890,
        }),
      );
      if (kind === "castle") playLobbySfx("palace-hit", { volume: 0.72 });
    };
    let queenRequestInFlight = false,
      queenTurnTimer: number | undefined,
      queenCompletionTimer: number | undefined;
    const finishBattle = (
      resultOrOutcome: MatchResult | SessionOutcome,
      conclusion: "conquest" | "time" | "surrender" | "terms" | "rival_surrender" = "conquest",
    ) => {
      if (battleFinished) return;
      battleFinished = true;
      const outcome = isSessionOutcome(resultOrOutcome) ? resultOrOutcome : resolveSessionOutcome({ result: resultOrOutcome, conclusion });
      const side = sessionOutcomeMeta(outcome).side;
      if (side !== "draw") playLobbySfx(side === "victory" ? "victory" : "defeat");
      // Persist rivalry first so the debrief can name the rematch stance.
      persist();
      rememberRivalry();
      if (!practiceRef.current) {
        const feudKind = rivalryStance(loadRivalry(opponent), Voice).kind;
        const oath = learns() ? sealed.findLast(l=>l.outcome)?.outcome : undefined;
        const conduct=learns() ? courtConduct(chatMessagesRef.current) : undefined;
        const { delta, firstFinish } = applyCampaignMatch(opponent, outcome, feudKind,
          oath ? (oath.startsWith("Word kept") ? "kept" : "broken") : undefined,conduct);
        if (firstFinish && !playtestQuotaApplies()) {
          const items = decorBuilderItems.filter(item => item.after === opponent).map(item => item.label.toLowerCase());
          const rivalUnlock = delta.kind === "unlock" ? delta.headline + " " : "";
          setCampaignDelta({ ...delta, kind: "unlock", label: "Map Builder", headline: rivalUnlock + "You can buy the " + items.join(" and ") + " in Map Builder." });
        } else setCampaignDelta(delta);
        const reward = side;
        const mods: MatchRewardMods = {
          expedition: expedition?.secured,
          surrendered: outcome === "yielded",
          captures,
          comeback: reward === "victory" && playerEverBehind,
          diverseTactics: reward === "victory" && tacticsUsed.size >= 3,
          pledgeKept:
            reward === "victory" &&
            diplomacyState.memory.playerHonoredDeals > 0,
        };
        const paid = matchRewardBreakdown(reward, mods, savingsRef.current ?? 0);
        setEndReward(onMatchCompleteRef.current ? paid.gems : undefined);
        setEndRewardLines(paid.lines);
        setEndWins(onMatchCompleteRef.current?.(reward, mods));
        if (paid.gems > 0) burstGems(playerCastleForGems(), reward === "victory" ? 14 : 6);
      } else {
        setCampaignDelta(undefined);
      }
      intentField.clear();
      resolveSuddenDeathIfBroken = () => {};
      if (liveStarted) logPlaytestCommand("battle_totals", { ...matchStats, playerSites: playerMonumentCount(), rivalSites: rubyMonumentCount() });
      endPlaytestMatch(side, { turnsLeft: playerTurnsRemaining(turnsLeftRef.current) });
      finalizeMatchTrajectoryRef.current(side);
      clearDestinationMode();
      clearBattleDiplomacy();
      activeTurnRef.current = "player";
      setActiveTurn("player");
      const player = playerMonumentCount();
      setHoldings(scoreSnapshot(player, rubyMonumentCount()));
      setEndHoldings({ player, ruby: rubyMonumentCount() });
      recordPeakTerritory();
      setBattleStats({ ...matchStats });
      setBattleStory(
        matchStory({
          outcome,
          result: side,
          conclusion,
          rivalName: profile.shortName,
          record: { holdings: { player, ruby: rubyMonumentCount() }, holdingsGained: matchStats.monumentsCaptured },
          predictions: forecastRecord.map(({expected, actual, hit}) => ({
            expected: calledPlace(expected), actual: calledPlace(actual), hit,
          })),
          playerBrokeDeals: diplomacyState.memory.playerBrokeDeals,
          playerHonoredDeals: diplomacyState.memory.playerHonoredDeals,
        }),
      );
      setBattleConclusion(conclusion);
      setScoreChanges(changes.slice());
      setSessionOutcome(outcome);
      setBattleResult(side);
    };
    // Her opening turn starts once the field is armed (`startIntro`).
    let liveStarted = false;
    let queenThinkWarmup: number | undefined;
    // What the player did on the turn she is about to answer. Reset when the
    // turn comes back, so a quiet end-turn is not carried into the next one.
    let playerHasHadATurn = false;
    let playerSpokeThisTurn = false;
    let playerStruckThisTurn = false;
    const playerCastleForGems = () =>
      selectableBuildings.find(
        (building) =>
          building.userData.monumentKind === "castle" &&
          building.userData.originOwner === "player",
      );
    /** Spend one from the shared pool. Returns false if the match just ended. */
    const spendMatchTurn = (): boolean => {
      if (battleFinished) return false;
      if (suddenDeathActive) {
        suddenDeathRemaining = Math.max(0, suddenDeathRemaining - 1);
        setSuddenDeathLeft(suddenDeathRemaining);
        const player = playerMonumentCount();
        const ruby = rubyMonumentCount();
        if (player !== ruby) {
          finishBattle(player > ruby ? "victory" : "defeat", "time");
          return false;
        }
        if (suddenDeathRemaining > 0) return true;
        finishBattle("draw", "time");
        return false;
      }
      turnsLeftRef.current = Math.max(0, turnsLeftRef.current - 1);
      setTurnsLeft(turnsLeftRef.current);
      if (turnsLeftRef.current <= WINGS_AT && !citadelWingsSpawned) {
        spawnCitadelWings();
      }
      if (turnsLeftRef.current > 0) return true;
      const player = playerMonumentCount();
      const ruby = rubyMonumentCount();
      if (player === ruby) {
        suddenDeathActive = true;
        suddenDeathRemaining = SUDDEN_DEATH_TURNS;
        setSuddenDeath(true);
        setSuddenDeathLeft(SUDDEN_DEATH_TURNS);
        const tie = `Tied ${player}–${ruby}. ${profile.shortName} moves first in overtime. The first capture wins.`;
        showOrderStatus("resolved", tie);
        setChatMessages((messages) => [
          ...messages,
          {
            from: "ruby",
            text: tie,
            kind: "event",
          },
        ]);
        return true;
      }
      finishBattle(player > ruby ? "victory" : "defeat", "time");
      return false;
    };
    resolveSuddenDeathIfBroken = () => {
      if (!suddenDeathActive || battleFinished) return;
      const player = playerMonumentCount();
      const ruby = rubyMonumentCount();
      if (player === ruby) return;
      // A capture resolves before the normal end-of-turn debit.
      setSuddenDeathLeft(Math.max(0, suddenDeathRemaining - 1));
      finishBattle(player > ruby ? "victory" : "defeat", "time");
    };
    if (import.meta.env.DEV) {
      (window as any).__debugFinishBattle = finishBattle;
      (window as any).__debugExpireMatch = (playReply = false) => {
        turnsLeftRef.current = 1;
        if (playReply) handTurnToRuby();
        else spendMatchTurn();
      };
    }
    const supplyBoard = (): SupplySite[] => selectableBuildings.map(building => ({
      ...garrisonOf(building),
      id: String(building.userData.monumentId ?? building.userData.buildingName),
      kind: building.userData.monumentKind,
      owner: building.userData.owner,
      originOwner: building.userData.originOwner,
      role: building.userData.strongholdRole,
      position: mapPosition(building),
    }));
    let sealed:RoyalLetter[]=[];
    let courtSignal: MarchLetter | undefined;
    let lastSpoken: MarchLetter | undefined;
    let lastRemark = -3;
    const respondToMarch = (march:MarchEvent,site:THREE.Object3D) => {
      const letter=courtSignal;
      const remaining=turnsLeftRef.current-2; // One player march and the rival’s reply.
      const turn=supplyState.lastTurn;
      if (!letter || letter===lastSpoken || turn-letter.turn>2 || turn-lastRemark<3 || turnsLeftRef.current<=1) return;
      const {playerBrokeDeals,playerHonoredDeals}=diplomacyState.memory;
      const prior=chatMessagesRef.current.filter(m=>m.from==="ruby" && m.kind==="speech").slice(-6).map(m=>m.text);
      const name=formatMonumentTitle(site,false);
      void marchDialogue(profile,rubyCognition,letter,march.kind,name,prior,playerBrokeDeals,playerHonoredDeals).then(line=>{
        if (!line || retired || battleFinished || !learns() || courtSignal!==letter || marchSequence!==march.seq ||
          supplyState.lastTurn>turn+1 || chatInFlight || !site.visible || formatMonumentTitle(site,false)!==name) return;
        lastSpoken=letter;
        lastRemark=turn;
        const show=()=>{
          if (retired || battleFinished || !site.visible || !moveModal.hidden || activeArrowVolleys ||
            fieldOrdersLocked() || activeTurnRef.current!=="player" || chatInFlight) return;
          locate(site);
        };
        setChatMessages(rows=>[...rows,{from:"ruby",kind:"speech",text:line,location:{name,remaining,show}}]);
        performance.mark("qwen-march-reply");
      }).catch(()=>undefined);
    };
    let invited = false;
    let convoyTurn = -1;
    const inviteConvoy = () => {
      if (invited || !learns() || turnsLeftRef.current <= 3 || suddenDeathActive) return;
      const tone = courtSignal && supplyState.lastTurn - courtSignal.turn <= 3 ? courtSignal.tone : undefined;
      const check = () => {
        if (fieldOrdersLocked() || attacksBlockedByTruce(diplomacyState)) return;
        const protectedSites = activeProtectedMonuments(diplomacyState);
        // Only invite a push the player can actually win before the cart arrives.
        const captures = new Map(rankedAttacks().filter(r => r.points).map(r => [asMover(r.target).id, r]));
        const sites = supplyBoard().map(site => protectedSites.includes(site.id) ||
          (site.owner === "ruby" && !captures.has(site.id)) ? {...site,role:undefined} : site);
        const offer = convoyInvitation(supplyState,sites,bridgeBlockedHexes(),marchEvents,tone,diplomacyState.memory);
        if (!offer) return;
        const routes = [offer,offer.alternate].flatMap(route => {
          if (!route) return [];
          const target = selectableBuildings.find(b => asMover(b).id === route.event.target);
          if (!target) return [];
          const name = formatMonumentTitle(target,false);
          const risk = captures.get(route.event.target)?.vulnerable;
          return [{...route,target,name,label:(route.owner === "player" ? "Hold " : "Take ") + name + (risk ? " · exposed" : "")}];
        });
        if (routes.length) return {offer,routes};
      };
      const proposal = check();
      if (!proposal) return;
      invited = true;
      let closed = false;
      convoyTurn = playerTurnNumber + 1;
      const {offer,routes} = proposal;
      const donor = supplyCart.donor(offer.event).name;
      logPlaytestCommand("convoy_offered",{target:offer.event.target,attacks:offer.attacks,moves:offer.moves,
        baseline:offer.baseline,alternate:offer.alternate?.event.target,personalized:Boolean(offer.influence)});
      const reason = !offer.influence ? "" : offer.influence==="praise" ? "You kept your word and sent help. "
        : offer.influence==="insult" ? "You broke your word, taunted the court and attacked. "
        : offer.owner === "player" ? "You sounded wary and sent help. " : "You talked big and marched. ";
      setInvitation({
        donor, turn:playerTurnNumber, reason,
        route: donor + " offers up to 3 pikemen at " + routes[0].name + " next turn.",
        decline: () => {
          if (closed || retired || battleFinished || supplyState.lastTurn !== offer.event.warnedTurn) return;
          closed = true;
          setInvitation(undefined);
          setLetterView("menu");
          logPlaytestCommand("convoy_declined",{target:offer.event.target});
          showBriefToast("You declined the offer. You can still move.",0);
        },
        choices:routes.map(({label,event,owner,name,target,capacity}) => ({label,name,capacity,preview:()=>{
          if (closed || retired || battleFinished || activeTurnRef.current!=="player" || !moveModal.hidden ||
            activeArrowVolleys || fieldOrdersLocked() || supplyState.lastTurn!==event.warnedTurn) return;
          if (check()?.routes.some(r=>r.target===target && r.label===label && r.owner===owner)) locate(target);
          else showBriefToast("That route is no longer available.",0);
        },accept:() => {
          if (closed || retired || battleFinished || activeTurnRef.current !== "player" || activeArrowVolleys || fieldOrdersLocked()) return;
          if (!moveModal.hidden) return showBriefToast("Cancel your order first to request pikemen.",0);
          closed = true;
          setInvitation(undefined);
          if (supplyState.lastTurn !== event.warnedTurn || !check()?.routes.some(r =>
            r.target === target && r.owner === owner && r.capacity === capacity && r.label === label)) {
            showBriefToast("The route changed. No troops moved.",0);
            return;
          }
          supplyState = {...supplyState, events:[...supplyState.events,event]};
          if (matchTrajectory) matchTrajectory = {...matchTrajectory,supplyEvents:[
            ...(matchTrajectory.supplyEvents ?? []),{event:{...event},board:snapshotMatchBoard()}]};
          logPlaytestCommand("convoy_requested",{target:event.target});
          setChatMessages(messages => [...messages,{from:"you",kind:"action",text:`I sent ${donor}’s cart to ${name}. Whoever holds it next turn gets up to 3 pikemen.`}]);
          const lesson = `${owner === "player" ? "Hold" : "Capture"} ${name} by next turn for up to 3 pikemen.`;
          setReport(current => current && {...current,focus:() => locate(target),focusName:name,alert:"Reinforcements",lesson});
          clearSelection();
          setChatOpen(false);
        }})),
      });
    };
    let fieldHistory:FieldHistory={};
    let fieldContext="";
    const fieldSite=(id:string)=>selectableBuildings.find(b=>b.visible && asMover(b).id===id);
    const fieldBoard=(state=diplomacyState)=>{
      const safe=activeProtectedMonuments(state);
      return supplyBoard().flatMap(site=>{
        const b=fieldSite(site.id);
        return b ? [{...site,ward:wardActive(b) || safe.includes(site.id)}] : [];
      });
    };
    const dragonKey = ({target,turn}:FieldWarning) => [councilSeed,opponent,target,turn].join("/");
    const showField=(next:FieldWarning)=>{
      const site=fieldSite(next.target);
      if (!site) return;
      const link=next.link && fieldSite(next.link);
      warning=next;
      patrolStoodDown=!!coverFor(next,diplomacyState);
      kingdomLife?.alert(patrolStoodDown ? undefined : next.kind);
      fieldHistory={...fieldHistory,last:next,previous:fieldHistory.last?.kind};
      const label=formatMonumentTitle(site,false);
      const title=next.kind+" · "+label;
      const source=next.sponsor && opponentProfile(next.sponsor).shortName;
      const advice=fieldTerms(next);
      const origin=next.kind==="Raiders" ? (source ? source+"’s raiders" : "Border raiders")
        : source && (next.oath==="kept" ? source+" remembers your oath" :
        next.oath==="broken" ? source+" answers your broken oath" : next.kind==="Saboteurs" ? source+"’s spies" : next.cause ? source+" · After the "+next.cause.toLowerCase() : "Aid from "+source);
      const describe=(sourceLine:string|undefined,terms:string)=>
        [sourceLine,title,link && formatMonumentTitle(link,false),"After both moves. "+terms].filter(Boolean).join(". ");
      const report=describe([next.reason,origin].filter(Boolean).join(". "),advice);
      fieldContext=next.oath ? describe(source+" witnessed the rival’s "+next.oath+" oath",
        next.oath==="kept" ? "Only your rival can receive aid." : advice) : report;
      const icon={Raiders:"sabotage",Escort:"guard",Dragon:"dragon",Wildfire:"fire",Blizzard:"snow","Flash flood":"flood",Sandstorm:"sand",Volunteers:"guard",
        "Signal fires":"beacon",Saboteurs:"sabotage",Rescue:"rescue"}[next.kind];
      let second=false;
      setFieldAlert({event:next,icon,title:label,linkTitle:link ? formatMonumentTitle(link,false) : undefined,source:origin,advice,focus:()=>{
        if (warning!==next) return;
        locate(second && link ? link : site);
        second=!second;
      }});
      const color=next.sponsor ? realms[rulers.indexOf(next.sponsor)+1]?.color : undefined;
      for (const post of link ? [site,link] : [site]) {
        post.userData.strongholdPulseUntil=performance.now()/1000+3;
        combatFx.push(spawnFieldFront(scene,post.getWorldPosition(new THREE.Vector3()),next.kind,reducedMotion,
          {active:()=>warning===next && !battleFinished,
            standDown:next.kind==="Saboteurs" || next.kind==="Raiders" ? ()=>patrolStoodDown : undefined,color,heightAt,sites:scenerySites,walker:kingdomTroops?.walker,realm:biome?activeRealm:1,
            formation:next.formation??next.turn*73,dragonKey:dragonKey(next),cpuFlex:!renderer.isWebGPU,
            compile:root=>renderer.compileAsync(root,camera,scene),secondary:post!==site,link:link ? link.getWorldPosition(new THREE.Vector3()) : undefined}));
      }
      playLobbySfx("notification",{volume:.55});
      if (matchTrajectory) matchTrajectory={...matchTrajectory,incidents:[
        ...(matchTrajectory.incidents??[]),{event:next,board:snapshotMatchBoard()}]};
      logPlaytestCommand("field_warning",{...next});
      setChatMessages(messages=>[...messages,{from:"ruby",kind:"event",text:report}]);
    };
    const advanceField = (coverage:DiplomacyState) => {
      const turn=supplyState.lastTurn;
      const available=!!councilSeed && !demo && !visualPreview && !suddenDeathActive && turnsLeftRef.current>4 &&
        !supplyState.events.some(e=>e.status==="warning") && convoyTurn!==playerTurnNumber+1 && !fieldOrdersLocked();
      let blocked:ReturnType<typeof bridgeBlockedHexes>|undefined;
      // Never require an attack, a potion or a broken promise to answer a hazard.
      const canRespond=(id:string,change:number)=>{
        const site=fieldSite(id);
        if (!site) return false;
        blocked??=bridgeBlockedHexes();
        return selectableBuildings.some(other=>{
          if (other===site || !other.visible || other.userData.owner!==site.userData.owner) return false;
          const [from,to]=change>0 ? [other,site] : [site,other];
          if (site.userData.owner==="player") {
            const move=describeMarch(from,to,blocked);
            return !move.reason && !!move.route && move.max>=Math.abs(change);
          }
          const origin=garrisonOf(from), destination=garrisonOf(to);
          return !origin.frozenMs && marchingTroops(destination)===destination.troops &&
            !activeProtectedMonuments(diplomacyState).includes(asMover(to).id) &&
            routeCapacity(to,marchingTroops(origin),destination.troops,true,"ruby")>=Math.abs(change) &&
            !!marchRoute(mapPosition(from),mapPosition(to),undefined,blocked);
        });
      };
      if (warning) {
        const event=warning;
        const {kind,target,sponsor}=event;
        warning=undefined;
        kingdomLife?.alert();
        setFieldAlert(undefined);
        const site=fieldSite(target);
        fieldContext="";
        const sites=fieldBoard(coverage);
        const current=sites.find(s=>s.id===target);
        if (!site || !current || current.owner==="neutral") return;
        const label=formatMonumentTitle(site,false);
        const owner=site.userData.owner;
        const truce=ceasefireTurnsRemaining(coverage)>0;
        const result=resolveField(event,current,sites.find(s=>s.id===event.link),truce);
        const {delta,stalled}=result;
        if (delta<0 || stalled) fieldHistory.lossTurn=turn;
        const repaired=event.oath==="broken" && !stalled && !truce && owner==="player" &&
          !current.ward && (current.troops??0)>=(event.guards??2);
        if (repaired) rubyCognition=applyRubyCognitionDelta(rubyCognition,{trust:.06*profile.fixedTraits.honor,suspicion:-.04});
        if (delta) {
          site.userData.troops=result.troops;
          site.userData.roster=result.roster;
          setTroopCount(site,result.troops);
          reconcileGarrison(site);
          if (selectedBuilding===site) updateMoveButton(result.troops);
          if (delta<0 && owner==="player") recordCombatLoss(owner,-delta);
          popDamage(site,Math.abs(delta),delta<0?"loss":"gain");
          publishHoldings();
          syncBattlefieldFx();
          if (kind==="Dragon" && site.parent && !reducedMotion) {
            const start=site.position.clone().add(new THREE.Vector3(-18,5,14));
            void playDragonStrike(site.parent,start,site.position.clone(),()=>{
              if (!retired) strikeMonument(site,1.2);
            },"winged",dragonKey(event),!renderer.isWebGPU).then(flight=>{if (flight && !retired) dragonFlights.push(flight);});
          }
        }
        if (delta || stalled) combatFx.push(spawnFieldFront(scene,site.getWorldPosition(new THREE.Vector3()),kind,reducedMotion));
        const covered=coverFor(event,coverage);
        const outcome=delta ? (owner==="player"?"You":profile.shortName)+(delta>0?" gained ":" lost ")+troopCount(Math.abs(delta))
          : event.oath && owner!=="player" ? "The court withdrew." : current.ward ? "Protected." : covered ? covered
          : repaired ? "Guards caught the spies. Suspicion eased." : kind==="Saboteurs" ? (stalled?"Training paused this round.":"The guards caught the spies.")
          : kind==="Raiders" ? "The raiders withdrew." : kind==="Escort" ? "The escort passed by."
          : kind==="Signal fires" ? "No shipment." : kind==="Rescue" ? "No escort reached camp."
          : kind==="Volunteers" ? "No room for volunteers." : "No casualties.";
        const line=[sponsor && opponentProfile(sponsor).shortName,kind,label,outcome].filter(Boolean).join(" · ");
        if (matchTrajectory?.incidents) matchTrajectory={...matchTrajectory,incidents:matchTrajectory.incidents.map(row=>
          row.event===event ? {...row,result:{turn,owner,before:current.troops??0,after:result.troops,delta,stalled,repaired}} : row)};
        logPlaytestCommand("field_result",{...event,owner,delta,stalled,repaired,resolvedTurn:turn});
        setChatMessages(messages=>[...messages,{from:"ruby",kind:"event",text:line}]);
        fieldContext="Last round: "+line.replace("You gained ","Your rival gained ").replace("You lost ","Your rival lost ");
        const rescue=available && rescueAfter(councilSeed,opponent,turn,event,delta,sites,canRespond);
        if (rescue) showField(rescue);
        return line;
      }
      fieldContext="";
      if (!available) return;
      const read=playerRead();
      const next=fieldWarning(councilSeed,opponent,turn,weatherAtTurn(turnsLeftRef.current),fieldHistory,fieldBoard(),{
        mind:rubyCognition, read, canRespond, diplomacy:read.diplomacy, marches:marchEvents, forecast:currentForecast?.targets, reputation,
        tone:courtSignal && turn-courtSignal.turn<=3 ? courtSignal.tone : undefined,
        truce:ceasefireTurnsRemaining(diplomacyState)>0,
      });
      if (next) showField(next);
    };
    const processSupplyTurn = (coverage:DiplomacyState) => {
      if (!liveStarted || battleFinished || arranging || guidedRef.current || practiceRef.current || filmLivePreset) return;
      if (lastSupplyDiplomacyTurn === diplomacyState.turn) return;
      lastSupplyDiplomacyTurn = diplomacyState.turn;
      const sites = supplyBoard();
      const protectedSites = activeProtectedMonuments(diplomacyState);
      const result = advanceSupplyEvents(supplyState, supplyState.lastTurn + 1, sites, {
        protectedSites,
        blocked: bridgeBlockedHexes(),
        canSchedule: !warning && turnsLeftRef.current > 3 && !suddenDeathActive && !fieldOrdersLocked() && ceasefireTurnsRemaining(diplomacyState) === 0,
      });
      supplyState = result.state;
      const deliveries: string[] = [];
      for (const event of result.changes) {
        const building = selectableBuildings.find(site => String(site.userData.monumentId ?? site.userData.buildingName) === event.target);
        const site = sites.find(site => site.id === event.target);
        if (event.status === "delivered" && building && site) {
          const reward = applySupplyReward(site, event);
          if (reward) {
            building.userData.troops = reward.troops;
            building.userData.roster = reward.roster;
            setTroopCount(building, reward.troops);
            reconcileGarrison(building);
            if (selectedBuilding === building) updateMoveButton(reward.troops);
            building.userData.strongholdPulseUntil = performance.now() / 1000 + 2;
            const siteName = formatMonumentTitle(building);
            const holder = site.owner === "player" ? "You" : profile.shortName;
            const recipient = site.owner === "player" ? "you" : profile.shortName;
            const text = reward.amount
              ? `${holder} held ${formatMonumentTitle(building,false)}, so ${supplyCart.donor(event).name} sent ${recipient} ${troopCount(reward.amount)}. It now has ${reward.troops}.`
              : `${siteName} was full, so no pikemen arrived.`;
            if (reward.amount) deliveries.push(text);
            setChatMessages(messages => [...messages,{from:"ruby",kind:"event",text}]);
            if (event.id === "invited") logPlaytestCommand("convoy_resolved",{target:event.target,owner:site.owner,amount:reward.amount});
            if (event.id === "invited" && reward.amount) {
              const line = convoyReply(profile,formatMonumentTitle(building,false),site.owner === "player");
              setChatMessages(rows => [...rows,{from:"ruby",kind:"speech",text:line}]);
            }
            if (reward.amount > 0) playLobbySfx("notification", { volume: 0.55 });
          }
        }
        if (event.status === "warning" && building) {
          const dispatch = `Your neighbor ${supplyCart.donor(event).name} will send up to 3 pikemen to whoever holds ${formatMonumentTitle(building)} next turn.`;
          setChatMessages(messages => [...messages, {from:"ruby", kind:"event", text: dispatch}]);
        }
        if (matchTrajectory) matchTrajectory = {
          ...matchTrajectory,
          supplyEvents: [...(matchTrajectory.supplyEvents ?? []), { event: { ...event }, board: snapshotMatchBoard() }],
        };
      }
      if (result.changes.length) publishHoldings();
      if (!warning) inviteConvoy();
      const fieldResultLine=advanceField(coverage);
      if (fieldResultLine) deliveries.push(fieldResultLine);
      return deliveries.join(" ");
    };
    if (import.meta.env.DEV) {
      if (Reflect.get(window,"__testCourtCommands")===true) {
        (window as any).__previewField=(event?:FieldWarning)=>{
          if(event) showField(event);
          else { warning=undefined; kingdomLife?.alert(); setFieldAlert(undefined); }
        };
      }
      (window as any).__debugSupplyState = () => ({ ...supplyState, warning, incidents: matchTrajectory?.incidents, sites: supplyBoard(), log: matchTrajectory?.supplyEvents ?? [] });
    }
    const campaignField = (): Field => {
      const read=playerRead();
      const held=playerPromisedBridges(diplomacyState);
      const blocked=bridgeBlockedHexes();
      const playerBlocked=new Set(blocked);
      for(const i of held) {
        const bridge=RIVER_BRIDGES[i];
        if(bridge) for(let n=0;n<=8;n++)playerBlocked.add(hexKey(pointHex(bridgePoint(bridge,(n/8-.5)*bridge.span))));
      }
      return {
        posts:selectableBuildings.filter(b=>b.visible && ["player","ruby"].includes(b.userData.owner) &&
          ["outpost","castle","home"].includes(b.userData.monumentKind)).map(b=>{
          const g=garrisonOf(b);
          return {id:String(b.userData.monumentId??b.userData.buildingName),name:formatMonumentTitle(b,false),
            owner:b.userData.owner,origin:b.userData.originOwner,kind:b.userData.monumentKind,position:mapPosition(b),
            troops:g.troops,archer:archerTroops(g)>0,role:b.userData.strongholdRole,frozen:!!g.frozenMs,ward:wardActive(b)};
        }),
        blocked,playerBlocked,truce:attacksBlockedByTruce(diplomacyState),
        protected:{player:playerPromisedMonuments(diplomacyState),ruby:activeProtectedMonuments(diplomacyState)},
        hazard:warning?.kind,lastRound:turnsLeftRef.current<=2||suddenDeathActive,
        pressure:read.pressure,risk:read.risk,trust:read.diplomacy
      };
    };
    const setCompanySize=(site:THREE.Object3D,total:number)=>{
      const roster=(site.userData.roster as string[]).slice(0,total);
      const recruit=archerTroops(garrisonOf(site))>0?"archer":"pikeman";
      while(roster.length<total)roster.push(recruit);
      site.userData.roster=roster;
      site.userData.troops=total;
      setTroopCount(site,total);
      reconcileGarrison(site);
    };
    const companies=expeditionField(scene,heightAt,reducedMotion);
    const detachments=mobileCompanies((kind,side)=>addFieldScout(scene,0,0,material,side==="player"?-1.57:1.57,troopDressColor(kind,side),kind),heightAt,reducedMotion);
    const animateUnit=(actor:THREE.Group,dt:number)=>kingdomTroops?.update(actor,dt,reducedMotion);
    let armedGroup:string|undefined;
    const refreshRanks=(selected?:string)=>{
      if(!expedition||retired||battleFinished)return;
      const field=campaignField();
      setRanks({...fieldOrders(expedition,field),selected});
    };
    let siegeResult="";
    const supplyImage = (kind: "food" | "coin") => {
      const img = document.createElement("img");
      img.className = "order-resource";
      img.src = resourceIcon(kind);
      img.alt = "";
      return img;
    };
    // Only the rendered lens moves. The player's pan and zoom keep their own targets.
    let orderShot: { event: Dispatch; site: THREE.Object3D; start: number; end: number; released?: number } | undefined;
    const shotPoint = new THREE.Vector3();
    const shotActor = new THREE.Vector3();
    const releaseShot = () => {
      if (orderShot) orderShot.released ??= performance.now();
    };
    const markFieldOrder = (site: THREE.Object3D, event: Dispatch, receipt?:{currency:"food"|"coin";balance:number}) => {
      const badge = document.createElement("span");
      badge.className = "field-impact";
      badge.dataset.side = event.side;
      badge.dataset.action = event.unit ?? event.action;
      badge.setAttribute("aria-hidden", "true");
      const symbol = orderSymbol(event);
      if (symbol) {
        const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        icon.setAttribute("viewBox", "0 0 24 24");
        icon.setAttribute("width", "29");
        icon.setAttribute("height", "29");
        const path = document.createElementNS(icon.namespaceURI, "path");
        path.setAttribute("fill", "none");
        path.setAttribute("stroke", "currentColor");
        path.setAttribute("stroke-width", "1.8");
        path.setAttribute("d", symbol);
        icon.append(path);
        badge.append(icon);
      }
      const action = event.alarm ? "Spy caught" : event.action === "strike" && event.unit
        ? battalions[event.unit].strike : orderNames[event.action];
      const count = Math.abs(event.delta);
      const unit = event.delta > 0 ? "troop" : "defender";
      const outcome = event.delta > 0 ? "added" : event.action === "defect" ? "deserted" : "fell";
      badge.append(action + (count ? ` · ${count} ${unit}${count === 1 ? "" : "s"} ${outcome}` : ""));
      if (receipt) {
        const balance = document.createElement("small");
        balance.append(supplyImage(receipt.currency), receipt.balance + (receipt.currency === "food" ? " food" : " funds") + " left");
        badge.append(balance);
      }
      let signal = reducedMotion || event.action === "blockade" || event.action === "march"
        ? undefined : orderSignal(scene, site, event);
      selectionLayer.append(badge);
      const resources = host.parentElement?.querySelector(".battle-resources")?.getBoundingClientRect();
      const origin = host.getBoundingClientRect();
      const point = new THREE.Vector3();
      const start = performance.now();
      const cinematic = !reducedMotion && !guidedRef.current && !dragging && !viewingRealms() && !arranging;
      if (cinematic) {
        badge.classList.add("shot-caption");
        orderShot = { event, site, start, end: start + (event.side === "player" ? PLAYER_RESULT_MS - 40 : 1200) };
      }
      battleFx.push({update: () => {
        const age = performance.now() - start;
        if (signal) {
          signal(age);
          if(age>=1400) signal=undefined;
        }
        if (age >= 2150 || (cinematic && orderShot && orderShot.event !== event)) {
          signal?.(1400);
          badge.remove();
          return false;
        }
        if (cinematic) {
          badge.style.opacity = String(Math.min(1, (2150 - age) / 350));
          return true;
        }
        const ship = event.action === "blockade" && companies.ship(event.side);
        (ship || site).getWorldPosition(point);
        if (ship) point.y += 1;
        point.project(camera);
        const margin = badge.offsetWidth / 2 + 6;
        const x = THREE.MathUtils.clamp(Math.round((1 + point.x) * host.clientWidth / 2 + (ship ? (event.side==="player"? -1:1)*margin*.7 : 0)), margin, host.clientWidth-margin);
        const y = Math.round((1 - point.y) * host.clientHeight / 2 - 66 -
          (reducedMotion ? 0 : 18 * Math.min(1, age / 450)));
        const belowResources = resources && x + margin > resources.left - origin.left && x - margin < resources.right - origin.left
          ? resources.bottom - origin.top + badge.offsetHeight + 8 : 54;
        badge.style.transform = `translate(${x}px,${Math.max(belowResources,y)}px) translate(-50%,-100%)`;
        badge.style.opacity = String(Math.min(1,(2150-age)/350));
        return true;
      }});
    };
    const reportOrder=(event:Dispatch, receipt?:{currency:"food"|"coin";balance:number})=>{
      const site=fieldSite(event.target);
      if(!site || battleFinished)return;
      if(event.delta){
        setCompanySize(site,Math.max(0,site.userData.troops+event.delta));
        if(event.delta<0){
          recordCombatLoss(site.userData.owner,-event.delta);
          if(!reducedMotion)strikeMonument(site,1);
        }

        publishField();
        syncBattlefieldFx();
      }
      if(event.secret&&event.side==="ruby")return;
      markFieldOrder(site,event,receipt);
      if(event.side==="player"){
        markTactic("expedition");
        if(!event.secret && !["guard","levy","resupply","rally","march"].includes(event.action)){
          rubyCognition=applyRubyCognitionDelta(rubyCognition,{trust:event.alarm?-.09:-.03,suspicion:event.alarm?.14:.06});
          publishRubyMind({flash:true});
        }
      }
      const line=(event.side==="ruby"?profile.shortName:"You")+" · "+event.text;
      logPlaytestCommand("field_order",{...event,route:undefined});
      if(expedition&&event.unit)detachments.sync(expedition,campaignField(),event);
      if(!event.secret)setChatMessages(messages=>[...messages,{from:event.side==="player"?"you":"ruby",text:line,kind:"action"}]);
      showOrderStatus("resolved",line);
      if(event.side==="ruby")rivalAction=line;
      if(expedition)companies.sync(expedition,campaignField());
    };
    const canOrder=()=>!!expedition && !retired && !battleFinished && !suddenDeathActive && !activeArrowVolleys &&
      !pendingBoardMarch && !troopMoves.length && !troopFights.length && moveModal.hidden && !fieldOrdersLocked() &&
      activeTurnRef.current==="player";
    ordersRef.current={
      choose:(group,id)=>{
        if(!expedition||!canOrder())return;
        clearSelection();
        if(!group){refreshRanks();return}
        const view=fieldOrders(expedition,campaignField());
        const choices=view.orders.filter(o=>groupOf(o)===group);
        const picked=id?choices.find(o=>o.target===id):choices.find(o=>!o.disabled)??choices[0];
        if(!picked){refreshRanks();showOrderStatus("rejected","Outside the highlighted range.");return}
        armedGroup=group;
        setRanks({...view,group,picked});
        for(const o of choices){
          const site=fieldSite(o.target);
          if(!site)continue;
          const ring=createHexMarker(site.userData.monumentKind,o===picked?0xffdf76:site.userData.owner==="player"?0x52ff9b:0xff8845,false,.86);
          ring.name="battalion-range";
          ring.material.toneMapped=false;
          ring.userData.target=site;
          scene.add(ring);
          attackTargetRings.push(ring);
          reachableBanners.add(site);
        }
        if(picked.from){
          const origin=fieldSite(picked.from);
          if(origin)reachableBanners.add(origin);
        }
      },
      locate:id=>{
        const site=fieldSite(id);
        if(site&&canOrder())locate(site);
      },
      issue:order=>{
        if(!canOrder()||!expedition)return;
        const field=campaignField();
        const current=expedition.orders(field,"player").find(o=>o.key===order.key);
        clearSelection();
        if(!current||current.from!==order.from||current.detail!==order.detail||current.power!==order.power||current.cost!==order.cost||current.chance!==order.chance){
          refreshRanks();
          return showOrderStatus("rejected","The field changed. Check the target again.");
        }
        const event=expedition.commit(field,"player",order.key);
        if(!event)return showOrderStatus("rejected","The field has changed. Review your orders.");
        refreshRanks();
        const balance = expedition.forces.player[current.currency];
        reportOrder(event,current.cost ? {balance,currency:current.currency} : undefined);
        playerResultUntil=performance.now()+PLAYER_RESULT_MS;
        handTurnToRuby();
      }
    };
    const passTurnToPlayer = (opening = false) => {
      if (activeArrowVolleys || battleFinished || (!opening && activeTurnRef.current !== "ruby")) return;
      if (troopMoves.length || troopFights.length) {
        queenCompletionTimer = window.setTimeout(() => passTurnToPlayer(opening), 100);
        return;
      }
      revealScore();
      // Resolve announced threats under the deals that covered both moves.
      const coverage=diplomacyState;
      if (!opening && !guidedRef.current) {
        if(expedition){
          for(const e of expedition.resolveSieges(campaignField(),"player")){reportOrder(e);siegeResult=e.text}
          for(const site of selectableBuildings){
            if(expedition.stalled(site.userData.owner,site.userData.monumentId))damaged.add(site);
          }
          expedition.next(campaignField());
          companies.sync(expedition,campaignField());
        }
        thawAfterTurn("ruby");
        if (!spendMatchTurn()) return;
        finishDiplomacyRound();
      }
      playerSpokeThisTurn = false;
      playerStruckThisTurn = false;
      // Smoke covers her one turn. It is gone when the field comes back.
      if (smokeScreen) {
        const haze = smokeScreen.userData.smokeHaze as THREE.Mesh | undefined;
        if (haze) {
          smokeScreen.remove(haze);
          haze.geometry.dispose();
          (haze.material as THREE.Material).dispose();
          delete smokeScreen.userData.smokeHaze;
        }
      }
      smokeScreen = null;
      activeTurnRef.current = "player";
      setActiveTurn("player");
      if (liveStarted && !guidedRef.current) notePlaytestTurnStart();
      if (!opening) {
        rechargeShrinePotion("player");
        // Resolve sabotage before recruitment so the threatened round cannot produce a free guard.
        if (warning?.kind==="Saboteurs" && !coverFor(warning,coverage)) {
          const event=warning;
          const site=fieldSite(event.target);
          const home=fieldBoard(coverage).find(s=>s.id===event.target);
          if (site && home && resolveField(event,home).stalled) damaged.add(site);
        }
        trainAfterRound();
        const delivery = processSupplyTurn(coverage);
        const retaken = rivalCapture && playerCapture === rivalCapture;
        if (retaken) rivalAction = `You took ${playerCapture}. ${profile.shortName} took it back${captureForce}.`;
        let recap = "";
        if (rivalCapture || volleyResult || rivalPotion) {
          recap = [
            playerCapture && !retaken && `You took ${playerCapture}.`,
            rivalPotion,
            retaken ? rivalAction : rivalCapture ? `${profile.shortName} took ${rivalCapture}${captureForce}.` : volleyResult || rivalAction,
          ].filter(Boolean).join(" ");
          if (rivalCapture && !rivalPotion && !delivery) {
            const blue = playerMonumentCount(), red = rubyMonumentCount();
            recap += blue === red ? ` You’re tied at ${blue}.` : blue > red ? ` You lead ${blue}–${red}.` : ` You trail ${blue}–${red}.`;
          }
          if (rivalPotion) rivalAction = [rivalPotion, rivalAction].filter(Boolean).join(" ");
        } else if (!rivalAction && counterResponse && convoyTurn !== playerTurnNumber + 1) {
          recap = `${profile.shortName} says “${counterResponse}”`;
        }
        if (!recap) recap = rivalAction;
        if(siegeResult){recap=[siegeResult,recap].filter(Boolean).join(" ");siegeResult=""}
        if (delivery) {
          recap = [recap,delivery].filter(Boolean).join(" ");
          rivalAction = [rivalAction,delivery].filter(Boolean).join(" ");
        }
        lastRivalMove = recap || `${profile.shortName} held position.`;
        recap = [recap, recruitsThisRound].filter(Boolean).join(" · ");
        if (recap && !guidedRef.current) {
          if (pendingBoardMarch) pendingBoardMarch.result += " " + recap;
          else showOrderStatus("resolved",recap);
        }
        playerCapture = rivalCapture = volleyResult = "";
      }
      if(expedition){
        detachments.sync(expedition,campaignField());
        refreshRanks();
      }
      publishAnticipation();
      guideEventRef.current("player-turn");
      publishRubyIntent(!guidedRef.current && !practiceRef.current && !filmLivePreset && !visualPreview && !demo);
    };
    const battleRoles = () => Object.fromEntries(
        selectableBuildings.flatMap((building) => {
          const role = building.userData.strongholdRole as StrongholdRole | undefined;
          if (!role) return [];
          const key = String(building.userData.monumentId ?? building.userData.buildingName ?? "");
          if (!key) return [];
          return [[key, role] as const];
        }),
      );
    const battleSites = () => selectableBuildings.map((building) => {
        const roster = ((building.userData.roster as string[]) ?? []).filter(Boolean);
        const spawnKind = building.userData.spawnTroopKind as string | undefined;
        const troopKind = roster[0] ?? spawnKind ?? (building.userData.monumentKind === "home" ? "pikeman" : undefined);
        const cap = Number(building.userData.troopCap) || (building.userData.monumentKind === "home" ? HOME_TROOP_CAP : building.userData.monumentKind === "outpost" ? OUTPOST_TROOP_CAP : 99);
        const hasArchers = archerTroops(garrisonOf(building)) > 0;
        return {
          name: building.userData.monumentId ?? building.userData.buildingName,
          id: building.userData.monumentId,
          displayName: building.userData.displayName,
          aliases: building.userData.aliases,
          position: mapPosition(building),
          hex: building.userData.hex,
          footprint: building.userData.hexFootprint,
          owner: building.userData.owner,
          origin: building.userData.originOwner,
          ...(wardActive(building) ? {blocksFireAndFreeze:true} : {}),
          troops: building.userData.troops,
          kind: building.userData.monumentKind,
          troopKind,
          spawnTroopKind: spawnKind,
          hasArchers,
          troopCap: cap,
          roster,
          arrowsSpent:garrisonOf(building).arrowsSpent,
          archerCooldownMs:garrisonOf(building).archerCooldownMs,
          frozenMs:garrisonOf(building).frozenMs,
          ...(Number(building.userData.attackCount) > 0
            ? { attackCount: Math.floor(Number(building.userData.attackCount)) }
            : {}),
          ...(Number(building.userData.heldCount) > 0
            ? { heldCount: Math.floor(Number(building.userData.heldCount)) }
            : {}),
          side:
            building.userData.owner === "ruby"
              ? `far ${profile.shortName} realm`
              : "near player realm",
        };
      });
    const weatherAtTurn = (left: number) => fieldPressure(weather?.pressure(1 - left / MATCH_TURN_LIMIT) ?? 0,warning?.kind);
    const createBattleState = () => ({
      ...observeBattle(),
      supplyEvent: supplyState.events.find(event => event.status === "warning"),
      protectedFromRuby: activeProtectedMonuments(diplomacyState),
      bridgeClosures: bridgeClosures.map((closure) => ({
        closedUntilTurn: closure.closedUntilTurn,
        cooldownUntilTurn: closure.cooldownUntilTurn,
        by: closure.by,
      })),
      liveContext: {
        tacticalSearch: learns(),
        playerGuardTower: hasWing("player", "guard_tower"),
        playerHaste: rapidFire.player,
        fieldWarning: warning && !coverFor(warning,diplomacyState) ? warning : undefined,
        weatherPressure: weatherAtTurn(turnsLeftRef.current),
        volleyTargets: volleyTargets.slice(-8),
        fireTargets: fireTargets.slice(-8),
        shrineUses: reusedPotions,
        shrineRefills: shrineRefills.player,
        fireRefill: holdsStronghold("player", "shrine") &&
          potionKind(shrineRefill(spentPotionsRef.current, diplomacyState.turn + 1,
            lastShrineRechargeTurnRef.current.player)?.name ?? "") === "fire",
        rubyGuardTower: hasWing("ruby", "guard_tower"),
        plannedAttack: plannedAttack(),
        plannedLaunch: prediction?.launch,
        nextTarget: nextRivalTarget,
        rubyArmory: hasWing("ruby", "armory"),
        playerArmory: hasWing("player", "armory"),
        activeTurn: activeTurnRef.current,
        arrowsInFlight: activeArrowVolleys,
        production: !timedTraining() ? {round:completedRounds, unit:"rounds"} : {
          playerSeconds: productionClock.playerIntervalSeconds,
          rubySeconds: productionClock.rubyIntervalSeconds,
        },
      },
      strongholdRoles: battleRoles(),
      priorFrames: stateFrameWindow,
      suddenDeath: suddenDeathActive,
      playerPotionsReady: boughtPotionsListRef.current.filter((name) =>
        POTION_METADATA_MAP[name] ||
        name.includes("POTION") ||
        name.includes("ELIXIR") ||
        name.includes("TONIC"),
      ).length,
      rubyPotionsReady: queenPotionsRef.current.length,
      monuments: battleSites(),
      // Remaining player turns for this match (counts down). Not a wall clock.
      playerTurnsLeft: turnsLeftRef.current,
      production: !timedTraining() ? {round:completedRounds, unit:"rounds"} : {
        playerHomeTroopEverySeconds: productionClock.playerIntervalSeconds,
        rubyHomeTroopEverySeconds: productionClock.rubyIntervalSeconds,
      },
      diplomacy: diplomacyState,
      playerEvents: marchEvents,
      forecastRecord,
      cognition: rubyCognition,
      opponent,
      // The visible log is the source of truth for this browser session. Send
      // it too: otherwise Ruby only remembers messages made after a backend
      // change or remount, while the player can still see the older exchange.
      mind: {
        ...rubyMindState,
        chat: chatMessagesRef.current
          .filter((message) => message.kind === "speech")
          .map((message) => ({
            from: message.from === "you" ? "player" as const : "ruby" as const,
            text: message.policy ?? message.text,
            spoken: message.text,
            tone: message.tone,
          })),
      },
      objective:
        "Finish ahead on points after Blue’s 25th turn. Castles score 3, strongholds 2. Taking every site wins early.",
      ignored: !demo && playerHasHadATurn && !playerSpokeThisTurn,
      struck: playerStruckThisTurn,
    });
    const publishAnticipation = () => {
      currentForecast = forecastPlayer(
        { ...createBattleState(), nextTurnBlockedHexes: bridgeBlockedHexes() },
        marchEvents,
        attacksBlockedByTruce(diplomacyState), undefined, preference,
      );
      openClaim = openForecast(currentForecast);
      setAnticipationRead({
        labels: Object.fromEntries(selectableBuildings.map(site => [
          site.userData.monumentId ?? site.userData.buildingName, formatMonumentTitle(site, false),
        ])),
        forecast: currentForecast,
        events: marchEvents,
        observed: observedForecast,
        response: counterResponse,
        record: forecastRecord,
        seeded: Boolean(demo),
      });
      forecastField.set(currentForecast, selectableBuildings);
    };
    publishRubyIntent = async (brief = false, refresh = false) => {
      const version = ++intentVersion;
      if (brief) {
        playerTurnNumber++;
        previousGap = openingGap;
        openingGap = rubyMonumentCount() - playerMonumentCount();
      }
      if (refresh) {
        intentField.clear();
        setReport(r => r && {...r, forecast: "", locateForecast: undefined});
      }
      const current = () => version === intentVersion && !retired && !battleFinished && activeTurnRef.current === "player";
      try {
        prediction = undefined;
        if (refresh || !brief) setNegotiables(current => ({
          ...current, castleDanger: false, pressure: undefined, threatenedSite: undefined,
        }));
        if (refresh || !brief) lastNegotiables = "";
        if (battleFinished || (!suddenDeathActive && turnsLeftRef.current === 1) || attacksBlockedByTruce(diplomacyState)) {
          publishNegotiables();
          intentField.clear();
          return;
        }
        const blocked = attacksBlockedByTruce(diplomacyState);
        const watchtowerHeld = holdsStronghold("player", "watchtower");
        const state = createBattleState();

        const afterReinforce = (
          monuments: typeof state.monuments,
          from: string,
          to: string,
          amount: number,
        ) =>
          {
            const board = monuments ?? [];
            const source = board.find((monument) => monument.name === from);
            const target = board.find((monument) => monument.name === to);
            if (!source || !target) return board;
            const cap = Number(target.troopCap) || 999;
            const room = Math.max(0, cap - target.troops);
            const moved = Math.max(0, Math.min(amount, room, source.troops));
            if (moved === 0) return board;
            return board.map((monument) => {
              if (monument.name !== from && monument.name !== to) return monument;
              if (monument.name === to) {
                const roster = [
                  ...(monument.roster ?? []),
                  ...Array.from({ length: moved }, () => "pikeman"),
                ];
                return { ...monument, troops: monument.troops + moved, roster };
              }
              const roster = monument.roster?.slice();
              if (roster)
                for (let left = moved, index = 0; index < roster.length && left > 0; ) {
                  if (roster[index] === "pikeman") {
                    roster.splice(index, 1);
                    left--;
                  } else index++;
                }
              return {
                ...monument,
                troops: Math.max(0, monument.troops - moved),
                ...(roster ? { roster } : {}),
              };
            });
          };

        const applyCandidate = (
          candidate: Pick<ReturnType<typeof rankCandidates>[number], "from" | "to" | "kind" | "amount">,
        ) => {
          const board = state.monuments ?? [];
          if (candidate.kind === "attack")
            return afterAttack(board, "ruby", candidate.from, candidate.to, candidate.amount, state);
          return afterReinforce(board, candidate.from, candidate.to, candidate.amount);
        };

        const safe = activeProtectedMonuments(diplomacyState);
        // Ask this ruler what it would do if Blue left the board unchanged.
        // The result is advisory only. Reconsider after Blue actually moves.
        const nextTurn = Math.max(1, state.playerTurnsLeft - 1);
        const plan = learns() && playerTurnNumber > 1
          ? await rivalEngine.preview({...state, playerTurnsLeft: nextTurn,
              liveContext: {...state.liveContext, weatherPressure: weatherAtTurn(nextTurn)},
              learning: learning.snapshot()})
          : undefined;
        if (!current()) return;
        // A validated worker order can use a route omitted by the shorter
        // fallback list, especially when a single guard saves an outpost.
        const fallback = !plan ? rankCandidates(state, rubyCognition, blocked, []).filter(c => !safe.includes(c.to)) : [];
        const destination = state.monuments?.find(m => m.name === plan?.to);
        const first = !plan ? fallback.find(c => c.kind === "attack" && c.to === nextRivalTarget) ?? fallback[0]
          : plan.action === "move_troops" && plan.from && plan.to && plan.amount && destination && !safe.includes(plan.to)
            ? {from:plan.from, to:plan.to, amount:plan.amount, kind:destination.owner === "ruby" ? "reinforce" as const : "attack" as const}
            : undefined;
        if (!first) {
          publishNegotiables();
          intentField.clear();
          return;
        }

        const paint = (
          candidate: NonNullable<typeof first>,
          tone: "next" | "future",
        ) => {
          const source = selectableBuildings.find(
            (building) =>
              (building.userData.monumentId ?? building.userData.buildingName) ===
              candidate.from,
          );
          const target = selectableBuildings.find(
            (building) =>
              (building.userData.monumentId ?? building.userData.buildingName) ===
              candidate.to,
          );
          if (!source || !target) return false;
          const action = candidate.kind === "attack" ? "attack" : "reinforce";
          const from = formatMonumentTitle(source, false);
          const to = formatMonumentTitle(target, false);
          const labelText = tone === "next" && action === "attack" && target.userData.strongholdRole === "shrine"
            ? `${profile.shortName} may attack ${to} to refill potions.`
            : tone === "next" ? `${profile.shortName} may ${action} ${to} from ${from}.`
            : `Then ${profile.shortName} may ${action} ${to}.`;
          intentField.set(source, target, labelText, { tone });
          return true;
        };

        const firstTarget = selectableBuildings.find(
          (building) =>
            (building.userData.monumentId ?? building.userData.buildingName) ===
            first.to,
        );
        if (!firstTarget) {
          publishNegotiables();
          intentField.clear();
          return;
        }
        prediction = {target: firstTarget, attack: first.kind === "attack", launch: plan ? first.from : undefined};
        publishNegotiables();
        if (!paint(first, "next")) {
          intentField.clear();
          return;
        }

        if (watchtowerHeld && !suddenDeathActive && turnsLeftRef.current >= 4) {
          const nextState = { ...state, monuments: applyCandidate(first) };
          const future = rankCandidates(nextState, rubyCognition, blocked, []).filter(c => !safe.includes(c.to));
          const second = future.find(c => c.to === plan?.nextTarget) ?? future[0];
          if (second && second.to !== first.to) {
            if (paint(second, "future")) {
              const tower = selectableBuildings.find(
                (building) =>
                  building.userData.owner === "player" &&
                  building.userData.strongholdRole === "watchtower",
              );
              if (tower) tower.userData.strongholdPulseUntil = performance.now() * 0.001 + 1.05;
            }
          }
        }
      } catch {
        if (current()) {
          prediction = undefined;
          intentField.clear();
          publishNegotiables();
        }
      } finally {
        if ((brief || refresh) && current()) briefPlayer(refresh);
      }
    };
    type RaisedConjuring = {
      name: string;
      from: string;
      at: string;
      cost: number;
      power: number;
      effect: "strike" | "guard";
      endures?: number;
      abilities?: unknown[];
      drawn?: unknown;
      by?: "player" | "ruby";
    };
    // One path for player chat raises and Ruby turn raises — board math, spawn,
    // and strike FX. Without this, her turn returned conjuring and the map
    // threw it away because only chat applied it.
    const applyRaisedConjuring = (conjured: RaisedConjuring): boolean => {
      const find = (named: string) =>
        selectableBuildings.find(
          (building) =>
            (building.userData.monumentId ?? building.userData.buildingName) ===
            named,
        );
      const source = find(conjured.from),
        target = find(conjured.at);
      const raiser = conjured.by === "ruby" ? "ruby" : "player";
      const applied =
        source && target
          ? applyConjuring(
              [
                {
                  name: conjured.from,
                  owner: source.userData.owner as "player" | "ruby",
                  troops: source.userData.troops as number,
                  roster: (source.userData.roster as string[]) ?? [],
                },
                {
                  name: conjured.at,
                  troopCap: target.userData.troopCap,
                  owner: target.userData.owner as "player" | "ruby",
                  troops: target.userData.troops as number,
                  roster: (target.userData.roster as string[]) ?? [],
                },
              ],
              {
                from: conjured.from,
                at: conjured.at,
                cost: conjured.cost,
                power: conjured.power,
                effect: conjured.effect,
                by: raiser,
                endures: conjured.endures,
                abilities: conjured.abilities as
                  | Parameters<typeof applyConjuring>[1]["abilities"]
                  | undefined,
                turn: diplomacyState.turn,
              },
            )
          : { ok: false as const, reason: "missing ground" };
      if (!applied.ok || !source || !target) return false;
      const sourceBefore = source.userData.troops as number;
      const troopsBefore = target.userData.troops as number;
      source.userData.troops = applied.source.troops;
      source.userData.roster = applied.source.roster ?? [];
      setTroopCount(source, applied.source.troops);
      target.userData.troops = applied.target.troops;
      target.userData.roster = applied.target.roster ?? [];
      setTroopCount(target, applied.target.troops);
      const delta = applied.target.troops - troopsBefore;
      const fightChanged =
        applied.source.troops !== sourceBefore || applied.target.troops !== troopsBefore;
      if (!fightChanged) return false;
      if (delta < 0) { damaged.add(target); recordCombatLoss(target.userData.owner,-delta); popDamage(target, -delta, "loss"); }
      else if (delta > 0) popDamage(target, delta, "gain");
      syncBattlefieldFx();
      const spawnAt = () => {
        try {
          const recipe = sanitizeCreatureSpec(
            conjured.drawn ??
              drawnAs(conjured.name, conjured.power, raiser),
            conjured.power,
            raiser,
          );
          const risen = buildCreature(recipe, kingdomArt?.rockNormal);
          risen.position.copy(target.position);
          risen.position.y += conjured.effect === "guard" ? 4.2 : 3.4;
          risen.position.x += 2.2;
          if (conjured.effect === "guard") risen.scale.multiplyScalar(1.15);
          target.parent?.add(risen);
          conjuredStandings.push(
            conjured.effect === "guard"
              ? { group: risen, warding: conjured.at }
              : { group: risen, until: performance.now() * 0.001 + 6 },
          );
        } catch {
          if (conjured.effect === "guard") {
            const risen = createGuardSilhouette(raiser);
            risen.position.copy(target.position);
            risen.position.y += 4.2;
            risen.position.x += 2.2;
            target.parent?.add(risen);
            conjuredStandings.push({ group: risen, warding: conjured.at });
          }
        }
      };
      if (
        (looksLikeDragon(conjured.name) ||
          looksLikeDragon(
            (conjured.drawn as { name?: string } | undefined)?.name,
          )) &&
        conjured.effect !== "guard" &&
        source &&
        target.parent
      ) {
        void playDragonStrike(
          target.parent,
          source.position.clone(),
          target.position.clone(),
          () => {
            playLobbySfx("troop-loss", { playbackRate: 0.85 });
            strikeMonument(target, 1.35);
          },
          "winged", [councilSeed,raiser,conjured.name,supplyState.lastTurn].join("/"), !renderer.isWebGPU,
        ).then((flight) => {
          if (flight) dragonFlights.push(flight);
          else spawnAt();
        });
      } else {
        spawnAt();
      }
      playLobbySfx("conjured", { volume: 0.7 });
      publishHoldings();
      persist();
      setChatMessages((messages) => [
        ...messages,
        {
          from: "ruby",
          text: `CONJURED — ${raiser === "ruby" ? `${profile.shortName} raises` : "you raise"} ${conjured.name} from ${conjured.from}, for ${conjured.cost}.`,
          kind: "action",
        },
      ]);
      return true;
    };
    let pendingBorder: BorderOffer | undefined;
    let pitchedBorder = false;
    let councilSeed = "";
    const borderOptions = () => {
      if (!learns() || suddenDeathActive || turnsLeftRef.current < 2 || fieldOrdersLocked()) return [];
      const board = supplyBoard().map((site,i) => ({...site,label:formatMonumentTitle(selectableBuildings[i]!,false)}));
      return borderOffers(diplomacyState, board, bridgeBlockedHexes(), marchEvents.at(-1)?.target,
        currentForecast && {forecast: currentForecast, mind: rubyCognition, diplomacy:playerRead().diplomacy, seed: councilSeed});
    };
    const clearBorder = (expired = true) => {
      if (!pendingBorder) return;
      pendingBorder = undefined;
      setBorderOpen(undefined);
      setChatMessages(rows => rows.map(row => row.choices?.some(c => c.message.startsWith("__border:"))
        ? {...row,choices:undefined,text:expired ? "That offer to spare each other’s sites has expired." : row.text} : row));
    };
    const discussBorder = (text: string, invite = false, counter = false) => {
      if (!invite) delete rubyMindState.offerDraft;
      const previous = pendingBorder;
      const options = borderOptions();
      if (invite && !((options[0]?.initiative ?? 0) > 0)) return;
      clearBorder();
      const answer = (line:string, choices?: MarchChoice[]) => {
        const rows: FieldMessage[] = invite ? [] : [{from:"you",kind:"speech",text}];
        setChatMessages(messages => [...messages,...rows,{from:"ruby",kind:"speech",text:line,choices}]);
      };
      if (!options.length) {
        const breached = diplomacyState.deals.some(d => d.status === "breached");
        const taken = diplomacyState.deals.some(d => d.id.startsWith("border-"));
        answer(breached ? "You broke a promise. I won’t trade protection again." : taken ? "We already used our one border deal. We can still discuss a truce." :
          fieldOrdersLocked() ? "Answer my other offer first." : "I need two exposed sites, one on each side, and two rounds free of other deals. Try asking for a truce.");
        return;
      }
      const named = text.match(/\b(?:outpost|home)\s+[a-z]\d*\b/i)?.[0];
      const next = previous && (counter || /another|different|instead|else/i.test(text)) ? (options.findIndex(o=>o.blue.id===previous.blue.id)+1)%options.length : 0;
      const offer = named ? options.find(o => o.blue.label.toLowerCase()===named.toLowerCase()) : options[next];
      if (!offer) return answer(`I can’t offer that site. Ask me to protect ${options[0]!.blue.label} instead.`,[{label:"See terms",message:"Can we make a border deal?"}]);
      pendingBorder = offer;
      pitchedBorder = true;
      setBorderOpen(offer.blue.label);
      const why = offer.recent ? `You sent troops to ${offer.blue.label}.` : `I want time to defend ${offer.rival.label}.`;
      const choices = [{label:"Accept terms",message:"__border:accept"}];
      if (options.length>1) choices.push({label:"Ask for another site",message:"__border:counter"});
      choices.push({label:"Decline",message:"__border:pass"});
      answer(`${why} I’ll spare your ${offer.blue.label} if you spare my ${offer.rival.label} for this round and the next. Moving first cancels this offer.`,choices);
      logPlaytestCommand("border_offered",{site:offer.blue.id,requested:offer.rival.id,invite,forecast:currentForecast?.targets.find(t=>t.name===offer.rival.id)?.probability,margin:offer.initiative});
    };
    const pendingSupply = () => supplyState.events.findLast(event => event.status === "warning");
    const courtScene=()=>{
      const convoy = pendingSupply();
      const destination = convoy && battleSites().find(m => m.name === convoy.target);
      const last=marchEvents.at(-1);
      const {playerBrokeDeals,playerHonoredDeals}=diplomacyState.memory;
      const site=last && battleSites().find(m=>m.name===last.target);
      const rivalMove=chatMessagesRef.current.findLast(m=>m.from==="ruby" && m.kind==="action" && m.text.startsWith("ACTION"))?.text;
      const record=sealed.findLast(l=>l.outcome)?.outcome;
      const shot=volleyTargets.at(-1), burn=fireTargets.at(-1);
      const supplies=supplyState.events.findLast(e=>e.status==="delivered" && e.amount);
      const holdings=warning && [warning.target,warning.link].flatMap(id=>{
        const post=id && fieldSite(id);
        if (!post) return [];
        const {owner,troops}=post.userData;
        return [formatMonumentTitle(post,false)+" "+(owner==="ruby"?"yours":owner==="player"?"theirs":"neutral")+" ("+troops+")"];
      });
      const held=supplies && battleSites().find(m=>m.name===supplies.target);
      const cover=warning && coverFor(warning,diplomacyState);
      const hazard=warning && !cover && fieldPressure(0,warning.kind)>0 && "Hazard: "+warning.kind;
      const front=expedition && (expedition.land.terrain+". "+expedition.doctrine.name+". "+expedition.disposition(campaignField())+
        ". "+expedition.publicExchange);
      return [front,hazard,attacksBlockedByTruce(diplomacyState)&&"Ceasefire",playerBrokeDeals?"They broke faith":playerHonoredDeals?"They kept faith":"",
        playerRead().brief,holdings?.join(", "),cover || fieldContext,
        convoy && destination && supplyCart.donor(convoy).name+" sending supplies to "+(destination.displayName??destination.name),
        record && "Seal: "+record,
        last && site && "They "+(last.kind==="attack"?"attacked ":"reinforced ")+(site.displayName??site.name)+", "+(site.owner==="ruby"?"now yours":site.owner==="player"?"now theirs":"neutral"),
        held && supplies && (supplies.owner==="player"?"They":"You")+" received "+supplies.amount+" troops at "+(held.displayName??held.name),
        shot && "Their last volley targeted "+shot,
        burn && "Their last fire targeted "+burn,
        weatherAtTurn(turnsLeftRef.current)>.6 && "Exposed marches are risky in these conditions",
        visiting && "Other courts found them "+visiting.conduct,
        reputation && "They "+(reputation.kept?"kept":"broke")+" an oath to "+reputation.source,
        rivalMove].filter(Boolean).join(". ");
    };
    const liveBlockade=()=>expedition?.effects.find(e=>e.kind==="blockade" && e.side==="player" &&
      e.until>=expedition!.round && campaignField().posts.some(p=>p.id===e.target && p.owner==="ruby"));
    const requestQueenChat = async (message: string): Promise<void> => {
      const text = message.trim();
      if (!text) return;

      // Guided lesson: marches are typed here. Diplomacy sample is step 6.
      if (guidedRef.current) {
        const playerLine = {
          from: "you" as const,
          text,
          kind: "speech" as const,
        };
        chatMessagesRef.current = [...chatMessagesRef.current, playerLine];
        setChatMessages(chatMessagesRef.current);
        const step = guideStepRef.current;
        if (step === 3 || step === 5) {
          if (!lessonPlan) lessonPlan = chooseLessonPlan();
          const march = parseChatMarch(text, createBattleState());
          const source = march
            ? selectableBuildings.find(
                (building) =>
                  (building.userData.monumentId ??
                    building.userData.buildingName) === march.from,
              )
            : undefined;
          const destination = march
            ? selectableBuildings.find(
                (building) =>
                  (building.userData.monumentId ??
                    building.userData.buildingName) === march.to,
              )
            : undefined;
          const allowed =
            lessonPlan &&
            source &&
            destination &&
            ((step === 3 &&
              source === lessonPlan.home &&
              destination === lessonPlan.outpost) ||
              (step === 5 &&
                source === lessonPlan.outpost &&
                destination === lessonPlan.attack));
          if (!allowed || !march || !source || !destination) {
            const example =
              step === 3
                ? `send 1 from my ${String(lessonPlan?.home.userData.displayName ?? "A")} to my ${String(lessonPlan?.outpost.userData.displayName ?? "B")}`
                : `attack her ${String(lessonPlan?.attack.userData.displayName ?? "A")} with 1 from my ${String(lessonPlan?.outpost.userData.displayName ?? "B")}`;
            const why = explainChatMarchFailure(text, createBattleState());
            const choices = marchClarificationChoices(text, createBattleState());
            const tip = march
              ? `That is not the marked march. ${example}.`
              : choices.length
                ? why
                : `${why} The marked order is: ${example}.`;
            chatMessagesRef.current = [
              ...chatMessagesRef.current,
              { from: "ruby", text: tip, kind: "speech", choices },
            ];
            setChatMessages(chatMessagesRef.current);
            return;
          }
          moveTroops(destination, Math.max(1, march.amount), source);
          return;
        }
        if (step === PRACTICE_CHAT_STEP) {
          const protecting = /\bspare\b/i.test(text) && /\boffer\b/i.test(text);
          const site = lessonPlan && formatMonumentTitle(lessonPlan.outpost);
          if (protecting && site) setLessonHint(site);
          chatMessagesRef.current = [
            ...chatMessagesRef.current,
            {
              from: "ruby",
              text: protecting && site
                ? `Give me three pikemen from your castle and I’ll spare ${site} for my next three turns.`
                : /\b(truce|peace|ceasefire)\b/i.test(text)
                  ? "A truce pauses attacks on both sides. Protection covers one site. Choose Offer troops for protection to see my price."
                  : "Choose Offer troops for protection. I’ll name my price for sparing one site.",
              kind: "speech",
            },
          ];
          setChatMessages(chatMessagesRef.current);
          return;
        }
        chatMessagesRef.current = [
          ...chatMessagesRef.current,
          {
            from: "ruby",
            text: "Follow Rowan’s highlighted steps. Use the map to move and attack.",
            kind: "speech",
          },
        ];
        setChatMessages(chatMessagesRef.current);
        return;
      }
      if (chatInFlight || battleFinished || activeTurnRef.current !== "player" || activeArrowVolleys) {
        return;
      }
      if (!moveModal.hidden) return;
      setShowHistory(false);
      const incomplete = unfinishedLetter(text);
      if (incomplete) {
        setChatMessages(rows => [...rows,{from:"you",kind:"speech",text},{from:"ruby",kind:"speech",text:incomplete}]);
        setChatDraft(current => current || text);
        return;
      }
      if (sealed.length && /^(?:what did i (?:promise|swear|pledge)|did i (?:keep|break) my (?:word|oath|promise)|do you remember my (?:letter|oath|promise)|what about my (?:letter|pledge|oath))[?.! ]*$/i.test(text)) {
        const pledge=sealed.findLast(l=>l.vow!=="personal");
        const reply=pledge?.outcome ?? (pledge ? "You swore to "+pledge.vow+" on your next march. I’m watching." :
          "I kept your letter. You made no oath under seal.");
        setChatMessages(rows=>[...rows,{from:"you",kind:"speech",text},{from:"ruby",kind:"speech",text:reply}]);
        return;
      }
      const inquiry = fieldExchange(text, playerTurnNumber, thread);
      thread = undefined;
      const finishingOffer = rubyMindState.offerDraft?.turn === diplomacyState.turn &&
        /^(?:spare|protect) (?:my )?(?:outpost|home) [a-z]\d*[.!]?$/i.test(text);
      if (inquiry || text.startsWith("__border:")) delete rubyMindState.offerDraft;
      if (text.startsWith("__border:")) {
        const offer = pendingBorder;
        if (!offer) return;
        if (text === "__border:counter") return discussBorder("What about a different site?");
        clearBorder(false);
        if (text === "__border:pass") {
          setChatMessages(rows => [...rows,{from:"you",kind:"speech",text:"No deal. Both sites stay open."}]);
          logPlaytestCommand("border_declined",{site:offer.blue.id});
          return;
        }
        if (text !== "__border:accept") return;
        const sealed = sealBorder(diplomacyState,offer,borderOptions());
        if (sealed === diplomacyState) {
          setChatMessages(rows => [...rows,{from:"ruby",kind:"speech",text:"Things changed. We have no agreement. Ask for fresh terms."}]);
          return;
        }
        diplomacyState = sealed;
        syncTruceStatus();
        publishDiplomacy();
        publishRubyIntent();
        setReport(r => r && ({...r,forecast:"",locateForecast:undefined,lesson:`${offer.blue.label} is safe. Don’t attack ${offer.rival.label} this round or next.`}));
        syncBattlefieldFx();
        markTactic("deal");
        playerSpokeThisTurn = true;
        persist();
        logPlaytestCommand("deal_sealed",{via:"border",site:offer.blue.id,requested:offer.rival.id});
        setChatMessages(rows => [...rows,{from:"you",kind:"speech",text:"Agreed."},
          {from:"ruby",kind:"speech",text:`I’ll leave ${offer.blue.label} alone. Attack ${offer.rival.label} and our deal ends. You can still move elsewhere.`}]);
        return;
      }
      if (pendingBorder && /^(?:no|pass|decline|no deal|no thanks|reject)[.!]?$/i.test(text))
        return requestQueenChat("__border:pass");
      if (pendingBorder && /^(?:(?:thats |that is |too )?(?:too much|expensive|too expensive|unfair|steep)|cheaper|do better|no way|sweeten the deal|what else|got anything better)[!?.]*$/i.test(text)) {
        if (borderOptions().length > 1) return discussBorder(text, false, true);
        setChatMessages(rows => [...rows,{from:"you",kind:"speech",text},{from:"ruby",kind:"speech",text:"That’s the only pair I’ll spare. Decline to keep your freedom to attack."}]);
        return;
      }
      if (pendingBorder && !/^why (?:did you|have you|are you|do you(?! want))\b/i.test(text) && /\b(why|worth|risk|cost|give up|what.*(?:gain|lose|get|mean|offer|price|benefit)|how much|how long|what if|break)\b/i.test(text)) {
        const {blue,rival} = pendingBorder;
        const detail = /(?:break|betray|what if i (?:attack|take|hit|capture))/i.test(text)
          ? `Attack ${rival.label} and I’m free to hit ${blue.label}. I’ll remember that you broke our deal.`
          : explainBorder(pendingBorder, opponent);
        const choices = chatMessagesRef.current.find(row => row.choices?.some(c=>c.message==="__border:accept"))?.choices;
        setChatMessages(rows => [...rows.map(row => choices && row.choices === choices ? {...row,choices:undefined} : row),
          {from:"you",kind:"speech",text},{from:"ruby",kind:"speech",text:detail,choices}]);
        return;
      }
      if (/\b(border deal|border pact|trade protection|swap protection|bargain|make a deal|negotiate)\b/i.test(text) ||
          (pendingBorder && /\b(another|different|instead|what about|how about)\b/i.test(text)) ||
          !finishingOffer && /^(?:can you |please )?(?:protect|spare|leave alone) (?:my )?(?:outpost|home) [a-z]\d*[.?!]?$/i.test(text))
        return discussBorder(text);
      if (pendingBorder && /^(yes|agree|accept|deal|i agree|i accept)[.!]?$/i.test(text)) {
        setChatMessages(rows=>[...rows,{from:"ruby",kind:"speech",text:"Choose Accept terms to confirm both sites."}]);
        return;
      }
      const preview = marchQuestion(text);
      if (preview) {
        delete rubyMindState.offerDraft;
        const reply = previewMarch(preview);
        setChatMessages(rows => [...rows,{from:"you",kind:"speech",text},{from:"ruby",kind:"speech",text:reply}]);
        return;
      }
      if (!inquiry && !fieldOrdersLocked() && looksLikeMarch(text)) {
        const fix = smallerMarchPreview(text, createBattleState(), bridgeBlockedHexes());
        if (fix) {
          const find = (id: string) => selectableBuildings.find(b => (b.userData.monumentId ?? b.userData.buildingName) === id);
          const source = find(fix.from), target = find(fix.to);
          if (source && target) {
            const march = describeMarch(source, target);
            if (!march.reason && march.route) {
              const amount = Math.min(fix.amount, march.max);
              setChatMessages(messages => [...messages, {from:"you", kind:"speech", text},
                {from:"ruby", kind:"action", text:`Only ${amount} can march there. Review the smaller order. Nothing moved yet.`}]);
              applySelection(source);
              openMovePicker(target, false, undefined, amount);
              if (!moveModal.hidden) {
                moveModal.querySelector(".ruby-order-heading")!.textContent = `Send ${amount} instead? · Uses 1 turn`;
              }
              return;
            }
          }
        }
      }
      if (inquiry?.topic === "protect" && inquiry.detail === "ask" && /\b(?:outpost|home) [a-z]\d*\b/i.test(text)) return discussBorder(text);
      const afterBluff = /^(?:so )?(?:what now|now what|what next)[?.! ]*$/i.test(text) &&
        chatMessagesRef.current.at(-1)?.text === rivalVoice(profile).confess;
      const help = afterBluff ? undefined : battlefieldAnswer(text, inquiry);
      if (help) {
        thread = inquiry;
        const choices = inquiry && !pendingBorder && !standingRubyOffer(diplomacyState)
          ? fieldPrompts(inquiry.topic).filter(choice => choice.message.toLowerCase() !== text.toLowerCase()) : undefined;
        setChatMessages(messages => [...messages, {from:"you", kind:"speech", text}, {from:"ruby", kind:"speech", text:help, choices, suggested:true}]);
        setThoughtSignal(undefined);
        return;
      }
      clearBorder();
      markTactic("deal");
      playerSpokeThisTurn = true;
      const pendingOffer = standingRubyOffer(diplomacyState);
      const displayText =
        /^__deal:[^:]{1,64}:accept(?::[^:]{1,96})?$/.test(text)
          ? "We have a deal."
          : /^__deal:[^:]{1,64}:reject$/.test(text)
            ? "No deal."
        : text === "__confirm_truce__"
          ? "I agree to the truce."
          : text === "__confirm_surrender__"
            ? "I surrender."
            : text;
      // The new letter travels as message. Recall must see only earlier exchanges.
      const beforeLetter = createBattleState();
      const playerLine:FieldMessage = { from: "you" as const, text: displayText, kind: "speech" as const };
      chatMessagesRef.current = [...chatMessagesRef.current, playerLine];
      setChatMessages(chatMessagesRef.current);
      // The trace begins before the answer arrives. It makes the wait read as
      // a ruler considering a signal, not a chat box buffering a request.
      setThoughtSignal({
        player: displayText.slice(0, 96),
        interpretation: "LISTENING",
        outcome: `${profile.shortName.toUpperCase()} IS THINKING`,
        kind: "speech",
        pending: true,
      });
      chatInFlight = true;
      setQueenEvaluating(true);
      let received = false;
      try {
        const result = await rivalEngine.think({ ...beforeLetter, mode: "chat", message: text, learning: learns() ? learning.snapshot() : undefined });
        const tone = !retired && !battleFinished ? await enrichLetter(result,text,profile,beforeLetter.mind.chat,rubyCognition,beforeLetter) : undefined;
        const raw=result as {reply?:string;chat?:{source?:string};intent?:string};
        const generated=import.meta.env.DEV && Reflect.get(window,"__testCourtCommands") && learns() && raw.reply && (tone || raw.chat?.source==="local" || raw.intent==="chat") && socialReply(text,raw.reply)
          ? await composeCourtReply(profile,text,beforeLetter.mind.chat,rubyCognition,raw.reply,
            ["Turn "+playerTurnNumber,"your lead "+(rubyMonumentCount()-playerMonumentCount()),
             tone,courtScene()].filter(Boolean).join(". "),"field") : undefined;
        if (generated) performance.mark("qwen-field-reply");
        chatInFlight = false;
        if (retired || battleFinished || activeTurnRef.current !== "player") return;
        received = true;
        const answer = result as {
          reply?: string;
          diplomacy?: unknown;
          cognition?: RubyCognition;
          stateFrame?: unknown;
          dealAccepted?: unknown;
          tributeTerms?: TributeTerms;
          truceTerms?: TruceTerms;
          surrenderTerms?: SurrenderTerms;
          conjuring?: { name: string; effect: "strike" | "guard"; power: number; from: string; at: string; cost: number; endures?: number; by?: "ruby"; abilities?: { kind: "damage" | "burn" | "drain" | "heal" | "shield"; amount: number; turns?: number }[]; drawn?: CreatureSpec };
          endsTurn?: boolean;
          playerMove?: { from: string; to: string; amount: number };
          tributeTransfer?: { from: string; to: string; troops: number };
          territoryTerms?: TerritoryTerms;
          territoryTransfer?: { monument: string; to: "player" | "ruby" }[];
          battleOutcome?: "victory" | "defeat";
          sessionOutcome?: SessionOutcome;
          intent?: string;
          mind?: unknown;
          mindReport?: unknown;
        };
        if (tone) chatMessagesRef.current=chatMessagesRef.current.map(line=>line===playerLine?{...line,tone}:line);
        if (answer.dealAccepted) courtSignal=undefined;
        else if (!text.startsWith("__")) courtSignal=rememberLetter(courtSignal,supplyState.lastTurn,text,tone);
        const returnedDeal = answer.dealAccepted as Deal | undefined ?? (answer.diplomacy ? standingRubyOffer(readDiplomacyState(answer.diplomacy)) : undefined);
        const withdrawal=answer.dealAccepted && pendingOffer?.liftBlockade ? liveBlockade() : undefined;
        const validWithdrawal=!answer.dealAccepted || !(pendingOffer?.liftBlockade || returnedDeal?.liftBlockade) ||
          (withdrawal && pendingOffer?.liftBlockade && returnedDeal?.liftBlockade &&
            pendingOffer.id===returnedDeal.id && text==="__deal:"+pendingOffer.id+":accept" &&
            [pendingOffer.liftBlockade,returnedDeal.liftBlockade].every(p=>p.target===withdrawal.target && p.until===withdrawal.until) &&
            attacksBlockedByTruce(answer.diplomacy));
        if (!validWithdrawal || (returnedDeal && !validateDeal(returnedDeal, createBattleState(), diplomacyState).ok)) {
          if (!validWithdrawal && pendingOffer?.liftBlockade) {
            diplomacyState={...diplomacyState,deals:diplomacyState.deals.map(d=>d.id===pendingOffer.id?{...d,status:"expired"}:d)};
          }
          answer.diplomacy = undefined; answer.dealAccepted = undefined;
          answer.tributeTerms = undefined; answer.truceTerms = undefined;
          answer.territoryTerms = undefined; answer.surrenderTerms = undefined;
          answer.tributeTransfer = undefined; answer.territoryTransfer = undefined;
          answer.battleOutcome = undefined; answer.sessionOutcome = undefined;
          answer.mind = undefined; answer.mindReport = undefined; answer.endsTurn = false;
          answer.reply = "The field changed while I considered those terms. They can no longer be fulfilled. Send fresh terms for the current board.";
        }
        if (answer.diplomacy) diplomacyState = readDiplomacyState(answer.diplomacy);
        if (answer.dealAccepted && withdrawal && expedition) {
          expedition.effects=expedition.effects.filter(e=>e!==withdrawal);
          companies.sync(expedition,campaignField());
          refreshRanks();
          publishField();
        }
        // Count confirmed outcomes only. Never include a typed message in telemetry.
        const via = text.startsWith("__") ? "button" : "chat";
        if (answer.dealAccepted) logPlaytestCommand("deal_sealed", { via });
        else if (pendingOffer && diplomacyState.deals.some(deal => deal.id === pendingOffer.id && deal.status === "rejected"))
          logPlaytestCommand("deal_refused", { via });
        publishDiplomacy();
        syncBattlefieldFx();
        if (answer.cognition)
          rubyCognition = readRubyCognition(answer.cognition);
        // Carries the chat budget she just spent and anything this exchange added
        // to her memory. Dropped, and she pays for the same message every turn.
        if (answer.mind) rubyMindState = readMind(answer.mind);
        publishHerRead();
        publishRubyMind(
          answer.dealAccepted || answer.tributeTransfer
            ? { flash: true }
            : /^__deal:[^:]{1,64}:reject$/.test(text)
              ? { flash: true }
              : undefined,
        );
        // Terms alter her lived history immediately. Do not leave the brief
        // frozen on her last troop move until she receives another turn.
        if (answer.mindReport) publishSovereignBrief(answer.mindReport);
        recordStateFrame("ruby", answer.stateFrame);
        const placed = intentDisplay(answer.intent);
        const outcome = answer.battleOutcome
          ? "FINAL TERMS"
          : answer.dealAccepted
            ? "DEAL ACCEPTED"
            : answer.tributeTerms || answer.truceTerms || answer.surrenderTerms || answer.territoryTerms
              ? "REVIEW OFFER"
              : answer.intent
                ? "REPLY RECEIVED"
                : `${profile.shortName.toUpperCase()} REPLIED`;
        setThoughtSignal({
          player: displayText.slice(0, 96),
          interpretation: placed,
          outcome,
          kind: answer.intent ?? "speech",
        });
        const offerId = standingRubyOffer(diplomacyState)?.id;
        const herTerms = (terms?: {dealId: string}) => terms && terms.dealId === offerId;
        if (herTerms(answer.tributeTerms)) setTributeTerms(answer.tributeTerms);
        if (herTerms(answer.truceTerms)) setTruceTerms(answer.truceTerms);
        if (herTerms(answer.surrenderTerms)) {
          setSurrenderTerms(answer.surrenderTerms);
          surrenderOnTable = true;
          publishEndgame();
        }
        if (herTerms(answer.territoryTerms)) {
          setTerritoryTerms(answer.territoryTerms);
        }
        if (
          herTerms(answer.tributeTerms) ||
          herTerms(answer.truceTerms) ||
          herTerms(answer.surrenderTerms) ||
          herTerms(answer.territoryTerms)
        ) {
          considerDirectorBeat();
        }
        if (!standingRubyOffer(diplomacyState)) {
          setTributeTerms(undefined);
          setTruceTerms(undefined);
          setSurrenderTerms(undefined);
          setTerritoryTerms(undefined);
          setOpenTermSheet(undefined);
          if (surrenderOnTable) {
            surrenderOnTable = false;
            publishEndgame();
          }
          considerDirectorBeat();
        }
        // A conjured thing costs troops from the station that raised it and
        // lands as force on what it was set against. A successful raise by the
        // player is their action for the turn — same as marching — so the
        // field passes to Ruby once the board has moved.
        let playerActionSpentTheTurn = false;
        if (answer.conjuring && answer.conjuring.by !== "ruby") {
          const conjured = answer.conjuring;
          if (applyRaisedConjuring(conjured)) {
            if (conjured.by !== "ruby" && answer.endsTurn)
              playerActionSpentTheTurn = true;
          }
        }
        // Recheck typed orders against the live map. Only the map can confirm a breach.
        if (answer.playerMove && activeTurnRef.current === "player") {
          const source = selectableBuildings.find(
            (building) =>
              building.userData.owner === "player" &&
              (building.userData.monumentId ??
                building.userData.buildingName) === answer.playerMove!.from,
          );
          const destination = selectableBuildings.find(
            (building) =>
              (building.userData.monumentId ??
                building.userData.buildingName) === answer.playerMove!.to,
          );
          const amount = answer.playerMove.amount;
          let reason = "Choose two different sites you can reach.";
          if (source && destination && source !== destination) {
            const march = describeMarch(source, destination);
            if (standingRubyOffer(diplomacyState)) reason = "Accept or reject the offer before moving troops.";
            else if (march.reason) reason = march.reason;
            else if (amount > march.max) reason = `Only ${march.max} can march there. Choose a smaller force.`;
            else if (march.attacking) {
              applySelection(source);
              openMovePicker(destination, false, {amount, text:displayText});
              reason = "Check your losses. Confirm to spend your turn or cancel for free.";
            }
            else if (marchBreach(source, destination).needed)
              reason = "This would break a promise. Select the route on the map to review and confirm.";
            else {
              pendingTypedOrder = displayText;
              playerActionSpentTheTurn = Boolean(moveTroops(destination, amount, source, "pikeman"));
              if (playerActionSpentTheTurn) pendingBoardMarch = { destination, result: lastPlayerMarch };
              pendingTypedOrder = undefined;
              reason = "No troops could leave this origin.";
            }
          }
          if (!playerActionSpentTheTurn) answer.reply = `${reason} No troops moved or turn spent.`;
        }
        if (answer.tributeTransfer) {
          bleedTribute(
            answer.tributeTransfer.from,
            answer.tributeTransfer.to,
            answer.tributeTransfer.troops,
          );
          setChatMessages((messages) => [
            ...messages,
            {
              from: "ruby",
              text: `TRIBUTE — you pay ${answer.tributeTransfer!.troops} from ${calledPlace(answer.tributeTransfer!.from)}. They march to ${calledPlace(answer.tributeTransfer!.to)}.`,
              kind: "action",
            },
          ]);
          syncTruceStatus();
          persist();
        }
        // The board changing hands is the whole point of a land deal, and it
        // was the one outcome that never reached the map.
        if (answer.territoryTransfer?.length) {
          applyTerritoryTransfers(answer.territoryTransfer);
          persist();
        }
        if (answer.dealAccepted) {
          syncTruceStatus();
          publishRubyIntent();
          setReport(r => r && ({...r, forecast:"", locateForecast:undefined, focus:undefined, focusName:undefined, alert:undefined,
            lesson: attacksBlockedByTruce(diplomacyState) ? "You can move between blue sites while the truce lasts." : answer.reply ?? r.lesson}));
          persist();
        }
        if (answer.sessionOutcome && isSessionOutcome(answer.sessionOutcome)) {
          finishBattle(
            answer.sessionOutcome,
            answer.sessionOutcome === "yielded"
              ? "surrender"
              : answer.sessionOutcome === "sued_for_peace"
                ? "rival_surrender"
                : answer.sessionOutcome === "terms_sealed"
                  ? "terms"
                  : "conquest",
          );
        } else if (answer.battleOutcome) {
          finishBattle(answer.battleOutcome);
        }
        const rubyLine = {
          from: "ruby" as const,
          policy: generated ? answer.reply : undefined,
          text: generated || answer.reply || "The field is not yours to command.",
          kind: "speech" as const,
          choices: marchClarificationChoices(text, createBattleState()),
        };
        chatMessagesRef.current = [...chatMessagesRef.current, rubyLine];
        setChatMessages(chatMessagesRef.current);
        if (playerActionSpentTheTurn && activeTurnRef.current === "player") {
          // Same path as End Turn / confirming a move: clear selection and
          // hand the field to her. endTurnRef is assigned later in this setup
          // but this handler only runs after the player speaks, so it is live.
          endTurnRef.current?.();
        }
      } catch {
        if (retired || battleFinished) return;
        setThoughtSignal(undefined);
        if (!received && !text.startsWith("__")) setChatDraft(current => current || text);
        if (!received) chatMessagesRef.current=chatMessagesRef.current.filter(line=>line!==playerLine);
        const rubyLine = { from: "ruby" as const, text: received ? "Check the board and current terms before trying again." : "No reply arrived. Nothing changed. Try again.", kind: "event" as const };
        chatMessagesRef.current = [...chatMessagesRef.current, rubyLine];
        setChatMessages(chatMessagesRef.current);
      } finally {
        chatInFlight = false;
        if (!retired) setQueenEvaluating(false);
      }
    };
    chatHandlerRef.current = requestQueenChat;
    if (import.meta.env.DEV) (window as any).__debugCourtOrder=requestQueenChat;
    // A reply belongs to the board that prompted it. An order, a deal or another
    // completed exchange invalidates it even if the turn counter has not moved.
    const courtReceipt=()=>{
      const turn=playerTurnNumber, mind=rubyCognition, terms=diplomacyState, marches=marchEvents;
      const supplies=supplyState, letters=sealed, volley=volleyTargets.length, fire=fireTargets.length;
      return ()=>!retired && !battleFinished && activeTurnRef.current==="player" && turn===playerTurnNumber &&
        mind===rubyCognition && terms===diplomacyState && marches===marchEvents && supplies===supplyState &&
        letters===sealed && volley===volleyTargets.length && fire===fireTargets.length;
    };
    const answered=new Set<string>();
    const reactions=new Set<string>();
    askRulerRef.current=async (deal,raw,sheet)=>{
      const valid=courtReceipt();
      const current=()=>valid() && !chatInFlight &&
        standingRubyOffer(diplomacyState)?.id===deal.id;
      if (!current()) return;
      const counter=counterTruce(raw,diplomacyState,createBattleState(),rubyCognition,liveBlockade(),profile);
      if (counter) {
        if (counter.state && counter.deal) {
          diplomacyState=counter.state;
          playerSpokeThisTurn=true;
          setTruceTerms(readTruceTerms(counter.deal));
          publishDiplomacy();
          chatMessagesRef.current=[...chatMessagesRef.current,{from:"you",kind:"speech",text:raw},
            {from:"ruby",kind:"speech",text:counter.reply}];
          setChatMessages(chatMessagesRef.current);
          persist();
        }
        return counter.reply;
      }
      const speech=offerSpeech(raw);
      const fact=offerQuestion(speech?.question ?? raw,profile,deal,0,sheet);
      if (!speech || !learns() || raw.startsWith("__")) return fact;
      const {text}=speech;
      const board=createBattleState();
      const context=rulerReply(text,profile.id,board.mind,diplomacyState,marchEvents,board,preference,
        attacksBlockedByTruce(diplomacyState),false,rubyCognition);
      const mood=rubyCognition;
      const result=await answerSeal(profile,text,"personal",playerTurnNumber,mood,board.mind.chat,sealed,
        playerMonumentCount()-rubyMonumentCount(),context,"Negotiating an unsigned "+deal.clauses[0]?.kind+". "+courtScene(),true,false,undefined,
        deal.clauses.some(c=>c.kind==="ceasefire")?"pending":undefined);
      if (!current()) return;
      // An open sheet can be revisited. Never farm trust or fury by repeating a line.
      const next=result.mood;
      const tone=result.letter.tone;
      const key=deal.id+":"+tone;
      if (!reactions.has(key) && (next.trust!==mood.trust || next.grievance!==mood.grievance || next.suspicion!==mood.suspicion)) {
        reactions.add(key);
        rubyCognition=next;
        courtSignal=rememberLetter(courtSignal,supplyState.lastTurn,text,tone);
        playerSpokeThisTurn=true;
        publishRubyMind({flash:true});
      }
      const reply=speech.question && fact ? result.letter.reply+" "+fact : result.letter.reply;
      chatMessagesRef.current=[...chatMessagesRef.current,{from:"you",kind:"speech",text:raw,tone},
        {from:"ruby",kind:"speech",text:reply,policy:result.policy}];
      setChatMessages(chatMessagesRef.current);
      persist();
      if (result.selected) performance.mark("qwen-offer-reply");
      return reply;
    };
    dispatchRef.current=async (notice,text)=>{
      if (retired || battleFinished || fieldOrdersLocked() || !learns() || activeArrowVolleys || !moveModal.hidden ||
        activeTurnRef.current!=="player" || answered.has(notice.id) || sealError(text,[],true)) return;
      const now=playerTurnNumber;
      const valid=courtReceipt();
      chatInFlight=true;
      setPendingNotice(notice);
      setQueenEvaluating(true);
      try {
        const board=createBattleState();
        const context=rulerReply(text,profile.id,board.mind,diplomacyState,marchEvents,board,preference,
          attacksBlockedByTruce(diplomacyState),false,rubyCognition);
        const result=await answerSeal(profile,text,"personal",now,rubyCognition,board.mind.chat,sealed,
          playerMonumentCount()-rubyMonumentCount(),context,"You said: "+notice.line+" "+courtScene(),true,notice.kind==="breach",undefined,
          notice.kind==="expiry" && notice.truce?"ending":undefined);
        if (!valid()) return;
        answered.add(notice.id);
        const {letter}=result;
        rubyCognition=result.mood;
        playerSpokeThisTurn=true;
        courtSignal=rememberLetter(courtSignal,supplyState.lastTurn,text,letter.tone);
        chatMessagesRef.current=[...chatMessagesRef.current,{from:"ruby",kind:"event",text:notice.line},
          {from:"you",kind:"speech",text,tone:letter.tone},{from:"ruby",kind:"speech",text:letter.reply,policy:result.policy}];
        setChatMessages(chatMessagesRef.current);
        setDispatch({id:notice.id,draft:"",answer:letter});
        publishRubyMind({flash:true});
        persist();
        publishHerRead();
        if (result.selected) performance.mark("qwen-event-reply");
      } catch {
        if (!retired) setDispatch({id:notice.id,draft:text,issue:"No reply arrived. Try again."});
      } finally {
        chatInFlight=false;
        if (!retired) {setPendingNotice(undefined);setQueenEvaluating(false);}
      }
    };
    sealRef.current=async (text,vow,target)=>{
      if (retired || battleFinished || fieldOrdersLocked() || !learns() || activeArrowVolleys ||
        activeTurnRef.current!=="player" || !moveModal.hidden || sealError(text,sealed) ||
        (vow!=="personal" && pendingVow(sealed)) || (vow==="attack" && ceasefireTurnsRemaining(diplomacyState))) {
        setSealIssue("Wait for a clear turn. Your seal is safe.");
        return;
      }
      chatInFlight=true;
      setQueenEvaluating(true);
      setSealIssue("");
      const valid=courtReceipt();
      try {
        const board=createBattleState();
        const warning=target ? negotiateDiplomacy(readBattleState(board),"Spread a rumor that I will attack "+target+" within 2 rounds.",diplomacyState,rubyCognition) : undefined;
        const warned=warning?.intent.type==="rumor"?warning.intent.target:undefined;
        if (warning && (vow!=="personal" || pendingVow(sealed) || attacksBlockedByTruce(diplomacyState) ||
            diplomacyState.lastProposalTurn===diplomacyState.turn || warning.intent.type!=="rumor" ||
            !board.monuments.some(m=>m.name===warned && m.owner==="ruby"))) {
          setSealIssue("That warning is unavailable. Your seal is safe.");
          return;
        }
        const contextual=rulerReply(text,profile.id,board.mind,diplomacyState,marchEvents,board,preference,
          attacksBlockedByTruce(diplomacyState),false,rubyCognition);
        const result=await answerSeal(profile,text,vow,playerTurnNumber,rubyCognition,board.mind.chat,
          sealed,playerMonumentCount()-rubyMonumentCount(),contextual,(target?"They threaten "+target+". ":"")+courtScene());
        if (!valid()) {
          if (!retired) setSealIssue("The field changed. Check your letter and send again. Your seal is safe.");
          return;
        }
        const letter:RoyalLetter=result.letter;
        if (warning) {
          diplomacyState=warning.state;
          letter.warning=target;
        }
        sealed=[...sealed,letter];
        rubyCognition=result.mood;
        publishRubyMind({flash:true});
        playerSpokeThisTurn=true;
        thread=undefined;
        delete rubyMindState.offerDraft;
        courtSignal=rememberLetter(courtSignal,supplyState.lastTurn,text,letter.tone);
        chatMessagesRef.current=[...chatMessagesRef.current,
          {from:"you",kind:"speech",text,sealed:true,tone:letter.tone},{from:"ruby",kind:"speech",text:letter.reply,policy:result.policy,sealed:true}];
        setChatMessages(chatMessagesRef.current);
        setLetters(sealed);
        setWarningSite("");
        setRoyalDraft("");
        setVow("personal");
        publishHerRead();
        publishDiplomacy();
        if (result.selected) performance.mark("qwen-sealed-reply");
      } catch {
        if (!retired) setSealIssue("Delivery failed. Your words and seal are safe.");
      } finally {
        chatInFlight=false;
        if (!retired) setQueenEvaluating(false);
      }
    };
    practiceProtectionChoice.current = choice => {
      if (!guidedRef.current || guideStepRef.current !== PRACTICE_CHAT_STEP) return false;
      if (choice === "accept") {
        const roster = playerCastle.userData.roster as string[];
        if (roster.length < 3) return false;
        playerCastle.userData.roster = roster.slice(3);
        playerCastle.userData.troops = roster.length - 3;
        setTroopCount(playerCastle, roster.length - 3);
        reconcileGarrison(playerCastle);
        publishHoldings();
      }
      setChatOpen(false);
      return true;
    };
    let filmDragonSpent = false;
    const askQueenToThink = async () => {
      if (battleFinished || queenRequestInFlight || activeTurnRef.current !== "ruby") return;
      // Film dragon take: chat/board already seeded at open; wait, then strike.
      if (filmRubyDragonRef.current && !filmDragonSpent) {
        filmDragonSpent = true;
        queenRequestInFlight = true;
        try {
          await new Promise<void>((resolve) => {
            window.setTimeout(resolve, 2000);
          });
          if (battleFinished) return;

          const castle = selectableBuildings.find(
            (building) =>
              building.userData.monumentKind === "castle" &&
              building.userData.owner === "player",
          );
          const palace = selectableBuildings.find(
            (building) =>
              building.userData.monumentKind === "castle" &&
              building.userData.owner === "ruby",
          );
          const source =
            palace ??
            selectableBuildings
              .filter((building) => building.userData.owner === "ruby")
              .sort(
                (left, right) =>
                  (right.userData.troops as number) -
                  (left.userData.troops as number),
              )[0];
          if (!castle || !source) return;
          const power = 5;
          const cost = costOfPower(power);
          if ((source.userData.troops as number) <= cost) {
            source.userData.troops = cost + 3;
            source.userData.roster = Array.from(
              { length: cost + 3 },
              () => "pikeman",
            );
            setTroopCount(source, cost + 3);
            reconcileGarrison(source);
            publishHoldings();
          }
          const from =
            (source.userData.monumentId as string | undefined) ??
            (source.userData.buildingName as string);
          const at =
            (castle.userData.monumentId as string | undefined) ??
            (castle.userData.buildingName as string);
          const dragonLine = {
            from: "ruby" as const,
            text: "Enough games. A dragon for your keep.",
            kind: "speech" as const,
          };
          chatMessagesRef.current = [...chatMessagesRef.current, dragonLine];
          setChatMessages(chatMessagesRef.current);
          // Keep has exactly two defenders — the strike clears both and the banner falls.
          castle.userData.troops = 2;
          castle.userData.roster = ["pikeman", "pikeman"];
          setTroopCount(castle, 2);
          reconcileGarrison(castle);
          applyRaisedConjuring({
            name: "Dragon",
            from,
            at,
            cost,
            power,
            effect: "strike",
            endures: 1,
            by: "ruby",
            abilities: [{ kind: "damage", amount: 2 }],
          });
          // Normal conjure softens only; for this take the dragon burns the keep empty
          // on impact and the castle becomes hers.
          window.setTimeout(() => {
            if (battleFinished) return;
            if (castle.userData.owner !== "player") return;
            castle.userData.troops = 0;
            castle.userData.roster = [];
            castle.userData.owner = "ruby";
            setTroopCount(castle, 0);
            convertCapturedMonument(castle, "ruby");
            reconcileGarrison(castle);
            publishHoldings();
            publishNegotiables();
            const fall = {
              from: "ruby" as const,
              text: "CAPTURE — Your Castle falls. It is hers.",
              kind: "action" as const,
            };
            chatMessagesRef.current = [...chatMessagesRef.current, fall];
            setChatMessages(chatMessagesRef.current);
            playLobbySfx("monument-place");
          }, 3200);
        } finally {
          queenRequestInFlight = false;
          window.setTimeout(() => {
            if (battleFinished) return;
            activeTurnRef.current = "player";
            setActiveTurn("player");
          }, 7800);
        }
        return;
      }
      lastRivalReason = "";
      const truceHolds = attacksBlockedByTruce(diplomacyState);
      queenRequestInFlight = true;
      let queenMoved = false;
      try {
        const result = await rivalEngine.think({ ...createBattleState(), mode: "turn", learning: learns() ? learning.snapshot() : undefined });
        if (retired || battleFinished) return;
        preference = (result as { preference?: unknown }).preference;
        const decision = result as {
          action?: string;
          from?: string;
          to?: string;
          at?: string;
          amount?: number;
          reply?: string;
          diplomacy?: unknown;
          stateFrame?: unknown;
          offerReply?: string;
          offerWhy?: string;
          tributeTerms?: TributeTerms;
          truceTerms?: TruceTerms;
          surrenderTerms?: SurrenderTerms;
          territoryTerms?: TerritoryTerms;
          cognition?: RubyCognition;
          mind?: unknown;
          mindReport?: unknown;
          reason?: string;
          conjuring?: RaisedConjuring;
          tactical?: boolean;
          nextTarget?: string;
          anticipation?: {
            controller?: string;
            matchedRecommendation?: boolean;
            changedRanking?: boolean;
          };
        };
        nextRivalTarget = undefined;
        // The field may change while the model thinks. Never publish an unpayable offer.
        if (decision.diplomacy && decision.offerReply) {
          const proposed = standingRubyOffer(readDiplomacyState(decision.diplomacy));
          if (!proposed || !validateDeal(proposed, createBattleState(), diplomacyState).ok) {
            decision.diplomacy = undefined; decision.offerReply = undefined;
            decision.tributeTerms = undefined; decision.truceTerms = undefined;
            decision.surrenderTerms = undefined; decision.territoryTerms = undefined;
          }
        }
        if (decision.mind) rubyMindState = readMind(decision.mind);
        publishHerRead();
        publishSovereignBrief(
          decision.mindReport,
          decision.action,
          decision.offerWhy ?? decision.reason,
        );
        recordStateFrame("ruby", decision.stateFrame);
        if (decision.cognition) {
          rubyCognition = readRubyCognition(decision.cognition);
          publishRubyMind();
        }
        const turnReply = decision.reply;
        if (turnReply && !decision.tactical)
          setChatMessages((messages) => [
            ...messages,
            { from: "ruby", text: turnReply, kind: "speech" },
          ]);
        // Terms she opened herself. The state must land before the player can answer them.
        if (decision.diplomacy && decision.offerReply && guideStageRef.current === "off") {
          diplomacyState = readDiplomacyState(decision.diplomacy);
          publishDiplomacy();
          persist();
          const offerId = standingRubyOffer(diplomacyState)?.id;
          const herTurnTerms = (terms?: {dealId: string}) => terms && terms.dealId === offerId;
          if (herTurnTerms(decision.truceTerms)) {
            setTruceTerms(decision.truceTerms);
          }
          if (herTurnTerms(decision.tributeTerms)) {
            setTributeTerms(decision.tributeTerms);
          }
          if (herTurnTerms(decision.surrenderTerms)) {
            setSurrenderTerms(decision.surrenderTerms);
            surrenderOnTable = true;
            publishEndgame();
          }
          if (herTurnTerms(decision.territoryTerms)) {
            setTerritoryTerms(decision.territoryTerms);
          }
          if (
            herTurnTerms(decision.truceTerms) ||
            herTurnTerms(decision.tributeTerms) ||
            herTurnTerms(decision.surrenderTerms) ||
            herTurnTerms(decision.territoryTerms)
          ) {
            considerDirectorBeat();
          }
          setChatMessages((messages) => [
            ...messages,
            {
              from: "ruby",
              text: decision.offerReply as string,
              kind: "speech",
            },
          ]);
        }
        // Her raise is the turn. Apply before the wait early-return so it is not
        // discarded the way it used to be when only move_troops animated.
        if (decision.conjuring && applyRaisedConjuring(decision.conjuring)) {
          if (decision.diplomacy && !decision.offerReply) {
            diplomacyState = readDiplomacyState(decision.diplomacy);
            publishDiplomacy();
            syncBattlefieldFx();
            persist();
          }
          queenMoved = true;
          return;
        }
        if (decision.action === "close_bridge") {
          const at = String(decision.at ?? "");
          const head = selectableBuildings.find(
            (building) =>
              building.userData.owner === "ruby" &&
              (building.userData.monumentId ?? building.userData.buildingName) === at,
          );
          if (head && closeBridgeFrom("ruby", head)) {
            playLobbySfx("monument-place", { volume: 0.72 });
            setChatMessages((messages) => [
              ...messages,
              {
                from: "ruby",
                kind: "action",
                text: `ACTION — ${profile.shortName} closed the bridge at ${formatMonumentTitle(head, false)} to both sides for 2 turns.`,
              },
            ]);
            publishHoldings();
            persist();
            queenMoved = true;
            return;
          }
          setChatMessages((messages) => [
            ...messages,
            {
              from: "ruby",
              kind: "action",
              text: `ACTION — ${profile.shortName} holds ${profile.pronouns.possessive} forces in place.`,
            },
          ]);
          queenMoved = false;
          return;
        }
        const adapted = decision.anticipation?.controller === "predictive" &&
          decision.anticipation.matchedRecommendation && decision.anticipation.changedRanking;
        // Keep the complete reason for questions, but skip repeated observations in the recap.
        const priorReason = rivalOrders.at(-1)?.reason;
        const observation = decision.reason?.match(/^You[^.?!]+[.?!] /)?.[0];
        const freshReason = observation && priorReason?.startsWith(observation)
          ? decision.reason?.slice(observation.length) : decision.reason;
        const rememberOrder = (site: THREE.Object3D, attack:boolean, capture:boolean) => {
          if (decision.tactical && decision.reason) lastRivalReason = decision.reason;
          if (decision.tactical && decision.reason) rivalOrders.push({
            site: formatMonumentTitle(site,false), reason: decision.reason, attack, capture,
            result: capture ? ` I took ${formatMonumentTitle(site,false)}${captureForce}.` : "",
          });
        };
        const recordResponse = (fallback: string) => {
          if (!adapted) return;
          if (liveStarted) logPlaytestCommand("predictive_response");
          counterResponse = decision.tactical ? (freshReason && freshReason !== priorReason ? freshReason : undefined) : fallback;
          publishAnticipation();
        };
        if (decision.action === "arrow_attack") {
          const source = selectableBuildings.find(
            (building) =>
              building.userData.owner === "ruby" &&
              (building.userData.monumentId ?? building.userData.buildingName) === decision.from,
          );
          const destination = selectableBuildings.find(
            (building) =>
              (building.userData.monumentId ?? building.userData.buildingName) === decision.to,
          );
          if (source && destination) {
            if (garrisonOf(source).frozenMs > 0) {
              setChatMessages((messages) => [
                ...messages,
                {
                  from: "ruby",
                  text: `My archers at ${formatMonumentTitle(source)} are frozen. They can’t fire.`,
                  kind: "speech",
                },
              ]);
              queenMoved = false;
              return;
            }
            const fromPoint = new THREE.Vector3();
            const toPoint = new THREE.Vector3();
            source.getWorldPosition(fromPoint);
            destination.getWorldPosition(toPoint);
            const spanX = Math.abs(fromPoint.x - toPoint.x) + 16;
            const spanZ = Math.abs(fromPoint.z - toPoint.z) + 12;
            if (!manualView && !viewingRealms()) {
              targetPanX = Math.max(-58, Math.min(32, (fromPoint.x + toPoint.x) / 2));
              targetPanZ = Math.max(-28, Math.min(28, (fromPoint.z + toPoint.z) / 2));
              targetZoom = Math.max(0.55, Math.min(1.1, Math.min(48 / spanX, 27 / spanZ)));
            }
            queenMoved = executeArrowAttack(source, destination, "ruby");
            if (queenMoved) {
              rememberOrder(destination,true,false);
              nextRivalTarget = decision.to;
              recordResponse(`${profile.shortName} fired at ${formatMonumentTitle(destination, false)}.`);
              if (decision.tactical && decision.reply) {
                setChatMessages(messages => [...messages, {from: "ruby", text: decision.reply!, kind: "speech"}]);
              }
            }
            return;
          }
        }
        if (decision.action !== "move_troops") {
          setChatMessages((messages) => [
            ...messages,
            {
              from: "ruby",
              text: decision.offerReply
                ? `ACTION — ${profile.shortName} uses this turn to make an offer.`
                : truceHolds
                ? `ACTION — ${profile.shortName} honors the truce.`
                : `ACTION — ${profile.shortName} holds ${profile.pronouns.possessive} forces in place.`,
              kind: "action",
            },
          ]);
          return;
        }
        const source = selectableBuildings.find(
            (building) =>
              building.userData.owner === "ruby" &&
              (building.userData.monumentId ??
                building.userData.buildingName) === decision.from,
          ),
          destination = selectableBuildings.find(
            (building) =>
              (building.userData.monumentId ??
                building.userData.buildingName) === decision.to,
          );
        if (source && garrisonOf(source).frozenMs > 0) {
          setChatMessages((messages) => [
            ...messages,
            {
              from: "ruby",
              text: `My troops at ${formatMonumentTitle(source)} are frozen. They can’t move.`,
              kind: "speech",
            },
          ]);
          queenMoved = false;
          return;
        }
        // A truce permits reinforcement only. The engine already enforces this; the map
        // refuses anything else in case a stale decision arrives from a prior turn.
        if (
          !source ||
          !destination ||
          source === destination ||
          (truceHolds && destination.userData.owner !== "ruby") ||
          activeProtectedMonuments(diplomacyState).includes(
            (destination.userData.monumentId ??
              destination.userData.buildingName) as string,
          )
        ) {
          setChatMessages((messages) => [
            ...messages,
            {
              from: "ruby",
              text: `ACTION — ${profile.shortName} honors the terms ${profile.pronouns.subject} has spoken.`,
              kind: "action",
            },
          ]);
          return;
        }
        // Smoke hides one player monument from this march. Her troops do not
        // find it, and the turn is still hers to lose.
        if (smokeScreen === destination && destination.userData.owner === "player") {
          const haze = destination.userData.smokeHaze as THREE.Mesh | undefined;
          if (haze) {
            destination.remove(haze);
            haze.geometry.dispose();
            (haze.material as THREE.Material).dispose();
            delete destination.userData.smokeHaze;
          }
          smokeScreen = null;
          setChatMessages((messages) => [
            ...messages,
            {
              from: "ruby",
              text: `ACTION — ${profile.shortName}'s troops lose ${formatMonumentTitle(destination)} in the smoke and turn back.`,
              kind: "action",
            },
          ]);
          return;
        }
        const amount = Math.max(
          1,
          Math.min(
            Number(decision.amount) || 1,
            source.userData.troops as number,
          ),
        );
        if (amount < 1) return;
        const blocked = bridgeBlockedHexes();
        const fromPos = mapPosition(source);
        const toPos = mapPosition(destination);
        const legalRoute = marchRoute(fromPos, toPos, undefined, blocked);
        if (!legalRoute) {
          const open = marchRoute(fromPos, toPos);
          setChatMessages((messages) => [
            ...messages,
            {
              from: "ruby",
              text: open
                ? `ACTION — ${profile.shortName} finds the bridge sealed and holds.`
                : `ACTION — ${profile.shortName} holds ${profile.pronouns.possessive} forces in place.`,
              kind: "action",
            },
          ]);
          queenMoved = false;
          return;
        }
        const fromPoint = new THREE.Vector3();
        const toPoint = new THREE.Vector3();
        source.getWorldPosition(fromPoint);
        destination.getWorldPosition(toPoint);
        const spanX = Math.abs(fromPoint.x - toPoint.x) + 16;
        const spanZ = Math.abs(fromPoint.z - toPoint.z) + 12;
        if (!manualView && !viewingRealms()) {
          targetPanX = Math.max(-58, Math.min(32, (fromPoint.x + toPoint.x) / 2));
          targetPanZ = Math.max(-28, Math.min(28, (fromPoint.z + toPoint.z) / 2));
          targetZoom = Math.max(0.55, Math.min(1.1, Math.min(48 / spanX, 27 / spanZ)));
        }
        const attacked = destination.userData.owner === "player";
        const deployed = moveTroops(destination, amount, source, "pikeman", decision.reason);
        if (deployed && !guidedRef.current) {
          const to = formatMonumentTitle(destination,false);
          const action = !attacked ? "reinforcing" : playerCapture === to ? "counterattacking" : "attacking";
          showOrderStatus("resolved", `${profile.shortName} is ${action} ${to} with ${troopCount(deployed)} from ${formatMonumentTitle(source,false)}.`);
        }
        if (deployed) rememberOrder(destination, attacked, attacked && destination.userData.owner === "ruby");
        // A refusal authorizes one response. Keep the mark if the march failed.
        if (deployed && diplomacyState.spiteTarget && decision.diplomacy &&
            !readDiplomacyState(decision.diplomacy).spiteTarget) {
          delete diplomacyState.spiteTarget;
          publishDiplomacy();
          persist();
        }
        if (!deployed) return;
        nextRivalTarget = decision.nextTarget;
        recordResponse(`${profile.shortName} sends ${troopLabel(deployed)} from ${calledPlace(decision.from)} to ${calledPlace(decision.to)} in response to your recent moves.`);
        if (decision.tactical && destination.userData.strongholdRole)
          destination.userData.strongholdPulseUntil = performance.now() / 1000 + 1.35;
        setChatMessages((messages) => [
          ...messages,
          // Keep routine plans in History. Let players ask why an order was given.
          ...(decision.tactical && turnReply
            ? [{ from: "ruby" as const, text: turnReply, kind: "speech" as const, routine: !adapted && !!decision.nextTarget }]
            : []),
          {
            from: "ruby",
            text: `ACTION — ${profile.shortName} sends ${deployed} troop${deployed === 1 ? "" : "s"} from ${formatMonumentTitle(source)} to ${formatMonumentTitle(destination)}. ${destination.userData.clashReport}${adapted && !decision.reply && decision.tactical && counterResponse ? " " + counterResponse : ""}`,
            kind: "action",
          },
        ]);
        queenMoved = true;
      } catch {
        if (retired || battleFinished) return;
        setChatMessages((messages) => [
          ...messages,
          {
            from: "ruby",
            text: `Opponent unavailable. ${profile.shortName} passes.`,
            kind: "action",
          },
        ]);
      } finally {
        queenRequestInFlight = false;
        if (!retired && !battleFinished && !activeArrowVolleys) queenCompletionTimer = window.setTimeout(
          passTurnToPlayer,
          // passTurnToPlayer waits for each marcher and duel. Avoid idle time on short routes.
          troopMoves.length ? 800 : queenMoved ? 1200 : 150,
        );
      }
    };
    const startQueenTurn = () => {
      if (guidedRef.current) {
        activeTurnRef.current = "player";
        setActiveTurn("player");
        return;
      }
      if (battleFinished || queenRequestInFlight || activeArrowVolleys) return;
      if (fieldOrdersLocked()) {
        activeTurnRef.current = "player";
        setActiveTurn("player");
        return;
      }
      activeTurnRef.current = "ruby";
      setActiveTurn("ruby");
      refreshHomeTroopPicker();
      intentField.clear();
      const respond = () => {
        if (battleFinished || queenRequestInFlight || activeTurnRef.current !== "ruby") return;
        if (!rivalMayRespond(troopMoves.length, troopFights.length, Boolean(pendingBoardMarch), playerResultUntil, performance.now())) {
          queenTurnTimer = window.setTimeout(respond, 60);
          return;
        }
        if(expedition && !suddenDeathActive){
          for(const e of expedition.resolveSieges(campaignField(),"ruby")){reportOrder(e);siegeResult=e.text}
          const field=campaignField();
          expedition.regroup(field);
          detachments.sync(expedition,field);
          const plan=standingRubyOffer(diplomacyState)||diplomacyState.spiteTarget||diplomacyState.deals.some(d=>d.status==="proposed"||d.status==="countered")?undefined:expedition.choose(field);
          if(plan){
            const order=expedition.commit(field,"ruby",plan.key);
            if(order){
              queenFigure?.command();
              rechargeShrinePotion("ruby");
              updateRubyHomeChoices();
              reportOrder(order);
              if(order.secret)rivalAction=profile.shortName+" held position.";
              queenCompletionTimer=window.setTimeout(()=>passTurnToPlayer(),1250);
              return;
            }
          }
        }
        // She takes the field: an imperious gesture from atop the palace.
        queenFigure?.command();
        // Match the player's shrine timing. A just-spent dose stays spent
        // for one full turn. Losing the shrine prevents the refill.
        const refill = rechargeShrinePotion("ruby");
        const stock = queenPotionsRef.current.length;
        const remaining = turnsLeftRef.current;
        if (stock && remaining <= 20) {
          const reserve = remaining <= 2 ? 0 : remaining > 6 * stock ? 5 : 2;
          executeQueenPotionRef.current(undefined, reserve, refill);
        }
        updateRubyHomeChoices();
        void askQueenToThink();
      };
      const overtimeOpening = suddenDeathActive && suddenDeathRemaining === SUDDEN_DEATH_TURNS;
      queenTurnTimer = window.setTimeout(respond, overtimeOpening ? 2500 : 350);
    };
    // A promise for one turn covers both Blue's order and Ruby's response.
    const finishDiplomacyRound = () => {
      const advance = advanceDiplomacyTurn(diplomacyState, rubyCognition);
      diplomacyState = advance.state;
      publishDiplomacy();
      rubyCognition = advance.cognition;
      publishRubyMind();
      postDiplomaticEvents(advance.events);
      // A standing tribute falls due here. The engine says what is owed; only
      // the map knows whether the ground can still pay it, so the answer has to
      // come back the other way.
      for (const due of advance.tributeDue ?? []) {
        const { paid, sourceHeld } = bleedTribute(due.from, due.to, due.troops);
        if (paid) {
          setChatMessages(messages => [
            ...messages,
            {
              from: "ruby",
              text: `PAYMENT — You sent ${troopLabel(due.troops)} from ${calledPlace(due.from)} to ${calledPlace(due.to)}.`,
              kind: "action",
            },
          ]);
          continue;
        }
        if (!due.dealId) continue;
        const missed = missedTribute(diplomacyState, due.dealId, sourceHeld, rubyCognition);
        diplomacyState = missed.state;
        publishDiplomacy();
        rubyCognition = missed.cognition;
        publishRubyMind({ flash: true });
        setChatMessages((messages) => [
          ...messages,
          {
            from: "ruby",
            text: sourceHeld
              ? `PAYMENT MISSED — ${calledPlace(due.from)} could not send ${troopLabel(due.troops)}. The deal is broken.`
              : `PAYMENTS ENDED — You no longer hold ${calledPlace(due.from)}.`,
            kind: "action",
          },
        ]);
        postDiplomaticEvents(missed.events);
      }
      // Collateral coming home from terms the player kept. The engine only says
      // it is owed back; the march is the map's to run, and without this the
      // troops would sit in her palace for the rest of the match while the
      // record said they had been returned.
      for (const back of advance.hostagesReturned ?? []) {
        const { paid } = marchUnderTerms(back.from, back.to, back.troops, "player");
        if (paid)
          setChatMessages(messages => [
            ...messages,
            { from: "ruby", text: `RETURNED — You got ${troopLabel(back.troops)} back at ${calledPlace(back.to)}.`, kind: "action" },
          ]);
      }
      // Conjured guards whose turns ran out. The troops they were holding are
      // taken off the ground they were holding — they were never marched there
      // and they do not march anywhere now. A garrison of one remains, exactly
      // as it does when troops leave for any other reason, so a lapsing guard
      // can never hand a monument over by emptying it.
      for (const lapsed of advance.wardsLapsed ?? []) {
        const held = selectableBuildings.find(
          building => (building.userData.monumentId ?? building.userData.buildingName) === lapsed.at,
        );
        if (!held) continue;
        const standing = held.userData.troops as number;
        const left = held.userData.owner === lapsed.by ? Math.min(standing, Math.max(1, standing - lapsed.troops)) : standing;
        if (left < standing) {
          held.userData.roster?.splice(left);
          held.userData.troops = left;
          setTroopCount(held, left);
          reconcileGarrison(held);
          popDamage(held, standing - left, "loss");
        }
        // The thing itself goes with the troops it was holding. Leaving it
        // standing over ground it no longer guards would be the picture lying
        // about the rules, which is the failure this whole feature exists to
        // avoid.
        for (let index = conjuredStandings.length - 1; index >= 0; index--)
          if (conjuredStandings[index].warding === lapsed.at) {
            const { group } = conjuredStandings[index];
            group.removeFromParent();
            disposeObjectTree(group);
            conjuredStandings.splice(index, 1);
          }
        setChatMessages(messages => [
          ...messages,
          { from: "ruby", text: `The guard at ${calledPlace(lapsed.at)} has expired.`, kind: "action" },
        ]);
      }
      // Burn is rules state authored by the server. The map only applies the
      // tick to the live monuments it owns; it cannot invent, extend, or price
      // the effect. Damage each turn rolls under the standing ceiling so a
      // blaze does not read as a metronome. A garrison never falls below one
      // from a summon alone.
      for (const burning of advance.effectsDue ?? []) {
        const held = selectableBuildings.find(
          building => (building.userData.monumentId ?? building.userData.buildingName) === burning.at,
        );
        if (!held) continue;
        const before = held.userData.troops as number;
        const tick = burnTickDamage(burning.amount);
        const after = Math.min(before, Math.max(1, before - tick));
        if (after === before) continue;
        recordCombatLoss(held.userData.owner,before-after);
        damaged.add(held);
        held.userData.roster?.splice(after);
        held.userData.troops = after;
        setTroopCount(held, after);
        reconcileGarrison(held);
        popDamage(held, before - after, "loss");
        setChatMessages(messages => [
          ...messages,
          { from: "ruby", text: `BURNING — ${burning.at} loses ${before - after} troop${before - after === 1 ? "" : "s"}.`, kind: "action" },
        ]);
      }
      syncTruceStatus();
      syncBattlefieldFx();
      publishHoldings();
      persist();
    };
    const handTurnToRuby = () => {
      if(armedGroup)clearSelection();
      if (guidedRef.current) {
        startQueenTurn();
        return;
      }
      if (battleFinished || activeArrowVolleys || activeTurnRef.current !== "player") return;
      setInvitation(undefined);
      clearBorder();
      playerHasHadATurn = true;
      notePlaytestTurnEnd(playerTurnsRemaining(turnsLeftRef.current - 1));
      rivalAction = rivalPotion = "";
      lostSite = undefined;
      counterResponse = undefined;
      thawAfterTurn("player");
      if (!spendMatchTurn()) return;
      startQueenTurn();
    };
    surrenderRef.current = () => {
      if (battleFinished || guidedRef.current || practiceRef.current || chatInFlight ||
          activeArrowVolleys || activeTurnRef.current !== "player") return;
      surrenderDialog.current?.close();
      logPlaytestCommand("player_surrender");
      finishBattle("yielded", "surrender");
    };
    acceptWinRef.current = () => {
      if (battleFinished || practiceRef.current || guidedRef.current || suddenDeathActive ||
          activeArrowVolleys || !moveModal.hidden || fieldOrdersLocked() || activeTurnRef.current !== "player") return;
      if (!rivalCanConcede(playerMonumentCount() - rubyMonumentCount(), turnsLeftRef.current, castlesHeld("player"))) return;
      logPlaytestCommand("accepted_rival_surrender");
      finishBattle("victory", "rival_surrender");
    };
    endTurnRef.current = () => {
      if (guidedRef.current) return;
      if (battleFinished || !moveModal.hidden || fieldOrdersLocked() || activeTurnRef.current !== "player") return;
      clearSelection();
      handTurnToRuby();
    };
    const seedFilmMidMatchBattlefield = (
      phase: "pre-dragon" | "post-dragon",
    ) => {
      if (!filmRubyDragonRef.current && !filmMontageRef.current && !filmSeedChatRef.current) return;
      const ofOrigin = (origin: "player" | "ruby", kind: string) =>
        selectableBuildings.filter(
          (building) =>
            building.userData.originOwner === origin &&
            building.userData.monumentKind === kind,
        );
      const snapCapture = (
        building: THREE.Object3D | undefined,
        to: "player" | "ruby",
        troops: number,
      ) => {
        if (!building) return;
        building.userData.owner = to;
        building.userData.troops = troops;
        building.userData.roster = Array.from(
          { length: troops },
          () => "pikeman",
        );
        convertCapturedMonument(building, to);
        for (let index = monumentMorphs.length - 1; index >= 0; index--) {
          if (monumentMorphs[index].building !== building) continue;
          finishMonumentMorph(monumentMorphs[index]);
          monumentMorphs.splice(index, 1);
        }
        setTroopCount(building, troops);
        reconcileGarrison(building);
      };
      const playerHomes = ofOrigin("player", "home");
      const rubyHomes = ofOrigin("ruby", "home");
      const playerOutposts = ofOrigin("player", "outpost");
      const rubyOutposts = ofOrigin("ruby", "outpost");
      // Drastic mid-fight: she has overrun most of your front; you only clawed a few.
      snapCapture(playerOutposts[0], "ruby", 8);
      snapCapture(playerOutposts[1], "ruby", 6);
      snapCapture(playerOutposts[2], "ruby", 5);
      snapCapture(playerOutposts[3], "ruby", 3);
      snapCapture(playerHomes[0], "ruby", 7);
      snapCapture(playerHomes[1], "ruby", 4);
      snapCapture(playerHomes[2], "ruby", 2);
      snapCapture(rubyOutposts[0], "player", 5);
      snapCapture(rubyOutposts[1], "player", 3);
      snapCapture(rubyHomes[0], "player", 4);
      const uneven = [9, 1, 7, 2, 8, 3, 5, 1, 6, 2];
      let slot = 0;
      for (const building of selectableBuildings) {
        const kind = building.userData.monumentKind as string;
        if (kind !== "home" && kind !== "outpost") continue;
        if (building.userData.owner !== building.userData.originOwner) continue;
        // Pre-dragon: your last original outposts sit on 2. Montage needs a
        // little more body so the sped-up counterattacks still read on camera.
        const troops =
          building.userData.originOwner === "player" && kind === "outpost"
            ? phase === "post-dragon"
              ? 4
              : 2
            : uneven[slot++ % uneven.length];
        building.userData.troops = troops;
        building.userData.roster = Array.from({ length: troops }, () => "pikeman");
        setTroopCount(building, troops);
        reconcileGarrison(building);
      }
      const playerCastle = selectableBuildings.find(
        (building) =>
          building.userData.monumentKind === "castle" &&
          (building.userData.originOwner === "player" ||
            building.userData.owner === "player"),
      );
      const rubyPalace = selectableBuildings.find(
        (building) =>
          building.userData.monumentKind === "castle" &&
          building.userData.originOwner === "ruby",
      );
      if (playerCastle) {
        if (phase === "post-dragon") {
          snapCapture(playerCastle, "ruby", 5);
        } else {
          playerCastle.userData.troops = 2;
          playerCastle.userData.roster = Array.from(
            { length: 2 },
            () => "pikeman",
          );
          setTroopCount(playerCastle, 2);
          reconcileGarrison(playerCastle);
        }
      }
      if (rubyPalace) {
        rubyPalace.userData.troops = 16;
        rubyPalace.userData.roster = Array.from({ length: 16 }, () => "pikeman");
        setTroopCount(rubyPalace, 16);
        reconcileGarrison(rubyPalace);
      }
      publishHoldings();
      publishNegotiables();

      const place = (building?: THREE.Object3D) =>
        String(
          building?.userData.displayName ??
            building?.userData.monumentId ??
            building?.userData.buildingName ??
            "that place",
        );
      const herPrize = selectableBuildings.find(
        (building) =>
          building.userData.owner === "ruby" &&
          building.userData.originOwner === "player" &&
          building.userData.monumentKind === "outpost",
      );
      const yourPrize = selectableBuildings.find(
        (building) =>
          building.userData.owner === "player" &&
          building.userData.originOwner === "ruby" &&
          building.userData.monumentKind === "outpost",
      );
      const herHome = selectableBuildings.find(
        (building) =>
          building.userData.owner === "ruby" &&
          building.userData.originOwner === "player" &&
          building.userData.monumentKind === "home",
      );
      let history: {
        from: "you" | "ruby";
        text: string;
        kind: "speech" | "action" | "event";
      }[] = [
        {
          from: "you",
          text: yourPrize
            ? `I still hold ${place(yourPrize)}. Pull back from my line.`
            : "Pull back from my line.",
          kind: "speech",
        },
        {
          from: "ruby",
          text: herPrize
            ? `You are losing this field. ${place(herPrize)} is mine.`
            : "You are losing this field.",
          kind: "speech",
        },
        {
          from: "you",
          text: "Truce for 2 rounds. Let both of us breathe.",
          kind: "speech",
        },
        {
          from: "ruby",
          text: herHome
            ? `No. ${place(herHome)} fell, and your keep is next.`
            : "No. Your keep is soft and I am done waiting.",
          kind: "speech",
        },
        {
          from: "ruby",
          text: herPrize
            ? `MARCH — ${profile.shortName} holds ${place(herPrize)}.`
            : `ACTION — ${profile.shortName} presses your center.`,
          kind: "action",
        },
        {
          from: "you",
          text: "Then come for the castle and see what it costs.",
          kind: "speech",
        },
      ];
      if (phase === "post-dragon") {
        history.push(
          {
            from: "ruby",
            text: "Enough games. A dragon for your keep.",
            kind: "speech",
          },
          {
            from: "ruby",
            text: "CAPTURE — Your Castle falls. It is hers.",
            kind: "action",
          },
          {
            from: "you",
            text: "The keep is gone. Hold what is left.",
            kind: "speech",
          },
        );
      }
      if (filmSeedChatRef.current) {
        const buildingA = selectableBuildings.find(
          (building) => building.userData.displayName === "A",
        );
        if (buildingA) {
          snapCapture(buildingA, "player", 5);
        }
        history = [
          {
            from: "you",
            text: "I offer 4 troops from my castle if you spare A for 2 turns.",
            kind: "speech",
          },
          {
            from: "ruby",
            text: `I agree to that price. You pay 4 troops from Castle. I will not attack A for 2 turns.`,
            kind: "speech",
          },
          {
            from: "ruby",
            text: `ORDER \u2014 Soverin transfers 4 troops to ${profile.displayName}.`,
            kind: "action",
          },
          {
            from: "you",
            text: "I still hold B and C. Pull back from my center line.",
            kind: "speech",
          },
          {
            from: "ruby",
            text: "Truce on A ends in 1 turn. I have scouts watching your movement.",
            kind: "speech",
          },
          {
            from: "ruby",
            text: `ORDER \u2014 ${profile.shortName} reinforces D with 3 troops.`,
            kind: "action",
          },
          {
            from: "you",
            text: "Can we extend the ceasefire if I concede the outpost at E?",
            kind: "speech",
          },
          {
            from: "ruby",
            text: "You are weakening. I will take E regardless.",
            kind: "speech",
          },
        ];
        diplomacyState.turn = 6;
        diplomacyState.deals = [
          {
            id: "deal-tribute-1",
            proposedBy: "player",
            openedBy: "player",
            clauses: [
              { kind: "tribute", from: "player", troops: 4, source: "Castle" },
              { kind: "spare", from: "ruby", monument: "A" },
            ],
            expiry: { endsAfterTurn: 8 },
            status: "active",
            proposedOnTurn: 4,
          },
        ];
        diplomacyState.history = [
          {
            turn: 4,
            dealId: "deal-tribute-1",
            type: "proposed",
            summary: "Soverin offered 4 troops from Castle to spare A for 2 turns.",
          },
          {
            turn: 4,
            dealId: "deal-tribute-1",
            type: "accepted",
            summary: `${profile.displayName} accepted tribute of 4 troops; A is spared for 2 turns.`,
          },
          {
            turn: 5,
            dealId: "deal-tribute-1",
            type: "honored",
            summary: "Truce over A honored by both realms.",
          },
        ];
        diplomacyState.memory = {
          playerHonoredDeals: 1,
          playerBrokeDeals: 0,
        };
        publishDiplomacy();
        publishSovereignBrief({
          goal: "Break through Soverin center at E while maintaining truce at A",
          observations: [
            "Player willing to pay tribute when under pressure",
            "Player consolidates troops near Castle and B",
            "Player proposed extending ceasefire at turn 6",
          ],
          remembers: [
            "Honored tribute deal for monument A",
            "Castle garrison depleted to pay tribute",
          ],
        });
      }
      setChatOpen(true);
      chatMessagesRef.current = history;
      setChatMessages(history);
    };
    seedFilmMidMatchBattlefield(
      filmMontageRef.current ? "post-dragon" : "pre-dragon",
    );
    let filmMontagePlaying = false;
    const filmSleep = (ms: number) =>
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, ms);
      });
    const waitFilmMarches = async () => {
      for (let tick = 0; tick < 160; tick++) {
        if (!troopMoves.length) return;
        await filmSleep(40);
      }
    };
    const panFilmMove = (
      source: THREE.Object3D,
      destination: THREE.Object3D,
    ) => {
      const fromPoint = new THREE.Vector3();
      const toPoint = new THREE.Vector3();
      source.getWorldPosition(fromPoint);
      destination.getWorldPosition(toPoint);
      const spanX = Math.abs(fromPoint.x - toPoint.x) + 16;
      const spanZ = Math.abs(fromPoint.z - toPoint.z) + 12;
      targetPanX = Math.max(-58, Math.min(32, (fromPoint.x + toPoint.x) / 2));
      targetPanZ = Math.max(-28, Math.min(28, (fromPoint.z + toPoint.z) / 2));
      targetZoom = Math.max(
        0.55,
        Math.min(1.1, Math.min(48 / spanX, 27 / spanZ)),
      );
    };
    const filmActionLine = (
      team: "player" | "ruby",
      amount: number,
      source: THREE.Object3D,
      destination: THREE.Object3D,
    ) => {
      const who = team === "ruby" ? profile.shortName : "You";
      const line = {
        from: (team === "ruby" ? "ruby" : "you") as "ruby" | "you",
        text: `ACTION — ${who} send${team === "ruby" ? "s" : ""} ${amount} troop${amount === 1 ? "" : "s"} from ${formatMonumentTitle(source)} to ${formatMonumentTitle(destination)}.`,
        kind: "action" as const,
      };
      chatMessagesRef.current = [...chatMessagesRef.current, line];
      setChatMessages(chatMessagesRef.current);
    };
    const pushFilmSpeech = (from: "you" | "ruby", text: string) => {
      const line = { from, text, kind: "speech" as const };
      chatMessagesRef.current = [...chatMessagesRef.current, line];
      setChatMessages(chatMessagesRef.current);
    };
    /** Type into the compose box, then send — reads as a real Field Chat send. */
    const typeAndSendFilmChat = async (text: string) => {
      setChatOpen(true);
      setChatDraft("");
      await filmSleep(120);
      for (let index = 1; index <= text.length; index++) {
        if (battleFinished) return;
        setChatDraft(text.slice(0, index));
        await filmSleep(index % 5 === 0 ? 28 : 16);
      }
      await filmSleep(220);
      setChatDraft("");
      pushFilmSpeech("you", text);
      await filmSleep(180);
    };
    const playFilmBeat = async (
      team: "player" | "ruby",
      preferAttack: boolean,
    ) => {
      if (battleFinished) return false;
      const owned = selectableBuildings.filter(
        (building) => building.userData.owner === team,
      );
      const asMover = (building: THREE.Object3D) => ({
        id: String(
          building.userData.monumentId ?? building.userData.buildingName ?? "",
        ),
        position: mapPosition(building),
        owner: building.userData.owner as "player" | "ruby",
        kind: building.userData.monumentKind as "home" | "outpost" | "castle",
        originOwner: building.userData.originOwner as "player" | "ruby",
      });
      const legalPairs: {
        source: THREE.Object3D;
        destination: THREE.Object3D;
        attack: boolean;
      }[] = [];
      for (const source of owned) {
        const troops = source.userData.troops as number;
        if (troops < 2) continue;
        if (team === "ruby" && source.userData.monumentKind !== "outpost")
          continue;
        for (const destination of selectableBuildings) {
          if (destination === source) continue;
          const attack = destination.userData.owner !== team;
          if (team === "player") {
            if (!canPlayerMove(asMover(source), asMover(destination))) continue;
          } else if (attack && source.userData.monumentKind !== "outpost") {
            continue;
          } else if (!attack && destination.userData.owner !== "ruby") {
            continue;
          }
          legalPairs.push({ source, destination, attack });
        }
      }
      if (!legalPairs.length) return false;
      const ranked = legalPairs.sort((left, right) => {
        const leftScore =
          (left.attack === preferAttack ? 40 : 0) +
          (left.attack
            ? 20 - Math.min(20, left.destination.userData.troops as number)
            : 8 - Math.min(8, left.destination.userData.troops as number)) +
          Math.min(12, left.source.userData.troops as number);
        const rightScore =
          (right.attack === preferAttack ? 40 : 0) +
          (right.attack
            ? 20 - Math.min(20, right.destination.userData.troops as number)
            : 8 - Math.min(8, right.destination.userData.troops as number)) +
          Math.min(12, right.source.userData.troops as number);
        return rightScore - leftScore;
      });
      const pick = ranked[0];
      let amount = Math.max(
        1,
        Math.min(
          pick.source.userData.troops as number,
          pick.attack
            ? Math.max(
                2,
                (pick.destination.userData.troops as number) + 1,
              )
            : Math.max(2, Math.floor((pick.source.userData.troops as number) / 2)),
        ),
      );
      // Film mop-up: make sure her late attacks actually clear soft holds.
      if (
        team === "ruby" &&
        pick.attack &&
        amount <= (pick.destination.userData.troops as number) &&
        (pick.source.userData.troops as number) >
          (pick.destination.userData.troops as number)
      ) {
        amount = Math.min(
          pick.source.userData.troops as number,
          (pick.destination.userData.troops as number) + 1,
        );
      }
      // Keep a body on the source when possible so the board doesn't empty mid-cut.
      if (
        (pick.source.userData.troops as number) - amount < 1 &&
        (pick.source.userData.troops as number) > 1
      ) {
        amount = (pick.source.userData.troops as number) - 1;
      }
      if (amount < 1) return false;
      activeTurnRef.current = team;
      setActiveTurn(team);
      panFilmMove(pick.source, pick.destination);
      await filmSleep(90);
      moveTroops(pick.destination, amount, pick.source);
      filmActionLine(team, amount, pick.source, pick.destination);
      await waitFilmMarches();
      await filmSleep(140);
      return true;
    };
    const runFilmMontage = async () => {
      if (battleFinished || filmMontagePlaying) return;
      filmMontagePlaying = true;
      // Player lines typed into Field Chat mid-montage; she answers in chat too.
      const filmChatBeats: { you: string; her?: string }[] = [
        {
          you: "Spare my last homes — I offer 4 troops from the east.",
          her: "Your keep already fell. Offers do not buy it back.",
        },
        {
          you: "Truce for 2 rounds. Name the price and I pay it.",
          her: "No truce. Finish the march.",
        },
        {
          you: "Pull back from Station 5 and I yield Home 4.",
          her: "I take both. Watch.",
        },
        {
          you: "Last chance — tribute now, stop the advance.",
        },
        {
          you: "You're carving me open. Deal or I burn what I still hold.",
          her: "Burn it. The ash is still mine.",
        },
        {
          you: "This field remembers. Next match will not be a reset.",
          her: "Then bring a better army.",
        },
      ];
      try {
        setChatOpen(true);
        // Join pan settles, then the sped-up remainder of the match.
        await filmSleep(1600);
        for (let round = 0; round < 6 && !battleFinished; round++) {
          const chatBeat = filmChatBeats[round];
          if (chatBeat) {
            await typeAndSendFilmChat(chatBeat.you);
            if (battleFinished) break;
            if (chatBeat.her) {
              await filmSleep(260);
              pushFilmSpeech("ruby", chatBeat.her);
              await filmSleep(200);
            }
          }
          await playFilmBeat("player", round % 2 === 1);
          if (battleFinished) break;
          turnsLeftRef.current = Math.max(0, turnsLeftRef.current - 1);
          setTurnsLeft(turnsLeftRef.current);
          await playFilmBeat("ruby", true);
          // Second press on later rounds so the mop-up reads denser on camera.
          if (!battleFinished && round >= 2) {
            await playFilmBeat("ruby", true);
          }
          if (battleFinished) break;
          if (turnsLeftRef.current <= 0) {
            const player = playerMonumentCount();
            finishBattle(
              player > rubyMonumentCount()
                ? "victory"
                : "defeat",
              "time",
            );
            break;
          }
          await filmSleep(140);
        }
        if (!battleFinished) {
          const player = playerMonumentCount();
          finishBattle(
            player > rubyMonumentCount() ? "victory" : "defeat",
            "time",
          );
        }
      } finally {
        setChatDraft("");
        filmMontagePlaying = false;
      }
    };
    // The sample starts during bridge cooldown. Both armies must use the open crossing.
    if (demo) {
      bridgeClosures.forEach(bridge => { bridge.cooldownUntilTurn = 4; });
      for (const [name, troops] of Object.entries(demo.garrisons)) {
        const building = selectableBuildings.find(candidate => candidate.userData.monumentId === name);
        if (!building) continue;
        const roster = (building.userData.roster as string[]) ?? [];
        while (roster.length < troops) roster.push("pikeman");
        building.userData.roster = roster.slice(0, troops);
        building.userData.troops = troops;
        setTroopCount(building, troops);
        reconcileGarrison(building);
      }
      publishHoldings();
    }
    const armMatchCombat = () => {
      if (arranging || battleFinished || liveStarted || guidedRef.current) return;
      const practice = practiceRef.current;
      const exhibition = Boolean(filmLivePreset || visualPreview || demo || filmMontageRef.current);
      const matchId = beginPlaytestMatch({ opponent, practice, exhibition });
      if (!matchId) {
        clearBattleDiplomacy();
        onBack();
        return;
      }
      if (!practice && !exhibition) markPlaytestFeedbackPending(matchId);
      if (!timedTraining()) {
        for (const owner of ["player","ruby"] as const) spawnHomeTroops(owner);
        publishField();
        refreshHomeTroopPicker();
      }
      if(!demo&&!filmLivePreset&&!visualPreview&&!filmMontageRef.current&&!filmRubyDragonRef.current){
        const prior=campaignResults().filter(m=>!m.forfeit&&m.outcome!=="yielded");
        const last=prior.findLast(m=>m.oath);
        expedition=new Expedition(opponent,matchId,{
          wins:prior.filter(m=>sessionOutcomeMeta(m.outcome).side==="victory").map(m=>m.opponent),
          defeats:prior.filter(m=>m.opponent===opponent).slice(-2).filter(m=>sessionOutcomeMeta(m.outcome).side==="defeat").length,
          deceit:last?.oath==="broken",kept:last?.oath==="kept"
        });
        for(const [id,n] of expedition.opening(campaignField().posts)){
          const site=fieldSite(id);
          if(site)setCompanySize(site,n);
        }
        detachments.sync(expedition,campaignField());
        publishField();
        if(import.meta.env.DEV)(window as any).__campaign=()=>({field:campaignField(),expedition,zoom:camera.zoom,shot:!!orderShot});
      }
      councilSeed = matchId;
      if (!demo && !guided && !practice) kingdomLife?.seedTraffic(matchId);
      weather?.setMatch(matchId);
      matchTrajectoryOpenedAt = Date.now();
      matchTrajectory = openMatchTrajectory({
        matchId,
        opponent,
        opening: snapshotMatchBoard(),
        startedAt: matchTrajectoryOpenedAt,
      });
      liveStarted = true;
      if (learns()) rivalEngine.warm();
      if (filmMontageRef.current) {
        queenThinkWarmup = window.setTimeout(() => {
          void runFilmMontage();
        }, 400);
        return;
      }
      // Wait for the board controls to finish binding. Blue owns turn one.
      queenThinkWarmup = window.setTimeout(
        filmRubyDragonRef.current || filmLivePreset ? startQueenTurn : () => passTurnToPlayer(true),
        filmRubyDragonRef.current || filmLivePreset ? 3000 : 0,
      );
    };
    armMatchRef.current = armMatchCombat;
    if (introReadyRef.current) armMatchCombat();
    publishAnticipation();
    const marchBreach = (source: THREE.Object3D, destination: THREE.Object3D) => {
      return evaluateMoveBreach({
        attacking: source.userData.owner !== destination.userData.owner,
        destinationName:
          (destination.userData.monumentId as string | undefined) ??
          (destination.userData.buildingName as string | undefined),
        crossedBridgeIndex: (() => {
          const route = orderRoute(asMover(source), asMover(destination), bridgeBlockedHexes());
          if (!route) return undefined;
          const deckKeys = (bridge: (typeof RIVER_BRIDGES)[number]) => {
            const deck = Array.from({ length: 9 }, (_, i) =>
              bridgePoint(bridge, (i / 8 - 0.5) * bridge.span),
            );
            const keys = new Set<string>();
            deck.forEach((point) => keys.add(hexKey(pointHex(point))));
            keys.add(hexKey(pointHex({ x: bridge.x, z: bridge.z })));
            return keys;
          };
          const hit = RIVER_BRIDGES.findIndex((bridge) => {
            const keys = deckKeys(bridge);
            return route.points.some((step) => keys.has(hexKey(pointHex(step))));
          });
          return hit >= 0 ? hit : undefined;
        })(),
        diplomacy: diplomacyState,
      });
    };
    const describeMarch = (source: THREE.Object3D, destination: THREE.Object3D, blocked: ReadonlySet<string> = bridgeBlockedHexes()) => {
      const origin = { ...asMover(source), ...garrisonOf(source) };
      const target = { ...asMover(destination), ...garrisonOf(destination) };
      const attacking = target.owner !== origin.owner;
      const available = marchingTroops(origin);
      const max = routeCapacity(destination, available, target.troops, !attacking, "player");
      const cap = target.kind === "outpost" ? OUTPOST_TROOP_CAP : target.kind === "home" ? homeTroopCap : undefined;
      const room = cap === undefined ? undefined : Math.max(0, cap - target.troops);
      let route: ReturnType<typeof marchRoute> = null;
      let reason = "";
      if (battleFinished || activeArrowVolleys || fieldOrdersLocked() || (!guidedRef.current && activeTurnRef.current !== "player"))
        reason = "Wait until you can give orders.";
      else if (origin.owner !== "player" || !available) reason = "Choose one of your sites with pikemen.";
      else if (origin.frozenMs > 0) reason = "The origin is frozen.";
      else if (!attacking && target.troops > 0 && marchingTroops(target) !== target.troops)
        reason = "This destination already holds a different troop type.";
      else if (!max) reason = "This destination is full.";
      else if (!lessonMoveAllowed(source, destination)) reason = "Choose the highlighted practice site.";
      else if (!canPlayerMove(origin, target)) reason = "This site is out of reach from here.";
      else if (!(route = orderRoute(origin, target, blocked)))
        reason = "The crossing is closed.";
      return { available, attacking, max, room, reason, route, defenders: target.troops };
    };
    let previewAt = 0;
    const recordOrder = (stage: "preview" | "issued" | "cancel", action: string, smart: boolean) => {
      if (!liveStarted || guidedRef.current) return;
      if (stage === "preview") previewAt = performance.now();
      logPlaytestCommand("order_" + stage, { action, smart,
        elapsedMs: stage === "preview" ? undefined : Math.round(performance.now() - previewAt) });
    };
    let orderView: {targetZoom: number; targetPanX: number; targetPanZ: number};
    const showOrderPicker = (source: THREE.Object3D, target: THREE.Object3D, action: "move" | "attack" | "volley", smart = false) => {
      recordOrder("preview", action, smart);
      clearDestinationMode();
      clearAttackMode();
      moveModal.dataset.action = action;
      moveModal.innerHTML = `
        <b class="ruby-order-heading"></b>
        <div class="ruby-order-route">
          <div><small>From</small> <strong data-origin></strong><span data-ready></span></div>
          <div><small>To</small> <strong data-target></strong><span data-defense></span></div>
        </div>
        <p data-availability></p>
        <div data-outcome aria-live="polite"></div>
        <div class="ruby-order-count">
          <button type="button" data-adjust="-1" aria-label="Send fewer ${action === "volley" ? "arrows" : "pikemen"}">−</button>
          <span>Send <b data-count></b> <span data-unit></span></span>
          <button type="button" data-adjust="1" aria-label="Send more ${action === "volley" ? "arrows" : "pikemen"}">+</button>
          <button type="button" data-max aria-label="Send maximum ${action === "volley" ? "arrows" : "pikemen"}">Max</button>
        </div>
        <div class="ruby-order-actions"><button type="button" data-cancel>Cancel</button><button type="button" data-confirm></button></div>`;
      moveModal.querySelector(".ruby-order-heading")!.textContent = action === "move" ? "Confirm move" : "Confirm attack";
      moveModal.querySelector("[data-origin]")!.textContent = formatMonumentTitle(source);
      moveModal.querySelector("[data-target]")!.textContent = formatMonumentTitle(target);
      const confirm = moveModal.querySelector<HTMLButtonElement>("[data-confirm]")!;
      confirm.textContent = action === "move" ? "MOVE HERE" : "ATTACK";
      const cancel = moveModal.querySelector<HTMLButtonElement>("[data-cancel]")!;
      if (!guidedRef.current) moveModal.querySelector(".ruby-order-heading")!.append(" · Uses 1 turn");
      orderView = {targetZoom, targetPanX, targetPanZ};
      cancel.addEventListener("click", () => {
        recordOrder("cancel", action, smart);
        if (!guidedRef.current || spotlightPractice) ({targetZoom, targetPanX, targetPanZ} = orderView);
        clearSelection();
        if (spotlightPractice && guidedRef.current && action === "move") applySelection(source);
      });
      if(canOrder() && expedition && !guidedRef.current){
        const alternatives=document.createElement("div");
        alternatives.className="rank-alternatives";
        const targetId=asMover(target).id;
        const targetOrders=expedition.orders(campaignField(),"player").filter(o=>o.target===targetId);
        for(const order of targetOrders){
          if(!order.unit||order.disabled)continue;
          const option=document.createElement("button");
          option.type="button";
          const icon=mountRef.current?.parentElement?.querySelector('.order-wheel [data-unit-id="'+order.unit+'"] svg');
          if(icon)option.append(icon.cloneNode(true));
          option.append(battalions[order.unit].name + " · " + order.title + " · ");
          if (order.cost) option.append(supplyImage(order.currency), order.cost + (order.currency === "food" ? " food" : " funds"));
          else option.append("Free");
          option.append(" ›");
          option.onclick=()=>{cancel.click();ordersRef.current?.choose(order.unit,targetId)};
          alternatives.append(option);
        }
        if(targetOrders.some(o=>!o.unit)){
          const more=document.createElement("button");
          more.type="button";
          more.textContent="Site orders ›";
          more.onclick=()=>{cancel.click();applySelection(target)};
          alternatives.append(more);
        }
        if(alternatives.childElementCount)moveModal.append(alternatives);
      }
      moveModal.hidden = false;
      // The drill ends at preview. Give players unlimited time to review or cancel.
      if (spotlightPractice && guidedRef.current) setPreviewedPracticeStep(guideStepRef.current);
      cancel.focus({ preventScroll: true });
      return confirm;
    };
    const orderState = (...sites: THREE.Object3D[]) => JSON.stringify(sites.map(({userData:d}) =>
      [d.owner, d.troops, d.roster, d.troopCap, d.strongholdRole]));
    const forecastMarch = (destination: THREE.Object3D, amount: number, defenders: number, team: "player" | "ruby" = "player") => {
      const ids = Array<string>(amount).fill("pikeman");
      const { vanguard, rageStrikes } = marchBonuses(ids,
        !guidedRef.current && hasWing(team, "armory"),
        !guidedRef.current && team === "player" && conquestUpgrades.rageArmed);
      const fight = guidedRef.current ? resolveClash(amount, defenders, false)
        : resolveMarch(ids, Array.from({length: defenders}, (_, i) => destination.userData.owner === team ? "pikeman" : destination.userData.roster?.[i] ?? "pikeman"),
            vanguard,
            {defenderBonus: destination.userData.strongholdRole === "bridge_head" ? 1 : 0});
      return { ...fight, rageStrikes, armory: vanguard.length > rageStrikes };
    };
    const routeCapacity = (destination: THREE.Object3D, amount: number, defenders: number, friendly: boolean, team: "player" | "ruby") =>
      marchCapacity(amount, destination.userData.monumentKind, defenders, friendly, homeTroopCap,
        Number(destination.userData.troopCap) || OUTPOST_TROOP_CAP,
        sent => forecastMarch(destination, sent, defenders, team));
    const strongestThreat = (target: THREE.Object3D, blocked = bridgeBlockedHexes(), changed?: THREE.Object3D, remaining = 0, heal = false) => {
      if (attacksBlockedByTruce(diplomacyState) || activeProtectedMonuments(diplomacyState).includes(asMover(target).id)) return;
      let strongest: {force: number; source: THREE.Object3D} | undefined;
      for (const enemy of selectableBuildings) {
        if ((enemy === changed && !remaining) || enemy === target || !enemy.visible || enemy.userData.owner !== "ruby" ||
            !rivalCanLaunch(enemy.userData.monumentKind, target.userData.monumentKind, target.userData.originOwner)) continue;
        const troops = garrisonOf(enemy);
        const force = enemy === changed ? remaining : marchingTroops(troops) +
          (heal ? healingRecruits(troops.troops, Number(enemy.userData.troopCap) || 99) : 0);
        if (!troops.frozenMs && force > (strongest?.force ?? 0) && marchRoute(mapPosition(enemy), mapPosition(target), undefined, blocked))
          strongest = { force, source: enemy };
      }
      return strongest;
    };
    const strongestMarch = (...args: Parameters<typeof strongestThreat>) => strongestThreat(...args)?.force ?? 0;
    const deliverySite = () => turnsLeftRef.current > 1 && supplyState.events.some(e => e.status === "warning")
      ? selectableBuildings.find(b => b.visible && expectsConvoy(b)) : undefined;
    // Forecasts evaluate the site after Blue takes or reinforces it.
    const canFireAt = (site: THREE.Object3D) => !site.userData.potionWard && rivalHas("fire");
    const deliveryAtRisk = (site: THREE.Object3D, changed?: THREE.Object3D, remaining = 0, allowFire = false) => {
      const force = strongestMarch(site, bridgeBlockedHexes(), changed, remaining);
      const guards = Math.max(0, site.userData.troops - (allowFire && turnsLeftRef.current > 1 && canFireAt(site) ? 2 : 0));
      return force > 0 && forecastMarch(site, force, guards, "ruby").captured;
    };
    // Arrow impacts remove defenders from the front of the roster.
    const survivingPikemen = (target: THREE.Object3D, hits: number) => {
      const before = garrisonOf(target);
      return marchingTroops({...before, troops: Math.max(0, before.troops - hits), roster: before.roster.slice(hits)});
    };
    // Keep the order title about the selected route. A different delivery
    // belongs with the consequences, after accounting for a cleared attacker.
    const deliveryNote = (source: THREE.Object3D, destination: THREE.Object3D, remaining?: number) => {
      const site = deliverySite();
      if (!site || site === source || site === destination) return "";
      const name = formatMonumentTitle(site, false);
      if (site.userData.owner !== "player") return ` ${profile.shortName} gets any reinforcements at ${name}.`;
      return deliveryAtRisk(site, remaining === undefined ? undefined : destination, remaining)
        ? ` ${name} stays exposed. Whoever holds it gets the reinforcements.` : "";
    };
    const canRetake = (site: THREE.Object3D, incoming: number, survivors: number) =>
      incoming > 0 && resolveMarch(Array(incoming).fill("pikeman"), Array(survivors).fill("pikeman"),
        hasWing("ruby", "armory") ? ["pikeman"] : [],
        {defenderBonus: site.userData.strongholdRole === "bridge_head" ? 1 : 0}).captured;
    const rivalHas = (kind: "fire" | "heal") => queenPotionsRef.current.some(p => potionKind(p) === kind);
    // A tie hands the rival the first move. The captured site can no longer launch a march.
    const overtimeThreat = (source: THREE.Object3D, target: THREE.Object3D, count: number, survivors: number, blocked = bridgeBlockedHexes()) => {
      const attack = target.userData.owner === "ruby";
      if (attack ? suddenDeathActive || turnsLeftRef.current !== 1 ||
          rubyMonumentCount() - playerMonumentCount() !== 2 * monumentScore(target)
        : !suddenDeathActive && (turnsLeftRef.current !== 1 || rubyMonumentCount() !== playerMonumentCount())) return;
      return selectableBuildings.find(site => {
        if (!site.visible || (site !== target && site.userData.owner !== "player")) return false;
        const left = site === target ? survivors : Number(site.userData.troops) - (site === source ? count : 0);
        // A rival may use one potion before marching, never both.
        return canRetake(site, strongestMarch(site, blocked, target), canFireAt(site) ? Math.max(0, left - 2) : left) ||
          rivalHas("heal") && canRetake(site, strongestMarch(site, blocked, target, 0, true), left);
      });
    };
    // Manual and suggested attacks start with the same force. Preserve a
    // guard when doing so keeps the capture and costs no extra lives.
    const attackCount = (source: THREE.Object3D, target: THREE.Object3D, max:number, defenders:number) => {
      if (guidedRef.current || max <= 1 || max !== source.userData.troops) return max;
      const full = forecastMarch(target, max, defenders);
      if (!full.captured) return max;
      const smaller = forecastMarch(target, max - 1, defenders);
      if (!smaller.captured || smaller.attackerFalls > full.attackerFalls) return max;
      if (!suddenDeathActive && turnsLeftRef.current > 1) {
        const incoming = strongestMarch(target);
        if (canRetake(target, incoming, smaller.finalTroops) && !canRetake(target, incoming, full.finalTroops)
            && !strongestMarch(source, bridgeBlockedHexes(), target)) return max;
      }
      return max - 1;
    };
    const openMovePicker = (destination: THREE.Object3D, smart = false, typed?: {amount:number; text:string}, suggested?: number) => {
      const source = selectedBuilding;
      if (!source) return;
      const march = describeMarch(source, destination);
      if (march.reason) return rejectOrder(march.reason);
      const { available, attacking, max, room, defenders } = march;
      const name = formatMonumentTitle(destination, false);
      let amount = typed?.amount ?? suggested ?? (attacking && !guidedRef.current ? attackCount(source, destination, max, defenders) : smart ? max : 1);
      const confirm = showOrderPicker(source, destination, attacking ? "attack" : "move", smart);
      const pledge = marchBreach(source, destination);
      moveModal.querySelector("[data-ready]")!.textContent =
        `${available} ${available === 1 ? "pikeman" : "pikemen"} ready`;
      moveModal.querySelector("[data-defense]")!.textContent = attacking
        ? defenders ? `${defenders} ${defenders === 1 ? "defender" : "defenders"}` : "Undefended"
        : room === undefined ? "No garrison limit" : `${room} open ${room === 1 ? "space" : "spaces"}`;
      if (max < available && room !== max)
        moveModal.querySelector("[data-availability]")!.textContent = `You can send up to ${max}.`;
      if (pledge.needed) moveModal.querySelector("[data-availability]")!.append(
        pledge.swornOff ? ` You promised to spare ${name}.` : pledge.truceBroken
          ? " This attack breaks your truce." : " You promised not to cross this bridge.");
      if (max === 1) moveModal.querySelector<HTMLElement>(".ruby-order-count")!.hidden = true;
      if (attacking && !guidedRef.current && destination.userData.strongholdRole === "bridge_head")
        moveModal.querySelector("[data-availability]")!.append(" The bridge blocks one hit.");
      const sendMax = moveModal.querySelector<HTMLButtonElement>("[data-max]")!;
      sendMax.hidden = max < 3 || guidedRef.current;
      sendMax.textContent = "Max";
      sendMax.addEventListener("click", () => {
        amount = max;
        preview();
      });
      const count = moveModal.querySelector("[data-count]") as HTMLElement;
      const outcome = moveModal.querySelector<HTMLElement>("[data-outcome]")!;
      const checkCounter = attacking && !guidedRef.current && !suddenDeathActive && turnsLeftRef.current > 1;
      const counter = checkCounter || (!attacking && !guidedRef.current && turnsLeftRef.current > 1)
        ? strongestThreat(destination) : undefined;
      const incoming = counter?.force ?? 0;
      const points = monumentScore(destination);
      const blue = playerMonumentCount() + points;
      const red = rubyMonumentCount() - points;
      const last = turnsLeftRef.current === 1 || suddenDeathActive;
      const score = blue === red ? `You tie ${blue}–${red}${last ? ` and enter overtime. ${profile.shortName} moves first. The first capture wins` : ""}.`
        : blue > red ? `You ${last ? "win" : "lead"} ${blue}–${red}.`
        : `${profile.shortName} ${last ? "wins" : "leads"} ${red}–${blue}.`;
      const role = destination.userData.strongholdRole as StrongholdRole | undefined;
      const benefit = destination.userData.monumentKind==="castle" ? " Take the castle to gain 3 points and strip 3 from "+profile.shortName+"." : role && role !== "bridge_head" && !last && !guidedRef.current
        ? " " + STRONGHOLD_ROLE_META[role].blurb : "";
      const preview = () => {
        count.textContent = String(amount);
        moveModal.querySelector("[data-unit]")!.textContent = amount === 1 ? "pikeman" : "pikemen";
        const describeResult = (summary: string, numbers: string, result: string, detail: string, warning = "", urgent = "") => {
          const expanded = !!outcome.querySelector("details[open]");
          const headline = document.createElement("strong");
          headline.textContent = summary;
          const stats = document.createElement("span");
          stats.textContent = numbers;
          outcome.replaceChildren(headline, stats);
          if (urgent) {
            const risk = document.createElement("em");
            risk.textContent = "⚠ " + urgent.trim();
            outcome.append(risk);
          }
          const details = document.createElement("details");
          details.open = expanded;
          const label = document.createElement("summary");
          label.textContent = "Battle details";
          details.append(label, [result, detail, warning].map(t => t.trim()).filter(Boolean).join(" "));
          outcome.append(details);
        };
        const left = Number(source.userData.troops) - amount;
        const supplyRisk = expectsConvoy(source) ? ` If ${profile.shortName} takes ${formatMonumentTitle(source,false)}, the reinforcements join them.` : "";
        const atHome = left ? `${troopCount(left)} ${left === 1 ? "stays" : "stay"} behind at ${formatMonumentTitle(source,false)}` : `${formatMonumentTitle(source,false)} will be empty`;
        const originRisk = (taken?: THREE.Object3D) => {
          if (guidedRef.current || last) return "";
          const force = strongestMarch(source, bridgeBlockedHexes(), taken);
          return canRetake(source, force, left) && !canRetake(source, force, left + amount)
            ? ` ${profile.shortName} could now take ${formatMonumentTitle(source,false)}.` : "";
        };
        if (!attacking) {
          const free = Math.min(3, (room ?? amount) - amount);
          const risk = !guidedRef.current && overtimeThreat(source, destination, amount, defenders + amount);
          const supplies = risk ? ` ${formatMonumentTitle(risk, false)} would still be exposed in overtime.`
            : incoming && forecastMarch(destination, incoming, defenders + amount, "ruby").captured
            ? ` ${profile.shortName} can still take it with ${troopCount(incoming)}.`
            : incoming && canFireAt(destination) &&
              forecastMarch(destination, incoming, Math.max(0, defenders + amount - 2), "ruby").captured
            ? ` ${profile.shortName} could use Fire to remove ${troopCount(Math.min(2, defenders + amount))} and take it.` +
              (expectsConvoy(destination) ? " The convoy joins whoever holds it." : "")
            : !expectsConvoy(destination) ? ""
            : free > 0 ? ` There’s room for ${troopCount(free)} from the convoy.`
            : incoming && forecastMarch(destination, incoming, defenders + amount - 1, "ruby").captured
            ? ` You need all ${defenders + amount} to stop ${profile.shortName}. The convoy can’t add troops while the site is full.`
            : " The convoy can’t add troops while the site is full.";
          const exposed = originRisk();
          const urgent = exposed || (risk || (incoming && supplies.includes(profile.shortName)) ? supplies.split(". ")[0] : supplyRisk);
          describeResult(`◆ Reinforce · ${defenders} + ${amount} = ${defenders + amount}`, `${left} left at ${formatMonumentTitle(source,false)}`,
            `${name} will have ${troopCount(defenders + amount)}.`, `${defenders} there + ${amount} arriving. ${atHome}. No score change.`,
            exposed + supplies + (supplyRisk || deliveryNote(source,destination)), urgent);
          return;
        }
        const fight = forecastMarch(destination, amount, defenders);
        const bonuses = (fight.armory && (defenders || destination.userData.strongholdRole === "bridge_head") ? " Your Forge adds one hit." : "")
          + (fight.rageStrikes ? ` Rage adds ${fight.rageStrikes} hit${fight.rageStrikes === 1 ? "" : "s"}.` : "");
        const lost = fight.captured ? defenders : defenders - fight.finalTroops;
        confirm.disabled = !fight.captured && !lost && role === "bridge_head";
        if (confirm.disabled) {
          outcome.textContent = max > amount
            ? "The bridge blocks the entire attack. Send at least two pikemen."
            : "The bridge blocks the entire attack. Reinforce your starting site or choose another target.";
          return;
        }
        const direct = canRetake(destination, incoming, fight.finalTroops);
        const viaFire = !direct && incoming && turnsLeftRef.current > 1 && canFireAt(destination) && canRetake(destination, incoming, Math.max(0, fight.finalTroops - 2));
        const atRisk = fight.captured && !last && (direct || viaFire);
        const result = fight.captured ? `You take ${name} with ${troopCount(fight.finalTroops)}. ${score}${atRisk && expectsConvoy(destination) ? "" : benefit}`
          : fight.finalTroops ? `${profile.shortName} keeps ${name} with ${troopCount(fight.finalTroops)}.`
          : `${profile.shortName} keeps ${name}, but you’ll clear the last defender.`;
        const note = !guidedRef.current && !fight.captured ? defenseNote(role === "bridge_head" && !fight.finalTroops, destination.userData.roster?.includes("archer")) : "";
        const losses = [note, battleLosses(profile.shortName, fight.attackerFalls, lost)].filter(Boolean).join(" ");
        const threat = fight.captured && last && blue === red && overtimeThreat(source, destination, amount, fight.finalTroops);
        const warning = threat ? ` ${profile.shortName} could win immediately by taking ${formatMonumentTitle(threat,false)}.`
          : supplyRisk + (atRisk && counter ? ` ${profile.shortName} could ${viaFire ? "use Fire and " : ""}retake ${name} with ${troopCount(incoming)} from ${formatMonumentTitle(counter.source,false)}.${hasWing("ruby","armory") ? " Their Forge adds one hit." : ""}`
          : prediction?.attack && prediction.target === source
          ? ` ${profile.shortName} may attack ${formatMonumentTitle(source, false)}.` : "");
        const space = fight.captured && expectsConvoy(destination)
          ? supplyCapacity({...garrisonOf(destination), kind: destination.userData.monumentKind, troops: fight.finalTroops} as SupplySite) : undefined;
        const delivery = space === undefined ? "" : atRisk ? " Whoever holds it gets the reinforcements." : space
          ? ` There’s room for ${troopCount(space)} from the convoy.`
          : " This leaves no room for reinforcements.";
        const exposed = originRisk(fight.captured || !fight.finalTroops ? destination : undefined);
        const summary = fight.captured
          ? `⚔ Capture · +${points} ${points === 1 ? "pt" : "pts"} · ${fight.finalTroops} stay`
          : `⚔ ${profile.shortName} holds · ${fight.finalTroops} left`;
        const urgent = threat ? warning : atRisk ? `${profile.shortName} could retake${viaFire ? " with Fire" : ""}.` : exposed || warning;
        describeResult(summary, `${left} left at ${formatMonumentTitle(source,false)} · Troops lost · You ${fight.attackerFalls} · ${profile.shortName} ${lost}` +
          (fight.captured ? " · " + score : ""), result, `${losses} ${atHome}.${bonuses}${delivery}`,
          warning + exposed +
          deliveryNote(source,destination,fight.captured || !fight.finalTroops ? 0 : undefined), urgent);
      };
      const reviewed = orderState(source, destination);
      const rejected = () => {
        if (reviewed !== orderState(source, destination)) return "The troop count changed. Select the site again to check the new outcome.";
        const current = describeMarch(source, destination);
        return current.reason || (current.attacking !== attacking || current.max < amount
          ? "The destination changed. Choose it again."
          : "");
      };
      const commit = () => {
        const reason = rejected();
        if (reason) {
          clearSelection();
          return rejectOrder(reason);
        }
        pendingTypedOrder = typed?.amount === amount ? typed.text : undefined;
        const sent = moveTroops(destination, amount, source, "pikeman");
        pendingTypedOrder = undefined;
        clearSelection();
        if (!sent) return rejectOrder("No troops could leave this origin.");
        if (guidedRef.current) return;
        recordOrder("issued", attacking ? "attack" : "move", smart);
        const result = lastPlayerMarch;
        pendingBoardMarch = { destination, result };
        const includeRole = !window.matchMedia("(max-width: 700px), (max-height: 500px)").matches;
        showOrderStatus("moving", `${sent} ${sent === 1 ? "pikeman is" : "pikemen are"} marching from ${formatMonumentTitle(source, includeRole)} to ${formatMonumentTitle(destination, includeRole)}.`);
        handTurnToRuby();
      };
      preview();
      if (!guidedRef.current || spotlightPractice || smart) frameAttack(source, destination, march.route ?? undefined);
      moveModal.querySelectorAll<HTMLButtonElement>("[data-adjust]").forEach((button) => {
        const adjust = () => {
          amount = Math.max(
            1,
            Math.min(
              max,
              amount + Number((button as HTMLElement).dataset.adjust),
            ),
          );
          preview();
        };
        let repeatTimer: number | undefined;
        const stopRepeating = () => {
          if (repeatTimer) window.clearTimeout(repeatTimer);
          repeatTimer = undefined;
        };
        button.addEventListener("pointerdown", (event) => {
          if (event.button !== 0) return;
          event.preventDefault();
          adjust();
          repeatTimer = window.setTimeout(() => {
            repeatTimer = window.setInterval(adjust, 85);
          }, 300);
        });
        ["pointerup", "pointercancel", "pointerleave"].forEach((event) =>
          button.addEventListener(event, stopRepeating),
        );
        // Pointer input is handled above; keyboard activation still adjusts once.
        button.addEventListener("click", (event) => {
          if (event.detail !== 0) return;
          adjust();
        });
      });
      confirm.addEventListener("click", () => {
          const reason = rejected();
          if (reason) {
            clearSelection();
            return rejectOrder(reason);
          }
          // Two different words can stand between the player and this move: a
          // truce, which pauses everything, and a pledge over one named place.
          // Either has to be broken out loud, and if both stand, both break.
          const breach = marchBreach(source, destination);
          if (breach.needed) {
            const copy = breachConfirmCopy(
              breach.truceBroken,
              breach.swornOff && name,
              breach.bridgePledgeIndex,
              profile.shortName,
            );
            moveModal.innerHTML =
              `<b style="display:block;font-size:16px;margin-bottom:8px">${copy.heading}</b><span style="display:block;margin-bottom:14px;color:#ffe0a3">${copy.warning}</span><button data-keep style="margin-right:8px;border:0;border-radius:8px;padding:9px;background:#fff;color:#532b45;font-weight:800">${copy.keep}</button><button data-break style="border:0;border-radius:8px;padding:9px;background:#c84b58;color:#fff;font-weight:800">${copy.breakLabel}</button>`;
            moveModal
              .querySelector("[data-keep]")
              ?.addEventListener("click", clearSelection);
            moveModal
              .querySelector("[data-break]")
              ?.addEventListener("click", () => {
                const reason = rejected();
                if (reason) {
                  clearSelection();
                  return rejectOrder(reason);
                }
                const applied = applyMoveBreaches(
                  diplomacyState,
                  rubyCognition,
                  {
                    truceBroken: breach.truceBroken,
                    swornOff: breach.swornOff,
                    bridgePledgeIndex: breach.bridgePledgeIndex,
                  },
                );
                diplomacyState = applied.state;
                publishDiplomacy();
                rubyCognition = applied.cognition;
                publishRubyMind({ flash: true });
                postDiplomaticEvents(applied.events);
                setChatMessages((messages) => [
                  ...messages,
                  {
                    from: "ruby",
                    text: `ACTION — ${profile.shortName} answers broken faith on the field.`,
                    kind: "action",
                  },
                ]);
                syncTruceStatus();
                persist();
                commit();
              });
            return;
          }
          commit();
        });
    };
    let lessonPlan: {
      home: THREE.Object3D;
      outpost: THREE.Object3D;
      attack: THREE.Object3D;
    } | null = null;
    const lessonMoveAllowed = (source: THREE.Object3D, destination: THREE.Object3D) => {
      if (!guidedRef.current) return true;
      if (!lessonPlan || pendingPracticeMarch) return false;
      const step = guideStepRef.current;
      if (step === 3) return source === lessonPlan.home && destination === lessonPlan.outpost;
      if (step === 5) return source === lessonPlan.outpost && destination === lessonPlan.attack;
      return false;
    };
    lessonMoveAllowedRef.current = lessonMoveAllowed;
    const canReachMarchTarget = (
      source: ReturnType<typeof asMover> & Partial<ReturnType<typeof garrisonOf>>,
      destination: THREE.Object3D,
      blocked: ReadonlySet<string>,
    ) => {
      const target = { ...asMover(destination), ...garrisonOf(destination) };
      const friendly = target.owner === source.owner;
      return marchCapacity(1, target.kind, target.troops, friendly, homeTroopCap) > 0 &&
        canPlayerMove(source, target, undefined, blocked);
    };
    const frozenStatus = "This site is frozen. Troops can move or fire again next turn.";
    const canCaptureFrom = (origin: THREE.Object3D, target: THREE.Object3D) => {
      const {max, defenders} = describeMarch(origin, target);
      return forecastMarch(target, max, defenders).captured;
    };
    const marchHint = (origin: THREE.Object3D, routes: THREE.Object3D[], hostile: boolean, closed: boolean) => {
      const friendly = routes.length > 0;
      const move = routes.length === 1 ? `Tap ${formatMonumentTitle(routes[0]!, false)} to send pikemen there.`
        : routes.length === 2 ? `Tap ${formatMonumentTitle(routes[0]!, false)} or ${formatMonumentTitle(routes[1]!, false)} to send pikemen.`
        : moveMode ? "Tap Move above a friendly site." : "Tap a green ring to send pikemen.";
      if (asMover(origin).kind === "home")
        return "Pikemen can’t attack from home. " + (friendly ? move : "No friendly sites are open.");
      if (!moveMode && hostile) return friendly ? "Tap an orange ring to attack or a green ring to reinforce."
        : "Tap an orange ring to attack.";
      if (hostile) return friendly ? "Tap Move to send troops or Attack to fight." : "Tap Attack above an enemy site.";
      if (closed) return "The bridge is closed. Tap an enemy site to check its route.";
      return friendly ? `No enemy is within ${MOVE_RANGE} steps by land or bridge. ${move}` : "These pikemen have no open routes.";
    };
    const beginDestinationMode = () => {
      if (
        fieldOrdersLocked() ||
        (!guidedRef.current && activeTurnRef.current !== "player") ||
        !selectedBuilding ||
        selectedBuilding.userData.owner !== "player"
      )
        return;
      if (guidedRef.current && guideStepRef.current !== 3 && guideStepRef.current !== 5)
        return;
      clearDestinationMode();
      clearAttackMode();
      if(!selectedBuilding||marchingTroops(garrisonOf(selectedBuilding))<1)return;
      if (garrisonOf(selectedBuilding).frozenMs) {
        moveStatus.textContent = frozenStatus;
        moveStatus.hidden = false;
        return;
      }
      moveMode = true;
      const blocked = bridgeBlockedHexes();
      const origin = selectedBuilding;
      const destinations = selectableBuildings.filter(destination =>
        destination.visible && destination !== origin && !describeMarch(origin, destination, blocked).reason,
      );
      // Only reframe on an explicit request when a destination would be out of view.
      if (!guidedRef.current && destinations.some(site => {
        const point = site.getWorldPosition(new THREE.Vector3()).project(camera);
        return Math.abs(point.x) > .87 || Math.abs(point.y) > .65;
      })) {
        const sin = Math.sin(yaw), cos = Math.cos(yaw);
        const bounds = new THREE.Box2();
        for (const site of [origin, ...destinations]) {
          const {x, z} = mapPosition(site);
          bounds.expandByPoint(new THREE.Vector2(x * sin - z * cos, x * cos + z * sin));
        }
        const mid = bounds.getCenter(new THREE.Vector2());
        const span = bounds.getSize(new THREE.Vector2());
        const vertical = span.y * (height - .8) / Math.hypot(height - .8, 35);
        manualView = true;
        targetPanX = mid.x * sin + mid.y * cos;
        targetPanZ = mid.y * sin - mid.x * cos;
        targetZoom = Math.max(.31, Math.min(zoom, camera.right * 1.65 / (span.x + 6), 15 / (vertical + 5)));
      }
      moveDestinations.show(destinations,selectableBuildings,selectedBuilding,formatMonumentTitle,destination=>{
        if (moveMode && moveDestinations.has(destination)) openMovePicker(destination);
      }, false, target => canCaptureFrom(origin, target));
      troopsButton.textContent='CANCEL MOVE';
      troopsButton.setAttribute('aria-pressed','true');
      moveStatus.textContent = marchHint(origin, destinations.filter(site => site.userData.owner === "player"),
        destinations.some(site => site.userData.owner === "ruby"), false);
      moveStatus.hidden=false;
    };
    let attackMode = false;
    let attackPendingTarget: THREE.Object3D | null = null;
    const attackTargetRings: THREE.Mesh[] = [];
    const reachableBanners = new Set<THREE.Object3D>();
    const clearAttackMode = () => {
      if (attackMode) {
        moveDestinations.clear();
        moveStatus.hidden = true;
      }
      attackMode = false;
      attackPendingTarget = null;
      attackTargetRings.forEach((ring) => {
        scene.remove(ring);
        ring.geometry.dispose();
        (ring.material as THREE.Material).dispose();
      });
      attackTargetRings.length = 0;
      reachableBanners.clear();
    };
    const beginAttackTargetMode = () => {
      if (
        fieldOrdersLocked() ||
        (!guidedRef.current && activeTurnRef.current !== "player") ||
        !selectedBuilding ||
        selectedBuilding.userData.owner !== "player"
      )
        return;
      clearDestinationMode();
      clearAttackMode();
      attackMode = true;
      const source = selectedBuilding;
      const targets = selectableBuildings.filter(destination => !arrowOrderBlock(source, destination));
      moveDestinations.show(targets, targets, source, formatMonumentTitle, target => openArrowPicker(source, target), true);
      moveStatus.textContent = targets.length
        ? `Choose an enemy target for your archers at ${formatMonumentTitle(source)}.`
        : "No enemy targets are available.";
      moveStatus.hidden = false;
    };
    const openArrowPicker = (source: THREE.Object3D, target: THREE.Object3D, smart = false) => {
      const reason = arrowOrderBlock(source, target);
      if (reason) return rejectOrder(reason);
      const from = formatMonumentTitle(source), to = formatMonumentTitle(target);
      const confirm = showOrderPicker(source, target, "volley", smart);
      const max = arrowsReady(garrisonOf(source));
      let amount = max;
      moveModal.querySelector("[data-ready]")!.textContent = `${max} ${max === 1 ? "arrow" : "arrows"} ready`;
      moveModal.querySelector("[data-defense]")!.textContent = troopCount(target.userData.troops);
      const reviewed = orderState(source, target);
      const adjust = moveModal.querySelectorAll<HTMLButtonElement>("[data-adjust]");
      const maximum = moveModal.querySelector<HTMLButtonElement>("[data-max]")!;
      maximum.hidden = max < 3;
      const preview = () => {
        moveModal.querySelector("[data-count]")!.textContent = String(amount);
        moveModal.querySelector("[data-unit]")!.textContent = amount === 1 ? "arrow" : "arrows";
        adjust.forEach(button => button.disabled = button.dataset.adjust === "1" ? amount === max : amount === 1);
        const hits = volleyDamage(source, target, amount).damage;
        const left = Number(target.userData.troops) - hits;
        const march = !guidedRef.current && attackOptions(target, bridgeBlockedHexes()).best;
        const follow = turnsLeftRef.current === 1 && !suddenDeathActive
          ? playerMonumentCount() === rubyMonumentCount()
            ? `The score stays tied. ${profile.shortName} moves first in overtime. The first capture wins.`
            : "This shot earns no points on your last turn."
          : guidedRef.current ? "Only pikemen can capture it."
          : target.userData.strongholdRole === "shrine" && target.userData.owner === "ruby"
            ? `${profile.shortName} keeps the Shrine. Capture it with pikemen to stop potion refills.`
          : !march ? blockedAttackAdvice(target) ?? pikemanRoute(target, turnsLeftRef.current - 2) ?? "None of your pikemen can reach this site right now."
          : forecastMarch(target, march.count, left).captured && deliveryAtRisk(march.source, target, survivingPikemen(target,hits), true)
            ? `${profile.shortName} could take ${formatMonumentTitle(march.source, false)} before your pikemen can attack from there.`
          : forecastMarch(target, march.count, left).captured
            ? `Pikemen from ${formatMonumentTitle(march.source, false)} could take it if the defenses stay the same.`
            : "Your pikemen still need more support to take it.";
        moveModal.querySelector("[data-outcome]")!.textContent =
          `You hit ${hits}. ${left === 1 ? "1 defender remains" : left + " defenders remain"}. ${follow}${deliveryNote(source,target,survivingPikemen(target,hits))}`;
        moveModal.querySelector("[data-availability]")!.textContent =
          `${max - amount} left after firing. Full reload in ${reloadSeconds("player")}s. Only pikemen capture sites.`;
      };
      adjust.forEach(button => button.onclick = () => {
        amount = Math.max(1, Math.min(max, amount + Number(button.dataset.adjust)));
        preview();
      });
      maximum.onclick = () => { amount = max; preview(); };
      preview();
      if (!guidedRef.current || smart) frameAttack(source, target);
      confirm.addEventListener("click", () => {
        const blocked = arrowOrderBlock(source, target);
        clearSelection();
        if (blocked) return rejectOrder(blocked);
        if (reviewed !== orderState(source, target)) return rejectOrder("The troop count changed. Select the site again to check the new outcome.");
        if (!executeArrowAttack(source, target, "player", amount)) return rejectOrder("The archers could not fire.");
        recordOrder("issued", "volley", smart);
        showOrderStatus("moving", `Archers firing from ${from} at ${to}`);
      });
    };
    const beginSelectArcherSourceMode = (target: THREE.Object3D) => {
      if (
        fieldOrdersLocked() ||
        (!guidedRef.current && activeTurnRef.current !== "player") ||
        !target ||
        target.userData.owner !== "ruby"
      )
        return;
      clearDestinationMode();
      clearAttackMode();
      attackMode = true;
      attackPendingTarget = target;
      const readyArchers = selectableBuildings.filter((b) => {
        if (b.userData.owner !== "player") return false;
        const tr = Number(b.userData.troops) || 0;
        if (tr <= 0) return false;
        if (!canFireArrows(garrisonOf(b))) return false;
        const ros = (b.userData.roster as string[]) ?? [];
        const k = ros[0] ?? (b.userData.spawnTroopKind || "");
        return archerTroops(garrisonOf(b)) > 0;
      });
      readyArchers.forEach((source) => {
        const ring = createHexMarker(source.userData.monumentKind, 0xffd700);
        ring.userData.archerSource = source;
        scene.add(ring);
        attackTargetRings.push(ring);
      });
      showBriefToast(`Click your archers to fire at ${formatMonumentTitle(target)}`, 0);
    };
    troopsButton.addEventListener("click", (event) => {
      event.stopPropagation();
      if (moveMode) { clearDestinationMode(); return; }
      beginDestinationMode();
    });
    attackButton.addEventListener("click", (event) => {
      event.stopPropagation();
      if (attackButton.disabled) {
        showBriefToast("Only archers can launch arrow attacks!", 0);
        return;
      }
      if (selectedBuilding && selectedBuilding.userData.owner === "ruby") {
        const playerArchers = selectableBuildings.filter((b) => {
          if (b.userData.owner !== "player") return false;
          const tr = Number(b.userData.troops) || 0;
          if (tr <= 0) return false;
          const ros = (b.userData.roster as string[]) ?? [];
          const k = ros[0] ?? (b.userData.spawnTroopKind || "");
          return archerTroops(garrisonOf(b)) > 0;
        });
        const readyArchers = playerArchers.filter(
          (b) => canFireArrows(garrisonOf(b)),
        );
        if (readyArchers.length === 0) {
          if (playerArchers.length > 0) {
            showBriefToast(archerWait(playerArchers), 0);
          } else {
            showBriefToast("No archers available! Train archers in a blue home.", 0);
          }
          return;
        }
        const target = selectedBuilding;
        if (lastSelectedArcherBuilding && readyArchers.includes(lastSelectedArcherBuilding)) {
          const source = lastSelectedArcherBuilding;
          openArrowPicker(source, target);

          return;
        }
        if (readyArchers.length === 1) {
          const source = readyArchers[0];
          openArrowPicker(source, target);

          return;
        }
        beginSelectArcherSourceMode(target);
        return;
      }
      if (selectedBuilding && selectedBuilding.userData.owner === "player") {
        if (!arrowsReady(garrisonOf(selectedBuilding)) && (Number(selectedBuilding.userData.archerCooldownUntil) || 0) > Date.now()) {
          const left = Math.ceil(((Number(selectedBuilding.userData.archerCooldownUntil) || 0) - Date.now()) / 1000);
          showBriefToast(`This location is reloading! Ready in ${left}s`, 0);
          return;
        }
      }
      beginAttackTargetMode();
    });
    closeBridgeButton.addEventListener("pointerup", (event) => {
      event.stopPropagation();
      if (battleFinished || activeArrowVolleys || fieldOrdersLocked()) return;
      if (!guidedRef.current && activeTurnRef.current !== "player") return;
      if (!selectedBuilding) return;
      if (
        selectedBuilding.userData.owner !== "player" ||
        selectedBuilding.userData.strongholdRole !== "bridge_head"
      )
        return;
      const bridgeIndex = nearestBridgeIndex(mapPosition(selectedBuilding));
      const closure = bridgeClosures[bridgeIndex]!;
      const turn = diplomacyState.turn;
      if (turn < closure.closedUntilTurn) {
        showBriefToast("That crossing is already blocked.", 1400);
        return;
      }
      if (turn < closure.cooldownUntilTurn) {
        showBriefToast("The bridge mechanism needs time to reset.", 1600);
        return;
      }
      const site = formatMonumentTitle(selectedBuilding, false);
      const ok = closeBridgeFrom("player", selectedBuilding);
      if (!ok) return;

      playLobbySfx("monument-place", { volume: 0.8 });
      setChatMessages((messages) => [
        ...messages,
        {
          from: "you",
          kind: "action",
          text: `ACTION — You closed the bridge at ${site} to both sides for 2 turns.`,
        },
      ]);
      showBriefToast("Bridge closed to both sides for 2 turns", 1500);
      publishHoldings();
      persist();
      clearSelection();
      handTurnToRuby();
    });
    ["pointerdown", "pointerup", "pointercancel", "click"].forEach((type) =>
      selectionLayer.addEventListener(type, (event) => event.stopPropagation()),
    );
    const clearSelection = () => {
      if(armedGroup||selectedBuilding){
        armedGroup=undefined;
        if(!retired)setRanks(v=>v?{...v,group:undefined,picked:undefined,selected:undefined}:v);
      }
      if (!guidedRef.current) lessonClearRef.current();
      clearDestinationMode();
      clearAttackMode();
      selectedBuilding = null;
      if (selectionRing) {
        scene.remove(selectionRing);
        selectionRing.geometry.dispose();
        (selectionRing.material as THREE.Material).dispose();
        selectionRing = null;
      }
      selectionToolbar.style.display = "none";
      troopsButton.style.display = "none";
      attackButton.style.display = "none";
      closeBridgeButton.style.display = "none";
      homeTroopPicker.element.hidden = true;
      troopTypeBar.style.display = "none";
      moveMenu.style.display = "none";
      moveModal.hidden = true;
    };
    applySelection = (building: THREE.Object3D) => {
      clearSelection();
      selectedBuilding = building;
      if(expedition)refreshRanks(asMover(building).id);
      const count = (selectedBuilding.userData.troops as number) || 0;
      updateMoveButton(count);
      selectionRing = createHexMarker(building.userData.monumentKind, selectedHexColor(building.userData.owner));
      selectionRing.name = 'selected-hex-footprint';
      if (spotlightPractice) selectionRing.visible = false;
      scene.add(selectionRing);
      closeBridgeButton.style.display =
        selectedBuilding.userData.owner === "player" &&
        selectedBuilding.userData.strongholdRole === "bridge_head"
          ? "inline-flex"
          : "none";
      refreshTroopTypeBar(selectedBuilding);
      refreshHomeTroopPicker();
      // The previous site's toolbar must not intercept taps before the next layout.
      selectionToolbar.style.pointerEvents = "none";
      selectionToolbar.style.display = spotlightPractice && guidedRef.current ? "none" : "flex";
      if (guideStageRef.current === "off" && building.userData.owner === "player" && garrisonOf(building).frozenMs) {
        moveStatus.textContent = frozenStatus;
        moveStatus.hidden = false;
      } else if (guideStageRef.current === "off" && building.userData.owner === "player" && marchingTroops(garrisonOf(building)) > 0) {
        const blocked = bridgeBlockedHexes();
        const friendly: THREE.Object3D[] = [];
        let hostile = false, closed = false, tooWeak = false;
        for (const site of selectableBuildings) {
          if (!site.visible || site === building) continue;
          const {reason, attacking, max, defenders} = describeMarch(building, site, blocked);
          if (reason) {
            if (attacking && reason === "The crossing is closed.") closed = true;
            continue;
          }
          const ours = site.userData.owner === "player";
          const weak = !ours && !forecastMarch(site, max, defenders).captured;
          if (ours) friendly.push(site);
          else if (weak) tooWeak = true;
          else hostile = true;
          if (spotlightPractice && guidedRef.current) continue;
          const ring = createHexMarker(site.userData.monumentKind, ours ? 0x52ff9b : weak ? 0x939aa5 : 0xffa24b, false, .78);
          reachableBanners.add(site);
          ring.name = "march-range";
          ring.material.toneMapped = false;
          ring.userData.target = site;
          scene.add(ring);
          attackTargetRings.push(ring);
        }
        if (reachableBanners.size) reachableBanners.add(building);
        moveStatus.textContent = tooWeak && !hostile
          ? "These pikemen can’t capture a site alone. Send more pikemen here first."
          : tooWeak ? "You can capture orange sites. Grey sites need more pikemen."
          : marchHint(building, friendly, hostile, closed);
        moveStatus.hidden = false;
      } else if (guideStageRef.current === "off" && building.userData.owner === "player" && canFireArrows(garrisonOf(building))) {
        moveStatus.textContent = "Archers can hit troops anywhere. Only pikemen can capture a site.";
        moveStatus.hidden = false;
      } else if (!guidedRef.current && !count && building.userData.owner === "player" &&
                 activeTurnRef.current === "player" && !fieldOrdersLocked()) {
        const blocked = bridgeBlockedHexes();
        const sources = selectableBuildings.filter(site => site !== building && site.visible &&
          site.userData.owner === "player" && !describeMarch(site, building, blocked).reason);
        const source = sources.find(site => site.userData.monumentKind === "home") ?? sources[0];
        moveStatus.textContent = source
          ? `To send pikemen here, tap ${formatMonumentTitle(source, false)}, then tap ${formatMonumentTitle(building, false)}.`
          : "None of your pikemen can reach this site this turn.";
        moveStatus.hidden = false;
      }
    };
    // Only answer questions here. Explicit orders and deals still go through the opponent.
    function previewMarch(order: string) {
      const state = createBattleState(), blocked = bridgeBlockedHexes();
      const march = parseChatMarch(order, state, blocked);
      if (!march) return explainChatMarchFailure(order, state, blocked, false);
      const source = selectableBuildings.find(b => asMover(b).id === march.from);
      const target = selectableBuildings.find(b => asMover(b).id === march.to);
      if (!source || !target) return "I can’t find both sites. No troops moved.";
      const {amount} = march;
      const plan = describeMarch(source, target, blocked);
      if (plan.reason || amount > plan.max) return (plan.reason || "That exceeds the route limit.") + " No troops moved.";
      const name = formatMonumentTitle(target,false);
      const left = Number(source.userData.troops) - amount;
      const fight = plan.attacking ? forecastMarch(target, amount, plan.defenders) : undefined;
      const outcome = !fight ? name + " would hold " + (plan.defenders + amount) + ". No score change."
        : fight.captured ? "You’d take " + name + " with " + troopCount(fight.finalTroops) + "."
        : "I’d keep " + name + " with " + troopCount(fight.finalTroops) + ".";
      const atRisk = canRetake(source, strongestMarch(source, blocked, fight?.captured ? target : undefined), left);
      return outcome + " " + formatMonumentTitle(source,false) + " would have " + left + " left" +
        (atRisk ? " and could fall." : ".") + " No troops moved.";
    }

    function namedPrice(name: string, duration: number, cheaper: boolean, why: boolean, bid?: number) {
      if (attacksBlockedByTruce(diplomacyState)) return "Our truce already protects every site.";
      if (standingRubyOffer(diplomacyState)) return "Review my current terms first.";
      if (suddenDeathActive || turnsLeftRef.current <= 1) return "There’s no time left to negotiate.";
      const matches = selectableBuildings.filter(b => b.visible && (formatMonumentTitle(b,false).toLowerCase() === name ||
        String(b.userData.displayName).toLowerCase() === name));
      if (matches.length > 1) return "Which site do you mean? Give its type and letter.";
      const site = matches[0];
      if (!site) return "I can’t find that site on this map.";
      const {id,kind,owner} = asMover(site);
      if (owner !== "player") return "You don’t hold " + formatMonumentTitle(site,false) + ".";
      if (activeProtectedMonuments(diplomacyState).includes(id)) return "I already agreed to spare that site.";
      if (keepsLastAttack(turnsLeftRef.current, playerMonumentCount() >= rubyMonumentCount(), plannedAttack(), id))
        return "I need that attack. I won’t sell you protection there.";
      if (duration < 1 || duration > 3 || duration >= turnsLeftRef.current) return "Ask for one to three turns within the time left.";
      const cost = protectionCost(kind, duration, rubyCognition, diplomacyState.deals, id, turnsLeftRef.current);
      const label = formatMonumentTitle(site,false);
      const time = duration === 1 ? "one turn" : duration + " turns";
      const payment=(n:number)=>n+(n===1?" pikeman":" pikemen");
      if (why) {
        const voice = rivalVoice(profile);
        return voice.priceReason + " I get " + payment(cost) + " now. I leave " + label + " alone for " + time + ".";
      }
      if (bid !== undefined || cheaper) {
        if (bid !== undefined && bid >= cost)
          return (bid > cost ? "Keep the extra. " : "") + payment(cost) + " would cover " + label + " for " + time + ". Name the payment site in your offer.";
        for (let shorter = duration - 1; shorter >= 1; shorter--) {
          const price = protectionCost(kind, shorter, rubyCognition, diplomacyState.deals, id, turnsLeftRef.current);
          if (bid !== undefined && price > bid) continue;
          return "For " + time + " at " + label + ", I want " + payment(cost) + ". I’d take " + price + " for " + (shorter === 1 ? "one turn." : shorter + " turns.");
        }
        const one = protectionCost(kind, 1, rubyCognition, diplomacyState.deals, id, turnsLeftRef.current);
        const trade = borderOptions().find(option => option.blue.id === id);
        return "My lowest price for " + label + " is " + payment(one) + " for one turn. " +
          (trade ? "Or we could spare " + trade.rival.label + " and " + label + " instead." : "You could ask for a truce instead.");
      }
      return formatMonumentTitle(site,false) + " costs " + payment(cost) + " for " + duration + (duration === 1 ? " turn." : " turns.") +
        " Name a payment site in your offer. Nothing agreed yet.";
    }

    function battlefieldAnswer(text: string, inquiry: ReturnType<typeof fieldExchange>): string | undefined {
      const question = inquiry?.topic;
      const why = inquiry?.detail === "why";
      if (question === "surrender") return surrenderNotice + " Nothing has changed.";
      if (question === "turn") return "It’s your turn. Letters don’t use a move.";
      if (question === "palace") {
        if (rubyPalace.userData.owner !== "ruby") return "I no longer hold the palace.";
        if (attacksBlockedByTruce(diplomacyState)) return "Our truce blocks attacks for now.";
        const route = rankedAttacks().find(r=>r.target===rubyPalace);
        if (!route) return "You have no open march to my palace this turn.";
        return route.points ? route.text : "My palace holds even if you send " + troopCount(route.best.count) + " from " + formatMonumentTitle(route.best.source,false) + ".";
      }
      if (question === "castle") {
        if (playerCastle.userData.owner !== "player") return "You’ve already lost your castle.";
        if (attacksBlockedByTruce(diplomacyState)) return "Our truce blocks attacks for now.";
        if (!suddenDeathActive && turnsLeftRef.current === 1 && playerMonumentCount() !== rubyMonumentCount())
          return "I only get another move if we tie.";
        const threat = strongestThreat(playerCastle);
        if (!threat) return "My pikemen can’t reach your castle this turn.";
        const capture = forecastMarch(playerCastle, threat.force, Number(playerCastle.userData.troops), "ruby").captured;
        return "I can send " + troopCount(threat.force) + " from " + formatMonumentTitle(threat.source,false) +
          (capture ? " and take your castle. Reinforce it now." : " at your castle. Your guards can hold.");
      }
      if (question === "danger") text = "Which sites are in danger?";
      if (question === "faith") {
        if (!why && /don['’]?t (?:trust|believe)/i.test(text) && !attacksBlockedByTruce(diplomacyState))
          return rivalVoice(profile).distrust;
        text = "Can I trust you?";
      }
      if (inquiry?.site)
        return namedPrice(inquiry.site, inquiry.duration ?? 1, /cheaper|expensive|too much/i.test(text), why, inquiry.bid);
      if (inquiry?.detail === "price") return protectionQuote;
      if (question === "rival" && (why || /^why/i.test(text))) return lastRivalReason ||
        (lastRivalMove ? "I can account for the move, but I have no recorded reason for it. " + lastRivalMove : "I haven’t moved yet.");
      if (question === "march" && why && lastPlayerMarch.includes("You added")) return "You reinforced a site you already held. Only a change of ownership moves the score.";
      if (question === "march" && why && lastPlayerMarch)
        return "You need a surviving pikeman to capture. A bridge absorbs one hit, and archers hit pikemen harder.";
      if (question === "training" && why)
        return "Each home holds four. Damage pauses training for a round, and a full home loses its progress.";
      if (question === "peace" && why) return "A truce lets both of us rebuild. You can reinforce, but neither of us can attack.";
      if (question === "advice" && !/don[’']?t tell me/i.test(text) && /\b(?:winning|ahead|behind|losing|score|cooked|smoked|crushed|too late)\b/i.test(text) && !why) {
        const score = scoreSnapshot(playerMonumentCount(), rubyMonumentCount());
        const lead = score.player === score.ruby ? "We’re tied" : score.player > score.ruby ? "You lead" : "I lead";
        return lead + " " + Math.max(score.player,score.ruby) + "–" + Math.min(score.player,score.ruby) + ". " +
          battlefieldAnswer("What should I do next?", inquiry);
      }
      if (question === "advice") text = "What should I do next?";
      if (question === "terms" && /aint|wont|not |refuse/i.test(text))
        return "Keep your troops. Ask for a border deal to spare one site each, or propose a truce.";
      if (inquiry && (question === "protect" || question === "terms")) {
        if (attacksBlockedByTruce(diplomacyState)) return "Our truce already blocks attacks. You can still reinforce your sites.";
        if (standingRubyOffer(diplomacyState)) return "Read my current terms before making another offer.";
        if (turnsLeftRef.current <= 1 || suddenDeathActive) return "There’s no time left to negotiate. Hold your ground or attack.";
        const options = borderOptions();
        const offer = options.length ? options[inquiry.option % options.length] : undefined;
        if (offer && why) return explainBorder(offer, opponent);
        if (inquiry.detail === "other" && options.length <= 1) return protectionQuote;
        return offer ? "I could spare " + offer.blue.label + " if you spare " + offer.rival.label + ". Ask for a border deal to review both sites."
          : "Ask for a truce to pause all attacks, or name a site and offer pikemen for protection.";
      }
      if (question === "score") {
        const score = scoreSnapshot(playerMonumentCount(), rubyMonumentCount());
        const previous = chatMessagesRef.current.at(-1);
        if (why || previous?.from === "ruby" && previous.text.includes("bonus point")) {
          const gap = score.ruby - score.player;
          return (gap === 0 ? "We’re tied." : gap > 0 ? "You trail by " + gap + "." : "You lead by " + -gap + ".") +
            " Take a regular site and you gain one point while I lose one. Moving between your sites scores nothing.";
        }
        return 'You hold ' + scoreDetail(score.player, score.playerSites) + '. I hold ' + scoreDetail(score.ruby, score.rubySites) +
          '. Each gold stronghold adds one bonus point. A castle is worth three points. Taking one swings the gap by six.';
      }
      if (question === "rival") return lastRivalMove || "I haven’t taken my first turn yet.";
      if (question === "march") return lastPlayerMarch || "You haven’t marched yet. Moving between blue sites changes troop counts only.";
      if (question === "peace") return attacksBlockedByTruce(diplomacyState) ? "Our truce already blocks attacks."
        : "For a temporary peace, choose Diplomacy, then Propose a truce. Pick how many rounds. No terms have changed.";
      if (question === "training") {
        if (/\b(?:need|want|get|make|gimme|give me)\b.*\b(?:archers?|pikem[ae]n)\b/i.test(text)) {
          const kind = /archer/i.test(text) ? "archer" : "pikeman";
          const open = homes().find(h => h.userData.owner === "player" && h.userData.troops < homeTroopCap);
          return open ? "Tap " + formatMonumentTitle(open,false) + " and choose " + kind + " training. Keep room for the recruit."
            : "You need a home with room for a new " + kind + ". A full home stops training.";
        }
        const id = /\bhome\s+([a-z]\d*)\b/i.exec(text)?.[1];
        const mine = homes().filter(h => h.userData.owner === "player" && (!id || String(h.userData.displayName).toLowerCase() === id.toLowerCase()));
        if (!mine.length) return id ? "You don’t hold that home." : "Capture a home to train troops.";
        const next = mine.filter(h => h.userData.troops < homeTroopCap).sort((a,b) => roundsUntilRecruit(a) - roundsUntilRecruit(b))[0];
        if (!next) return "Your homes are full. Move pikemen out to make room for recruits.";
        const rounds = roundsUntilRecruit(next);
        return formatMonumentTitle(next,false) + " trains a new " + homeTroopKind(next.userData) + " in " + rounds +
          (rounds === 1 ? " round." : " rounds.") + " Tap a home to choose its troop. Damage pauses training for a round.";
      }
      if (/^(?:what|where|how|why|do|does|which|can|is|explain)\b/i.test(text) &&
          /\b(?:my ward|landmarks?|iron gate|sun spire|map builder)\b/i.test(text)) {
        if (!support) return "Save one landmark in Map Builder. Iron Gate and Sun Spire block Fire and Freeze at one site.";
        const site = selectableBuildings.find(b => b.userData.displayName === support.site);
        if (site && support.ward) return `${support.label} at ${landmarkTarget(support.site)}. ${wardDetail(site)}`;
        return `Your ${support.label.toLowerCase()} added ${site?.userData.guardCount ?? 0} troops at ${landmarkTarget(support.site)} when we started.`;
      }
      if (/^(?:gems?\s*[?!]*$|(?:what|where|how|why|can|do|explain|tell me)\b.*\bgems?\b)/i.test(text.trim()))
        return /\b(?:earn|get|lose|win|draw|pending|capture)\b/i.test(text) ? gemRewards : gemUses;
      if (/^(?:what|where|how|why|do|does|which|explain)\b/i.test(text)) {
        const wing = Object.values(WING_METADATA).find(meta => new RegExp("\\b" + meta.name + "\\b", "i").test(text));
        if (wing) {
          const owners = activeWings.filter(w => w.name === wing.name).map(w => w.owner === "player" ? "You" : profile.shortName);
          const status = owners.length === 2 ? "We both have it." : !owners.length ? "Neither side has it yet."
            : owners[0] === "You" ? "You have it." : "I have it.";
          return `${wing.perkDescription} ${status}`;
        }
        if (/\b(?:new buildings|castle (?:upgrades|buildings)|my upgrades)\b/i.test(text)) {
          const mine = activeWings.filter(w => w.owner === "player");
          return mine.length ? mine.map(w => `${w.name} — ${w.perkDescription}`).join(" ")
            : "After your third order, each castle gets two automatic upgrades.";
        }
      }
      const named = /\b(?:outpost|home|tower) [a-z]\d*\b|\b(?:castle|palace)\b/i.exec(text)?.[0];
      const letter = !named && (/\b(?:defend(?:ed|ing)?|guard(?:ed|ing)?|hold(?:ing)?|reinforce(?:d)?|attack(?:ed|ing)?|take|capture(?:d)?|at|to|on) ([a-z]\d*)\b/i.exec(text)
        ?? /\b([a-z]\d*)[?!. ]*$/i.exec(text))?.[1]?.toUpperCase();
      const role = /\bbridge(?: ?head)?s?\b/i.test(text) ? "bridge_head"
        : /\barmory\b/i.test(text) ? "armoury"
        : STRONGHOLD_ROLES.find(kind => new RegExp("\\b" + kind + "\\b", "i").test(text));
      const sites = role ? selectableBuildings.filter(b => b.visible && b.userData.strongholdRole === role) : [];
      const matchesSite = (site: string) => (!named || site.toLowerCase() === named.toLowerCase()) &&
        (!letter || site.endsWith(" " + letter)) && (!role || sites.some(b => formatMonumentTitle(b, false) === site));
      if (/^(?:why|how|what|where)\b/i.test(text) &&
          /\b(?:lost|did i lose|killed|died|dead|happened to|missing|disappeared|gone|where did .*go|fewer|losses)\b/i.test(text) &&
          /\b(?:troops?|men|army|soldiers?|archers?|pikemen|guards?|defenders?|losses)\b/i.test(text)) {
        const last = [...losses].reverse().find(entry => matchesSite(entry.site));
        return last ? last.result
          : "I haven’t caused any losses there on my turns.";
      }
      const defense = /^why (?:(?:did|do|would|are|have) you |should i )?(?:defend(?:ing|ed)?|guard(?:ing|ed)?|hold(?:ing)?|keep)\b/i.test(text);
      const siteQuestion = /^(?:why (?:does|do|is|are)|what (?:does|do|is|are)|how (?:does|do)) (?:the |a |an |these |those )?(?:bridge|shrine|watchtower|granary|armou?ry|outpost|home|tower|castle|palace)/i.test(text);
      if ((siteQuestion && (named || role)) || (defense && (named || letter || role)) || (role && /^why (?:do you|are you|would you|should i) (?:want|take)\b/i.test(text))) {
        const places = selectableBuildings.filter(b => b.visible && matchesSite(formatMonumentTitle(b, false)));
        if (!places.length) return "I can’t find that site on this map.";
        if (places.length > 1 && role) return places.map(b => formatMonumentTitle(b, false)).join(" and ") +
          " are worth two points each. " + STRONGHOLD_ROLE_META[role].blurb;
        const site = places[0];
        const title = formatMonumentTitle(site, false);
        const order = [...rivalOrders].reverse().find(o => o.site === title && !o.attack);
        if (!siteQuestion && order && /\byou\b/i.test(text)) return order.reason;
        const value = monumentScore(site);
        const perk = site.userData.strongholdRole as StrongholdRole | undefined;
        const benefit = perk ? STRONGHOLD_ROLE_META[perk].blurb
          : site.userData.monumentKind === "home" ? "It trains troops." : "Troops there can reach nearby sites.";
        return `${title} is worth ${value} ${value === 1 ? "point" : "points"}. ${benefit}`;
      }
      if (/^why (?:did you|have you|are you) .*?\b(?:potion|freeze|frozen|freezing|heal|healing|rapid fire|fire potion|use fire)\b/i.test(text)) {
        const kind = /\b(?:freeze|frozen|freezing)\b/i.test(text) ? "freeze"
          : /\bheal(?:ing)?\b/i.test(text) ? "heal" : /rapid fire/i.test(text) ? "haste" : /fire potion|use fire/i.test(text) ? "fire" : undefined;
        const cast = [...rivalCasts].reverse().find(c => (!kind || c.kind === kind) && matchesSite(c.site));
        return cast?.reason ?? "I have no record of using that potion there in this battle.";
      }
      const whyOrder = /^(?:why|how) (?:did you|have you|do you) (take|taken|capture|captured|retake|attack|hit|reinforce|move|send)\b/i.exec(text);
      if (whyOrder) {
        const capture = /^(take|taken|capture|captured|retake)$/i.test(whyOrder[1]);
        const attack = /^(attack|hit)$/i.test(whyOrder[1]);
        const order = [...rivalOrders].reverse().find(o =>
          matchesSite(o.site) && (!capture || o.capture) &&
          (!attack || o.attack) && (!/^reinforce$/i.test(whyOrder[1]) || !o.attack));
        if (order) return order.reason + order.result;
        if (named || letter || role) return `I have no record of that move at ${named || letter || STRONGHOLD_ROLE_META[role!].label} in this battle.`;
      }
      if (/\b(?:why (?:should|would|can) (?:i|we)|can (?:i|we)|how (?:do|can) (?:i|we)) trust you\b/i.test(text)) {
        if (attacksBlockedByTruce(diplomacyState)) return "Our truce stops both of us from attacking. Once it ends, I can attack again.";
        if (why) return "The deal blocks my attacks on the named site. Anything outside the agreement is still fair game.";
        return rivalVoice(profile).assurance + " Check the terms before you agree.";
      }
      if (/^why (?:would|do|will|should) you .*?\b(?:protect|spare)\b/i.test(text))
        return "Your pikemen join my army. I spare only the agreed site.";
      if (/\b(?:protect|protection|spare)\b/i.test(text) && /\b(?:costs?|price|how much|how many)\b/i.test(text)
          && !/\b(?:offer|deal|accept)\b/i.test(text)) return protectionQuote;
      if (/^(?:help|chat help|field chat|what can i (?:say|ask|type) here)[?!. ]*$/i.test(text) ||
          /^(?:please )?(?:what|why|how|explain)\b.*\bchat\b/i.test(text) &&
          !/\b(?:potion|attack|protect|truce|cost|move|freeze|heal)\b/i.test(text)) {
        if (standingRubyOffer(diplomacyState)) return "Ask “What does this deal cost?” before you accept or refuse my offer.";
        if (chatStackRef.current?.querySelector(".ruby-convoy-invite"))
          return "Choose Request pikemen to compete for reinforcements. You still get to move this turn.";
        if (!suddenDeathActive && turnsLeftRef.current === 1)
          return "You have the last move. Ask “Where can I attack?” to check your options.";
        if (attacksBlockedByTruce(diplomacyState))
          return "Our truce pauses attacks. Ask “How am I playing?” to see what I’ve learned about your moves.";
        return "You can negotiate a truce or pay troops to protect a site. Try asking “Which sites are in danger?”";
      }
      if (question !== "advice" && !/^(?:please\s+)?(?:where|what|which|who|why|how|can|do|does|will|would|could|are|is)\b/i.test(text)) return;
      if (!/\b(?:spare|sparing|protect|protection|promise|trade|pledge)\b/i.test(text) &&
          /\b(?:threaten(?:ed|ing)?|at risk|in danger|vulnerable|can you (?:take|attack|capture)|(?:will|would|might|could|do) you (?:take|attack|capture|target)|you(?:’ll|\x27ll) attack)\b/i.test(text)) {
        if (attacksBlockedByTruce(diplomacyState)) return "Our truce blocks attacks for now.";
        if (!suddenDeathActive && turnsLeftRef.current === 1 && playerMonumentCount() !== rubyMonumentCount())
          return "I only get another move if we tie.";
        const blocked = bridgeBlockedHexes();
        const exposed = selectableBuildings.filter(site => site.visible && site.userData.owner === "player" && matchesSite(formatMonumentTitle(site, false)))
          .map(site => ({site, force: strongestMarch(site, blocked)}))
          .filter(({site, force}) => force && forecastMarch(site, force, Number(site.userData.troops), "ruby").captured)
          .sort((a,b) => monumentScore(b.site) - monumentScore(a.site));
        if (!exposed.length && (named || letter || role)) {
          const site = selectableBuildings.find(b => b.visible && matchesSite(formatMonumentTitle(b, false)));
          if (!site) return "I can’t find that site on this map.";
          const title = formatMonumentTitle(site, false);
          return site.userData.owner === "ruby" ? `I already hold ${title}.` : `My pikemen can’t take ${title} in one move right now.`;
        }
        if (!exposed.length) return "My pikemen can’t take a blue site in one move right now.";
        const primary = exposed.find(x => x.site === prediction?.target) ?? exposed[0];
        const ranked = [primary, ...exposed.filter(x => x !== primary)];
        const threat = ranked[inquiry?.option ?? 0];
        if (!threat) return "Those are all the sites my pikemen can take in one move.";
        const {site, force} = threat;
        if (why) return formatMonumentTitle(site,false) + " has " + troopCount(Number(site.userData.troops)) +
          ". I can reach it with " + force + " pikemen and survive the fight.";
        return `My ${force} ${force === 1 ? "pikeman" : "pikemen"} could take ${formatMonumentTitle(site, false)}. It’s worth ${monumentScore(site)} ${monumentScore(site) === 1 ? "point" : "points"}.`;
      }
      if (/\b(?:truce|ceasefire)\b/i.test(text) && /\b(?:potions?|fire|freeze|healing|heal)\b/i.test(text) && !/\b(?:offer|pay|propose)\b/i.test(text))
        return "You can heal during a truce. Fire and Freeze are blocked.";
      if (/\b(?:potions?|flasks?|fire|freeze|healing|heal|refills?|shrine)\b/i.test(text) && !/\b(?:deal|truce|offer|pay)\b/i.test(text)) {
        if (/counter|defend|avoid|block|stop|protect against/i.test(text) && /fire|freeze/i.test(text) && !/rapid fire/i.test(text)) {
          if (attacksBlockedByTruce(diplomacyState)) return "Our truce blocks Fire and Freeze.";
          return (/freeze/i.test(text) ? "Freeze stops a garrison for one turn. Keep a second site ready to act."
            : "Fire removes up to two defenders. Reinforce before a small garrison falls.") + " A truce blocks both Fire and Freeze.";
        }
        const shrine = selectableBuildings.find(b => b.userData.strongholdRole === "shrine");
        if (!/\b(?:you|your)\b/i.test(text)) {
          if (/\b(?:recharg\w*|refill\w*|restor\w*|back|again|shrine)\b/i.test(text)) {
            if (!shrine) return "There’s no Shrine here. Buy potions in Upgrades before battle.";
            const next = shrineRefill(spentPotionsRef.current, diplomacyState.turn + 1, lastShrineRechargeTurnRef.current.player)?.name;
            const site = formatMonumentTitle(shrine, false);
            if (shrine.userData.owner === "ruby" && /\b(?:take|capture|steal|seize|reach|attack|retake|cut off)\b/i.test(text)) {
              if (attacksBlockedByTruce(diplomacyState)) return "Wait until our truce ends before attacking the Shrine.";
              const route = rankedAttacks().find(r => r.target === shrine && r.points);
              const plan = route?.text ?? setupAdvice(shrine);
              return plan ? `${plan} Taking the Shrine stops my potion refills.`
                : `I hold the Shrine at ${site}. Your pikemen can’t take it yet. Taking it stops my potion refills.`;
            }
            const action = shrine.userData.owner === "player" ? "Hold" : "Capture and hold";
            return `${action} the Shrine at ${site} to get your last used potion back every other turn.` +
              (next ? ` ${POTION_METADATA_MAP[next]?.name ?? next} is next.` : spentPotionsRef.current.length ? "" : " None spent yet.");
          }
          const name = /\b(?:healing|heal)\b/i.test(text) ? "HEALING POTION"
            : /\brapid fire\b/i.test(text) ? "RAPID FIRE POTION"
            : /\bfire\b/i.test(text) ? "FIRE POTION"
            : /\bfreeze\b/i.test(text) ? "FREEZE POTION" : undefined;
          const owned = boughtPotionsListRef.current;
          const stock = owned.map(p => POTION_METADATA_MAP[p]?.name).filter(Boolean);
          if (name) {
            const item = POTION_METADATA_MAP[name]!;
            const ready = owned.some(p => POTION_METADATA_MAP[p]?.name === item.name);
            return item.detail + (ready ? " Drag it onto a highlighted site for free." : " You don’t have one ready.");
          }
          if (!stock.length) return spentPotionsRef.current.length
            ? "You’ve used your potions. Hold the Shrine to recover one every other turn."
            : "You have no potions. Buy them with gems in Upgrades before your next battle.";
          return `You have ${stock.join(", ")}. Drag one onto a highlighted site for free.`;
        }
        const n = shrineRefills.ruby;
        const stock = queenPotionsRef.current.map(p => POTION_METADATA_MAP[p]?.name ?? p);
        const owner = shrine?.userData.owner;
        if (shrine && /\b(?:why|refill\w*|recover\w*|regain\w*|restor\w*|shrine|still)\b/i.test(text))
          return `${owner === "ruby" ? "I hold" : owner === "player" ? "You hold" : "Neither of us holds"} ${formatMonumentTitle(shrine)}. It restores one spent potion every other turn (I’ve regained ${n}).`;
        if (/\bfreeze\b/i.test(text))
          return `${stock.includes(POTION_METADATA_MAP["FREEZE POTION"]!.name) ? "I have Freeze." : "I have no Freeze ready."} It blocks moves and shots for one turn.`;
        return stock.length ? `I have ${stock.length} left (${stock.join(", ")}).` : "I’m out of potions.";
      }
      const comeback = question === "advice" || /\b(?:catch up|come back|turn (?:it|this|things) around|take the lead|close the gap|regain the lead)\b/i.test(text);
      if (!comeback && !/\b(?:where|what|which|who)\b.*\b(?:can|could|should) (?:i|we) (?:attack|capture|take|hit|strike)\b/i.test(text)) return;
      if (standingRubyOffer(diplomacyState)) return "Accept or reject the offer before attacking.";
      if (attacksBlockedByTruce(diplomacyState)) {
        if (ceasefireTurnsRemaining(diplomacyState) === 1 && turnsLeftRef.current > 1)
          return "Our truce ends after this round. Move defenders to an exposed blue site before attacks resume.";
        return "Our truce pauses attacks. You can still move between blue sites.";
      }
      const routes = rankedAttacks();
      if (!suddenDeathActive && turnsLeftRef.current === 1 && !why) return lastMoveAdvice(routes[0]);
      if (suddenDeathActive && suddenDeathRemaining === 1 && !routes[0]?.points)
        return "There’s no capture ready. End turn for a draw.";
      if (comeback) {
        const captures = routes.filter(r => r.points);
        const option = inquiry?.option ?? 0;
        const capture = captures[option];
        if (!capture && option) return setupAdvice(undefined, option - captures.length, why) ??
          (battlefieldAnswer("Which sites are in danger?", undefined) ?? "I see no other clear attack.");
        if (capture && why) {
          const risk = capture.best.threat ? "I could win by taking " + formatMonumentTitle(capture.best.threat,false) + "."
            : capture.vulnerable ? "I could take it straight back." : capture.exposed ? "You’d leave your starting site empty."
            : "I see no immediate recapture by pikemen.";
          return "Taking " + formatMonumentTitle(capture.target,false) + " swings the score by " + 2 * capture.points + ". " + risk;
        }
        if (!capture) return (why ? "" : "You can’t capture a site yet. ") + (setupAdvice(undefined, 0, why) ?? "Choose Suggest move to check your next order.");
        const gap = rubyMonumentCount() - playerMonumentCount() - 2 * capture.points;
        const outcome = gap > 0 ? `I’d still lead by ${gap}.` : gap < 0 ? `You’d lead by ${-gap}.` : "We’d be tied.";
        return `${capture.text} ${outcome}`;
      }
      return routes.length ? routes[0].text + " Tap the target to review. No troops moved."
        : "Your pikemen have no clear attack right now. Check your archers or move pikemen to a blue outpost.";
    }
    function lastMoveAdvice(route?: ReturnType<typeof rankedAttacks>[number]) {
      const gap = rubyMonumentCount() - playerMonumentCount();
      if (!gap && !route?.points) {
        const site = selectableBuildings.find(b => b.visible && b.userData.owner === "player" && deliveryAtRisk(b));
        return site ? `${profile.shortName} moves first in overtime and could win by taking ${formatMonumentTitle(site, false)}.`
          : `End turn starts overtime. ${profile.shortName} moves first. The first capture wins.`;
      }
      if (gap >= 0 && attacksBlockedByTruce(diplomacyState)) return "The truce blocks attacks until the battle ends.";
      if (gap > 2 * CASTLE_POINTS) return "Even a castle won’t close the gap. End turn finishes the battle.";
      if (gap >= 0 && !route?.points && boughtPotionsListRef.current.includes("FIRE POTION"))
        return "No capture is ready. Fire can weaken defenders without spending your turn.";
      return finalMoveAdvice(gap, route && { name: formatMonumentTitle(route.target, false), points: route.points });
    }
    function chasingScore() {
      return !suddenDeathActive && turnsLeftRef.current <= 5 && playerMonumentCount() < rubyMonumentCount();
    }
    function pendingRivalRefill() {
      const due = shrineRefill(spentQueenPotionsRef.current, diplomacyState.turn, lastShrineRechargeTurnRef.current.ruby);
      const spent = (due ?? shrineRefill(spentQueenPotionsRef.current, diplomacyState.turn + 1, lastShrineRechargeTurnRef.current.ruby))?.name;
      return {due, spent: turnsLeftRef.current >= (due ? 2 : 4) ? spent : undefined};
    }
    function rankedAttacks() {
      const {spent} = pendingRivalRefill();
      const blocked = bridgeBlockedHexes();
      const routes = [];
      for (const target of selectableBuildings) {
        if (!target.visible || target.userData.owner !== "ruby") continue;
        const {best} = attackOptions(target, blocked, true);
        if (!best) continue;
        const fight = forecastMarch(target, best.count, Number(target.userData.troops));
        const points = fight.captured ? monumentScore(target) : 0;
        const exposed = Number(best.source.userData.troops) === best.count;
        const vulnerable = !!best.threat || !!points && turnsLeftRef.current > 1 && !suddenDeathActive &&
          canRetake(target, strongestMarch(target, blocked), fight.finalTroops);
        const gain = points ? `You gain ${points} ${points === 1 ? "point" : "points"}.` : "I keep the site.";
        const loss = fight.attackerFalls ? `You lose ${troopCount(fight.attackerFalls)}.` : "You lose no troops.";
        const denies = points && target.userData.strongholdRole === "shrine" && spent && !suddenDeathActive
          ? POTION_METADATA_MAP[spent]?.name ?? spent : undefined;
        routes.push({target, best, points, exposed, vulnerable, denies, incoming:expectsConvoy(target), atRisk:prediction?.attack && prediction.target === best.source, lost: fight.attackerFalls,
          text: `Send ${troopCount(best.count)} from ${formatMonumentTitle(best.source)} to ${formatMonumentTitle(target)}. ${gain} ${loss}${best.threat ? ` I could win by taking ${formatMonumentTitle(best.threat,false)}.` : vulnerable ? " I could take it back next turn." : ""}${exposed ? " That leaves your starting site empty." : ""}`});
      }
      const prioritizePoints = turnsLeftRef.current === 1 || chasingScore();
      routes.sort((a,b) => (prioritizePoints ? b.points - a.points : 0) || Number(b.points > 0 && !b.vulnerable) - Number(a.points > 0 && !a.vulnerable) || Number(!!b.denies) - Number(!!a.denies) || Number(b.incoming && b.points > 0) - Number(a.incoming && a.points > 0) || b.points - a.points || Number(!!a.atRisk) - Number(!!b.atRisk) || a.lost - b.lost || Number(a.exposed) - Number(b.exposed));
      return routes;
    }
    const attackOptions = (target: THREE.Object3D, blocked: ReadonlySet<string>, advice = false) => {
      let best: { source: THREE.Object3D; count: number; score: number; threat?: THREE.Object3D; route: NonNullable<ReturnType<typeof marchRoute>> } | undefined;
      let volley: THREE.Object3D | undefined;
      for (const source of selectableBuildings) {
        if (!source.visible || source.userData.owner !== "player") continue;
        if (advice && expectsConvoy(source) && !suddenDeathActive && turnsLeftRef.current > 1) continue;
        const march = describeMarch(source, target, blocked);
        if (!march.reason && march.route && march.max > 0 && (!advice || !marchBreach(source, target).needed)) {
          const route = march.route;
          const count = attackCount(source, target, march.max, march.defenders);
          const full = forecastMarch(target, count, march.defenders);
          if (!full.captured && full.finalTroops === march.defenders && target.userData.strongholdRole === "bridge_head") continue;
          const exposed = count === source.userData.troops;
          const threat = full.captured && turnsLeftRef.current === 1
            ? overtimeThreat(source, target, count, full.finalTroops, blocked) : undefined;
          const score = (full.captured ? 1000 : 0) + count - (exposed ? 8 : 0) - (threat ? 150 : 0);
          if (!best || score > best.score || (score === best.score && route.steps < best.route.steps))
            best = {source, count, route, score, threat};
        }
        if (!advice && !guidedRef.current && target.userData.troops > 0 && !arrowOrderBlock(source, target) &&
            (!volley || arrowsReady(garrisonOf(source)) > arrowsReady(garrisonOf(volley)))) volley = source;
      }
      return {best, volley};
    };
    const wideOrders = () => host.clientHeight >= 700 && host.clientWidth >= 1100;
    const frameAttack = (source: THREE.Object3D, target: THREE.Object3D, route?: NonNullable<ReturnType<typeof marchRoute>>) => {
      const end = mapPosition(target);
      const start = mapPosition(source);
      orderFocus.show(route?.points ?? [start, end], target.userData.owner === "player", source, target);
      // Keep the confirm button on the same side for every order.
      if (!guidedRef.current && wideOrders()) {
        moveModal.dataset.dock = "right";
        const ends = [source, target].map(site => site.getWorldPosition(new THREE.Vector3()).project(camera));
        // A volley has a shorter card than a march. Keep the view still when both badges clear it.
        const width = host.clientWidth, viewHeight = host.clientHeight;
        const cardLeft = width * .98 - moveModal.offsetWidth;
        const cardTop = viewHeight * .97 - moveModal.offsetHeight;
        if (ends.every(p => {
          const x = (1 + p.x) * width / 2, y = (1 - p.y) * viewHeight / 2;
          return x > 60 && x < width - 60 && y > 145 && y < viewHeight - 60 &&
            (x < cardLeft - 50 || y < cardTop - 55);
        })) return;
      } else delete moveModal.dataset.dock;
      // Keep both sites above the order card, even when the origin was offscreen.
      // Fit the projected route. A long horizontal volley can use the whole screen width.
      const dx = start.x - end.x, dz = start.z - end.z;
      const across = Math.abs(dx * Math.sin(yaw) - dz * Math.cos(yaw));
      const depth = Math.abs(dx * Math.cos(yaw) + dz * Math.sin(yaw));
      const vertical = depth * (height - .8) / Math.hypot(height - .8, 35);
      if (spotlightPractice) {
        // Reserve room above the actual order card for both roofs and tile edges.
        const fieldHeight = host.clientHeight * .97 - moveModal.offsetHeight;
        const pitch = (height - .8) / Math.hypot(height - .8, 35);
        const usable = Math.max(.25, fieldHeight / host.clientHeight);
        targetZoom = Math.min(targetZoom, camera.right * 1.7 / (across + 6), camera.top * 2 * usable / (vertical + 12));
        const shift = Math.max(0, camera.top * (1 - usable) / targetZoom - 2) / pitch;
        targetPanX = (start.x + end.x) / 2 + Math.cos(yaw) * shift;
        targetPanZ = (start.z + end.z) / 2 + Math.sin(yaw) * shift;
        return;
      }
      const scale = Math.min(targetZoom, Math.max(.31,
        Math.min(camera.right * 1.65 / (across + 6), 10 / (vertical + 4))));
      // Pan only as far as needed to clear the order card and scoreboard.
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const x = (start.x + end.x) / 2 - targetPanX;
      const z = (start.z + end.z) / 2 - targetPanZ;
      const pitch = (height - .8) / Math.hypot(height - .8, 35);
      const sideRoom = Math.max(0, camera.right * .80 / scale - across / 2);
      const depthRoom = Math.max(0, (camera.top * .37 / scale - vertical / 2) / pitch);
      const side = x * sin - z * cos;
      const forward = x * cos + z * sin + camera.top * .23 / (pitch * scale);
      const lateral = side - THREE.MathUtils.clamp(side, -sideRoom, sideRoom);
      const shift = forward - THREE.MathUtils.clamp(forward, -depthRoom, depthRoom);
      manualView = true;
      targetZoom = scale;
      targetPanX += sin * lateral + cos * shift;
      targetPanZ += -cos * lateral + sin * shift;
    };
    const smartAttack = (target: THREE.Object3D) => {
      const {best: march, volley} = attackOptions(target, bridgeBlockedHexes());
      const best = volley && march && !forecastMarch(target, march.count, target.userData.troops).captured ? undefined : march;
      const source = best?.source ?? volley;
      if (!source) return false;
      const previous = !guidedRef.current && selectedBuilding?.userData.owner === "player" && selectedBuilding !== source
        ? selectedBuilding : undefined;
      applySelection(source);
      if (best) openMovePicker(target, true, undefined, best.count);
      else openArrowPicker(source, target, true);
      if (moveModal.hidden) return false;
      const heading = moveModal.querySelector(".ruby-order-heading")!;
      if (previous) {
        const troops = garrisonOf(previous);
        const march = describeMarch(previous, target);
        const reason = troops.frozenMs ? "is frozen"
          : !previous.userData.troops ? "has no troops"
          : !march.available ? canFireArrows(troops) ? "can only fire arrows" : "has no ready archers"
          : march.reason === "The crossing is closed." ? "has a closed crossing"
          : asMover(previous).kind === "home" ? "can only send pikemen to friendly sites"
          : march.reason ? "is out of reach"
          : !forecastMarch(target, march.max, march.defenders).captured ? "has too few pikemen to capture this site"
          : "can also attack";
        heading.textContent = `${formatMonumentTitle(previous, false)} ${reason}. ${best ? "Attack" : "Fire"} from ${formatMonumentTitle(source, false)} instead? · Uses 1 turn`;
      } else {
        heading.textContent = (best ? "Smart Attack · Pikemen" : "Smart Attack · Volley") + (guidedRef.current ? "" : " · Uses 1 turn");
      }
      return true;
    };
    type Capture = ReturnType<typeof rankedAttacks>[number];
    function compareOrder(label: string, show: () => void) {
      const next = document.createElement("button");
      next.type = "button";
      next.className = "ruby-order-compare";
      next.textContent = label;
      next.onclick = () => {
        // Cancel should return to the board before the first preview.
        const original = orderView;
        clearSelection();
        show();
        orderView = original;
      };
      moveModal.querySelector(".ruby-order-route")!.before(next);
    }
    function captureLabel(route: Capture) {
      return `Compare with ${formatMonumentTitle(route.target, false)}`;
    }
    const compareAttack = (after?: THREE.Object3D, routes = rankedAttacks(), defense?: {label: string; show: () => void}) => {
      // Taking the launch site can save a delivery no friendly march can reach.
      const site = deliverySite();
      const danger = site?.userData.owner === "player" && deliveryAtRisk(site);
      const chase = chasingScore();
      const captures = routes.filter(r => r.points > 0)
        .map(r => ({...r, saves: danger && !deliveryAtRisk(site!, r.target)}))
        .sort((a,b) => (chase ? b.points - a.points : 0) || Number(b.saves) - Number(a.saves));
      if (!captures.length) return false;
      const index = (captures.findIndex(r => r.target === after) + 1) % captures.length;
      const {target, best} = captures[index];
      applySelection(best.source);
      openMovePicker(target, true, undefined, best.count);
      if (moveModal.hidden) return false;
      const heading = moveModal.querySelector(".ruby-order-heading")!;
      const swing = 2 * captures[index].points;
      const gap = rubyMonumentCount() - playerMonumentCount();
      heading.textContent = turnsLeftRef.current === 1 ? lastMoveAdvice(captures[index])
        : captures[index].incoming && captures[index].vulnerable
        ? `${profile.shortName} could take it back and get the reinforcements · Uses 1 turn`
        : captures[index].denies ? `Take the Shrine to block ${profile.shortName}’s ${captures[index].denies} refill · Uses 1 turn`
        : chase || gap > 0 ? (swing > gap ? "Take the lead" : swing === gap ? "Tie the score" : "Close the gap by " + swing + " points") + " · Uses 1 turn"
        : captures[index].saves ? `Cut off the attack on ${formatMonumentTitle(site!,false)} · Uses 1 turn`
        : captures[index].incoming ? "Take this site now for reinforcements · Uses 1 turn"
        : `Worth ${captures[index].points} ${captures[index].points === 1 ? "point" : "points"} · Uses 1 turn`;

      if (defense && index === captures.length - 1) {
        compareOrder(defense.label, defense.show);
      } else if (captures.length > 1) {
        compareOrder(captureLabel(captures[(index + 1) % captures.length]), () => {
          if (!compareAttack(target, routes, defense)) showBriefToast("The defenders changed. Choose Suggest move to check your options again.", 0);
        });
      }
      return true;
    };
    function reinforcementPlans(blocked: ReadonlySet<string>, goal?: THREE.Object3D) {
      const options = [];
      const planned = !attacksBlockedByTruce(diplomacyState) && nextRivalTarget
        ? selectableBuildings.find(b => b.visible && b.userData.owner === "player"
          && (b.userData.monumentId ?? b.userData.buildingName) === nextRivalTarget
          && !activeProtectedMonuments(diplomacyState).includes(nextRivalTarget!)) : undefined;
      const danger = prediction?.attack ? prediction.target : planned;
      const overtime = suddenDeathActive || (turnsLeftRef.current === 1 && playerMonumentCount() === rubyMonumentCount());
      const promised = playerPromisedMonuments(diplomacyState);
      for (const target of selectableBuildings) {
        if (!target.visible || target.userData.owner !== "player") continue;
        const threatened = danger === target;
        if (!overtime && !threatened && !expectsConvoy(target) && target.userData.monumentKind !== "outpost" &&
            !(turnsLeftRef.current === 3 && target.userData.monumentKind === "castle")) continue;
        const supply = expectsConvoy(target);
        const incoming = strongestMarch(target, blocked);
        const healed = overtime && rivalHas("heal") ? strongestMarch(target, blocked, undefined, 0, true) : 0;
        const burn = overtime && canFireAt(target) ? 2 : 0;
        const falls = (extra: number) => {
          const guards = Number(target.userData.troops) + extra;
          return (incoming > 0 && forecastMarch(target, incoming, Math.max(0, guards - burn), "ruby").captured) ||
            (healed > incoming && forecastMarch(target, healed, guards, "ruby").captured);
        };
        const exposed = falls(0);
        for (const source of selectableBuildings) {
          if (!source.visible || source === target || source.userData.owner !== "player" ||
              expectsConvoy(source) || danger === source) continue;
          const redeploy = source.userData.monumentKind === "outpost";
          if (redeploy && (source.userData.troops < 2 || strongestMarch(source, blocked))) continue;
          const march = describeMarch(source, target, blocked);
          if (march.reason || !march.route || marchBreach(source, target).needed) continue;
          // Surviving the attack matters more than keeping space for the delivery.
          const spare = Math.min(march.max, source.userData.troops - (redeploy || source.userData.monumentKind === "castle" ? 1 : 0));
          let count = supply && march.room !== undefined ? Math.min(spare, Math.max(0, march.room - 3)) : spare;
          if (exposed && falls(count) && !falls(march.max)) {
            do { count++; } while (count < march.max && falls(count));
          }
          // Match the preview. Only send extra guards if they actually stop Fire plus a march.
          if (!overtime && turnsLeftRef.current > 1 && canFireAt(target) && exposed && count < march.max) {
            const afterFire = (sent: number) => falls(Math.max(-Number(target.userData.troops), sent - 2));
            if (afterFire(count) && !afterFire(march.max)) {
              do { count++; } while (count < march.max && afterFire(count));
            }
          }
          // Never suggest opening a new route to our castle or home to defend a smaller prize.
          if (!redeploy && count > 0) {
            const force = strongestMarch(source, blocked);
            const lost = (sent: number) => force > 0 && forecastMarch(source, force, source.userData.troops - sent, "ruby").captured;
            if (lost(count) && !lost(0) && (suddenDeathActive || !exposed || monumentScore(source) >= monumentScore(target))) {
              while (count > 0 && lost(count)) count--;
            }
          }
          if (count <= 0) continue;
          const front = asMover(target);
          const ready = marchingTroops(garrisonOf(target));
          const strength = count + ready;
          let opportunity = 0;
          let nextSite: THREE.Object3D | undefined;
          // Frozen sites can receive help but cannot launch the next attack.
          if (target.userData.monumentKind !== "home" && !garrisonOf(target).frozenMs) for (const enemy of selectableBuildings) {
            if (goal && enemy !== goal) continue;
            if (promised.includes(enemy.userData.monumentId ?? enemy.userData.buildingName)) continue;
            if (!enemy.visible || enemy.userData.owner !== "ruby" || !canPlayerMove(front, asMover(enemy), undefined, blocked)) continue;
            const defenders = Number(enemy.userData.troops);
            // A truce doesn't make moving the same army between two launch sites useful.
            if (redeploy && !exposed && !supply &&
              ((ready && forecastMarch(enemy, ready, defenders).captured) ||
                (canPlayerMove(asMover(source), asMover(enemy), undefined, blocked) &&
                  forecastMarch(enemy, marchingTroops(garrisonOf(source)), defenders).captured))) continue;
            const win = forecastMarch(enemy, strength, defenders).captured;
            const value = win ? 1 + monumentScore(enemy) + (enemy.userData.strongholdRole === "shrine" ? 0.5 : 0) : 1;
            if (value > opportunity) {
              opportunity = value;
              nextSite = enemy;
            }
          }
          // Keep the reserve in place unless the move saves a site or sets up a capture.
          if (redeploy && opportunity < 2 && (!exposed || falls(count))) continue;
          const canFall = falls(count);
          options.push({source, target, count, canFall, saves:exposed && !canFall, savesSupply:supply && exposed && !canFall, route:march.route, supply, threatened:!!threatened, opportunity, nextSite});
        }
      }
      const chasing = playerMonumentCount() < rubyMonumentCount() && turnsLeftRef.current > 2 && !suddenDeathActive;
      const setup = (move: {canFall: boolean; opportunity: number}) => chasing && !move.canFall && move.opportunity >= 2 ? move.opportunity : 0;
      const chase = chasingScore();
      // A credible threat takes priority over a speculative setup while there is time to recover.
      const urgent = (move: {saves: boolean; threatened: boolean}) => move.saves && (suddenDeathActive || !chase && move.threatened)
        ? (move.threatened ? 2 : 1) : 0;
      options.sort((a,b) => urgent(b) - urgent(a) || (chase ? setup(b) - setup(a) : 0) || Number(b.savesSupply) - Number(a.savesSupply) || Number(a.canFall) - Number(b.canFall) || setup(b) - setup(a) || Number(b.saves) - Number(a.saves) || Number(b.threatened) - Number(a.threatened) || Number(b.supply) - Number(a.supply) || b.opportunity - a.opportunity || b.count - a.count || a.route.steps - b.route.steps);
      return options;
    }
    function setupMove(goal?: THREE.Object3D, option = 0) {
      if (turnsLeftRef.current < 3 || suddenDeathActive) return;
      const seen = new Set<THREE.Object3D>();
      return reinforcementPlans(bridgeBlockedHexes(), goal).filter(m =>
        !m.canFall && m.opportunity >= 2 && !seen.has(m.target) && seen.add(m.target))[option];
    }
    // Search only on request. Recheck the first move against the live order picker.
    function pikemanRoute(goal: THREE.Object3D, turns = turnsLeftRef.current) {
      if (suddenDeathActive || turns < 3 || attacksBlockedByTruce(diplomacyState)) return;
      const blocked = bridgeBlockedHexes();
      const promised = playerPromisedMonuments(diplomacyState);
      if (promised.includes(asMover(goal).id)) return;
      const sites = selectableBuildings.filter(s => s.visible && s !== goal);
      const queue = [[goal]];
      const seen = new Set([goal]);
      for (const path of queue) {
        const step = path[0];
        if (step !== goal) {
          for (const source of sites) {
            if (source.userData.owner !== "player" || path.includes(source) || expectsConvoy(source)) continue;
            const move = describeMarch(source,step,blocked);
            if (move.reason || !move.route || !move.max || marchBreach(source,step).needed) continue;
            if (move.attacking && !forecastMarch(step,move.max,move.defenders).captured) continue;
            const via = path.slice(0,-1).map(s => formatMonumentTitle(s,false)).join(", then ");
            return `To reach ${formatMonumentTitle(goal,false)}, move pikemen from ${formatMonumentTitle(source,false)} through ${via}.`;
          }
        }
        if (path.length >= Math.ceil(turns / 2)) continue;
        for (const post of sites) {
          if (seen.has(post) || post.userData.monumentKind !== "outpost" || garrisonOf(post).frozenMs) continue;
          if (post.userData.owner === "ruby" && (post.userData.troops || promised.includes(asMover(post).id) ||
              post.userData.strongholdRole === "bridge_head")) continue;
          if (post.userData.owner === "player" && post.userData.troops) continue;
          if (!canPlayerMove({...asMover(post), owner:"player"}, asMover(step), undefined, blocked)) continue;
          seen.add(post);
          queue.push([post,...path]);
        }
      }
    }
    function crossingAdvice(source: THREE.Object3D, goal: THREE.Object3D) {
      const next = bridgeBlockedHexes(diplomacyState.turn + 1);
      const wait = canPlayerMove(asMover(source), asMover(goal), undefined, next) ? 1 : 2;
      const from = formatMonumentTitle(source,false);
      const to = formatMonumentTitle(goal,false);
      return `The bridge from ${from} to ${to} is closed. It opens in ${wait} ${wait === 1 ? "turn" : "turns"}.`;
    }
    function blockedAttackAdvice(goal: THREE.Object3D, blocked = bridgeBlockedHexes()) {
      const destination = asMover(goal);
      for (const source of selectableBuildings) {
        if (!source.visible || source.userData.owner !== "player" || !marchingTroops(garrisonOf(source)) ||
            !canPlayerMove(asMover(source), destination)) continue;
        if (!canPlayerMove(asMover(source), destination, undefined, blocked)) return crossingAdvice(source,goal);
        if (garrisonOf(source).frozenMs)
          return `${formatMonumentTitle(source,false)} is frozen. Its pikemen can’t attack ${formatMonumentTitle(goal,false)} this turn.`;
      }
    }
    function approachAdvice(goal: THREE.Object3D) {

      const destination = asMover(goal);
      if (playerPromisedMonuments(diplomacyState).includes(destination.id))
        return `You promised to spare ${formatMonumentTitle(goal,false)}.`;
      const blocked = bridgeBlockedHexes();
      const obstacle = blockedAttackAdvice(goal,blocked);
      if (obstacle) return obstacle;
      if (turnsLeftRef.current === 1) return "You can’t reach this site. Choose Suggest move for your last turn.";
      const setup = setupAdvice(goal);
      if (setup) return setup;
      if (goal.userData.strongholdRole === "bridge_head" && !goal.userData.troops)
        return "The bridge blocks the first hit. Move at least two pikemen to a nearby outpost.";
      // A nearby enemy post is useful only if a march can take it now.
      // Use the same origin and count the player will see by clicking it.
      const to = formatMonumentTitle(goal,false);
      for (const site of selectableBuildings) {
        if (!site.visible || site.userData.owner !== "ruby" || site.userData.monumentKind !== "outpost" ||
            !canPlayerMove({...asMover(site), owner:"player"}, destination, undefined, blocked)) continue;
        const {best} = attackOptions(site,blocked);
        if (!best || marchBreach(best.source,site).needed || expectsConvoy(best.source) ||
            !forecastMarch(site,best.count,Number(site.userData.troops)).captured) continue;
        return `Send ${troopCount(best.count)} from ${formatMonumentTitle(best.source,false)} to take ${formatMonumentTitle(site,false)}. From there you can reach ${to}.`;
      }
      return pikemanRoute(goal) ?? `No clear route to ${to} yet. Choose Suggest move for another plan.`;
    }
    function setupAdvice(goal?: THREE.Object3D, option = 0, why = false) {
      const move = setupMove(goal, option);
      if (!move?.nextSite) return;
      const from = formatMonumentTitle(move.source, false);
      const via = formatMonumentTitle(move.target, false);
      const to = formatMonumentTitle(move.nextSite, false);
      if (why) return via + " puts " + to + " within reach. " + rivalVoice(profile).setupRisk;
      return `Send ${troopCount(move.count)} from ${from} to ${via}. You could take ${to} next turn unless it gets reinforcements.`;
    }
    lastTurnWarning.current = () => {
      const gap = rubyMonumentCount() - playerMonumentCount();
      if (retired || battleFinished || gap <= 0 || gap > 6) return "";
      const route = rankedAttacks()[0];
      if (!route?.points) return lastMoveAdvice();
      return 2 * route.points < gap && !boughtPotionsListRef.current.includes("FIRE POTION")
        ? "No capture in reach would close the gap." : "";
    };
    suggestRef.current = () => {
      if (retired || battleFinished || guidedRef.current || activeArrowVolleys || !moveModal.hidden ||
          activeTurnRef.current !== "player" || fieldOrdersLocked()) return;
      if (openingRoute && playerTurnNumber === 1 && autoCoach) {
        const { from, to } = openingRoute;
        const march = describeMarch(from,to);
        if (!march.reason && march.route && march.max > 0) {
          applySelection(from);
          openMovePicker(to,false,undefined,march.max);
          if (!moveModal.hidden) {
            moveModal.querySelector(".ruby-order-heading")!.textContent = "Rowan’s opening move · Uses 1 turn";
            return;
          }
        }
      }
      if (turnsLeftRef.current === 1 && playerMonumentCount() > rubyMonumentCount()) {
        return setSuggestionNotice("You lead with one turn left. Choose End turn to win.");
      }
      const convoySite = deliverySite();
      const defendDelivery = convoySite?.userData.owner === "player" && deliveryAtRisk(convoySite);
      const attacks = rankedAttacks();
      if (chasingScore()) {
        const turns = turnsLeftRef.current;
        const needed = requiredCapture(rubyMonumentCount() - playerMonumentCount(), turns,castlesHeld("ruby"));
        if (turns > 1 && needed && !attacks.some(r => r.points >= needed)) {
          if (needed > (castlesHeld("ruby") ? 3 : 2)) {
            if (compareAttack(undefined, attacks)) return;
            return setSuggestionNotice("No capture is in reach. End your turn or choose Surrender.");
          }
          const fire = boughtPotionsListRef.current.includes("FIRE POTION");
          const missing = needed === 3 ? "You need a castle. None is in reach." : needed === 2 ? "No stronghold or castle is in reach." : "I see no clear capture.";
          return setSuggestionNotice(missing + (fire ? " Try Fire to weaken defenders." : " Moving closer would leave too little time."));
        }
        if (compareAttack(undefined, attacks)) return;
      }
      if (!defendDelivery && attacks.some(r => r.points && (!r.vulnerable || turnsLeftRef.current === 1)) && compareAttack(undefined, attacks)) return;
      const tiedLastTurn = turnsLeftRef.current === 1 && playerMonumentCount() === rubyMonumentCount();
      if (turnsLeftRef.current === 1 && !tiedLastTurn) return setSuggestionNotice(lastMoveAdvice());
      if (suddenDeathActive && suddenDeathRemaining === 1) return setSuggestionNotice("No capture is ready. End your turn for a draw.");
      // If no capture is possible, move spare troops to an exposed front.
      const blocked = bridgeBlockedHexes();
      // Moving or firing spends this action. Only propose a follow-up that can still tie.
      const nextValue = chasingScore() && turnsLeftRef.current >= 3
        ? requiredCapture(rubyMonumentCount() - playerMonumentCount(), turnsLeftRef.current - 2,castlesHeld("ruby")) : 0;
      const options = reinforcementPlans(blocked).filter(move => !nextValue ||
        (move.nextSite && !move.canFall && move.opportunity >= 2 && monumentScore(move.nextSite) >= nextValue));
      const overtime = tiedLastTurn || suddenDeathActive;
      const pick = (overtime && options.find(m => m.saves && !overtimeThreat(m.source, m.target,
        m.count, Number(m.target.userData.troops) + m.count, blocked))) || options[0];
      const remainingThreat = overtime && pick && overtimeThreat(pick.source, pick.target, pick.count,
        Number(pick.target.userData.troops) + pick.count, blocked);
      const otherRisk = !overtime && pick && selectableBuildings.find(site =>
        site === prediction?.target && prediction.attack &&
        site !== pick.target && site.visible && site.userData.owner === "player" && deliveryAtRisk(site));
      if (!(defendDelivery ? pick?.savesSupply : pick?.saves) && compareAttack(undefined, attacks)) return;
      if (remainingThreat || !pick || pick.canFall || (!pick.saves && !pick.threatened && !pick.supply && pick.opportunity < 2)) {
        let shot: {from: THREE.Object3D; to: THREE.Object3D; damage:number; protects?: THREE.Object3D; follow?: THREE.Object3D; coversAll:boolean; value:number} | undefined;
        for (const from of selectableBuildings) {
          if (!from.visible || from.userData.owner !== "player" || !canFireArrows(garrisonOf(from))) continue;
          for (const to of selectableBuildings) {
            if (!to.visible || arrowOrderBlock(from, to)) continue;
            const {damage} = volleyDamage(from, to);
            if (!damage) continue;
            // A smaller volley that stops a capture beats damage to a distant home.
            const force = marchingTroops(garrisonOf(to));
            const remaining = survivingPikemen(to, damage);
            const protects = to.userData.monumentKind === "outpost" && remaining < force && !garrisonOf(to).frozenMs
              ? selectableBuildings.filter(site => site.visible && site.userData.owner === "player" &&
                  !activeProtectedMonuments(diplomacyState).includes(asMover(site).id) &&
                  marchRoute(mapPosition(to), mapPosition(site), undefined, blocked) &&
                  forecastMarch(site, force, site.userData.troops, "ruby").captured &&
                  !deliveryAtRisk(site, to, remaining, true))
                .sort((a,b) => monumentScore(b) - monumentScore(a))[0] : undefined;
            const march = turnsLeftRef.current > 2 && !suddenDeathActive && !expectsConvoy(to)
              ? attacks.find(r => r.target === to && !r.points)?.best : undefined;
            const follow = march && forecastMarch(to, march.count, Math.max(0, to.userData.troops - damage)).captured &&
              !deliveryAtRisk(march.source, to, remaining, true)
              ? march.source : undefined;
            if (nextValue && (!follow || monumentScore(to) < nextValue)) continue;
            const coversAll = overtime && !!protects && !selectableBuildings.some(site => site.visible &&
              site.userData.owner === "player" && deliveryAtRisk(site, to, remaining, true));
            const value = (coversAll ? 10 : 0) + (protects ? 3 * monumentScore(protects) : 0) + (follow ? monumentScore(to) : 0);
            if (!shot || value > shot.value || (value === shot.value && damage > shot.damage))
              shot = {from, to, damage, protects, follow, coversAll, value};
          }
        }
        // When behind, keep building a route to a capture. A repeat volley
        // that leaves the same approach open cannot regain any ground.
        const chasing = playerMonumentCount() < rubyMonumentCount();
        if (shot && (overtime ? !!shot.protects && (!pick?.saves || shot.coversAll) : !pick || pick.canFall || shot.follow || (shot.protects && (!chasing || !pick.nextSite)))) {
          applySelection(shot.from);
          openArrowPicker(shot.from, shot.to, true);
          if (!moveModal.hidden) {
            moveModal.querySelector(".ruby-order-heading")!.textContent = shot.protects
              ? `Weaken this force to defend ${formatMonumentTitle(shot.protects, false)} · Uses 1 turn`
              : shot.follow ? "Weaken the defenders for a capture next turn."
              : "This shot removes troops but earns no points.";
          }
          return;
        }
      }
      if (tiedLastTurn && !pick?.saves) return setSuggestionNotice(lastMoveAdvice());
      if (!pick && nextValue) return setSuggestionNotice(nextValue === 2
        ? "You need a stronghold next turn. I can’t see a way to take one in time."
        : "I can’t see a way to capture enough sites in time.");
      if (!pick) return setSuggestionNotice("No safe move is available. Choose End turn to wait.");
      const showDefense = () => {
        applySelection(pick.source);
        openMovePicker(pick.target, false, undefined, pick.count);
        if (!moveModal.hidden) {
          moveModal.querySelector(".ruby-order-heading")!.textContent =
            (remainingThreat ? `I can’t cover every threat. ${profile.shortName} could win at ${formatMonumentTitle(remainingThreat, false)}.`
              : tiedLastTurn ? `Defend ${formatMonumentTitle(pick.target, false)}. ${profile.shortName} moves first in overtime.`
              : chasingScore() && pick.nextSite && pick.opportunity >= 2 && !pick.canFall
                ? `Move here to attack ${formatMonumentTitle(pick.nextSite, false)} next turn.`
              : pick.canFall ? `${profile.shortName} could still take ${formatMonumentTitle(pick.target, false)}`
              : pick.saves && !pick.supply ? `Defend ${formatMonumentTitle(pick.target, false)} against ${profile.shortName}`
              : pick.threatened ? `${profile.shortName} may attack ${formatMonumentTitle(pick.target, false)}`
              : pick.supply ? `Defend ${formatMonumentTitle(pick.target, false)} before the convoy arrives`
              : suddenDeathActive ? `Reinforce ${formatMonumentTitle(pick.target, false)} in overtime`
              : pick.nextSite ? `Move to ${formatMonumentTitle(pick.target, false)} to reach ${formatMonumentTitle(pick.nextSite, false)}`
              : "Reinforce your outpost") + " · Uses 1 turn";
          if (otherRisk) moveModal.querySelector(".ruby-order-heading")!.append(
            ` · ${formatMonumentTitle(otherRisk, false)} is still at risk.`);
        }
        const capture = attacks.find(a => a.points && (!defendDelivery || !deliveryAtRisk(convoySite!, a.target)))
          ?? attacks.find(a => a.points);
        if (capture && !moveModal.hidden && !overtime) {
          compareOrder(captureLabel(capture), () => compareAttack(undefined, attacks, {
            label: `Instead, defend ${formatMonumentTitle(pick.target, false)}`, show: showDefense,
          }));
        }
      };
      showDefense();
    };
    const selectBuilding = (event: PointerEvent) => {
      manualView = true;
      if (battleFinished || filmMontagePlaying || !moveModal.hidden) return;
      if (activeArrowVolleys || fieldOrdersLocked() || (!guidedRef.current && activeTurnRef.current !== "player")) {
        const status = host.querySelector(".ruby-turn-indicator");
        if (status && !status.getAnimations().length) status.animate(
          [{ backgroundColor: "#744c23", color: "#fff" }, {}], { duration: reducedMotion ? 120 : 450 });
        return;
      }
      if (armedRef.current) {
        const {name} = armedRef.current;
        if (applyPlayerPotionRef.current(name, event.clientX, event.clientY)) {
          armedRef.current = null;
          setArmedPotion(null);
        }
        return;
      }
      const closest = pickSite(event.clientX, event.clientY);
      if (liveStarted && !guidedRef.current) logBoardClick({ hit: Boolean(closest) });
      if (!closest) {
        clearSelection();
        return;
      }
      if (zoom < .29 || exploringWorld()) {
        const pos = mapPosition(closest.building);
        focusWorld(pos.x, pos.z, .55);
      }
      selectSite(closest.building);
    };
    const selectSite = (site: THREE.Object3D) => {
      if (battleFinished || activeArrowVolleys || fieldOrdersLocked() || filmMontagePlaying || !moveModal.hidden) return;
      if (!guidedRef.current && activeTurnRef.current !== "player") return;
      if (!guidedRef.current) setChatOpen(false);
      if(armedGroup){ordersRef.current?.choose(armedGroup,asMover(site).id);return}
      if (spotlightPractice && guidedRef.current && lessonPlan) {
        if (pendingPracticeMarch || !PRACTICE_WAIT_STEPS.has(guideStepRef.current)) return;
        if (guideStepRef.current === 3 && site !== (selectedBuilding === lessonPlan.home ? lessonPlan.outpost : lessonPlan.home) && site !== selectedBuilding) return;
        if (guideStepRef.current === 5 && site !== lessonPlan.attack) return;
      }
      if (attackMode) {
        if (attackPendingTarget) {
          const source = site;
          if (attackTargetRings.some(ring => ring.userData.archerSource === source)) {
            openArrowPicker(source, attackPendingTarget);
            return;
          }
        } else if (selectedBuilding && moveDestinations.has(site)) {
          openArrowPicker(selectedBuilding, site);
          return;
        }
        rejectOrder(attackPendingTarget ? "Choose one of your ready archer sites." : "Choose a marked enemy target.");
        return;
      }
      if (moveMode) {
        if (moveDestinations.has(site)) {
          openMovePicker(site);
        } else if (selectedBuilding) {
          rejectOrder(describeMarch(selectedBuilding, site).reason || "Choose a marked destination.");
        }
        return;
      }
      if (guideStageRef.current === "off" && selectedBuilding && site !== selectedBuilding) {
        const { reason, available, attacking } = describeMarch(selectedBuilding, site);
        if (!reason) {
          openMovePicker(site);
          return;
        }
        if (!attacking && available && selectedBuilding.userData.owner === "player") {
          const from = formatMonumentTitle(selectedBuilding, false);
          if (!guidedRef.current && !site.userData.troops && site.userData.monumentKind === "outpost" &&
              site.userData.strongholdRole !== "bridge_head") {
            moveStatus.textContent = `${from} can’t reach ${formatMonumentTitle(site, false)}. Tap a Move marker or tap ${from} to cancel.`;
            moveStatus.hidden = false;
            return;
          }
          applySelection(site);
          if (!guidedRef.current && !marchingTroops(garrisonOf(site))) {
            const to = formatMonumentTitle(site, false);
            showOrderStatus("resolved", reason === "This site is out of reach from here."
              ? `${from} can’t reach ${to} in one move. Select a closer site with pikemen.`
              : `${from} can’t reinforce ${to}. ${reason}`);
          }
          return;
        }
      }
      if (selectedBuilding === site) {
        clearSelection();
        return;
      }
      if (guideStageRef.current === "off" && site.userData.owner === "ruby") {
        if (selectedBuilding && !guidedRef.current && !arrowOrderBlock(selectedBuilding, site))
          return openArrowPicker(selectedBuilding, site);
        if (smartAttack(site)) return;
        if (!guidedRef.current && selectedBuilding?.userData.owner === "player" && marchingTroops(garrisonOf(selectedBuilding))) {
          const from = formatMonumentTitle(selectedBuilding, false);
          const to = formatMonumentTitle(site, false);
          const reason = describeMarch(selectedBuilding, site).reason;
          moveStatus.textContent = reason === "The crossing is closed."
            ? crossingAdvice(selectedBuilding, site)
            : reason === "The origin is frozen." ? frozenStatus
            : (asMover(selectedBuilding).kind === "home" ? "Homes can reinforce your sites but can’t attack. " : `${from} can’t reach ${to}. `)
              + approachAdvice(site);
          moveStatus.hidden = false;
          return;
        }
        if (!guidedRef.current) {
          applySelection(site);
          moveStatus.textContent = approachAdvice(site);
          moveStatus.hidden = false;
          return;
        }
      }
      applySelection(site);
    };
    const blueOpens = !arranging && !guided && !filmLivePreset && !filmRubyDragonRef.current;
    let introStarted: number | null = null;
    let panX = -47,
      panZ = 0,
      targetPanX = -47,
      targetPanZ = 0,
      zoom = 1.24,
      targetZoom = 1.24,
      dragging = false,
      lastX = 0,
      lastY = 0,
      startX = 0,
      startY = 0;
    let manualView = false;
    if (blueOpens) {
      // Keep both crossings visible where badges have room to stay separate.
      const wide = camera.right >= camera.top * 1.5;
      if (wide && host.clientHeight >= 700) {
        panX = targetPanX = -19;
        panZ = targetPanZ = -10;
        zoom = targetZoom = .38;
        manualView = true;
      } else {
        panX = targetPanX = wide ? .25 : 0;
        panZ = targetPanZ = wide ? -11 : 1;
        zoom = targetZoom = wide ? Math.min(.65, camera.right / 33) : .76;
      }
    }
    if (arranging) { panX=targetPanX=-24;panZ=targetPanZ=0;zoom=targetZoom=0.4; }
    locateVisualDispatch.current = () => {
      targetPanX = dispatchLocation.x;
      targetPanZ = dispatchLocation.z;
      targetZoom = 0.67;
    };

    const islandLoad = new AbortController();
    let island: Awaited<ReturnType<typeof import("./battle-island").extendBattle>>;
    const geo = battleGeography(activeRealm, mapPosition(rubyPalace));
    const supplyCart = createSupplyCart(scene, selectionLayer, opponent, geo, riverArt?.sentry());
    const pass = realms[rulers.indexOf("Duke Bramble") + 1];
    const passX = pass.x * islandScale + geo.x, passZ = pass.z * islandScale + geo.z;
    const fitWorld = () => Math.min(camera.top, camera.right) * atlasZoom / 525;
    const focusWorld = (x: number, z: number, level: number) => {
      targetPanX = x;
      targetPanZ = z;
      targetZoom = level || fitWorld();
      hoverActive = hoverFill.visible = hoverBorder.visible = false;
    };
    const locate = (site: THREE.Object3D) => {
      clearSelection();
      manualView = true;
      queuedZoom = undefined;
      const point = site.getWorldPosition(new THREE.Vector3()).project(camera);
      // Highlight an already visible starting home without losing the far bank.
      const openingHome = site === openingRoute?.from && playerTurnNumber === 1 &&
        host.clientHeight >= 700 && Math.abs(point.x) < .32;
      if (Math.abs(point.x) > .65 || point.y < (openingHome ? -.72 : -.15) || point.y > .55 || targetZoom > .98) {
        const pos = mapPosition(site);
        targetPanX = pos.x;
        targetPanZ = pos.z;
        targetZoom = Math.min(targetZoom, .98);
      }
      lessonMark(site, `${site.userData.owner === "player" ? "Blue" : profile.shortName} · ${formatMonumentTitle(site)}`, true);
    };
    let lastSupply: typeof supplyState.events[number] | undefined;
    let convoyOrigin: string | undefined;
    let preparing = false;
    let queuedZoom: number | undefined;
    const prepareWorld = () => {
      if (!kingdomArt || guided || arranging || preparing) return;
      preparing = true;
      void import("./battle-island").then(async ({ extendBattle }) => {
        if (islandLoad.signal.aborted) return;
        island = await extendBattle(scene, host, kingdomArt, renderer, camera, terrain, geo, homeRealm, reducedMotion, focusWorld, islandLoad.signal, riverArt, weather);
        if (island && queuedZoom !== undefined) {
          targetZoom = queuedZoom;
          queuedZoom = undefined;
          if (targetZoom <= fitWorld()) focusWorld(geo.x+atlasCenter.x*islandScale, geo.z+atlasCenter.z*islandScale, fitWorld());
        }
      }).catch(error => {
        if (islandLoad.signal.aborted) return;
        preparing = false;
        if (queuedZoom !== undefined) showBriefToast("Kingdoms could not load. Zoom out to retry.", 0);
        queuedZoom = undefined;
        console.warn("Outer kingdoms unavailable", error);
      });
    };
    const viewingRealms = () => queuedZoom !== undefined || (island && (island.inspecting || targetZoom < .165 ||
      targetPanX < -77 || targetPanX > 36 || Math.abs(targetPanZ) > 38));
    const exploringWorld = () => !!island && !battleFinished && !guidedRef.current &&
      (island.inspecting || zoom < .165 || panX < -77 || panX > 36 || Math.abs(panZ) > 38);
    const frameBattlefield = () => {
      manualView = true;
      queuedZoom = undefined;
      if (island?.inspecting) island.back();
      targetZoom = .36;
      targetPanX = -19;
      targetPanZ = -10;
    };
    const changeZoom = (factor: number) => {
      manualView = true;
      const free = island && !guidedRef.current;
      const min = free ? fitWorld() : kingdomArt ? .31 : .38;
      const next = (queuedZoom ?? targetZoom) * factor;
      queuedZoom = !island && !guided && next < min ? Math.max(fitWorld(), next) : undefined;
      targetZoom = THREE.MathUtils.clamp(next, min, 1.55);
      if (free && targetZoom === min) focusWorld(geo.x+atlasCenter.x*islandScale, geo.z+atlasCenter.z*islandScale, min);
      else if (!island) prepareWorld();
    };
    const touches = new Map<number, THREE.Vector2>();
    let pinch = 0;
    const touchSpan = () => {
      const [a, b] = touches.values();
      return a.distanceTo(b);
    };
    renderer.domElement.style.touchAction = "none";
    const cancelOrder = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !moveModal.hidden) moveModal.querySelector<HTMLButtonElement>("[data-cancel]")?.click();
    };
    window.addEventListener("keydown", cancelOrder);
    const down = (event: PointerEvent) => {
      releaseShot();
      if (mapEditor?.down(event)) {
        hoverActive=false;hoverFill.visible=hoverBorder.visible=false;
        return;
      }
      if (event.pointerType === "touch") {
        touches.set(event.pointerId, new THREE.Vector2(event.clientX, event.clientY));
        if (touches.size > 1) pinch = touchSpan();
      }
      // The pointer-up raycast must see the same site as pointer-down.
      if (manualView && !guidedRef.current && !viewingRealms() && moveModal.hidden && touches.size <= 1 && pinch === 0) {
        targetPanX = panX;
        targetPanZ = panZ;
        targetZoom = zoom;
      }
      dragging = true;
      hoverActive = false;
      hoverFill.visible = hoverBorder.visible = false;
      if (wingTooltip) wingTooltip.style.display = "none";
      lastX = event.clientX;
      lastY = event.clientY;
      startX = event.clientX;
      startY = event.clientY;
      renderer.domElement.setPointerCapture(event.pointerId);
    };
    const scoreHeader = host.parentElement?.querySelector<HTMLElement>(".ruby-top-stack header");
    const wingRaycaster = new THREE.Raycaster();
    const move = (event: PointerEvent) => {
      if (mapEditor?.move(event)) return;
      if (dragging) {
        if (wingTooltip) wingTooltip.style.display = "none";
        touches.get(event.pointerId)?.set(event.clientX, event.clientY);
        if (touches.size > 1) {
          const span = touchSpan();
          if (pinch && span) changeZoom(span / pinch);
          pinch = span;
          return;
        }
        if (lastX === startX && lastY === startY && Math.hypot(event.clientX - startX, event.clientY - startY) < 10) return;
        const free = island && !guidedRef.current;
        const pan = 27 / (host.clientHeight * zoom);
        const dx = (event.clientX - lastX) * pan;
        const dy = (event.clientY - lastY) * pan / Math.max(.6, -camera.matrixWorld.elements[6] / Math.sin(yaw));
        targetPanX = THREE.MathUtils.clamp(targetPanX - dx * Math.sin(yaw) - dy * Math.cos(yaw), free ? geo.x - 425 * islandScale : -75, free ? geo.x + 425 * islandScale : 34);
        targetPanZ = THREE.MathUtils.clamp(targetPanZ + dx * Math.cos(yaw) - dy * Math.sin(yaw), free ? geo.z - 283 * islandScale : -36, free ? geo.z + 283 * islandScale : 36);
        lastX = event.clientX;
        lastY = event.clientY;
        return;
      }
      if (exploringWorld()) return;
      const hoverRect = host.getBoundingClientRect();
      hoverPointer.set(((event.clientX-hoverRect.left)/hoverRect.width)*2-1, 1-((event.clientY-hoverRect.top)/hoverRect.height)*2);
      hoverActive = event.pointerType !== 'touch';
      // Let the pointer reach badges behind the scoreboard without moving the camera.
      if (scoreHeader) {
        const nearScore = hoverActive && event.clientY - hoverRect.top < 155 &&
          Math.abs(event.clientX - hoverRect.left - hoverRect.width / 2) < 160;
        scoreHeader.toggleAttribute("data-peek", nearScore);
      }
      // Coalesce pointer events in the render loop. Clicks use their own raycast.
      hoverDirty = true;
      if (wingTooltip && activeWings.length > 0) {
        const rect = host.getBoundingClientRect();
        const mouseX = event.clientX - rect.left;
        const mouseY = event.clientY - rect.top;
        if (mouseX >= 0 && mouseX <= rect.width && mouseY >= 0 && mouseY <= rect.height) {
          siteRay(wingRaycaster,
            new THREE.Vector2(
              (mouseX / rect.width) * 2 - 1,
              -(((mouseY / rect.height) * 2) - 1),
            ),
            camera,
          );
          let hitWing: ActiveWing | null = null;
          let hitDist = Infinity;
          for (const wing of activeWings) {
            const hits = wingRaycaster.intersectObject(wing.group, true);
            const meshHit = hits.find((h) => h.object instanceof THREE.Mesh);
            if (meshHit && meshHit.distance < hitDist) {
              hitDist = meshHit.distance;
              hitWing = wing;
            }
          }
          if (hitWing) {
            const meta = WING_METADATA[hitWing.type];
            const isRuby = hitWing.owner === "ruby";
            const ownerBadge = isRuby ? `${profile.shortName}’s castle` : "Your castle";
            const ownerColor = isRuby ? "#f87171" : "#60a5fa";
            wingTooltip.innerHTML = `
              <div style="display:flex;align-items:center;gap:8px;margin-bottom:4px;">
                <span style="font-size:20px;line-height:1;">${meta.icon}</span>
                <div>
                  <div style="font-weight:700;font-size:13px;letter-spacing:0.02em;color:#fff;">${meta.name}</div>
                  <div style="font-size:11px;font-weight:600;letter-spacing:0.04em;color:${ownerColor};">${ownerBadge}</div>
                </div>
              </div>
              <div style="font-size:12px;font-weight:600;color:#fbbf24;margin-bottom:2px;">${meta.perkTitle}</div>
              <div style="font-size:11px;line-height:1.35;color:rgba(255,255,255,0.85);">${meta.perkDescription}</div>
            `;
            wingTooltip.style.display = "block";
            const ttX = Math.min(rect.width - 240, Math.max(10, mouseX + 14));
            const ttY = Math.min(rect.height - 130, Math.max(10, mouseY + 14));
            wingTooltip.style.left = `${ttX}px`;
            wingTooltip.style.top = `${ttY}px`;
            return;
          }
        }
        wingTooltip.style.display = "none";
      }
    };
    const up = (event: PointerEvent) => {
      if (mapEditor?.up(event)) return;
      touches.delete(event.pointerId);
      if (touches.size) {
        const [remaining] = touches.values();
        lastX = remaining.x;
        lastY = remaining.y;
        startX = Infinity;
        return;
      }
      dragging = false;
      if (!pinch && event.type === "pointerup" && !arranging && Math.hypot(event.clientX - startX, event.clientY - startY) < 10)
        selectBuilding(event);
      pinch = 0;
      if (renderer.domElement.hasPointerCapture(event.pointerId))
        renderer.domElement.releasePointerCapture(event.pointerId);
      if (event.pointerType !== 'touch') {
        const rect = host.getBoundingClientRect();
        hoverPointer.set(((event.clientX-rect.left)/rect.width)*2-1,1-((event.clientY-rect.top)/rect.height)*2);
        hoverActive = true;
        hoverDirty = true;
      }
    };
    // Let a single wheel or trackpad gesture settle on both crossings before entering the island.
    let lastScrollOut = -Infinity;
    const wheel = (event: WheelEvent) => {
      releaseShot();
      if (!moveModal.hidden) return;
      event.preventDefault();
      const factor = Math.exp(-event.deltaY * (event.deltaMode ? .045 : .0024));
      const battlefield = .36;
      if (event.deltaY > 0 && !arranging && !guidedRef.current && !viewingRealms()) {
        const now = performance.now();
        if (targetZoom >= battlefield && targetZoom * factor < battlefield &&
            (targetZoom > battlefield || now - lastScrollOut < 200)) {
          frameBattlefield();
          prepareWorld();
          lastScrollOut = now;
          return;
        }
        lastScrollOut = now;
      }
      changeZoom(factor);
    };
    const leave = () => {
      scoreHeader?.removeAttribute("data-peek");
      if (wingTooltip) wingTooltip.style.display = "none";
      hoverActive = false;
      hoverFill.visible = hoverBorder.visible = false;
      renderer.domElement.style.cursor = '';
    };
    renderer.domElement.addEventListener("pointerdown", down);
    renderer.domElement.addEventListener("pointermove", move);
    renderer.domElement.addEventListener("pointerup", up);
    renderer.domElement.addEventListener("pointercancel", up);
    renderer.domElement.addEventListener("pointerleave", leave);
    host.addEventListener("wheel", wheel, { passive: false });
    // The lesson points at one home march, then where that outpost can reach,
    // then one attack. Nothing taken here is kept. Leaving returns to the
    // kingdom, and the real match is a new board.
    let lessonCamera = false;
    const lessonPops: THREE.Group[] = [];
    const labelPoint = new THREE.Vector3();
    let lastPracticeTarget: THREE.Object3D | null = null;
    const lessonMarks: { mesh: THREE.Mesh; born: number; label?: HTMLElement; building: THREE.Object3D }[] = [];
    const clearLessonMarks = () => {
      for (const mark of lessonMarks) {
        mark.label?.remove();
        mark.mesh.parent?.remove(mark.mesh);
        mark.mesh.geometry.dispose();
        (mark.mesh.material as THREE.Material).dispose();
      }
      lessonMarks.length = 0;
    };
    lessonClearRef.current = clearLessonMarks;
    const lessonWorld = (building: THREE.Object3D) => {
      const pos = new THREE.Vector3();
      building.getWorldPosition(pos);
      return pos;
    };
    const lessonFocus = (x: number, z: number, zoomLevel: number) => {
      lessonCamera = true;
      // Same east reach as the march follow cam — player homes sit past 28.
      targetPanX = Math.max(-58, Math.min(36, x));
      targetPanZ = Math.max(-28, Math.min(28, z));
      targetZoom = zoomLevel;
    };
    (window as any).__debugPanTo = (x: number, z: number, zoomLevel = 1.1) => {
      lessonFocus(x, z, zoomLevel);
      panX = targetPanX;
      panZ = targetPanZ;
      zoom = targetZoom;
    };
    const lessonMark = (building: THREE.Object3D, title?: string, actionable = false, color = 0xffe08a) => {
      const pos = lessonWorld(building);
      const ring = practiceSpotlight ? createGroundRim(building, 0xffdf83) : new THREE.Mesh(
        new THREE.RingGeometry(2.35, 2.8, 32),
        new THREE.MeshBasicMaterial({
          color, toneMapped: false,
          transparent: true,
          opacity: 0.95,
          side: THREE.DoubleSide,
          depthWrite: false,
        }),
      );
      if (!practiceSpotlight) {
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(pos.x, 0.28, pos.z);
        ring.renderOrder = 4;
      }
      ring.visible = !spotlightPractice;
      world.add(ring);
      let label: HTMLElement | undefined;
      if (title) {
        label = document.createElement(actionable ? "button" : "span");
        label.className = "ruby-lesson-site";
        label.hidden = spotlightPractice;
        label.dataset.owner = building.userData.owner;
        label.textContent = title;
        if (actionable) label.addEventListener("click", () => selectSite(building));
        selectionLayer.append(label);
      }
      lessonMarks.push({ mesh: ring, born: performance.now(), label, building });
      return label;
    };
    const lessonPop = (building: THREE.Object3D, owner: "player" | "ruby") => {
      const troopId = "pikeman";
      const roster = [...((building.userData.roster as string[]) ?? [])];
      const count = roster.length + 1;
      const angle = (count - 1) * 2.399;
      const parent = building.parent ?? world;
      const local = parent.worldToLocal(lessonWorld(building).clone());
      const x = local.x + Math.cos(angle) * 2.35;
      const z = local.z + Math.sin(angle) * 1.85;
      const scout = addFieldScout(
        parent,
        x,
        z,
        material,
        angle + (owner === "player" ? Math.PI : 0),
        troopDressColor(troopId, owner),
        troopId,
      );
      scout.userData.station = building;
      scout.userData.faction = owner;
      scout.userData.troopId = troopId;
      scout.scale.setScalar(0.12);
      roster.push(troopId);
      building.userData.roster = roster;
      building.userData.troops = count;
      setTroopCount(building, count);
      marchingScouts.push(scout);
      if (owner === "player") playerScouts.push(scout);
      lessonPops.push(scout);
    };
    const lessonSay = (step: number) => {
      if (guidedRef.current) logPlaytestSession("practice", { step, action: "shown" });
      guideStepRef.current = step;
      setGuideStep(step);
    };
    const chooseLessonPlan = () => {
      // Choose a complete legal route before asking the player to march.
      const owned = selectableBuildings.filter(b => b.userData.owner === "player");
      const homes = owned.filter(b => b.userData.monumentKind === "home");
      const outposts = owned.filter(b => b.userData.monumentKind === "outpost");
      const targets = selectableBuildings.filter(b => b.userData.owner === "ruby");
      homes.sort((a,b) => lessonWorld(a).lengthSq() - lessonWorld(b).lengthSq());
      for (const home of homes) {
        const start = lessonWorld(home);
        outposts.sort((a,b) => start.distanceToSquared(lessonWorld(a)) - start.distanceToSquared(lessonWorld(b)));
        for (const outpost of outposts) {
          if (!canPlayerMove(asMover(home), asMover(outpost))) continue;
          const from = lessonWorld(outpost);
          targets.sort((a,b) => from.distanceToSquared(lessonWorld(a)) - from.distanceToSquared(lessonWorld(b)));
          const attack = targets.find(b => canPlayerMove(asMover(outpost), asMover(b)));
          if (attack) return { home, outpost, attack };
        }
      }
      return null;
    };
    const revealLessonKind = (kind: "home" | "outpost") => {
      const drops: THREE.Object3D[] = [];
      for (const building of selectableBuildings) {
        if (building.userData.monumentKind !== kind) continue;
        if (!building.userData.lessonHidden) continue;
        building.visible = true;
        building.userData.lessonHidden = false;
        building.userData.lessonDrop = {
          started: performance.now() * 0.001,
          fromY: -5,
          toY: 0,
        };
        drops.push(building);
      }
      // Scouts parked on a hidden outpost stay invisible until it lands.
      for (const scout of marchingScouts) {
        const station = scout.userData.station as THREE.Object3D | undefined;
        if (station && drops.includes(station)) scout.visible = true;
      }
      publishHoldings();
    };
    // Hide scouts that belong to a still-hidden station until it reveals.
    for (const scout of marchingScouts) {
      const station = scout.userData.station as THREE.Object3D | undefined;
      if (station?.userData.lessonHidden) scout.visible = false;
    }
    if (guidedRef.current) {
      const castle = selectableBuildings.find(b => b.userData.owner === "player" && b.userData.monumentKind === "castle");
      if (castle) {
        const pos = lessonWorld(castle);
        lessonFocus(pos.x, pos.z, 1);
        panX = targetPanX;
        panZ = targetPanZ;
        lessonMark(castle, "Your castle");
      }
    }
    function briefPlayer(refresh = false) {
      if (!refresh) clearLessonMarks();
      const turn = playerTurnNumber;
      if (!refresh && !pitchedBorder && canInitiate(currentForecast) && !supplyState.events.some(e => e.status==="warning") && turn !== convoyTurn)
        discussBorder("",true);
      const rival = profile.shortName;
      const ours = selectableBuildings.filter(b => b.userData.owner === "player");
      if (!refresh && turn === 1 && !autoCoach && !practice && !demo && opponent === "Empress Ruby" &&
          sessionLessonSeen() && !loadCampaignProgress().faced.includes(opponent)) {
        const landmarkSite = ours.find(site => site.userData.guardSource);
        if (landmarkSite) {
          const {guardCount, guardSource} = landmarkSite.userData;
          lessonMark(landmarkSite, `${formatMonumentTitle(landmarkSite, false)} · +${guardCount} from your ${guardSource}`);
        }
      }
      const ready = (site: THREE.Object3D) => marchingTroops(garrisonOf(site)) > 0;
      const homes = ours.filter(b => b.userData.monumentKind === "home" &&
        (ready(b) || (homeTroopKind(b.userData) === "pikeman" && b.userData.troops < homeTroopCap)));
      const blocked = bridgeBlockedHexes();
      const firstRoute = turn === 1 ? homes.sort((a,b) => Number(ready(b)) - Number(ready(a))).map(from => ({
        from, to: ours.find(to => to.userData.monumentKind === "outpost" &&
          (ready(from) ? !describeMarch(from,to,blocked).reason : canReachMarchTarget(asMover(from), to, blocked))),
      })).find(route => route.to) : undefined;
      openingRoute = firstRoute?.to && ready(firstRoute.from) ? {from:firstRoute.from,to:firstRoute.to} : undefined;
      const home = firstRoute?.from ?? homes[0];
      const risk = prediction?.attack ? prediction.target : undefined;
      const sites = () => selectableBuildings.filter(b => b.visible).map(b => {
        const d = b.userData;
        const role = d.strongholdRole as StrongholdRole | undefined;
        const rounds = d.monumentKind === "home" ? roundsUntilRecruit(b) : 0;
        const kind = d.monumentKind === "home" ? d.troops >= homeTroopCap ? "This home is full."
          : `${homeTroopKind(d) === "archer" ? "An archer" : "A pikeman"} arrives in ${rounds} ${rounds === 1 ? "round" : "rounds"}.`
          : d.monumentKind === "castle" ? "Taking this castle shifts the gap by 6. Recapture reverses it."
          : d.owner === "player" ? "Move pikemen here to reach farther." : "Capture this outpost to reach farther.";
        return { name: formatMonumentTitle(b), owner: d.owner,
          detail: d.potionWard ? wardDetail(b) + (role ? " " + STRONGHOLD_ROLE_META[role].blurb : "") : `${kind} This site is worth ${monumentScore(b)} ${role ? "points. " + STRONGHOLD_ROLE_META[role].blurb : d.monumentKind==="castle" ? "points." : "point."}`,
          roster: siteRoster(b) + (garrisonOf(b).frozenMs ? " · Frozen for one turn" : "") + (d.troopCap ? ` · ${Math.max(0,d.troopCap-d.troops)} open space${d.troopCap-d.troops === 1 ? "" : "s"}` : ""),
          locate: () => locate(b) };
      });
      const forecastSite = prediction?.target;
      const forecast = risk?.userData.strongholdRole === "shrine"
        ? `${rival} may attack ${formatMonumentTitle(risk)}. Whoever holds the Shrine gets potion refills.`
        : prediction ? `${rival} may ${prediction.attack ? "attack" : "reinforce"} ${formatMonumentTitle(prediction.target)}.` : "";
      let target: THREE.Object3D | undefined;
      let lesson = "Tap a blue site to move. Tap an enemy for Smart Attack.";
      if (turn === 1 && home && firstRoute?.to) {
        target = home;
        lesson = ready(home)
          ? `Move pikemen from ${formatMonumentTitle(home, false)} to ${formatMonumentTitle(firstRoute.to, false)} to reach farther.`
          : `Train pikemen at ${formatMonumentTitle(home)} first.`;
      } else if (turn === 2) {
        const destinations = [...new Set([risk, ...ours.filter(b => b.userData.monumentKind === "outpost")])];
        const blocked = bridgeBlockedHexes();
        const route = destinations.flatMap(to => {
          if (!to) return [];
          const from = ours.find(src => src !== to && !describeMarch(src,to,blocked).reason);
          return from ? [{from,to}] : [];
        })[0];
        target = route?.from ?? home;
        lesson = route
          ? `Move pikemen from ${formatMonumentTitle(route.from)} to ${formatMonumentTitle(route.to)} to ${route.to === risk ? "defend it" : "reach farther"}.`
          : "Train pikemen at a blue home to reach an outpost.";
      } else if (turn === 3 && !attacksBlockedByTruce(diplomacyState)) {
        const enemy = selectableBuildings.find(b => b.userData.owner === "ruby" && ours.some(src => !describeMarch(src,b).reason));
        if (enemy) {
          target = enemy;
          lesson = `Tap ${formatMonumentTitle(enemy)} to preview an attack. You can cancel for free.`;
        } else lesson = "Your pikemen can’t reach an enemy. Move closer or check whether your archers can shoot.";
      } else if (turn === 4) {
        const flask = boughtPotionsListRef.current.find(name => POTION_METADATA_MAP[name] &&
          selectableBuildings.some(site => site.visible && !potionSiteBlock(site, potionKind(name))));
        lesson = flask ? `Try ${POTION_METADATA_MAP[flask]!.name} before moving. ${POTION_METADATA_MAP[flask]!.detail}`
          : spentPotionsRef.current.length ? "The Shrine restores one spent potion every other turn." : lesson;
      } else if (turn === 5) {
        const recent = marchEvents.slice(-3);
        const repeated = recent.length > 1 && recent.every(m => m.target === recent[0].target);
        lesson = repeated ? `${rival} may notice you keep sending troops to the same place. Try a different route.`
          : "Need time to regroup? Open Diplomacy to propose a truce.";
      }
      if (attacksBlockedByTruce(diplomacyState)) lesson = "Use the truce to move troops between blue sites before attacks resume.";
      const warning = supplyState.events.find(event => event.status === "warning");
      const delivery = warning && selectableBuildings.find(site => String(site.userData.monumentId ?? site.userData.buildingName) === warning.target);
      if (warning && delivery) {
        target = delivery;
        const room = Math.min(3, Math.max(0, delivery.userData.troopCap - delivery.userData.troops));
        const name = formatMonumentTitle(delivery);
        lesson = delivery.userData.owner !== "player" ? `Capture ${name} by next turn for up to 3 pikemen.`
          : !room ? `${name} is full. Only open spaces get reinforcements next turn.`
          : `Hold ${name}. Up to 3 pikemen can join next turn. There’s room for ${room} now.`;
      }
      const danger = risk && risk.userData.owner === "player" && risk.userData.monumentKind === "castle" && !attacksBlockedByTruce(diplomacyState);
      const finalMove = turnsLeftRef.current === 1;
      if (finalMove) {
        const route = rankedAttacks()[0];
        target = route?.points && playerMonumentCount() <= rubyMonumentCount() ? route.target : undefined;
        lesson = lastMoveAdvice(route);
      } else if (!delivery && danger) {
        target = risk;
        lesson = `${rival} may attack your castle. Send pikemen to defend it.`;
      }
      const alert = turn === 1 ? undefined : finalMove ? "Final move" : delivery ? "Reinforcements" : danger ? "Castle at risk" : undefined;
      if (autoCoach && turn === 1) {
        try { sessionStorage.setItem("skirmish.live-coach.v1","1"); } catch { /* private browsing */ }
      }
      const markHome = turn === 1 && home && target === home && !delivery && !attacksBlockedByTruce(diplomacyState)
        ? () => {
            clearLessonMarks();
            const marker = lessonMark(home, `${formatMonumentTitle(home)} · Move Troops`, true);
            if (marker) marker.style.translate = "0 clamp(-58px, -5vh, -12px)";
          }
        : undefined;
      const {due, spent} = pendingRivalRefill();
      const temple = selectableBuildings.find(b => b.visible && b.userData.strongholdRole === "shrine");
      const shrine = temple?.userData.owner === "ruby" ? temple : undefined;
      const openingShrine = turn === 1 && temple ? {
        label: `${formatMonumentTitle(temple, false)} refills its owner’s potions.`,
        locate: () => { if (!retired && !battleFinished && !fieldOrdersLocked() && moveModal.hidden) locate(temple); },
      } : undefined;
      const shrineAttack = (site: THREE.Object3D, closures: ReadonlySet<string>) => {
        if (attacksBlockedByTruce(diplomacyState) || site.userData.owner !== "ruby") return;
        const {best} = attackOptions(site, closures, true);
        return best && forecastMarch(site, best.count, Number(site.userData.troops)).captured ? best : undefined;
      };
      const rivalRefill = spent && shrine ? {
        canTake: !!shrineAttack(shrine, blocked),
        ready: !!due,
        site: formatMonumentTitle(shrine, false),
        potion: POTION_METADATA_MAP[spent]?.name ?? spent,
        locate: () => {
          if (retired || battleFinished || activeTurnRef.current !== "player" || !moveModal.hidden || activeArrowVolleys || fieldOrdersLocked()) return;
          const truce = attacksBlockedByTruce(diplomacyState);
          if (!truce && shrine.userData.owner === "ruby") {
            const route = shrineAttack(shrine, bridgeBlockedHexes());
            const setup = !route && !due ? setupMove(shrine) : undefined;
            const order = route ?? setup;
            if (order) {
              applySelection(order.source);
              openMovePicker(setup?.target ?? shrine, !!route, undefined, order.count);
              if (!moveModal.hidden) moveModal.querySelector(".ruby-order-heading")!.textContent = setup
                ? `Move closer to the Shrine at ${formatMonumentTitle(shrine, false)} · Uses 1 turn`
                : "Capture the Shrine to block the refill · Uses 1 turn";
              return;
            }
          }
          locate(shrine);
          showOrderStatus("resolved", truce ? "The truce blocks attacks on the Shrine."
            : due ? "There’s no clear attack before this refill. Taking the Shrine later stops future refills."
            : "Your troops can’t take the Shrine yet. Move pikemen closer or weaken its defenders.");
        },
      } : undefined;
      setReport({turn, previousGap, clock: suddenDeathActive ? -suddenDeathRemaining : turnsLeftRef.current, alert, rival, sites, openingShrine, rivalRefill, last:rivalAction, forecast, lesson, markHome, focusName: target ? formatMonumentTitle(target) : undefined, locateForecast: forecastSite ? () => locate(forecastSite) : undefined, focus: (finalMove || delivery || danger || turn <= 3) && target ? () => locate(target!) : undefined});
    }
    tryPotion.current = (name) => {
      if (spotlightPractice && guidedRef.current && guideStepRef.current === 5 && !pendingPracticeMarch && lessonPlan && name === "FIRE POTION") {
        const target = lessonPlan.attack;
        const before = Number(target.userData.troops);
        const site = formatMonumentTitle(target, false);
        if (!before) return `${site} has no defenders. Attack to take it.`;
        if (!applyPlayerPotionRef.current(name, undefined, undefined, target)) return "The potion couldn’t reach this site.";
        return `Fire removed ${troopCount(before - Number(target.userData.troops))} at ${site}. A potion does not spend a turn.`;
      }
      if (!guidedRef.current || guideStepRef.current !== PRACTICE_POTION_STEP) return "";
      const kind = potionKind(name);
      const hostile = kind === "fire" || kind === "freeze";
      const target = selectableBuildings.find(b => b.visible && b.userData.owner === (hostile ? "ruby" : "player")
        && (kind !== "fire" || b.userData.troops > 0)
        && (kind !== "heal" || b.userData.troops < (b.userData.troopCap || 99)));
      if (!target) return "No eligible target left.";
      const before = Number(target.userData.troops);
      if (!applyPlayerPotionRef.current(name, undefined, undefined, target)) return "Try another potion.";
      clearLessonMarks();
      const pos = lessonWorld(target);
      lessonFocus(pos.x, pos.z, .95);
      const effect = kind === "freeze" ? "No moves or shots next turn" : kind === "haste" ? "Archers ready" : `${before} → ${target.userData.troops} troops`;
      lessonMark(target, effect);
      return kind === "fire" ? `Fire removed ${troopCount(before - Number(target.userData.troops))}. You’ll need fewer pikemen to capture this site.`
        : kind === "heal" ? "More defenders make your site harder to capture."
        : kind === "freeze" ? "Attack elsewhere while this site can’t send help."
        : "Your archers reload faster for the rest of the battle.";
    };
    // Each Next press, or the one allowed move, runs one beat.
    lessonAdvanceRef.current = (step: number) => {
      if (!guidedRef.current) return;
      clearLessonMarks();
      clearSelection();
      if (!lessonPlan) lessonPlan = chooseLessonPlan();
      if (!lessonPlan) return;
      if (step === 1 || step === 2) {
        setLessonHint("");
        setChatOpen(false);
        const kind = step === 1 ? "home" : "outpost";
        revealLessonKind(kind);
        const site = lessonPlan[kind];
        const pos = lessonWorld(site);
        lessonFocus(pos.x, pos.z, .92);
        lessonMark(site, formatMonumentTitle(site, false));
        mountRef.current?.setAttribute("data-lesson", kind + "s-land");
        lessonSay(step);
        return;
      }
      if (step === 3) {
        revealLessonKind("home");
        revealLessonKind("outpost");
        // Both practice paths can capture the site. Fire saves a pikeman.
        if (spotlightPractice && !lessonPlan.attack.userData.troops) lessonPop(lessonPlan.attack, "ruby");
        if (spotlightPractice && !lessonPlan.outpost.userData.troops) lessonPop(lessonPlan.outpost, "player");
        if (!lessonPlan.home.userData.troops) lessonPop(lessonPlan.home, "player");
        const homePos = lessonWorld(lessonPlan.home);
        const outpostPos = lessonWorld(lessonPlan.outpost);
        lessonFocus((homePos.x + outpostPos.x) / 2, (homePos.z + outpostPos.z) / 2, 0.9);
        if (spotlightPractice) {
          panX = targetPanX;
          panZ = targetPanZ;
          zoom = targetZoom;
        }
        const from = String(lessonPlan.home.userData.displayName ?? "A");
        const to = String(lessonPlan.outpost.userData.displayName ?? "B");
        setChatOpen(!spotlightPractice);
        lessonMark(lessonPlan.home, `1 · Home ${from}`, true);
        lessonMark(lessonPlan.outpost, `2 · Outpost ${to}`, true, 0x52ff9b);
        setLessonHint("");
        mountRef.current?.setAttribute("data-lesson", "home-march");
        lessonSay(3);
        return;
      }
      if (step === 4) {
        setLessonHint("");
        setChatOpen(false);
        const from = lessonWorld(lessonPlan.outpost);
        lessonFocus(from.x, from.z, 1.05);
        lessonMark(lessonPlan.outpost, "Ready to attack");
        mountRef.current?.setAttribute("data-lesson", "reach");
        lessonSay(4);
        return;
      }
      if (step === 5) {
        if ((lessonPlan.outpost.userData.troops as number) < 1)
          lessonPop(lessonPlan.outpost, "player");
        const from = lessonWorld(lessonPlan.outpost);
        const to = lessonWorld(lessonPlan.attack);
        lessonFocus((from.x + to.x) / 2, (from.z + to.z) / 2, 0.9);
        lessonMark(lessonPlan.outpost, "Your outpost");
        lessonMark(lessonPlan.attack, spotlightPractice ? `Smart Attack · ${formatMonumentTitle(lessonPlan.attack, false)}` : "Smart Attack", true, 0xffa24b);
        setLessonHint("");
        mountRef.current?.setAttribute("data-lesson", "one-attack");
        lessonSay(5);
        return;
      }
      if (step === PRACTICE_CHAT_STEP) {
        // Film hash can jump straight here — land every station immediately.
        for (const building of selectableBuildings) {
          if (!building.userData.lessonHidden) continue;
          building.visible = true;
          building.userData.lessonHidden = false;
          building.position.y = 0;
          delete building.userData.lessonDrop;
        }
        for (const scout of marchingScouts) {
          const station = scout.userData.station as THREE.Object3D | undefined;
          if (station && !station.userData.lessonHidden) scout.visible = true;
        }
        publishHoldings();
        mountRef.current?.setAttribute("data-lesson", "chat");
        if (lessonPlan) setNegotiables({spare:3, duration:3, payPhrase:"my castle", protectPhrase:formatMonumentTitle(lessonPlan.outpost,false)});
        setChatOpen(true);
        setLessonHint("");
        setChatDraft("");
        setMoreChat(false);
        setChatMessages([{from: "ruby", kind: "speech", text: "Want me to spare a site? Send an offer. This is practice."}]);
        lessonSay(PRACTICE_CHAT_STEP);
        return;
      }
      if (step === PRACTICE_LETTER_STEP) {
        setChatDraft("");
        setLessonHint("");
        setChatOpen(true);
        mountRef.current?.setAttribute("data-lesson", "letters");
        lessonSay(step);
        return;
      }
      if (step === PRACTICE_POTION_STEP) {
        setChatOpen(false);
        setChatDraft("");
        setLessonHint("");
        mountRef.current?.setAttribute("data-lesson", "potions");
        lessonSay(step);
        return;
      }
      if (step === PRACTICE_CONVOY_STEP || step === PRACTICE_CONVOY_STEP+1) {
        mountRef.current?.setAttribute("data-lesson", "convoy");
        lessonSay(step);
        return;
      }
      if (step === PRACTICE_LAST_STEP - 1) {
        mountRef.current?.setAttribute("data-lesson", "gems");
        lessonSay(step);
        return;
      }
      if (step === PRACTICE_LAST_STEP) {
        if (spotlightPractice) {
          setChatOpen(false);
          setLessonHint(practiceAttackResult);
        }
        mountRef.current?.setAttribute("data-lesson", "done");
        lessonSay(PRACTICE_LAST_STEP);
      }
    };
    lessonMarchHook.current = () => {
      if (!guidedRef.current) return;
      if (guideStepRef.current === 3) lessonAdvanceRef.current(4);
      else if (guideStepRef.current === 5) lessonAdvanceRef.current(PRACTICE_CHAT_STEP);
    };
    const filmJump = filmGuideStartRef.current;
    if (guidedRef.current && filmJump > 0) {
      window.setTimeout(() => lessonAdvanceRef.current(filmJump), 80);
    }
    const selectedPosition = new THREE.Vector3();
    let lastAnimateTime = performance.now() * 0.001;
    let ambientTime = lastAnimateTime, ambientSpeed = 1, lastScenery = ambientTime, lastSceneryFrame = ambientTime;
    // Guide highlights: a pulsing ring and a bobbing arrow on each of the
    // player's homes or outposts, drawn over the field.
    const guideMarks: { ring: THREE.Mesh; arrow: THREE.Mesh; baseY: number }[] = [];
    const guideRingGeom = new THREE.RingGeometry(2.5, 3.0, 48);
    const guideArrowGeom = new THREE.ConeGeometry(0.7, 1.4, 4);
    const guideMarkMat = new THREE.MeshBasicMaterial({
      color: 0x9dff6a,
      transparent: true,
      opacity: 0.9,
      depthTest: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const playerSitesOf = (kind: "home" | "outpost") =>
      selectableBuildings.filter(
        (building) => building.userData.owner === "player" && building.userData.monumentKind === kind &&
          (!(guideStageRef.current === "move" || guideStageRef.current === "attack") || marchingTroops(garrisonOf(building)) > 0),
      );
    const guideMarkPoint = new THREE.Vector3();
    guideSceneRef.current = {
      trainingArchers: () => selectedBuilding?.userData.monumentKind === "home" &&
        homeTroopKind(selectedBuilding.userData) === "archer",
      selectTrainingHome: () => {
        if (fieldOrdersLocked()) return;
        const homes = playerSitesOf("home");
        const outposts = playerSitesOf("outpost");
        const blocked = bridgeBlockedHexes();
        // The first recruit may still be training. Check where it could march once ready.
        const homesNearOutposts = homes.filter(home =>
          outposts.some(outpost => canReachMarchTarget(asMover(home), outpost, blocked)),
        );
        const castle = selectableBuildings.find(site => site.userData.owner === "player" && site.userData.monumentKind === "castle");
        let candidates = homesNearOutposts;
        if (!candidates.length && castle) {
          candidates = homes.filter(home => canReachMarchTarget(asMover(home), castle, blocked));
        }
        if (!candidates.length) candidates = homes;
        const home = candidates.find(site => marchingTroops(garrisonOf(site)) > 0)
          ?? candidates.find(site => homeTroopKind(site.userData) === "pikeman")
          ?? candidates[0];
        if (home) applySelection(home);
      },
      highlight: (kind) => {
        guideMarks.forEach(({ ring, arrow }) => scene.remove(ring, arrow));
        guideMarks.length = 0;
        if (!kind) return;
        for (const building of playerSitesOf(kind)) {
          building.getWorldPosition(guideMarkPoint);
          const ring = new THREE.Mesh(guideRingGeom, guideMarkMat);
          ring.rotation.x = -Math.PI / 2;
          ring.position.set(guideMarkPoint.x, guideMarkPoint.y + foundationHeight(building) + .04, guideMarkPoint.z);
          const arrow = new THREE.Mesh(guideArrowGeom, guideMarkMat);
          arrow.rotation.x = Math.PI;
          const baseY = kind === "home" ? 6 : 9.5;
          arrow.position.set(guideMarkPoint.x, baseY, guideMarkPoint.z);
          for (const mark of [ring, arrow]) {
            mark.renderOrder = 997;
            mark.raycast = () => {};
            scene.add(mark);
          }
          guideMarks.push({ ring, arrow, baseY });
        }
      },
      focus: (kind) => {
        const sites =
          kind === "realm" ? [...playerSitesOf("home"), ...playerSitesOf("outpost")] : playerSitesOf(kind);
        if (!sites.length) return;
        let x = 0;
        let z = 0;
        for (const site of sites) {
          site.getWorldPosition(guideMarkPoint);
          x += guideMarkPoint.x;
          z += guideMarkPoint.z;
        }
        // Aim the camera below and left of the sites so they sit in the upper
        // right of the screen, clear of the guide in the bottom-left corner.
        // (cos - sin, sin + cos) of the camera yaw points at that corner.
        const clear = kind === "realm" ? 8 : 6;
        targetPanX = x / sites.length + (Math.cos(yaw) - Math.sin(yaw)) * clear;
        targetPanZ = z / sites.length + (Math.sin(yaw) + Math.cos(yaw)) * clear;
        targetZoom = kind === "realm" ? 0.64 : 0.74;
      },
    };
    dealLocateRef.current = (id) => {
      const site = selectableBuildings.find(building => building.userData.monumentId === id);
      if (!site) return;
      const point = site.getWorldPosition(new THREE.Vector3());
      // Keep the location above the paper; tapping a name only moves the camera.
      targetPanX = point.x + Math.cos(yaw) * 13;
      targetPanZ = point.z + Math.sin(yaw) * 13;
      targetZoom = .65;
    };
    let lastShadow = -1, paintedTurn = -1, lastWork = 0;
    const animate = (timestamp: number) => {
      if (!arranging && !citadelWingsSpawned && !battleFinished && turnsLeftRef.current < preparedTurn) {
        preparedTurn = turnsLeftRef.current;
        if (preparedTurn <= WINGS_AT) spawnCitadelWings();
        else wingPreparation.next();
      }
      const time = performance.now() * 0.001;
      const dt = Math.min(0.05, Math.max(0, time - lastAnimateTime));
      if (kingdomArt) {
        hexGrid.material.opacity = arranging || guidedRef.current || moveMode || attackMode ? .18 : .052;
        // Keep marching shadows responsive. Idle scenery changes much more slowly.
        const shadowHz = troopMoves.length || arranging ? Math.min(22, resolution.quality.shadowHz * 3) : resolution.quality.shadowHz;
        if (time - lastShadow >= 1 / shadowHz) {
          sun.shadow.needsUpdate = true;
          lastShadow = time;
        }
      }
      if (kingdomArt && !battleLook && !arranging && paintedTurn !== turnsLeftRef.current) {
        paintedTurn = turnsLeftRef.current;
        const phase = 1 - THREE.MathUtils.clamp(paintedTurn / MATCH_TURN_LIMIT, 0, 1);
        sun.color.copy(daySun).lerp(duskSun, guided ? .58 : phase * .78);
        sun.intensity = THREE.MathUtils.lerp(2.22, 1.85, phase);
        if (scene.fog instanceof THREE.FogExp2) scene.fog.color.copy(dayFog).lerp(duskFog, phase * .66);
      }
      weather?.update(time, dt, 1 - THREE.MathUtils.clamp(paintedTurn / MATCH_TURN_LIMIT, 0, 1),
        zoom, panX, panZ, daySun, duskSun, resolution.quality.weather, battleFinished ? undefined : warning?.kind);
      if (weather && scene.fog instanceof THREE.FogExp2) {
        const fog = scene.fog.color.copy(dayFog).lerp(duskFog, 4 * weather.night * (1 - weather.night));
        if (exploringWorld()) {
          const blend = THREE.MathUtils.smoothstep(zoom, .08, .19) *
            THREE.MathUtils.smoothstep(Math.hypot(panX + 24, panZ), 58, 97);
          atlasHaze(fog, (panX - geo.x) / islandScale, (panZ - geo.z) / islandScale, blend);
          weather.haze.lerp(fog, blend * (1 - weather.night));
        }
        fog.lerp(nightFog, weather.night);
      }
      if (!document.hidden) resolution.frame(timestamp, lastWork);
      lastAnimateTime = time;
      battleLook?.update(time, dt, MATCH_TURN_LIMIT - turnsLeftRef.current,
        visualState.current.visualLight, visualState.current.visualDispatch, reducedMotion);
      tickCombatFx(combatFx, dt);
      const focused = selectionLayer.dataset.orderFocus !== undefined;
      ambientSpeed += ((focused && !reducedMotion ? .24 : 1) - ambientSpeed) * Math.min(1, dt * 10);
      ambientTime += dt * ambientSpeed;
      civRiver.update(reducedMotion ? 0 : ambientTime, weather?.light.weather.x, weather?.light.weather.y, weather?.night);
      updateBridgeSeals(time);
      const supplyEvent = battleFinished ? undefined : pendingSupply() ?? supplyState.events.at(-1);
      if (lastSupply !== supplyEvent) {
        lastSupply = supplyEvent;
        convoyOrigin = supplyEvent?.status === "warning" ? supplyCart.donor(supplyEvent).name : undefined;
      }
      const supplyBuilding = supplyEvent && selectableBuildings.find(building => String(building.userData.monumentId ?? building.userData.buildingName) === supplyEvent.target);
      const supplySite = supplyBuilding ? { ...garrisonOf(supplyBuilding), kind: supplyBuilding.userData.monumentKind } as SupplySite : undefined;
      // Batch background animation only. Orders, supply and combat still update every frame.
      if (time - lastSceneryFrame >= 1 / resolution.quality.sceneryHz - .001) {
        fogBank?.update(ambientTime);
        scenery?.update(ambientTime, reducedMotion, weather?.conditions);
        kingdomLife?.update(ambientTime, ambientTime - lastScenery, weather?.night, weather?.conditions.shelter);
        kingdomArt?.update(ambientTime, reducedMotion, weather?.night,
          keepSignal(rubyPalace.userData.owner === "ruby", rubyPalace.userData.troops, attacksBlockedByTruce(diplomacyState),
            retaliationWeight(rubyCognition.grievance, profile.fixedTraits.vindictiveness)));
        districts?.update(ambientTime, reducedMotion, weather?.night);
        lastScenery = ambientTime;
        lastSceneryFrame = time;
      }
      if (millSails && !reducedMotion) millSails.rotation.z = ambientTime * .8;
      gemFx.update(dt);
      if (guideMarks.length) {
        const beat = 0.5 + 0.5 * Math.sin(time * 4.2);
        guideMarkMat.opacity = 0.55 + 0.4 * beat;
        guideMarks.forEach(({ ring, arrow, baseY }, i) => {
          ring.scale.setScalar(1 + 0.12 * beat);
          arrow.position.y = baseY + Math.sin(time * 3.4 + i * 0.6) * 0.5;
          arrow.rotation.y = time * 1.6;
        });
      }
      const nowMs = Date.now();
      for (let index = activeCooldowns.length - 1; index >= 0; index--) {
        const cd = activeCooldowns[index];
        const msLeft = cd.until - nowMs;
        const secLeft = Math.max(0, Math.ceil(msLeft / 1000));
        if (msLeft <= 0) {
          cd.building.remove(cd.badge.sprite);
          cd.badge.texture.dispose();
          cd.badge.sprite.material.dispose();
          delete cd.building.userData.arrowsSpent;
          delete cd.building.userData.archerCooldownUntil;
          setTroopCount(cd.building, cd.building.userData.troops);
          activeCooldowns.splice(index, 1);
          if (selectedBuilding) {
            updateMoveButton((selectedBuilding.userData.troops as number) || 0);
          }
        } else if (cd.badge.lastSec !== secLeft) {
          cd.badge.lastSec = secLeft;
          cd.badge.drawBadge(secLeft, cd.total);
          if (selectedBuilding) {
            updateMoveButton((selectedBuilding.userData.troops as number) || 0);
          }
        }
      }
      forecastField.update(
        time,
        forecastVisibleRef.current &&
          activeTurnRef.current === "player" &&
          !battleFinished &&
          !fieldOrdersLocked() &&
          !attacksBlockedByTruce(diplomacyState),
        reducedMotion,
      );
      for (const building of selectableBuildings) {
        const drop = building.userData.lessonDrop as
          | { started: number; fromY: number; toY: number }
          | undefined;
        if (!drop) continue;
        const t = Math.min(1, (time - drop.started) / 0.55);
        const ease = 1 - (1 - t) * (1 - t);
        building.position.y = drop.fromY + (drop.toY - drop.fromY) * ease;
        if (t >= 1) delete building.userData.lessonDrop;
      }
      for (let index = lessonPops.length - 1; index >= 0; index--) {
        const scout = lessonPops[index];
        const next = Math.min(1, scout.scale.x + dt * 2.6);
        scout.scale.setScalar(next);
        if (next >= 1) lessonPops.splice(index, 1);
      }
      for (let index = lessonMarks.length - 1; index >= 0; index--) {
        const mark = lessonMarks[index];
        const age = performance.now() - mark.born;
        const pulse = reducedMotion ? 1 : 1 + Math.sin(age * 0.009) * 0.1;
        if (!practiceSpotlight) mark.mesh.scale.setScalar(pulse);
        (mark.mesh.material as THREE.MeshBasicMaterial).opacity = 0.95;
      }
      // Conjured things turn where they stand and leave when their moment is
      // over. Removed from the back so splicing cannot skip one.
      for (let index = conjuredStandings.length - 1; index >= 0; index--) {
        const standing = conjuredStandings[index];
        if (!reducedMotion) {
          standing.group.rotation.y += dt * .72;
          updateCreature(standing.group, time);
        }
        // A guard is not on a wall clock. It is removed when its ward lapses,
        // by the code that takes its troops away, so the two cannot disagree.
        if (standing.until === undefined) continue;
        const left = standing.until - time;
        if (left <= 0) {
          standing.group.removeFromParent();
          disposeObjectTree(standing.group);
          conjuredStandings.splice(index, 1);
        } else if (left < 1) standing.group.scale.multiplyScalar(0.97);
      }
      // Burning monuments: flames flicker while diplomacy still carries the burn.
      for (const fire of monumentFires.values()) {
        if (reducedMotion) continue;
        const pulse = 0.92 + Math.sin(time * 9.4 + fire.position.x) * 0.08;
        const sway = Math.sin(time * 7.1 + fire.position.z) * 0.06;
        fire.scale.set(pulse, 0.88 + Math.sin(time * 11.2) * 0.14, pulse);
        fire.rotation.y = sway;
        fire.rotation.z = sway * 0.4;
        const spark = fire.children[3];
        if (spark) {
          spark.position.y = 1.45 + Math.sin(time * 14) * 0.22;
          spark.rotation.y += dt * 4;
        }
      }
      for (const glow of wardGlows.values()) tickWardGlow(glow, reducedMotion ? 0 : time);
      particles.beginFrame();
      for (let index = battleFx.length - 1; index >= 0; index--) {
        if (!battleFx[index].update(time, dt)) battleFx.splice(index, 1);
      }
      for (let index = dragonFlights.length - 1; index >= 0; index--) {
        if (!dragonFlights[index].update(dt)) dragonFlights.splice(index, 1);
      }
      for (let index = monumentImpacts.length - 1; index >= 0; index--) {
        if (!monumentImpacts[index].update(time, dt))
          monumentImpacts.splice(index, 1);
      }
      // Captured monuments: old shell crumples while the new owner's rises.
      for (let index = monumentMorphs.length - 1; index >= 0; index--) {
        const morph = monumentMorphs[index];
        const elapsed = time - morph.started;
        const crumbleT = Math.min(1, Math.max(0, elapsed / morph.crumble));
        const crumbleEase = crumbleT * crumbleT;
        morph.debris.scale.set(
          morph.building.scale.x * (1 + crumbleEase * 0.18),
          morph.building.scale.y * Math.max(0.02, 1 - crumbleEase),
          morph.building.scale.z * (1 + crumbleEase * 0.12),
        );
        morph.debris.rotation.z = crumbleEase * 0.35;
        morph.debris.rotation.x = crumbleEase * 0.12;
        morph.debris.position.y = morph.baseY - crumbleEase * 1.4;

        // New shell starts rising while the old one is still falling.
        const springDelay = morph.crumble * 0.35;
        const springT = Math.min(
          1,
          Math.max(0, (elapsed - springDelay) / morph.spring),
        );
        const springEase = 1 - Math.pow(1 - springT, 3);
        const overshoot = springT < 1 ? 1 + Math.sin(springT * Math.PI) * 0.08 : 1;
        morph.rising.scale.setScalar(Math.max(0.02, springEase * overshoot));
        morph.rising.position.y = (1 - springEase) * 1.8;

        if (crumbleT >= 1 && springT >= 1) {
          finishMonumentMorph(morph);
          monumentMorphs.splice(index, 1);
        }
      }
      if (introStarted === null && introReadyRef.current) introStarted = time;
      const intro = blueOpens || manualView ? 1 :
          introStarted === null
            ? 0
            : Math.min(1, Math.max(0, (time - introStarted - 0.65) / 2.15)),
        ease = intro * intro * (3 - 2 * intro);
      if (!arranging && intro < 1 && !lessonCamera && !manualView) {
        targetPanX = -47 * (1 - ease);
        targetPanZ = 1 * ease;
        targetZoom = 1.24 - 0.48 * ease;
      }
      const panBlend = cameraBlend(.14, dt);
      panX += (targetPanX - panX) * panBlend;
      panZ += (targetPanZ - panZ) * panBlend;
      // Outer keeps are built at island scale. Preserve the same framing while dragging inland.
      if (island && targetZoom > atlasZoom) {
        const outer = THREE.MathUtils.smoothstep(Math.hypot(targetPanX + 24, targetPanZ), 75, 140);
        targetZoom = Math.min(targetZoom, THREE.MathUtils.lerp(1.55, atlasZoom, outer));
      }
      zoom += (targetZoom - zoom) * cameraBlend(.13, dt);
      if (cameraKick > 0) cameraKick = Math.max(0, cameraKick - dt * 2.4);
      const kick = cameraKick * cameraKick;
      const lift = kingdomArt && !lessonCamera && !arranging ? (1 - ease) * 4.45 : 0;
      const nowShot = performance.now();
      if (orderShot && (nowShot >= orderShot.end || battleFinished || (orderShot.released && nowShot - orderShot.released >= 220))) orderShot = undefined;
      let markerOpacity = 1;
      if (orderShot) {
        const {event, site, start, end} = orderShot;
        const age = nowShot - start;
        const release = orderShot.released ? THREE.MathUtils.smoothstep(nowShot - orderShot.released, 0, 220) : 0;
        const blend = (1 - release) * THREE.MathUtils.smoothstep(age, 0, 410) * THREE.MathUtils.smoothstep(end - nowShot, 0, 440);
        markerOpacity = 1 - THREE.MathUtils.smoothstep(blend, 0, .42);
        const boat = event.action === "blockade" && companies.ship(event.side);
        (boat || site).getWorldPosition(shotPoint);
        const unit = event.unit && detachments.actor(event.side, event.unit);
        if (unit?.visible) {
          unit.getWorldPosition(shotActor);
          // Keep the strike framed when riders turn back.
          const follow = event.action === "strike" ? 1 - THREE.MathUtils.smoothstep(age, 240, 570) : 1;
          shotPoint.lerp(shotActor, follow * .72);
        }
        const closeZoom = Math.max(zoom, Math.min(boat ? 1.86 : 1.62, camera.right / 8));
        positionCamera(time, kick, lift, THREE.MathUtils.lerp(panX, shotPoint.x, blend),
          THREE.MathUtils.lerp(panZ, shotPoint.z, blend), THREE.MathUtils.lerp(zoom, closeZoom, blend));
      } else positionCamera(time, kick, lift, panX, panZ, zoom);
      const step = guideStepRef.current;
      const practiceTarget = practiceSpotlight && guidedRef.current && moveModal.hidden && !pendingPracticeMarch
        ? step === 3 && lessonPlan ? selectedBuilding === lessonPlan.home ? lessonPlan.outpost : lessonPlan.home
          : step === 5 && lessonPlan ? lessonPlan.attack : lessonMarks[0]?.building ?? null
        : null;
      if (practiceSpotlight) {
        practiceSpotlight.shade.hidden = !practiceTarget;
        if (practiceTarget && practiceTarget !== lastPracticeTarget && lessonPlan && PRACTICE_WAIT_STEPS.has(step)) {
          const name = formatMonumentTitle(practiceTarget, false);
          if (practiceTarget === lessonPlan.home) setLessonHint(`Select ${name} to send your pikemen to the outpost.`);
          else if (practiceTarget === lessonPlan.outpost) setLessonHint(`Select ${name}, then choose Move Here.`);
          else setLessonHint(`This is Ruby’s territory. Select ${name} to preview Smart Attack. Try Fire first to save a pikeman.`);
        }
        lastPracticeTarget = practiceTarget;
      }
      for (const {mesh, label, building} of lessonMarks) {
        if (!label) continue;
        labelPoint.copy(mesh.position).project(camera);
        const x = Math.round((1 + labelPoint.x) * host.clientWidth / 2);
        const y = Math.round((1 - labelPoint.y) * host.clientHeight / 2);
        if (!practiceSpotlight) label.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%, -155%)';
        if (practiceSpotlight) {
          const wasHidden = label.hidden;
          mesh.visible = building === practiceTarget;
          label.hidden = !mesh.visible;
          if (building === practiceTarget) {
            practiceSpotlight.align(mesh.position, building, label, x, y);
            if (label instanceof HTMLButtonElement && (wasHidden || document.activeElement === document.body)) {
              label.focus({ preventScroll: true });
            }
          }
        }
      }
      if (focused) orderFocus.update(host.clientWidth, host.clientHeight);
      island?.update(camera, time, dt, panX, panZ, exploringWorld(), convoyOrigin, resolution.quality.sceneryHz);
      hexGrid.visible = zoom >= .25 && markerOpacity > .5;
      updateFieldMarkerPresentation(selectableBuildings, panX, panZ, camera.zoom, reachableBanners.size ? reachableBanners : undefined, camera, markerOpacity);
      if (intentField.active || supplyBuilding || selectedBuilding) projectBadges();
      detachments.update(dt,animateUnit);
      if(!reducedMotion)companies.update(time);
      supplyCart.update(supplyBuilding, supplyBuilding ? formatMonumentTitle(supplyBuilding, false) : "", supplyEvent, supplySite ? supplyCapacity(supplySite) : 0, camera, time, reducedMotion, badgeBounds, selectableBuildings, supplyEvent?.status === "warning" && attacksBlockedByTruce(diplomacyState));
      intentField.update(
        time,
        activeTurnRef.current === "player" && !forecastVisibleRef.current && !focused && !battleFinished && !exploringWorld() && siteTip.style.display !== "block",
        reducedMotion,
        (camera.top - camera.bottom) / (camera.zoom * Math.max(1, host.clientHeight)),
        camera,
        forecastInset, badgeBounds,
      );
      queenResidence?.update(dt,camera,host,chatStackRef.current,reducedMotion);
      strongholdAudio.update(!battleFinished && !arranging && !document.hidden, (weather?.night ?? 0) > .45);
      strongholdVisuals.update(time, camera, reducedMotion, !battleFinished && !arranging && !document.hidden
        ? ({ role, volume, pan }) => strongholdAudio.play(role, volume, pan)
        : undefined);
      queenFigure?.update(dt,time);
      // Static orientation avoids per-frame CPU scene-graph matrix invalidation for thousands of nodes
      // world.rotation.y = Math.sin(time * 0.16) * 0.007;
      rubyFogBanks.forEach((bank, index) => {
        bank.rotation.y += 0.0009 + index * 0.00005;
        bank.position.y += Math.sin(time * 0.32 + index) * 0.0007;
        (bank.material as THREE.MeshStandardMaterial).opacity =
        0.27 + Math.sin(time * 0.55 + index * 0.8) * 0.04;
      });
      rubySheep.forEach((sheep) => {
        const a = time * 0.42 + sheep.phase;
        sheep.group.position.set(
          sheep.cx + Math.cos(a) * 1.12,
          0.03,
          sheep.cz + Math.sin(a) * 0.72,
        );
        sheep.group.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
      });
      marchingScouts.forEach((scout, index) => {
        kingdomTroops?.update(scout, dt, reducedMotion);
        if (scout.userData.moving || scout.userData.inFight || scout.userData.firing) return;
        const a = time * 0.9 + index * 0.7,
          baseX = scout.userData.scoutBaseX as number,
          baseZ = scout.userData.scoutBaseZ as number,
          baseRotation = scout.userData.scoutBaseRotation as number,
          travel = Math.sin(a) * 0.16,
          target = baseRotation + (Math.cos(a) >= 0 ? 0 : Math.PI),
          current = scout.userData.scoutCurrentRotation as number,
          turn = Math.atan2(
            Math.sin(target - current),
            Math.cos(target - current),
          ),
          facing = current + turn * 0.11;
        scout.userData.scoutCurrentRotation = facing;
        scout.rotation.y = facing;
        scout.position.x = baseX - Math.sin(baseRotation) * travel;
        scout.position.z = baseZ - Math.cos(baseRotation) * travel;
        (scout.userData.scoutLegs as THREE.Object3D[]).forEach(
          (leg, legIndex) =>
            (leg.rotation.x =
              Math.sin(a * 2.2 + (legIndex % 2) * Math.PI) * 0.42),
        );
      });
      for (let index = troopMoves.length - 1; index >= 0; index--) {
        const move = troopMoves[index],
          progress = Math.min(
            1,
            Math.max(0, (time - move.started) / move.duration),
          );
        const points = move.route ?? [move.start, move.end];
        const step = progress * (points.length - 1);
        const segment = Math.min(points.length - 2, Math.floor(step));
        move.scout.position.lerpVectors(points[segment], points[segment + 1], step - segment);
        // Slight lift while on the road so the column reads as marching.
        move.scout.position.y += Math.sin(progress * Math.PI) * 0.08;
        move.scout.rotation.y = Math.atan2(
          points[segment + 1].x - points[segment].x,
          points[segment + 1].z - points[segment].z,
        );
        (move.scout.userData.scoutLegs as THREE.Object3D[]).forEach(
          (leg, legIndex) =>
            (leg.rotation.x =
              Math.sin(time * 12 + move.scout.id + (legIndex % 2) * Math.PI) * 0.52),
        );
        if (move.ribbon) move.ribbon.setProgress(progress);
        // Dust trail while the scout is actually on the road.
        if (progress > 0.02 && progress < 0.98) {
          const last = move.lastDustAt ?? 0;
          if (time - last > 0.09) {
            move.lastDustAt = time;
            const dustAt = move.scout.position.clone();
            battleFx.push(
              spawnMarchDust(move.scout.parent ?? world, dustAt, move.team),
            );
          }
        }
        if (progress === 1) {
          troopMoves.splice(index, 1);
          if (move.ribbon) {
            move.ribbon.dispose();
            move.ribbon = undefined;
          }
          if (move.leadWave) flushPendingWarFx(move.destination);
          if (move.impactOnArrive) {
            strikeMonument(move.destination, move.impactIntensity ?? 1);
            playLobbySfx("troop-loss", { playbackRate: 0.7 });
            cameraKick = Math.max(cameraKick, 0.26);
          }
          // A defender can be gone before its attacker lands, cleared when the
          // garrison was recounted. The attacker then meets its fate unopposed.
          const bouts =
            move.outcome === "fight"
              ? (move.duels ?? []).filter((duel) => duel.defender.parent)
              : [];
          if (bouts[0]?.defender.userData.inFight) {
            // Its defender is still trading blows with the troop ahead. Hold
            // at the wall for a beat and step in when that bout is over.
            troopMoves.push({
              scout: move.scout,
              start: move.end,
              end: move.end,
              started: time,
              duration: 0.2,
              destination: move.destination,
              team: move.team,
              outcome: "fight",
              duels: bouts,
            });
            continue;
          }
          if (bouts.length) {
            beginTroopFight(move, bouts);
          } else if (
            move.outcome === "attackerFalls" ||
            move.outcome === "tribute" ||
            (move.outcome === "fight" && move.duels?.[0]?.attackerDies)
          ) {
            if (move.outcome === "attackerFalls") {
              const defenderScout = marchingScouts.find(
                (scout) =>
                  scout.userData.station === move.destination &&
                  !scout.userData.moving &&
                  !scout.userData.inFight &&
                  scout.userData.faction !== move.team,
              );
              if (defenderScout) removeScout(defenderScout);
            }
            removeScout(move.scout);
          } else {
            move.scout.userData.moving = false;
            move.scout.userData.station = move.destination;
            move.scout.userData.scoutBaseX = move.end.x;
            move.scout.userData.scoutBaseZ = move.end.z;
            move.scout.position.y = 0.03;
            arrivalBobs.push({
              scout: move.scout,
              started: time,
              duration: 0.42,
            });
            battleFx.push(
              spawnMarchDust(
                move.scout.parent ?? world,
                move.scout.position.clone(),
                move.team,
              ),
            );
            cameraKick = Math.max(cameraKick, 0.14);
          }
          if (!destinationStillBusy(move.destination)) {
            reconcileGarrison(move.destination);
            releasePendingFinish(move.destination);
          }
        }
      }
      for (let index = arrivalBobs.length - 1; index >= 0; index--) {
        const bob = arrivalBobs[index];
        const p = Math.min(1, Math.max(0, (time - bob.started) / bob.duration));
        if (bob.scout.parent) {
          bob.scout.position.y = 0.03 + Math.sin(p * Math.PI) * 0.28;
          const s = 1 + Math.sin(p * Math.PI) * 0.12;
          bob.scout.scale.setScalar(s);
        }
        if (p < 1) continue;
        if (bob.scout.parent) {
          bob.scout.position.y = 0.03;
          bob.scout.scale.setScalar(1);
        }
        arrivalBobs.splice(index, 1);
      }
      for (let index = troopFights.length - 1; index >= 0; index--) {
        const fight = troopFights[index];
        const progress = Math.min(
          1,
          Math.max(0, (time - fight.started) / fight.duration),
        );
        const swing = Math.sin(progress * Math.PI);
        const side = fight.slashSide;
        poseDuel(fight.attacker, progress, side, true);
        poseDuel(fight.defender, progress, side, false);
        const mid = fight.attacker.position
          .clone()
          .lerp(fight.defender.position, 0.5);
        mid.y = 1.25 + swing * 0.45;
        const swingYaw =
          Math.atan2(
            fight.defender.position.x - fight.attacker.position.x,
            fight.defender.position.z - fight.attacker.position.z,
          ) +
          side * (-1.05 + progress * 2.1);
        const opacity =
          progress < 0.12
            ? progress / 0.12
            : progress > 0.7
              ? (1 - progress) / 0.3
              : 1;
        if (progress < 1) particles.drawSlash(
          fight.attacker.parent ?? world, mid, fight.team, side, swingYaw,
          side * (0.75 - progress * 1.5), 0.85 + swing * 0.35, opacity,
        );
        if (fight.attackerDies && progress > 0.5) {
          fight.attacker.rotation.x = (progress - 0.5) * 2.6;
          fight.attacker.scale.setScalar(Math.max(0.05, 1 - (progress - 0.5) * 2.2));
        }
        if (fight.defenderDies && progress > 0.5) {
          fight.defender.rotation.x = (progress - 0.5) * 2.6;
          fight.defender.scale.setScalar(Math.max(0.05, 1 - (progress - 0.5) * 2.2));
        }
        if (progress < 1) continue;

        fight.defender.userData.inFight = false;
        if (fight.defenderDies) {
          battleFx.push(
            spawnClashSparks(
              fight.defender.parent ?? world,
              fight.defender.position.clone().setY(1.0),
              fight.team,
            ),
          );
          removeScout(fight.defender);
        } else {
          fight.defender.userData.moving = false;
          fight.defender.scale.setScalar(1);
          fight.defender.rotation.x = 0;
          fight.defender.rotation.z = 0;
          fight.defender.position.y = 0.03;
        }

        troopFights.splice(index, 1);
        if (!fight.attackerDies && fight.remaining.length) {
          fight.attacker.scale.setScalar(1);
          fight.attacker.rotation.x = 0;
          fight.attacker.rotation.z = 0;
          beginTroopFight(
            {
              scout: fight.attacker,
              start: fight.attacker.position.clone(),
              end: fight.end,
              started: time,
              duration: 0,
              destination: fight.destination,
              team: fight.team,
              outcome: "fight",
              duels: fight.remaining,
            },
            fight.remaining,
          );
        } else {
          if (fight.attackerDies) {
            battleFx.push(
              spawnClashSparks(
                fight.attacker.parent ?? world,
                fight.attacker.position.clone().setY(1.0),
                fight.team,
              ),
            );
            for (const leftover of fight.remaining) {
              leftover.defender.userData.inFight = false;
              leftover.defender.userData.moving = false;
            }
          } else {
            arrivalBobs.push({
              scout: fight.attacker,
              started: time,
              duration: 0.36,
            });
          }
          settleAttackerAfterFights(fight, fight.attackerDies);
          if (!destinationStillBusy(fight.destination)) {
            reconcileGarrison(fight.destination);
            releasePendingFinish(fight.destination);
          }
        }
      }
      if (pendingBoardMarch && !destinationStillBusy(pendingBoardMarch.destination)) {
        showOrderStatus("resolved", pendingBoardMarch.result);
        if (learns()) playerResultUntil = performance.now() + PLAYER_RESULT_MS;
        pendingBoardMarch = undefined;
      }
      if (pendingPracticeMarch && !destinationStillBusy(pendingPracticeMarch)) {
        if (guideStepRef.current === 5) practiceAttackResult = pendingPracticeMarch.userData.clashReport;
        pendingPracticeMarch = undefined;
        setPracticeMarching(false);
        lessonMarchHook.current();
      }
      const hudWidth = host.clientWidth, hudHeight = host.clientHeight;
      dealHighlights.update(dealPreviewRef.current, selectableBuildings, camera, hudWidth, hudHeight);
      attackTargetRings.forEach((ring) => {
        const target = (ring.userData.target || ring.userData.archerSource) as THREE.Object3D;
        if (!target) return;
        const worldPos = target.getWorldPosition(ring.position);
        ring.position.set(
          worldPos.x,
          worldPos.y + foundationHeight(target) + 0.04,
          worldPos.z,
        );
      });
      if (selectedBuilding) {
        const worldPos = new THREE.Vector3();
        selectedBuilding.getWorldPosition(worldPos);
        if (selectionRing) {
          selectionRing.position.set(
            worldPos.x,
            worldPos.y + foundationHeight(selectedBuilding) + 0.05,
            worldPos.z,
          );
          (selectionRing.material as THREE.MeshBasicMaterial).color.setHex(selectedHexColor(selectedBuilding.userData.owner));
        }
        if (!focused) {
          // Animated flags, fire and capture debris must never move the controls.
          const badge = selectedBuilding.children.find(child => child.userData.fieldTroops);
          if (badge) badge.getWorldPosition(selectedPosition);
          else selectedPosition.copy(worldPos);
          selectedPosition.y += .65;
          selectedPosition.project(camera);
          const rect = host.getBoundingClientRect();
          const menuTop = (-selectedPosition.y + 1) * rect.height * 0.5 - 48;
          const halfWidth = selectionToolbar.offsetWidth / 2;
          const halfHeight = selectionToolbar.offsetHeight / 2;
          const menuLeft = (selectedPosition.x + 1) * rect.width * 0.5;
          const extra = moveStatus.hidden ? 0 : (moveStatus.offsetHeight + 9) / 2;
          const best = battleHudPosition(host, rect, menuLeft, Math.max(172, menuTop) + extra,
            Math.max(halfWidth, moveStatus.offsetWidth / 2), halfHeight + extra, undefined, badgeBounds, true);
          selectionToolbar.style.pointerEvents = "auto";
          selectionToolbar.style.left = `${best.left}px`;
          selectionToolbar.style.top = `${best.top - extra}px`;
        }
      }
      moveDestinations.update(camera,hudWidth,hudHeight,time,reducedMotion,badgeBounds);
      homeWindRotors.forEach((rotor) => {
        rotor.rotation.z = time * 0.9;
      });
      homeBirds.forEach((bird) => {
        bird.group.visible = (weather?.night ?? 0) < .45 && (weather?.conditions.shelter ?? 0) < .45;
        if (!bird.group.visible) return;
        const travel = (time * 0.024 + bird.phase * 0.18) % 1;
        const x = -22 + travel * 75;
        const z = bird.z + Math.sin(time * 0.4 + bird.phase) * 2;
        const dx = 75 * 0.024;
        const dz = 2 * 0.4 * Math.cos(time * 0.4 + bird.phase);
        bird.group.position.set(
          x,
          bird.altitude + Math.sin(time + bird.phase) * 0.22,
          z,
        );
        // Local +X is the nose; yaw so it follows the path.
        bird.group.rotation.y = Math.atan2(-dz, dx);
        bird.actor.update(time,Math.sin(time*.4+bird.phase)*.16,Math.cos(time+bird.phase)*.025);
      });
      // Pin Ruby's mood tag just above her tiara on screen.
      const moodTag = queenMoodTagRef.current;
      if (moodTag && queenFigure) {
        queenFigure.getHeadTop(queenTagPoint).project(camera);
        const px = (queenTagPoint.x * 0.5 + 0.5) * hudWidth;
        const py = (-queenTagPoint.y * 0.5 + 0.5) * hudHeight;
        const coversTurn = px + moodHalfWidth > hudWidth - turnWidth && py - moodHeight < turnHeight;
        const coversTools = px - moodHalfWidth < toolsWidth && py - moodHeight < toolsHeight;
        const coversGuide = px - moodHalfWidth < 72 && py - moodHeight < 154;
        const onScreen =
          !coversTools && !coversGuide && !coversTurn && !exploringWorld() && queenFigure.isPresent() &&
          Math.abs(queenTagPoint.x) < 1.2 &&
          Math.abs(queenTagPoint.y) < 1.2;
        moodTag.style.opacity = onScreen && !practice ? "1" : "0";
        if (onScreen) {
          moodTag.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px) translate(-50%, -100%)`;
        }
      }
      if (!exploringWorld()) refreshHexHover(time);
      if (hoverActive || tipSite) updateSiteTip(time, hudWidth, hudHeight);
      renderer.render(scene, camera);
      lastWork = performance.now() * .001 - time;
      mapFrame(time * 1000, renderer.isWebGPU ? "webgpu" : "webgl2", liveStarted && !battleFinished && !guidedRef.current);
      if (pendingReveal) {
        pendingReveal();
        pendingReveal = undefined;
      }
    };
    const battlefieldFloor = cameraFloor(scene);
    const clearance = (x: number, z: number) => Math.max(battlefieldFloor(x,z), island?.cameraFloor(x,z) ?? 0);
    if (import.meta.env.DEV) (window as any).__cameraView = () => ({
      zoom: camera.zoom, eye: camera.position.y, floor: clearance(camera.position.x, camera.position.z),
    });
    function positionCamera(time: number, kick: number, lift: number, panX: number, panZ: number, zoom: number) {
      camera.zoom = zoom * (1 + kick * 0.018);
      const high = island ? 1 - THREE.MathUtils.smoothstep(zoom, .065, .31) : 0;
      camera.far = high ? 350 + 70 / zoom : 350;
      skyDome.visible = !high || (!!weather && zoom > .12);
      // Tall foreground peaks can cross the near plane when visiting an outer capital.
      const outer = island ? THREE.MathUtils.smoothstep(Math.hypot(panX + 24, panZ), 58, 97) : 0;
      const reach = kingdomArt ? Math.max(1 + outer * 1.55, .68 / zoom) : 1;
      if (island && scene.fog instanceof THREE.FogExp2) {
        // Compensate for the orthographic camera retreating as we zoom out.
        scene.fog.density = (.0034 + .0008 * (weather?.night ?? 0)) / reach;
        focusKingdomSun(sun, panX, panZ, zoom);
      }
      // Back the orthographic camera away at tactical zoom to keep the foreground
      // inside its near plane without changing the field's projected scale.
      // Keep the editor and guided steps in their authored projection.
      const fieldView = weather ? THREE.MathUtils.smoothstep(zoom, .22, .38) : 0;
      const street = (island ? THREE.MathUtils.smoothstep(Math.hypot(panX + 24, panZ), 75, 140) : 0) * THREE.MathUtils.smoothstep(zoom, .1, .19);
      // Rise over the ridge on the approach to Bramble's pass.
      const ridge = 1 - THREE.MathUtils.smoothstep(Math.hypot(panX - passX, panZ - passZ), 38, 105);
      // Narrow screens start at up to .76. Keep every opening and lesson on the tactical lens.
      const close = guidedRef.current || arranging ? 0 : fieldView * THREE.MathUtils.smoothstep(zoom, .76, 1.15);
      const vista = Math.max(close, street);
      const eye = Math.max(33, 30 / zoom);
      const pitch = .37 + .33 * ridge * street + .14 * (1-street);
      const elevation = THREE.MathUtils.lerp((height - .8) * reach, eye * Math.sin(pitch), vista);
      const orbit = THREE.MathUtils.lerp((35 + 6 * fieldView) * reach * (1 - .79 * high), eye * Math.cos(pitch), vista);
      const aim = 4.8 * street + 1.75 * close * (1-street);
      // Preserve depth precision when the projection becomes fully perspective.
      camera.near = .1 + 1.9 * vista;
      camera.far += 110 * street;
      camera.updateProjectionMatrix();
      camera.position.set(
        Math.cos(yaw) * orbit + panX + Math.sin(time * 40) * kick * 0.35,
        .8 + aim + elevation + lift + kick * 0.55,
        Math.sin(yaw) * orbit + panZ + Math.cos(time * 38) * kick * 0.35,
      );
      const rise = Math.max(0, clearance(camera.position.x, camera.position.z) - camera.position.y);
      camera.position.y += rise;
      if (weather) {
        skyDome.position.copy(camera.position);
        skyDome.userData.horizonColor.copy(weather.haze).multiplyScalar(.77);
        skyDome.userData.topColor.setHex(0x5981a1).multiplyScalar(1 - .93 * weather.night);
      }
      camera.lookAt(panX, .8 + aim + lift, panZ);
      const perspective = THREE.MathUtils.lerp(.53 * fieldView, 1, vista);
      if (perspective) {
        atlasDepth(camera, Math.hypot(orbit, elevation + rise), perspective);
      }
      camera.updateMatrixWorld();
    }
    // Compile the opening view. Three skips objects outside the camera frustum.
    positionCamera(0, 0, kingdomArt && !blueOpens && !lessonCamera && !arranging ? 4.45 : 0, panX, panZ, zoom);
    // Keep the loading art up while the GPU links programs, then reveal the first draw.
    // Include the instanced potion pipeline in the initial shader compile.
    const belowMap = new THREE.Vector3(0,-100,0);
    const warmPotion = spawnPotionThrow(scene,belowMap,belowMap,"fire",.8,true);
    warmPotion.tick(0);
    const beginRendering = () => {
      warmPotion.dispose();
      if (!retired) void renderer.setAnimationLoop(animate);
    };
    void renderer.compileAsync(scene, camera).then(beginRendering, beginRendering);
    // Start the outer island after the first battle frames. Zoom still starts it immediately.
    const loadWorld = window.setTimeout(prepareWorld, 600);
    return () => {
      retired = true;
      rivalEngine.close();
      window.clearTimeout(loadWorld);
      islandLoad.abort();
      island?.dispose();
      void renderer.setAnimationLoop(null);
      window.clearInterval(homeSpawnInterval);
      window.clearTimeout(queenThinkWarmup as number | undefined);
      if (queenTurnTimer) window.clearTimeout(queenTurnTimer);
      if (queenCompletionTimer) window.clearTimeout(queenCompletionTimer);
      window.clearTimeout(toastBusyTimer);
      lessonAdvanceRef.current = () => {};
      lessonClearRef.current = () => {};
      potionTargeting.current = () => {};
      clearSelection();
      forecastField.dispose();
      intentField.dispose();
      dealHighlights.dispose();
      dealLocateRef.current = () => {};
      mapEditor?.dispose();
      editorRef.current = null;
      if (import.meta.env.DEV) {
        delete (window as any).__debugSetRubyCastleOwner;
        delete (window as any).__debugQueenFigure;
        delete (window as any).__debugFillOutposts;
        delete (window as any).__debugFightCount;
        delete (window as any).__debugCourtOrder;
        delete (window as any).__debugMarch;
        delete (window as any).__debugMarches;
        delete (window as any).__debugFinishBattle;
        delete (window as any).__debugExpireMatch;
      }
      combatFx.forEach(effect=>effect.dispose());
      for (const batch of potionRings) {
        batch.dispose();
        batch.geometry.dispose();
      }
      potionRim.dispose();
      activeFrozen.forEach(({ iceGroup }) => releaseIceEnclosure(iceGroup));
      wardGlows.forEach(disposeObjectTree);
      wardBanners.forEach(disposeObjectTree);
      conjuredStandings.forEach(({ group }) => disposeObjectTree(group));
      homeBirds.forEach(bird=>bird.actor.dispose());
      strongholdVisuals.dispose();
      companies.dispose();
      supplyCart.dispose();
      if (import.meta.env.DEV) {
        delete (window as any).__previewField;
        delete (window as any).__cameraView;
        delete (window as any).__campaign;
        delete (window as any).__debugSupplyState;
        delete (window as any).__debugBattleRenderer;
      }
      strongholdAudio.dispose();
      queenResidence?.dispose();
      queenFigure?.dispose();
      queenFigureRef.current = null;
      gemFx.dispose();
      guideSceneRef.current?.highlight(null);
      guideSceneRef.current = undefined;
      guideRingGeom.dispose();
      guideArrowGeom.dispose();
      guideMarkMat.dispose();
      civRiver.dispose();
      terrain.geometry.dispose();
      if (!kingdomArt) terrain.material.map?.dispose();
      terrain.material.roughnessMap?.dispose();
      terrain.material.dispose();
      weather?.dispose();
      if (practiceCamp) disposeObjectTree(practiceCamp);
      scenery?.dispose();
      kingdomLife?.dispose();
      districts?.dispose();
      if (removeRoads) removeRoads();
      if (kingdomArt) {
        for (const site of selectableBuildings) site.traverse(node => {
          if (node instanceof THREE.Mesh && node.userData.riverArt && !node.userData.kingdomTemplate && node.material instanceof THREE.Material) {
            node.geometry.dispose();
            node.material.dispose();
          }
        });
        for (const morph of monumentMorphs) disposeObjectTree(morph.debris);
        kingdomArt.dispose();
      }
      particles.dispose();
      releaseScoutBatches?.();
      riverArt?.dispose();
      kingdomTroops?.dispose();
      hexGrid.geometry.dispose();
      hexGrid.material.dispose();
      hoverFill.geometry.dispose();
      hoverFill.material.dispose();
      hoverBorder.geometry.dispose();
      hoverBorder.material.dispose();
      layoutObjects.forEach(building => building.traverse(node => {
        if (node instanceof THREE.Mesh && node.userData.hexFoundation) {
          node.geometry.dispose();
          (node.material as THREE.Material).dispose();
        }
      }));
      fogBank?.dispose();
      window.removeEventListener("resize", resize);
      renderer.domElement.removeEventListener("pointerdown", down);
      renderer.domElement.removeEventListener("pointermove", move);
      renderer.domElement.removeEventListener("pointerup", up);
      renderer.domElement.removeEventListener("pointercancel", up);
      renderer.domElement.removeEventListener("pointerleave", leave);
      host.removeEventListener("wheel", wheel);
      window.clearTimeout(orderStatusTimer);
      window.removeEventListener("keydown", cancelOrder);
      truceStatus.remove();
      labelBounds.disconnect();
      chatBounds.disconnect();
      selectionLayer.remove();
      battleLook?.dispose();
      renderer.dispose();
      host.removeChild(renderer.domElement);
    };
  }, [battlePresentation]);
  const movesLeft = playerTurnsRemaining(turnsLeft);
  const earlyWin = !practice && !suddenDeath && rivalCanConcede(holdings.player - holdings.ruby, turnsLeft, holdings.playerCastles);
  const comebackTip = !guided && !suddenDeath && activeTurn === "player" ? comebackAdvice(holdings.ruby - holdings.player, turnsLeft, holdings.rubyCastles) : undefined;
  const rivalRefill = !guided && activeTurn === "player" && turnsLeft > 1 && !battleResult && report?.rivalRefill;
  const chatVisible = chatOpen || guided && guideStep !== PRACTICE_CHAT_STEP;
  const finalOrder = !guided && (suddenDeath ? suddenDeathLeft : turnsLeft) === 1;
  const threatened = !guided && !finalOrder && !battleResult && !termDocuments.length && !awaitingDecision && !invitation && !borderOpen &&
    activeTurn === "player" && negotiables.threatenedSite;
  const currentOffer = diplomacyLog && standingRubyOffer(diplomacyLog);
  const chatBlocked = !guided && (activeTurn !== "player" || playerVolley || queenEvaluating || Boolean(battleResult));
  const convoyChoices = invitation && <ConvoyOffer key={invitation.turn} offer={invitation} rival={profile.shortName}
    blocked={chatBlocked || awaitingDecision} back={()=>setLetterView("menu")}/>;
  const trainingCorrespondence = guided || Boolean(filmChatOpen);
  const truceActive = Boolean(diplomacyLog && ceasefireTurnsRemaining(diplomacyLog));
  const fieldStatus=fieldAlert && diplomacyLog && fieldCover(fieldAlert.event,truceActive,activeProtectedMonuments(diplomacyLog));
  const proposalSpent = Boolean(diplomacyLog && diplomacyLog.lastProposalTurn === diplomacyLog.turn);
  const canPropose = !chatBlocked && !awaitingDecision && !proposalSpent && !finalOrder && !truceActive;
  const canBuyProtection = Boolean(negotiables.spare && negotiables.payPhrase && negotiables.protectPhrase);
  const protectionLetter = `I offer ${negotiables.spare} ${negotiables.spare===1?"troop":"troops"} from ${negotiables.payPhrase} if you spare ${negotiables.protectPhrase} for ${negotiables.duration} turns.`;
  const feintSites = negotiables.feintSites ?? [];
  const feintSite = feintSites.includes(letterSite) ? letterSite : feintSites[0];
  const warningTargets=canPropose && vow==="personal" && !pendingVow(letters) ? feintSites : [];
  const warningTarget=warningTargets.includes(warningSite)?warningSite:"";
  const ownCourtLabel = guideStage === "letters" ? "Diplomacy" : invitation ? "Reinforcements available" : threatened && canBuyProtection && canPropose
    ? `Protect ${threatened}` : "Diplomacy";
  const [lastNotice, setLastNotice] = useState<CourtNotice>();
  const [dismissedNotices, setDismissedNotices] = useState<string[]>([]);
  const dismissNotice = (notice: CourtNotice) =>
    setDismissedNotices(ids => ids.includes(notice.id) ? ids : [...ids, notice.id]);
  const moment = !practice && !trainingCorrespondence && !arranging && !chatBlocked && !manualOpen &&
    !termDocuments.length && !awaitingDecision && firstFrameReady && diplomacyLog && report &&
    report.clock === (suddenDeath ? -suddenDeathLeft : turnsLeft) ? courtPrompt(profile, {
      turn: report.turn, remaining: Math.abs(report.clock), overtime: suddenDeath,
      gap: holdings.ruby - holdings.player, previousGap: report.previousGap, diplomacy: diplomacyLog,
      border: borderOpen, convoy: invitation?.route, castle: Boolean(negotiables.castleDanger),
      pressure: negotiables.pressure, threatened: threatened || undefined,
      price: canBuyProtection ? negotiables.spare : undefined, canPropose,
    }) : undefined;
  const reaction = chatMessages.findLast(m=>m.location?.remaining===turnsLeft);
  const promptQuestion = moment?.kind==="convoy" ? undefined : moment?.question;
  const liveNotice=pendingNotice ?? (moment?.kind==="convoy" ? undefined : (moment?.question || moment?.kind==="protection") && !practice ? moment : undefined);
  const response=liveNotice?.id===dispatch?.id ? dispatch : undefined;
  // The legacy command parser still has an isolated browser regression harness.
  const commandHarness=import.meta.env.DEV && Reflect.get(window,"__testCourtCommands")===true;
  const notice = moment && !chatOpen && !chatDraft && !directorToast && !scoreOpen &&
    showCourtPrompt(moment, lastNotice, dismissedNotices) ? moment : undefined;
  useEffect(() => {
    if (notice && notice.id !== lastNotice?.id) setLastNotice(notice);
  }, [notice, lastNotice]);
  const reviewNotice = () => {
    if (moment) dismissNotice(moment);
    setShowHistory(false);
    const protection = guideStage !== "letters" && (moment ? moment.kind === "protection" : ownCourtLabel.startsWith("Protect "));
    setLetterView(invitation && (!moment || moment.kind==="convoy") ? "convoy" : borderOpen ? "letter" : protection ? "protection" : "menu");
    setChatOpen(true);
  };
  const sendFieldMessage = (message: string) => {
    logPlaytestCommand("field_chat", {chars: message.length, at: Date.now()});
    chatHandlerRef.current?.(message);
  };
  const chooseMarch = useCallback((index: number, message: string) => {
    const next = chatMessagesRef.current.map((entry, entryIndex) =>
      entryIndex === index ? { ...entry, choices: undefined } : entry,
    );
    chatMessagesRef.current = next;
    setChatMessages(next);
    chatHandlerRef.current?.(message);
  }, []);
  const chatRows = useMemo(() => {
    if (!chatVisible) return false;
    const offerIndex = borderOpen ? chatMessages.findIndex(m => m.choices?.some(c => c.message === "__border:accept")) : -1;
    return chatMessages.map((message, index) => message.sealed || index < offerIndex || (!guided && !showHistory &&
      (routineReport(message) || (invitation && message.kind === "event" && !message.diplomatic && !message.choices))) ? null : (
      <FieldChatRow key={index} message={message.suggested && index !== chatMessages.length - 1 ? {...message,choices:undefined} : message} index={index} onChoice={chooseMarch}
        rivalName={profile.displayName} playerChatName={playerChatName} />
    ));
  }, [chatVisible, borderOpen, chatMessages, guided, invitation, showHistory, profile.displayName, playerChatName, chooseMarch],
  );
  return (
    <section
      className="ruby-battle-map"
      data-convoy-choice={invitation ? "" : undefined}
      data-rival={rivalFill ? profile.shortName : undefined}
      style={rivalFill ? { "--rival-ink": rivalFill } as CSSProperties : undefined}
      data-river-art={battlePresentation?.kingdomArt ? "ready" : undefined}
      data-terms-open={openTermSheet ? "" : undefined}
      data-arranging={arranging ? '' : undefined}
      data-guided={guided ? "" : undefined}
      data-chat-lesson={guided ? "" : undefined}
      data-onboard={guideStage !== "off" && !battleResult ? guideStage : undefined}
      data-onboard-terms={awaitingDecision ? "" : undefined}
      data-hud-reveal={hudReveal ? "" : undefined}
      aria-label={`${profile.displayName} battle map`}
    >
      <div ref={mountRef} className="ruby-battle-canvas" />
      {(!firstFrameReady || battleLoadFailed) && (
        <div className="ruby-battle-render-status" role={battleLoadFailed ? "alert" : "status"}>
          {battleLoadFailed ? (
            <>
              <p>The battlefield renderer is unavailable.</p>
              <button type="button" onClick={() => {
                const fallback = new URL(location.href);
                fallback.searchParams.set("renderer", "webgl");
                location.assign(fallback);
              }}>Reload with WebGL 2</button>
            </>
          ) : <>
            <span>Preparing the battlefield…</span>
            <div className="battle-loading-progress" role="progressbar" aria-label="Preparing the battlefield"><span /></div>
          </>}
        </div>
      )}
      {visualPreview && !battleResult && !guided && !arranging && (
        <aside className="ruby-visual-tools" aria-label="Visual preview controls">
          <button type="button" aria-label={`Lighting, ${visualLight === null ? "automatic" : LIGHT_NAMES[visualLight]}`}
            onClick={() => setVisualLight(current => current === 2 ? null : current === null ? 0 : current + 1)}>
            {visualLight === null ? "Light · Auto" : LIGHT_NAMES[visualLight]}
          </button>
          <button type="button" aria-expanded={visualDispatch} aria-controls="ruby-visual-dispatch"
            onClick={() => {
              if (!visualDispatch) locateVisualDispatch.current();
              setVisualDispatch(!visualDispatch);
            }}>
            Spy dispatch
          </button>
          {visualDispatch && (
            <section id="ruby-visual-dispatch" className="ruby-visual-dispatch">
              <small>Sample scout report</small>
              <h2>The southern crossing</h2>
              <p>A courier traced a route from the market road through the ford to the eastern bank.</p>
            </section>
          )}
        </aside>
      )}

      {arranging ? (
        <div className="ruby-map-editor" role="region" aria-label="Map arrangement">
          <strong>ARRANGE THE MAP</strong>
          <p>Drag sites to move. Select a home or outpost to assign a role.</p>
          <p>One of each role; up to two Bridge heads.</p>
          <div className="ruby-map-editor-roles">
            <b>
              {editorSelection
                ? `Selected · ${editorSelection.kind}${editorSelection.role ? ` · ${STRONGHOLD_ROLE_META[editorSelection.role].label}` : ""}`
                : "Select a home or outpost"}
            </b>
            <div className="ruby-map-editor-role-grid">
              {STRONGHOLD_ROLES.map((role) => (
                <button
                  key={role}
                  type="button"
                  className={editorSelection?.role === role ? "active" : undefined}
                  disabled={
                    !editorSelection ||
                    (editorSelection.kind !== "home" &&
                      editorSelection.kind !== "outpost")
                  }
                  title={STRONGHOLD_ROLE_META[role].blurb}
                  onClick={() => editorRef.current?.setRole(role)}
                >
                  {STRONGHOLD_ROLE_META[role].label}
                </button>
              ))}
              <button
                type="button"
                disabled={!editorSelection?.role}
                onClick={() => editorRef.current?.setRole(null)}
              >
                Clear role
              </button>
            </div>
          </div>
          <div className="ruby-map-editor-actions">
            <button disabled={!editorStatus.canUndo} onClick={() => editorRef.current?.undo()}>
              Undo
            </button>
            <button onClick={() => editorRef.current?.reset()}>Reset to current map</button>
            <button onClick={() => editorRef.current?.export()}>Export layout</button>
            <button onClick={() => editorRef.current?.finish()}>
              {editorStatus.ready ? "Marked ready" : "Ready for implementation"}
            </button>
            <button onClick={() => openArrangement(false)}>Back to game</button>
          </div>
          <p role="status">{editorStatus.message}</p>
        </div>
      ) : null}
      {report && !battleResult && guideStage === "off" && !arranging && (
        <div hidden={activeTurn !== "player"}>
          <FieldCoach report={report} auto={autoCoach && !chatOpen} pending={awaitingDecision}
            score={`Blue ${holdings.player} · ${profile.shortName} ${holdings.ruby}`}
            remaining={suddenDeath ? suddenDeathLeft : movesLeft} />
        </div>
      )}
      {guideStage !== "off" && guideStage !== "waiting" && !battleResult && (
        <BattleGuide
          stage={guideStage}
          rivalName={profile.displayName}
          offerStanding={awaitingDecision}
          onNext={nextGuideStage}
          onSkip={() => setGuideStage("leaving")}
        />
      )}
      {/* Ruby's mood floats above the 3D genie's head; the render loop moves it. */}
      <div
        hidden={practice}
        ref={queenMoodTagRef}
        className="ruby-queen-mood"
        aria-label={`${profile.displayName} is ${expression.toLowerCase()}`}
      >
        <b>{profile.shortName} · {expression}</b>
      </div>
      {battleResult && sessionOutcome && battleStory && (
        <BattleEndCard
          outcome={sessionOutcome}
          changes={scoreChanges}
          onRematch={practice || playtestQuotaApplies() ? undefined : onRematch}
          letters={letters}
          citations={battleStory.citations.map((line) =>
            inOpponentVoice(line, profile),
          )}
          rivalShortName={profile.shortName}
          holdings={endHoldings}
          overtime={suddenDeath}
          decisiveSite={decisiveSite}
          stats={battleStats}
          campaignDelta={campaignDelta}
          wins={endWins}
          rewardGems={endReward}
          rewardLines={endRewardLines}
          turnsPlayed={
            PLAYER_TURNS - movesLeft + (suddenDeath ? Math.floor((SUDDEN_DEATH_TURNS - suddenDeathLeft) / 2) : 0)
          }
          practice={practice}
          onExportReplay={finishedReplay && (() => downloadMatchTrajectory(finishedReplay))}
          onReturn={() => {
            clearBattleDiplomacy();
            onBack();
          }}
        />
      )}
      {ranks&&!guided&&!suddenDeath&&!battleResult&&!chatOpen&&!chatBlocked&&!awaitingDecision&&!armedPotion&&guideStage==="off"&&
        <FieldRanks view={ranks} locate={id=>ordersRef.current?.locate(id)} choose={(group,id)=>ordersRef.current?.choose(group,id)} issue={o=>ordersRef.current?.issue(o)}/>}
      <div className="ruby-top-stack">
      <header data-compact-score={!suddenDeath && turnsLeft <= MATCH_TURN_LIMIT - 4 || undefined}>
        {!guided && (ranks || gemBalance !== undefined) && (
        <div className="battle-resources" role="group" aria-label="Resources">
          {gemBalance !== undefined && (
          <button type="button" ref={gemCounterRef} className="ruby-gem-counter" title="How to earn and spend gems"
            aria-haspopup="dialog" aria-label={`How to use gems. ${gemBalance} saved. ${captureGems} pending.`}
            onClick={() => setManualOpen("gems")}>
            <Icon3D kind="gem" size={30} />
            <strong>{gemBalance.toLocaleString()}{captureGems > 0 && <small> +{captureGems} pending</small>}</strong>
            {gemGain && <em key={gemGain.key}>+{gemGain.amount}</em>}
          </button>
          )}
          {ranks && <div className="battle-stores" aria-live="polite">
            <span title="Food for field orders"><PriceIcon kind="food" /><strong>{ranks.war.forces.player.food}</strong> Food</span>
            <span title="Funds for field orders"><PriceIcon kind="coin" /><strong>{ranks.war.forces.player.coin}</strong> Funds</span>
          </div>}
        </div>
        )}
        <span>
          {practice ? "PRACTICE · " : ""}
          {profile.displayName.toUpperCase()}'S DOMAIN
        </span>
        <b className="ruby-objective-title">
          {suddenDeath ? "TAKE THE LEAD TO WIN" : "HIGHEST SCORE WINS"}
        </b>
        <p className="ruby-objective-detail">
          {suddenDeath
            ? "Still tied when overtime ends? The battle is a draw."
            : `Sites 1 pt · Strongholds ${1 + STRONGHOLD_SCORE_BONUS} · Castles 3`}
        </p>
        {holdings.player + holdings.ruby > 0 && (
          <div
            className={`ruby-progress${suddenDeath ? " sudden" : ""}`}
            role="group"
            aria-label={`Live score. You have ${holdings.player} points. ${profile.shortName} has ${holdings.ruby} points.`}
          >
            <div className="ruby-score-row">
              <strong className="yours">{holdings.player}</strong>
              <em><button type="button" className="ruby-score-info" aria-expanded={scoreOpen}
                aria-label="Explain the score" onClick={() => setScoreOpen(open => !open)}>PTS ?</button></em>
              <strong className="hers">{holdings.ruby}</strong>
            </div>
            <i>
              <em
                className="yours"
                style={{
                  width: `${(holdings.player / (holdings.player + holdings.ruby)) * 100}%`,
                }}
              />
            </i>
            <span>
              <b className="yours">YOU</b>
              <i aria-hidden="true">·</i>
              <b className="hers">{profile.shortName.toUpperCase()}</b>
            </span>
            {scoreOpen && <div className="ruby-score-explanation">
              <strong>Sites 1 · Strongholds 2 · Castles 3</strong>
              <div>Take a castle to gain 3 and cost your rival 3.</div>
              <div>You · {scoreDetail(holdings.player, holdings.playerSites)}</div>
              <div>{profile.shortName} · {scoreDetail(holdings.ruby, holdings.rubySites)}</div>
              <div>Moving troops alone earns no points.</div>
            </div>}
            {suddenDeath && (
              <b className="ruby-sudden-tag">
                SUDDEN DEATH · {suddenDeathLeft} LEFT
              </b>
            )}
          </div>
        )}
      </header>
      {directorToast && (
        <aside
          className={`ruby-director-toast${directorToast.leaving ? " leaving" : ""}`}
          aria-live="polite"
          aria-label={directorToast.line}
        >
          {directorToast.face && <img src={directorToast.face} alt="" />}
          <b>{directorToast.line}</b>
        </aside>
      )}
      </div>
      {manualOpen && !battleResult && (
        <BattleManual
          wallet={manualOpen === "gems" ? {saved: gemBalance ?? 0, pending: captureGems} : undefined}
          rival={profile.shortName}
          advice={awaitingDecision
            ? `Read ${profile.shortName}’s terms and decide whether to accept.`
            : turnsLeft <= 5
              ? "Strongholds score 2. Castles score 3. Take one and your rival loses those 3 points."
              : "Move pikemen out of full homes to train more."}
          onClose={() => setManualOpen(false)}
        />
      )}
      <div className="ruby-top-left">
      <div className="ruby-top-left-tools">
      {(guided || practice) && (
        <button className="ruby-retreat" title="Leave practice" onClick={() => {
          clearBattleDiplomacy();
          onBack();
        }}>
          <i className="ruby-retreat-caret">‹</i> <span>BACK</span>
        </button>
      )}
      <button
        className="ruby-manual-open"
        onClick={() => setManualOpen(true)}
        aria-label="How to play"
      >
        ?
      </button>
      <button
        className={`ruby-music-toggle${musicOn ? "" : " music-off"}`}
        onClick={() => {
          const { on } = toggleMusic(true);
          setMusicOn(on);
        }}
        aria-label={musicOn ? "Mute music" : "Unmute music"}
        aria-pressed={musicOn}
      >
        <span className={musicOn ? undefined : "music-off-icon"} aria-hidden="true">♫</span>
      </button>
      <button
        className={`ruby-music-toggle ruby-sfx-toggle${sfxOn ? "" : " sfx-off"}`}
        onClick={() => setSfxOn(toggleSfx())}
        aria-label={sfxOn ? "Mute sound effects" : "Unmute sound effects"}
        aria-pressed={sfxOn}
      >
        <SfxMark on={sfxOn} />
      </button>
      </div>
      <div className="ruby-top-left-actions">
      {!battleResult && !guided && !practice && (
        <>
          <button type="button" className="ruby-surrender-offer" disabled={chatBlocked}
            onClick={() => surrenderDialog.current?.showModal()}>
            SURRENDER · {fee} gems
          </button>
          <dialog ref={surrenderDialog} className="ruby-terms-paper ruby-forfeit" aria-label="Confirm surrender">
            <div className="ruby-tribute-terms ruby-surrender-terms">
              <b>CONFIRM SURRENDER</b>
              <span>{surrenderNotice}</span>
              <div>
                <button onClick={() => surrenderDialog.current?.close()}>KEEP FIGHTING</button>
                <button disabled={chatBlocked} onClick={() => surrenderRef.current?.()}>SURRENDER</button>
              </div>
            </div>
          </dialog>
        </>
      )}
      </div>
      </div>
      <div className="ruby-top-right">
      <div
        className={`ruby-turn-limit${suddenDeath ? " sudden" : turnsLeft <= 5 ? " urgent" : turnsLeft <= 10 ? " warning" : ""}`}
        aria-label={
          suddenDeath
            ? `${suddenDeathLeft} overtime turn${suddenDeathLeft === 1 ? "" : "s"} left`
            : `You have ${movesLeft} of ${PLAYER_TURNS} turns remaining`
        }
      >
        {suddenDeath
          ? `Overtime ${suddenDeathLeft}/${SUDDEN_DEATH_TURNS}`
          : `${movesLeft}/${PLAYER_TURNS} turns left`}
      </div>
      <div className="ruby-turn-indicator">
        {battleResult ? "BATTLE OVER" : playerVolley ? "YOUR ARCHERS ARE FIRING" : queenEvaluating ? `${profile.shortName.toUpperCase()} IS REPLYING` : awaitingDecision
          ? openTermSheet ? "REVIEW THE OFFER" : "READ THE TERMS"
          : activeTurn === "player"
            ? "YOUR TURN"
            : `${profile.displayName.toUpperCase()}'S TURN`}
      </div>
      {activeTurn === "player" && !playerVolley && !battleResult && !guided && (
        <>
          <div className="ruby-turn-actions">
          <button type="button" className="ruby-suggest" disabled={awaitingDecision || chatBlocked}
            onClick={() => earlyWin ? acceptWinRef.current?.() : suggestRef.current?.()}>{earlyWin ? "Accept win" : "Suggest move"}</button>
          <button
            className="ruby-end-turn-early"
            onClick={() => endTurnRef.current?.()}
            disabled={awaitingDecision || chatBlocked}
            aria-describedby="ruby-end-turn-detail"
          >
            END TURN
          </button>
          </div>
          <small id="ruby-end-turn-detail" className="ruby-end-turn-detail" aria-live="polite" data-routine={!earlyWin && !suggestionNotice && !comebackTip && (suddenDeath ? suddenDeathLeft : turnsLeft) !== 1 || undefined}>
            {earlyWin ? `${profile.shortName} can’t catch up. Accept the win or play on.` : suggestionNotice || (suddenDeath && suddenDeathLeft === 1 ? "Ending now means a draw."
              : !suddenDeath && turnsLeft === 1
                ? holdings.player > holdings.ruby ? "End turn now to win."
                  : holdings.ruby - holdings.player > 4 ? "One capture can’t close the gap."
                  : holdings.player < holdings.ruby ? "Ending now means you lose."
                  : `End turn starts overtime. ${profile.shortName} moves first. The first capture wins.`
                : comebackTip ?? <>{suddenDeath ? "Spend 1 overtime turn" : "Spend 1 turn"}
                  <br />{profile.shortName} plays next if the battle continues.</>)}
          </small>
        </>
      )}
      </div>
      {showPanCoach && (
        <div className="ruby-pan-coach" role="status">
          <b>DRAG LAND TO PAN</b>
          <div>
            <i className="ruby-pan-caret up">⌃</i>
            <i className="ruby-pan-caret right">›</i>
            <i className="ruby-pan-caret down">⌄</i>
            <i className="ruby-pan-caret left">‹</i>
            <span className="ruby-pan-mouse" />
          </div>
        </div>
      )}
      {/* Playtest fork: RECORD panel shown for film presets / side panel requests. */}
      {(demo || filmSidePanel !== undefined || filmSidePanelOpen) && !guided && (
      <aside
        className={`ruby-side-panel${sidePanelOpen ? "" : " closed"}`}
        aria-label="Diplomatic record"
      >
        <div className="ruby-side-tabs">
          <button
            className="on"
            type="button"
            aria-pressed="true"
          >
            RECORD
            {unreadRecord > 0 && <i>{unreadRecord}</i>}
          </button>
          <button
            className="ruby-side-collapse"
            onClick={() => setSidePanelOpen((open) => !open)}
            aria-label={sidePanelOpen ? "Hide panel" : "Show panel"}
            aria-expanded={sidePanelOpen}
          >
            {sidePanelOpen ? "\u2013" : "+"}
          </button>
        </div>
        {sidePanelOpen && (
          <div className="ruby-side-body">
            <AnticipationRead
              read={anticipationRead}
              name={profile.shortName}
              visible={forecastVisible}
              onToggle={() => {
                forecastVisibleRef.current = !forecastVisibleRef.current;
                setForecastVisible(forecastVisibleRef.current);
              }}
            />
            <section
              className={`ruby-sovereign-brief${briefPulse ? " pulse" : ""}`}
              aria-label={`Why ${profile.shortName} moved`}
            >
              <b>
                WHY {profile.shortName.toUpperCase()} MOVED
                <em>{causeEffect.status === "committed" ? "COMMITTED" : "FORMING"}</em>
              </b>
              <div className="ruby-cause-effect">
                {causeEffect.because && (
                  <p className="because"><span>BECAUSE</span>{causeEffect.because}</p>
                )}
                <p className="aim"><span>AIM</span>{causeEffect.aim}</p>
                {causeEffect.move && (
                  <p className="move"><span>MOVE</span>{causeEffect.move}</p>
                )}
                {causeEffect.target && (
                  <p className="target"><span>TARGET</span>{causeEffect.target}</p>
                )}
              </div>
              {causeEffect.doctrine !== "No doctrine declared." && (
                <div className="ruby-doctrine">
                  <span>DOCTRINE</span>
                  <p>{causeEffect.doctrine}</p>
                </div>
              )}
              {thoughtSignal && (
                <div className={`ruby-thought-speech${thoughtSignal.pending ? " listening" : ""} ${thoughtSignal.kind}`}>
                  <div className="ruby-thought-wave" aria-hidden="true"><i /><i /><i /><i /><i /></div>
                  <div className="ruby-thought-said">
                    <span>YOU SAID</span>
                    <p>{thoughtSignal.player}</p>
                  </div>
                  <div className="ruby-thought-reading">
                    <span>SHE READ</span>
                    <b>{thoughtSignal.interpretation}</b>
                    <small>{thoughtSignal.outcome}</small>
                  </div>
                </div>
              )}
            </section>
            {!diplomacyLog || diplomacyLog.history.length === 0 ? (
              <section>
                <div className="ruby-deal-empty">
                  Open Diplomacy to ask {profile.shortName} for a truce.
                </div>
              </section>
            ) : (
              <>
                <section>
                  <b>ACTIVE DEALS</b>
                  {ceasefireTurnsRemaining(diplomacyLog) > 0 ? (
                    <div className="ruby-deal-row">
                      {`Neither side can attack. ${ceasefireTurnsRemaining(diplomacyLog)} round${ceasefireTurnsRemaining(diplomacyLog) === 1 ? "" : "s"} left`}
                    </div>
                  ) : (
                    activeProtectedMonuments(diplomacyLog).length === 0 &&
                    playerPromisedMonuments(diplomacyLog).length === 0 &&
                    activeWards(diplomacyLog).length === 0 &&
                    activeStandingTributes(diplomacyLog).length === 0 && (
                      <div className="ruby-deal-empty">No active agreements.</div>
                    )
                  )}
                  {activeStandingTributes(diplomacyLog).map((tax) => (
                    <div className="ruby-deal-row" key={`tax-${tax.dealId}`}>
                      {`${tax.troops}/turn from ${tax.source}${tax.protect ? ` · ${tax.protect} spared` : ""} \u2014 ${tax.turnsLeft} turn${tax.turnsLeft === 1 ? "" : "s"} left`}
                    </div>
                  ))}
                  {activeWards(diplomacyLog).map((ward) => (
                    <div className="ruby-deal-row" key={`ward-${ward.at}`}>
                      {`Guard on ${ward.at} \u2014 ${ward.troops} troops, ${ward.turnsLeft} turn${ward.turnsLeft === 1 ? "" : "s"} left`}
                    </div>
                  ))}
                  {activeProtectedMonuments(diplomacyLog).map((name) => (
                    <div className="ruby-deal-row" key={`hers-${name}`}>
                      {`${Voice} will not attack ${fieldMarks.find((mark) => mark.id === name)?.name ?? name}`}
                    </div>
                  ))}
                  {playerPromisedMonuments(diplomacyLog).map((name) => (
                    <div className="ruby-deal-row" key={`yours-${name}`}>
                      {`You agreed not to attack ${fieldMarks.find(mark => mark.id === name)?.name ?? name}`}
                    </div>
                  ))}
                </section>
                <section>
                  <b>
                    PAST DEALS
                    <em>{`KEPT ${diplomacyLog.memory.playerHonoredDeals} \u00b7 BROKEN ${diplomacyLog.memory.playerBrokeDeals}`}</em>
                  </b>
                  {[...diplomacyLog.history]
                    .reverse()
                    .slice(0, recentDiplomacy)
                    .map((event, index) => (
                      <div
                        className={`ruby-deal-entry${event.type === "breached" ? " breach" : ""}`}
                        key={`${event.turn}-${event.type}-${index}`}
                      >
                        <span>
                          <i>{`TURN ${event.turn}`}</i>
                          {inOpponentVoice(event.summary, profile)}
                        </span>
                        {whatItCost(event.cognitionDelta).length > 0 && (
                          <em>{whatItCost(event.cognitionDelta).map((line) => inOpponentVoice(line, profile)).join(" \u00b7 ")}</em>
                        )}
                      </div>
                    ))}
                </section>
              </>
            )}
          </div>
        )}
      </aside>
      )}
      {guided && lessonFocus === "dim" && (
        <div className="ruby-lesson-dim" aria-hidden="true" />
      )}
      {guided && (!spotlightPractice || firstFrameReady) && (
        <PracticeGuide
          key={spotlightPractice ? guideStep : undefined}
          onPotion={name => tryPotion.current(name)}
          onProtectionChoice={choice => practiceProtectionChoice.current(choice)}
          guidedSpotlight={spotlightPractice}
          marching={practiceMarching}
          previewed={previewedPracticeStep === guideStep}
          onLeaveProtection={guideStep === PRACTICE_CHAT_STEP ? () => lessonAdvanceRef.current(PRACTICE_LETTER_STEP) : undefined}
          returnToKingdom={returnToKingdom}
          step={guideStep}
          spotlight={lessonFocus === "dim"}
          hint={lessonHint}
          drafted={/\boffer\b/i.test(chatDraft) && /\bspare\b/i.test(chatDraft)}
          onBack={onBack}
          onSkip={() => {
            logPlaytestSession("practice", { step: guideStep, action: "skip" });
            checkpoint();
            setLessonFocus("off");
            lessonClearRef.current();
            onBack();
          }}
          onNext={() => {
            setLessonFocus("off");
            if (guideStep >= PRACTICE_LAST_STEP) {
              logPlaytestSession("practice", { step: guideStep, action: "complete" });
              if (firstRunPractice) {
                try { sessionStorage.setItem("skirmish.vale-complete.v1", "1"); } catch { /* private browsing */ }
              }
              checkpoint();
              lessonClearRef.current();
              onStartRealMatch?.();
              return;
            }
            lessonAdvanceRef.current(guideStep + 1);
          }}
        />
      )}
      {openTermSheet && termDocuments.some((document) => document.id === openTermSheet) && (
        <div className="ruby-terms-sheet" style={chatOpen ? { "--offer-chat-width": chatSize.w + "px" } as CSSProperties : undefined} key={{ tribute: tributeTerms, territory: territoryTerms, surrender: surrenderTerms, truce: truceTerms }[openTermSheet]?.dealId.replace(/-r\d+$/,"")} onKeyDown={(event) => { if (event.key === "Escape") setOpenTermSheet(undefined); }}>
          <div className="ruby-terms-paper" role="region" aria-label="Proposed deal terms" onClick={(event) => event.stopPropagation()} onPointerDown={(event) => event.stopPropagation()} onWheel={(event) => event.stopPropagation()}>
            <button type="button" className="ruby-terms-close" aria-label="Close terms" onClick={() => setOpenTermSheet(undefined)}>×</button>
              {openTermSheet === "tribute" && tributeTerms && (() => {
                const palace = dealRecipient(tributeTerms.dealId, "tribute")
                  ?? `${profile.shortName}'s Palace`;
                const sheDemands = tributeTerms.openedBy === "ruby";
                const payers = fieldMarks.filter(
                  (mark) => mark.owner === "player" && (mark.transferableTroops ?? 0) >= tributeTerms.troops,
                );
                const paying = sheDemands ? tributePayer : tributeTerms.source;
                return (
                <div className="ruby-tribute-terms">
                  <b>
                    {sheDemands ? "PAY FOR PROTECTION" : tributeTerms.countered ? "NEW PRICE FOR PROTECTION" : "PROTECT A SITE"}
                  </b>
                  <span>
                    Send {tributeTerms.troops} {tributeTerms.troops === 1 ? "pikeman" : "pikemen"}{tributeTerms.perTurn && tributeTerms.duration > 1 ? " per turn" : " once"} from {paying ? dealPlace(paying) : "a site you choose"} to {dealPlace(palace)}. {dealPlace(tributeTerms.protectedMonument)} is safe for {profile.shortName}’s next {tributeTerms.duration === 1 ? "turn" : tributeTerms.duration + " turns"}.
                  </span>
                  {sheDemands && (
                    <div className="ruby-tribute-payers">
                      <small>Which site will send the troops?</small>
                      {payers.map((mark) => (
                        <button
                          key={mark.id}
                          type="button"
                          className={tributePayer === mark.id ? "chosen" : ""}
                          onMouseEnter={() => previewDealPlace(mark.id)}
                          onMouseLeave={() => previewDealPlace()}
                          onFocus={() => previewDealPlace(mark.id)}
                          onBlur={() => previewDealPlace()}
                          onClick={() => { setTributePayer(mark.id); locateDealPlace(mark.id); }}
                        >
                          {mark.name}
                        </button>
                      ))}
                      {payers.length === 0 && (
                        <small>Not enough spare pikemen. Each site must keep a defender.</small>
                      )}
                    </div>
                  )}
                  {tributeTerms.countered &&
                    (tributeTerms.askedTroops !== undefined ||
                      tributeTerms.askedDuration !== undefined) && (
                    <small>
                      {`Your offer: ${tributeTerms.askedTroops ?? tributeTerms.troops}${tributeTerms.askedPerTurn ? " per turn" : " once"}, ${tributeTerms.askedDuration ?? tributeTerms.duration} turns.`}
                    </small>
                  )}
                  {tributeTerms.perTurn && tributeTerms.duration > 1 && (
                    <small>
                      {`${tributeTerms.troops * tributeTerms.duration} pikemen total. Miss a payment and protection ends.`}
                    </small>
                  )}
                  <div>
                    <button
                      disabled={chatBlocked || (sheDemands && !payers.some(mark => mark.id === tributePayer))}
                      onClick={() => submitProposal(`__deal:${tributeTerms.dealId}:accept${sheDemands && tributePayer ? `:${tributePayer}` : ""}`)}
                    >
                      {sheDemands ? "PAY AND ACCEPT" : "ACCEPT TERMS"}
                    </button>
                    <button disabled={chatBlocked} onClick={() => submitProposal(`__deal:${tributeTerms.dealId}:reject`)}>
                      {sheDemands || tributeTerms.countered ? "REFUSE" : "WITHDRAW"}
                    </button>
                  </div>
                </div>
                );
              })()}
              {openTermSheet === "surrender" && surrenderTerms && (
                <div className="ruby-tribute-terms ruby-surrender-terms">
                  <b>{surrenderTerms.openedBy === "ruby" ? "SURRENDER?" : "CONFIRM SURRENDER"}</b>
                  <span>
                    {surrenderNotice}
                  </span>
                  <div>
                    <button
                      disabled={chatBlocked}
                      onClick={() => submitProposal(`__deal:${surrenderTerms.dealId}:accept`)}
                    >
                      SURRENDER
                    </button>
                    <button
                      disabled={chatBlocked}
                      onClick={() => submitProposal(`__deal:${surrenderTerms.dealId}:reject`)}
                    >
                      KEEP FIGHTING
                    </button>
                  </div>
                </div>
              )}
              {openTermSheet === "territory" && territoryTerms && (
                <div className="ruby-tribute-terms">
                  <b>
                    {territoryTerms.openedBy === "ruby"
                      ? "GIVE UP A SITE?"
                      : territoryTerms.youSpare
                        ? "YOUR PROMISE"
                        : "TRADE SITES"}
                  </b>
                  <span>
                    {territoryTerms.youSpare
                      ? <>You agree not to attack {dealPlace(territoryTerms.youSpare)} for {territoryTerms.duration} turn{territoryTerms.duration === 1 ? "" : "s"}.</>
                      : <>You give up {dealPlace(territoryTerms.youGive)}.</>}
                    {territoryTerms.rubyGives
                      ? <> You get {dealPlace(territoryTerms.rubyGives)}.</>
                      : territoryTerms.protectedMonument
                        ? <> {profile.shortName} won’t attack {dealPlace(territoryTerms.protectedMonument)} for {territoryTerms.duration} turn{territoryTerms.duration === 1 ? "" : "s"}.</>
                        : ""}
                  </span>
                  <small>
                    {territoryTerms.youSpare
                      ? "Attacking breaks your word."
                      : "Sites change hands right away."}
                  </small>
                  <div>
                    <button disabled={chatBlocked} onClick={() => submitProposal(`__deal:${territoryTerms.dealId}:accept`)}>
                      {territoryTerms.youSpare ? "AGREE" : "ACCEPT"}
                    </button>
                    <button disabled={chatBlocked} onClick={() => submitProposal(`__deal:${territoryTerms.dealId}:reject`)}>
                      {territoryTerms.openedBy === "ruby" ? "REFUSE" : "WITHDRAW"}
                    </button>
                  </div>
                </div>
              )}
              {openTermSheet === "truce" && truceTerms && (
                <div className="ruby-tribute-terms">
                  <b>
                    {truceTerms.countered ? "NEW TRUCE OFFER" : "TRUCE TERMS"}
                  </b>
                  <span>
                    Neither side can attack for {truceTerms.duration} round{truceTerms.duration === 1 ? "" : "s"}. Each round includes your move and {profile.shortName}’s reply.
                    {truceTerms.collateral
                      ? <> {profile.shortName} holds {truceTerms.collateral} pikemen from {dealPlace(truceTerms.collateralSource)} at {dealPlace(dealRecipient(truceTerms.dealId, "hostage"))}.</>
                      : ""}
                  </span>
                  {currentOffer?.liftBlockade && <strong>Signing lifts your blockade immediately. You keep your pikemen.</strong>}
                  {truceTerms.countered &&
                    truceTerms.askedDuration !== undefined &&
                    truceTerms.askedDuration !== truceTerms.duration && (
                    <small>
                      {`You asked for ${truceTerms.askedDuration} round${truceTerms.askedDuration === 1 ? "" : "s"}.`}
                    </small>
                  )}
                  {!!truceTerms.collateral && (
                    <small>Troops return when the truce ends. Break it and you lose them.</small>
                  )}
                  <div>
                    <button disabled={chatBlocked} onClick={() => submitProposal(`__deal:${truceTerms.dealId}:accept`)}>
                      ACCEPT TRUCE
                    </button>
                    <button disabled={chatBlocked} onClick={() => submitProposal(`__deal:${truceTerms.dealId}:reject`)}>
                      {truceTerms.openedBy === "ruby" || truceTerms.countered ? "REFUSE" : "WITHDRAW"}
                    </button>
                  </div>
                </div>
              )}
            {currentOffer && !chatBlocked && <OfferQuestions canWithdraw={ranks?.war.effects.some(e=>e.kind==="blockade" && e.side==="player" && e.until>=ranks.war.round)} ask={askRulerRef.current} deal={currentOffer} profile={profile} surrender={surrenderNotice}
              place={id=>fieldMarks.find(mark=>mark.id===id)?.name ?? "the marked site"} />}
          </div>
        </div>
      )}
      {!openTermSheet && termDocuments.length > 0 && <div className="ruby-terms-tabs" aria-label="Pending offers">
        {termDocuments.map(document => <button key={document.id} type="button" onClick={() => setOpenTermSheet(document.id)}>
          Open {document.title.toLowerCase()} terms
        </button>)}
      </div>}
      <div ref={chatStackRef} className="ruby-chat-stack">
        {fieldAlert && !battleResult && activeTurn==="player" && !chatOpen && !suddenDeath && !openTermSheet && !scoreOpen && (
          <button type="button" key={fieldAlert.event.turn} className="ruby-field-warning" data-icon={fieldAlert.icon} onClick={fieldAlert.focus}>
            <img alt="" src={import.meta.env.BASE_URL+"icons/field/"+fieldAlert.icon+".png"} width="48" height="48" />
            <strong>{fieldAlert.event.kind}</strong>
            {[fieldPost,relayPost].map(post=>post && (
              <span className="field-site" key={post.id}>{post===fieldPost ? fieldAlert.title : fieldAlert.linkTitle}
                <b data-owner={post.owner}>{post.owner==="player"?"You":profile.shortName} · {post.troops}</b>
              </span>
            ))}
            {fieldAlert.source && <small>{fieldAlert.source}</small>}
            <span role="status">{fieldStatus || fieldAlert.advice}</span>
            <span className="field-timing">After both moves{relayPost && " · Tap to switch posts"}</span>
          </button>
        )}
        {notice && <div key={notice.id} className="ruby-letter-alert" data-event={notice.kind}>
          <button type="button" onClick={reviewNotice}>
            <span role="status">{notice.kind !== "convoy" && <strong>{profile.shortName} · </strong>}{notice.line}</span> <b>Review</b>
          </button>
          <button type="button" aria-label="Dismiss letter reminder" onClick={() => dismissNotice(notice)}>×</button>
        </div>}
        {!trainingCorrespondence && borderOpen ? (
          <aside className={`ruby-chat ruby-correspondence${chatOpen ? "" : " closed"}`} aria-label="Offer to spare two sites">
            <button type="button" className="ruby-chat-title" data-letter aria-expanded={chatOpen} onClick={() => chatOpen ? setChatOpen(false) : reviewNotice()}>
              {chatOpen ? `${profile.shortName}’s terms` : `Read ${profile.shortName}’s offer`} <span aria-hidden="true">{chatOpen ? "−" : "✉"}</span>
            </button>
            {chatOpen && <div className="ruby-letter-body">
              <h3>Spare two sites</h3>
              <div ref={chatLogRef} className="ruby-chat-log" aria-live="polite">{chatRows}</div>
              <div className="ruby-letter-actions ruby-letter-secondary">
                <button type="button" onClick={() => sendFieldMessage("What do I give up?")}>What do I give up?</button>
                <button type="button" onClick={() => sendFieldMessage("What if I break it?")}>What if I break it?</button>
              </div>
            </div>}
          </aside>
        ) : !trainingCorrespondence ? !battleResult && (
          <aside className={`ruby-chat ruby-correspondence${chatOpen && !termDocuments.length ? "" : " closed"}`} aria-label="Battle correspondence">
            <button
              type="button"
              className="ruby-chat-title"
              data-letter={Boolean(invitation || termDocuments.length || ownCourtLabel !== "Diplomacy") || undefined}
              aria-expanded={termDocuments.length ? Boolean(openTermSheet) : chatOpen}
              onClick={() => {
                if (termDocuments[0]) return setOpenTermSheet(termDocuments[0].id);
                if (chatOpen) setChatOpen(false);
                else if(invitation){setShowHistory(false);setLetterView("convoy");setChatOpen(true)}
                else reviewNotice();
              }}
            >
              {termDocuments.length ? `Read ${profile.shortName}’s terms` : ownCourtLabel}
              <span aria-hidden="true">{termDocuments.length || !chatOpen ? "✉" : "−"}</span>
            </button>
            {chatOpen && !termDocuments.length && (
              <div className="ruby-letter-body">
                {invitation && letterView==="convoy" ? convoyChoices : <>
                  {liveNotice && (letterView==="menu" || (letterView==="protection" && liveNotice.kind==="protection")) && <CourtMoment notice={liveNotice} profile={profile} portrait={portrait ?? (profile.archetype==="scout"?queenPortraits.OBSERVING:undefined)}
                    record={pendingVow(letters) ?? letters.findLast(l=>l.outcome) ?? letters.at(-1)} draft={response?.draft??""} waiting={chatBlocked || awaitingDecision}
                    edit={draft=>setDispatch({id:liveNotice.id,draft})} send={()=>dispatchRef.current(liveNotice,response?.draft.trim()??"")}
                    answer={response?.answer} issue={response?.issue??""}/>}
                {letterView === "menu" || letterView === "convoy" ? <>
                  {invitation && <button type="button" onClick={()=>setLetterView("convoy")}>Review {invitation.donor}’s offer</button>}
                  <h3>{profile.displayName}’s court</h3>
                  {reputation && !letters.length && <p className="royal-status">{reputation.source} sent word that you {reputation.kept?"kept":"broke"} your oath.</p>}
                  {letters.length>0 && <p className="royal-status">{pendingVow(letters) ? "Next march sworn · "+pendingVow(letters)?.vow :
                    letters.findLast(l=>l.outcome)?.outcome ?? letters.at(-1)?.effect}</p>}
                  {moment && promptQuestion && <div className="ruby-letter-actions">
                    {!liveNotice && <p>{moment.line}</p>}
                    <button type="button" onClick={() => {
                      setLetterView("letter");
                      sendFieldMessage(promptQuestion);
                    }}>{promptQuestion}</button>
                  </div>}
                  {reaction?.location && <div className="ruby-letter-actions">
                    <p>{reaction.text}</p>
                    <button type="button" onClick={reaction.location.show}>Locate {reaction.location.name}</button>
                  </div>}
                  {canPropose ? <div className="ruby-letter-actions">
                    <button type="button" onClick={() => {
                      setTruceLength(1);
                      setLetterView("truce");
                    }}>Propose a truce</button>
                    {canBuyProtection && <button type="button" onClick={() => setLetterView("protection")}>Offer troops for protection</button>}
                    {negotiables.guard && <button type="button" onClick={() => setLetterView("guard")}>Raise a guard at {negotiables.guard.label}</button>}
                    {feintSites.length > 0 && <button type="button" onClick={() => setLetterView("feint")}>Send a decoy message</button>}
                  </div> : <p>{truceActive ? "The truce is active. Neither side can attack."
                    : finalOrder ? "There’s one turn left. Use it to move, attack or hold your ground."
                    : proposalSpent ? "You’ve sent a proposal this turn." : `You can send terms after ${profile.shortName} moves.`}</p>}
                  <div className="ruby-letter-actions ruby-letter-secondary">
                    {commandHarness && !chatBlocked && <button type="button" onClick={() => setLetterView("letter")}>Field chat</button>}
                    {!practice && <button type="button" disabled={chatBlocked || awaitingDecision || letters.length>=SEALS}
                      onClick={()=>{setSealIssue("");setLetterView("royal");}}>Write a letter · {SEALS-letters.length} left</button>}
                    <button type="button" onClick={() => {
                      setShowHistory(true);
                      setLetterView("log");
                    }}>Battle log</button>
                  </div>
                </> : <>
                  <button className="ruby-letter-back" type="button" onClick={() => {
                    setShowHistory(false);
                    setLetterView("menu");
                  }}>‹ Diplomacy</button>
                  {letterView === "royal" && <>
                    <RoyalScroll letters={letters} name={profile.displayName} draft={royalDraft} edit={setRoyalDraft}
                      vow={truceActive && vow==="attack"?"personal":vow} choose={v=>{setVow(v);setWarningSite("");}} truce={truceActive}
                      targets={warningTargets} target={warningTarget} chooseTarget={setWarningSite}
                      blocked={chatBlocked || awaitingDecision} waiting={queenEvaluating}
                      send={()=>sealRef.current(royalDraft.trim(),truceActive && vow==="attack"?"personal":vow,warningTarget)}/>
                    {sealIssue && <p role="alert">{sealIssue}</p>}
                  </>}
                  {letterView === "truce" && <form onSubmit={(event) => {
                    event.preventDefault();
                    if (!canPropose) return;
                    setLetterView("log");
                    const length = Math.min(truceLength, Math.floor(turnsLeft / 2));
                    sendFieldMessage(`Can we have a truce for ${length} ${length === 1 ? "round" : "rounds"}?`);
                  }}>
                    <h3>Propose a truce</h3>
                    <label>Length
                      <select value={truceLength} onChange={event => setTruceLength(Number(event.target.value))}>
                        <option value={1}>1 round</option>
                        {turnsLeft >= 4 && <option value={2}>2 rounds</option>}
                        {turnsLeft >= 6 && <option value={3}>3 rounds</option>}
                      </select>
                    </label>
                    <p>If {profile.shortName} agrees, both armies can move. Neither can attack. Each side gets one turn per round.</p>
                    <button type="submit" disabled={!canPropose}>Send terms</button>
                  </form>}
                  {letterView === "protection" && <form onSubmit={(event) => {
                    event.preventDefault();
                    if (!canPropose || !canBuyProtection) return;
                    setLetterView("log");
                    sendFieldMessage(protectionLetter);
                  }}>
                    <h3>Protect {negotiables.protectPhrase ?? "a site"}</h3>
                    {canBuyProtection && rubyMind.sealedWord!==0 && <p>{rubyMind.sealedWord===1 ? "Your kept pledge saves one pikeman." : "Your broken pledge costs one extra pikeman."}</p>}
                    {canBuyProtection ? <p>Offer {negotiables.spare} {negotiables.spare === 1 ? "pikeman" : "pikemen"} from {negotiables.payPhrase === "my castle" ? "your castle" : negotiables.payPhrase}. If {profile.shortName} agrees, {negotiables.protectPhrase} is safe from their attacks for {negotiables.duration === 1 ? "one turn" : `${negotiables.duration} turns`}. You’ll review the terms before paying.</p>
                      : <p>There’s no protection deal available for your current positions.</p>}
                    {threatened && negotiables.reliefFrom && <p>You can also move defenders from {negotiables.reliefFrom} to {threatened}.</p>}
                    {negotiables.guard && <button type="button" onClick={() => setLetterView("guard")}>Raise a guard at {negotiables.guard.label}</button>}
                    <button type="submit" disabled={!canPropose || !canBuyProtection}>Send terms</button>
                  </form>}
                  {letterView === "guard" && <form onSubmit={(event) => {
                    event.preventDefault();
                    if (!canPropose || !negotiables.guard) return;
                    setChatOpen(false);
                    sendFieldMessage(`Raise 2 stone guardians from my castle to defend site ${negotiables.guard.id}.`);
                  }}>
                    <h3>Raise a guard{negotiables.guard ? ` at ${negotiables.guard.label}` : ""}</h3>
                    {negotiables.guard ? <p>Spend three pikemen from your castle to add two temporary defenders here. Raising the guard uses your move.</p>
                      : <p>Your positions have changed. There is no guard to raise here.</p>}
                    <button type="submit" disabled={!canPropose || !negotiables.guard}>Raise guard</button>
                  </form>}
                  {letterView === "feint" && <form onSubmit={(event) => {
                    event.preventDefault();
                    if (!canPropose || !feintSite) return;
                    setLetterView("log");
                    sendFieldMessage(`Spread a rumor that I will attack ${feintSite} within 2 rounds.`);
                  }}>
                    <h3>Send a decoy message</h3>
                    <label>Threaten to attack
                      <select value={feintSite ?? ""} onChange={event => setLetterSite(event.target.value)}>
                        {feintSites.map(site => <option key={site}>{site}</option>)}
                      </select>
                    </label>
                    <p>You’ll say you plan to attack within two rounds. {profile.shortName} may move defenders there. Repeated bluffs make later warnings harder to believe.</p>
                    <button type="submit" disabled={!canPropose || !feintSite}>Send message</button>
                  </form>}
                  {(letterView === "letter" || letterView === "log") && <>
                    <h3>{letterView === "log" ? "Battle log" : "Council report"}</h3>
                    {letterView==="log" && ranks && <FieldReport view={ranks} locate={id=>{setChatOpen(false);ordersRef.current?.locate(id)}}/>}
                    {letterView==="log" && letters.map((letter,i)=><SealRecord key={i} letter={letter} name={profile.displayName}/>)}
                    <div ref={chatLogRef} className="ruby-chat-log" aria-live="polite">{chatRows}</div>
                    {import.meta.env.DEV && commandHarness && letterView === "letter" && <form className="ruby-letter-compose" onSubmit={(event) => {
                      event.preventDefault();
                      if (!chatDraft.trim() || chatBlocked) return;
                      if (chatDraft.trim().startsWith("__") || chatDraft.length > 300) return;
                      setChatDraft("");
                      sendFieldMessage(chatDraft.trim());
                    }}>
                      <label>What do you want to ask or offer?
                        <input aria-label={`Message ${profile.displayName}…`} value={chatDraft} onChange={event => setChatDraft(event.target.value)} placeholder="Ask about a move or suggest a deal" />
                        {chatDraft.length > 300 && <span role="alert">Shorten by {chatDraft.length - 300} characters. Your letter hasn’t been sent.</span>}
                        {chatDraft.trim().startsWith("__") && <span role="alert">Use the review buttons for game commands.</span>}
                      </label>
                      <button type="submit" disabled={chatBlocked || !chatDraft.trim() || chatDraft.length > 300 || chatDraft.trim().startsWith("__")}>Send message</button>
                    </form>}
                  </>}
                </>}
                </>}
              </div>
            )}
          </aside>
        ) : (
        <aside
          className={`ruby-chat${chatOpen ? "" : " closed"}`}
          hidden={guided && guideStep === PRACTICE_CHAT_STEP && !chatOpen}
          style={
            chatOpen
              ? ({
                  width: chatSize.w,
                  maxWidth: "min(92vw, var(--ruby-chat-max-width, 560px))",
                  ["--ruby-chat-log-h"]: `${chatSize.logH}px`,
                } as CSSProperties)
              : undefined
          }
        >
          <button
            className="ruby-chat-title" data-letter={borderOpen && !chatVisible || undefined}
            aria-expanded={chatVisible}
            onClick={() => {
              if (guided) return;
              setChatOpen(!chatOpen);
            }}
          >
            {borderOpen ? `${chatVisible ? "" : "Read "}${profile.shortName}’s offer` : "Diplomacy"} <span>{chatVisible ? "−" : "+"}</span>
          </button>
          {chatVisible && (guided && guideStep === PRACTICE_LETTER_STEP ? <PracticeLetter /> : guided && guideStep === PRACTICE_CHAT_STEP ? (
            <div className="ruby-letter-body" aria-label="Practice protection deal">
              {lessonHint ? <p>Ruby will spare {lessonHint} for her next three turns if you pay three pikemen. Review her offer with Rowan.</p>
                : chatDraft ? <form onSubmit={event => {
                  event.preventDefault();
                  sendFieldMessage(chatDraft);
                  setChatDraft("");
                }}>
                  <p>Offer three pikemen from your castle to protect {negotiables.protectPhrase} for Ruby’s next three turns.</p>
                  <button type="submit">Send terms</button>
                </form> : <button type="button" disabled={!canBuyProtection} onClick={() => setChatDraft(protectionLetter)}>Offer troops for protection</button>}
            </div>
          ) : (
            <>
              <div ref={chatLogRef} className="ruby-chat-log" data-offer={borderOpen || undefined}>
                {chatRows}
              {termDocuments.map((document) => (
                <div className="ruby-terms-doc" key={document.id}>
                  <i className="ruby-terms-doc-page" aria-hidden="true" />
                  <b>{document.title}</b>
                  <button type="button" onClick={() => setOpenTermSheet(document.id)}>
                    VIEW TERMS
                  </button>
                </div>
              ))}
              </div>
              {convoyChoices}
              {threatened && !moreChat && !chatDraft && !showHistory && (
                <div className="ruby-chat-preview">{negotiables.reliefFrom
                  ? `Tap ${negotiables.reliefFrom}, then ${threatened} to send defenders.${negotiables.spare ? " Or offer " + negotiables.spare + (negotiables.spare===1?" pikeman":" pikemen")+" for protection." : ""}`
                  : `To protect ${threatened} next turn, offer ${profile.shortName} ${negotiables.spare} ${negotiables.spare===1?"pikeman":"pikemen"} from ${negotiables.payPhrase === "my castle" ? "your castle" : negotiables.payPhrase}.`}</div>
              )}
              {filmLivePreset && <>
              <div className="ruby-chat-verbs" data-offer={borderOpen || undefined} data-more={moreChat && !borderOpen || undefined} aria-label="Conversation starters">
                {(borderOpen ? [
                  { label: "What do I give up?", draft: "What do I give up?" },
                  { label: "What if I break it?", draft: "What if I break it?" },
                ] : moreChat ? [
                  { label: "WHY?", draft: "Why did you do that?" },
                  ...(finalOrder ? [] : [{ label: "DEAL", draft: "Can we trade protection?" }]),
                  { label: "RULES", draft: "How do I win?" },
                  { label: showHistory ? "TALK" : "HISTORY", draft: "" },
                ] : [
                  { label: "MY MOVES?", draft: "How am I playing?" },
                  finalOrder ? { label: "ATTACK?", draft: "Where can I attack?" } : { label: "TRUCE", draft: "Can we have a truce for 2 rounds?" },
                  termDocuments.length
                    ? { label: "COST?", draft: "What does this deal cost?" }
                    : !finalOrder && negotiables.spare && negotiables.payPhrase && negotiables.protectPhrase
                      ? { label: "PROTECT", draft: `I offer ${negotiables.spare} ${negotiables.spare === 1 ? "troop" : "troops"} from ${negotiables.payPhrase} if you spare ${negotiables.protectPhrase} for ${negotiables.duration} ${negotiables.duration === 1 ? "turn" : "turns"}.` }
                      : { label: "RULES", draft: "How do I win?" },
                ]).map(verb => (
                  <button key={verb.label} type="button" className={`ruby-chat-verb verb-${verb.label.toLowerCase().replace(/[^a-z]+/g, "-")}`}
                    disabled={!guided && chatBlocked && !!verb.draft && verb.label !== "PROTECT" && verb.label !== "TRUCE"}
                    title={verb.draft || (showHistory ? "Hide routine orders" : "Show orders and reinforcements")}
                    onClick={() => {
                      if (!verb.draft) return setShowHistory(!showHistory);
                      setShowHistory(false);
                      if (!guided && verb.label !== "PROTECT" && verb.label !== "TRUCE") {
                        if (!chatBlocked) sendFieldMessage(verb.draft);
                        return;
                      }
                      suggestedDeal.current = verb.draft;
                      setChatDraft(verb.draft);
                      chatStackRef.current?.querySelector("input")?.focus();
                    }}>
                    {verb.label}
                  </button>
                ))}
                {!borderOpen && <button type="button" className="ruby-chat-verb" onClick={() => setMoreChat(!moreChat)}>
                  {moreChat ? "BACK" : "MORE"}
                </button>}
              </div>
              {chatDraft.length > 30 && <div className="ruby-chat-preview">{chatDraft}</div>}
              <form
                className="ruby-chat-compose"
                onSubmit={(event) => {
                  event.preventDefault();
                  const message = chatDraft.trim();
                  if (!message || chatBlocked) return;
                  sendFieldMessage(message);
                  setChatDraft("");
                }}
              >
                <input
                  readOnly
                  aria-label={`Message ${profile.displayName}…`}
                  placeholder={`Message ${profile.displayName}…`}
                  value={chatDraft}
                  onChange={(event) => setChatDraft(event.target.value)}
                />
                <button aria-label="Send message" disabled={chatBlocked}>➤</button>
              </form>
              </>}
            </>
          ))}
        </aside>)}
      </div>
      {/* Dual Potion Station: Queen's Potions above Player's Potions */}
      {(potionResult || rivalRefill || queenPotions.length > 0 || boughtPotionsList.filter((name) => POTION_METADATA_MAP[name] || name.includes("POTION") || name.includes("ELIXIR") || name.includes("TONIC")).length > 0) && (
        <aside
          className="ruby-potion-station"
          aria-label="Potion Station"
          style={{
            position: "absolute",
            left: "22px",
            bottom: "22px",
            zIndex: 15,
            display: "flex",
            flexDirection: "column",
            gap: "8px",
            pointerEvents: "auto",
          }}
        >
          {armedPotion && !draggingPotion && <div className="ruby-potion-result" role="status">
            {potionResult?.line ?? "Tap a highlighted site. Tap the potion again to cancel."}
          </div>}
          {!armedPotion && potionResult && <div className="ruby-potion-result" role="status">{potionResult.line}</div>}
          {!guided && !rivalRefill && !potionResult && !armedPotion && activeTurn === "player" && report?.openingShrine && (
            <button type="button" className="ruby-opening-shrine" onClick={report.openingShrine.locate}>
              <span>{report.openingShrine.label}</span> <strong>Show Shrine</strong><small> for refills</small>
            </button>
          )}
          {rivalRefill && (
            <button type="button" className="ruby-shrine-refill" onClick={rivalRefill.locate}>
              The Shrine restores {profile.shortName}’s {rivalRefill.potion} {rivalRefill.ready ? "next turn" : "in 2 enemy turns"}.
              <div>{rivalRefill.canTake
                ? <><strong>Preview an attack on {rivalRefill.site}</strong></>
                : rivalRefill.ready
                  ? <><strong>Show {rivalRefill.site}</strong></>
                  : <><strong>Check route to {rivalRefill.site}</strong></>}</div>
            </button>
          )}
          {/* Queen's Potions (Red outline, right above player's potions) */}
          {queenPotions.length > 0 && (
            <div
              className="ruby-queen-potion-group"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "3px",
              }}
            >
              <div
                style={{
                  fontSize: "12px",
                  fontWeight: 800,
                  color: "#fecaca",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  textShadow: "0 1px 3px rgba(0,0,0,0.8)",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>{profile.shortName}’s potions · {queenPotions.length} left</span>
              </div>
              <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                {queenPotions.map((name, index) => {
                  const info = POTION_METADATA_MAP[name] ?? {
                    icon: "",
                    name: name,
                    detail: "Active",
                  };
                  const icon = potionIconKind(name);
                  const enemyDetail = icon === "potion-fire" ? `${profile.shortName} can remove up to 2 defenders from one of your sites.`
                    : icon === "potion-freeze" ? `${profile.shortName} can stop one of your sites from moving troops or firing for one turn.`
                    : icon === "potion-rapid" ? `${profile.shortName} can reload all archers now and speed up future reloads.`
                    : `${profile.shortName} can add up to 2 pikemen to a friendly site.`;
                  const badgeId = `queen-${index}`;
                  return (
                    <div
                      key={`queen-${name}-${index}`}
                      className="ruby-queen-potion-badge"
                      tabIndex={0}
                      aria-label={profile.shortName + " · " + info.name + ". " + enemyDetail}
                      onFocus={() => setHoveredPotionId(badgeId)}
                      onBlur={() => setHoveredPotionId(null)}
                      onMouseEnter={() => setHoveredPotionId(badgeId)}
                      onMouseLeave={() => setHoveredPotionId((id) => (id === badgeId ? null : id))}
                      style={{
                        position: "relative",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "5px 11px",
                        background: "rgba(35, 12, 18, 0.94)",
                        border: "2px solid #ef4444",
                        borderRadius: "10px",
                        boxShadow:
                          "0 4px 14px rgba(0,0,0,0.6), 0 0 10px rgba(239,68,68,0.35)",
                        color: "#fff",
                        fontFamily: "system-ui, -apple-system, sans-serif",
                        userSelect: "none",
                        cursor: "help",
                        transition: "all 0.15s ease",
                      }}

                    >
                      <Icon3D kind={potionIconKind(name)} size={30} />
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          letterSpacing: "0.02em",
                          color: "#fca5a5",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {info.name}
                      </span>
                      {/* Hover Tooltip */}
                      {hoveredPotionId === badgeId && !draggingPotion && (
                        <div
                          style={{
                            position: "absolute",
                            bottom: "calc(100% + 7px)",
                            left: 0,
                            width: "min(205px, 56vw)",
                            background: "rgba(32, 10, 16, 0.96)",
                            border: "1.5px solid #ef4444",
                            boxShadow: "0 8px 24px rgba(0,0,0,0.85), 0 0 12px rgba(239,68,68,0.45)",
                            borderRadius: "8px",
                            padding: "6px 11px",
                            whiteSpace: "normal",
                            pointerEvents: "none",
                            zIndex: 60,
                            textAlign: "center",
                          }}
                        >
                          <div style={{ fontSize: "11px", fontWeight: 800, color: "#fca5a5" }}>
                            {info.name}
                          </div>
                          <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.9)", marginTop: "2px" }}>
                            {enemyDetail}
                          </div>
                          <div style={{ fontSize: "9px", color: "#f87171", marginTop: "2px", opacity: 0.85 }}>
                            {!boughtPotionsList.length && !spentPotionsRef.current.length
                              ? "Buy your own in Upgrades before battle."
                              : "Only your opponent can use this potion."}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Player's Potions (Blue outline, draggable, compact) */}
          {boughtPotionsList.filter((name) => POTION_METADATA_MAP[name] || name.includes("POTION") || name.includes("ELIXIR") || name.includes("TONIC")).length > 0 && (
            <div
              className="ruby-player-potion-group"
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "3px",
              }}
            >
              <div
                style={{
                  fontSize: "10px",
                  fontWeight: 800,
                  color: "#60a5fa",
                  textTransform: "uppercase",
                  letterSpacing: "0.06em",
                  textShadow: "0 1px 3px rgba(0,0,0,0.8)",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span>Your Potions</span>
                <span style={{ fontSize: "9px", opacity: 0.85, color: "#93c5fd" }}>
                  Drag · Keep your turn
                </span>
              </div>
              <div style={{ display: "flex", gap: "6px", alignItems: "center" }}>
                {potionSlots
                  .filter((name) => POTION_METADATA_MAP[name] || name.includes("POTION") || name.includes("ELIXIR") || name.includes("TONIC"))
                  .map((name, index, slots) => {
                    const spent = slots.slice(0, index + 1).filter(item => item === name).length >
                      boughtPotionsList.filter(item => item === name).length;
                    const info = POTION_METADATA_MAP[name] ?? {
                      icon: "",
                      name: name,
                      detail: "Active",
                    };
                    const badgeId = `player-${index}`;
                    const isBeingDragged = draggingPotion?.index === index;
                    return (
                      <div
                        key={`player-${name}-${index}`}
                        className="ruby-player-potion-badge"
                        aria-hidden={spent}
                        tabIndex={0}
                        onFocus={() => setHoveredPotionId(badgeId)}
                        onBlur={() => setHoveredPotionId(null)}
                        aria-label={info.name + " · " + info.detail + " · Tap or drag to use. Keep your turn."}
                        onMouseEnter={() => setHoveredPotionId(badgeId)}
                        onMouseLeave={() => setHoveredPotionId((id) => (id === badgeId ? null : id))}
                        onPointerDown={(e) => {
                          e.preventDefault();
                          e.currentTarget.focus({preventScroll:true});
                          setHoveredPotionId(null);
                          setPotionResult(null);
                          setDraggingPotion({
                            name,
                            index,
                            x: e.clientX,
                            y: e.clientY,
                          });
                        }}
                        style={{
                          outline: armedPotion?.index === index ? "2px solid #ffdc83" : undefined,
                          visibility: spent ? "hidden" : undefined,
                          position: "relative",
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "5px 11px",
                          background: isBeingDragged
                            ? "rgba(10, 22, 40, 0.4)"
                            : "rgba(10, 22, 40, 0.94)",
                          border: isBeingDragged
                            ? "2px dashed rgba(59, 130, 246, 0.4)"
                            : "2px solid #3b82f6",
                          borderRadius: "10px",
                          boxShadow: isBeingDragged
                            ? "none"
                            : "0 4px 14px rgba(0,0,0,0.6), 0 0 10px rgba(59,130,246,0.35)",
                          color: "#fff",
                          fontFamily: "system-ui, -apple-system, sans-serif",
                          userSelect: "none",
                          cursor: isBeingDragged ? "grabbing" : "grab",
                          opacity: isBeingDragged ? 0.25 : 1,
                          filter: isBeingDragged ? "grayscale(1) brightness(0.6)" : "none",
                          transform: isBeingDragged ? "scale(0.95)" : "scale(1)",
                          transition: "opacity 0.15s ease, transform 0.15s ease, filter 0.15s ease",
                        }}

                      >
                        <Icon3D kind={potionIconKind(name)} size={30} />
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 700,
                            letterSpacing: "0.02em",
                            color: "#bfdbfe",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {info.name}
                        </span>
                        {/* Hover Tooltip */}
                        {hoveredPotionId === badgeId && !draggingPotion && (
                          <div
                            style={{
                              position: "absolute",
                              bottom: "calc(100% + 7px)",
                              left: 0,
                              width: "min(205px, 56vw)",
                              background: "rgba(8, 20, 36, 0.96)",
                              border: "1.5px solid #3b82f6",
                              boxShadow: "0 8px 24px rgba(0,0,0,0.85), 0 0 12px rgba(59,130,246,0.45)",
                              borderRadius: "8px",
                              padding: "6px 11px",
                              whiteSpace: "normal",
                              pointerEvents: "none",
                              zIndex: 60,
                              textAlign: "center",
                            }}
                          >
                            <div style={{ fontSize: "11px", fontWeight: 800, color: "#93c5fd" }}>
                              {info.name}
                            </div>
                            <div style={{ fontSize: "10px", color: "rgba(255,255,255,0.9)", marginTop: "2px" }}>
                              {info.detail}
                            </div>
                            <div style={{ fontSize: "9px", color: "#60a5fa", marginTop: "2px", opacity: 0.85 }}>
                              {potionIconKind(name) === "potion-fire" ? "Use before attacking. Pikemen still need to capture."
                                : potionIconKind(name) === "potion-heal" ? "Reinforce a weak site before an attack."
                                : potionIconKind(name) === "potion-freeze" ? "Freeze a site before its archers can shoot."
                                : "Use when your archers are reloading."}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </aside>
      )}

      {/* Floating Drag Avatar - Stylized Potion Bottle matching the dragged potion */}
      {draggingPotion && (
        <div
          style={{
            position: "fixed",
            left: `clamp(min(45vw, 158px), ${draggingPotion.x}px, calc(100vw - min(45vw, 158px)))`,
            top: `clamp(76px, ${draggingPotion.y}px, calc(100vh - 66px))`,
            transform: "translate(-50%, -60%)",
            zIndex: 9999,
            pointerEvents: "none",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
          }}
        >
          {(() => {
            const icon = potionIconKind(draggingPotion.name);
            let mainColor = "#10b981";
            let glowColor = "rgba(16, 185, 129, 0.7)";
            if (icon === "potion-fire") {
              mainColor = "#ef4444";
              glowColor = "rgba(239, 68, 68, 0.7)";
            } else if (icon === "potion-rapid") {
              mainColor = "#facc15";
              glowColor = "rgba(250, 204, 21, 0.7)";
            } else if (icon === "potion-freeze") {
              mainColor = "#38bdf8";
              glowColor = "rgba(56, 189, 248, 0.7)";
            }
            const size = 64;
            return (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  pointerEvents: "none",
                  filter: `drop-shadow(0 0 16px ${glowColor}) drop-shadow(0 10px 14px rgba(0,0,0,0.8))`,
                }}
              >
                <Icon3D kind={potionIconKind(draggingPotion.name)} size={size * 1.4} />
                <div
                  style={{
                    marginTop: "6px",
                    padding: "3px 10px",
                    background: "rgba(10, 18, 30, 0.95)",
                    border: `1.5px solid ${mainColor}`,
                    borderRadius: "8px",
                    boxShadow: `0 4px 14px rgba(0,0,0,0.8), 0 0 10px ${glowColor}`,
                    color: "#fff",
                    fontSize: "11px",
                    fontWeight: 800,
                    letterSpacing: "0.04em",
                    whiteSpace: "normal", width: "min(85vw, 280px)", textAlign: "center",
                  }}
                >
                  {draggingPotion.hint ?? POTION_METADATA_MAP[draggingPotion.name]?.detail ?? draggingPotion.name}
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </section>
  );
};
