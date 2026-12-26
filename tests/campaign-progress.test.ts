import { afterEach, describe, expect, it } from "vitest";
import {
  __forceSeasonRollForTests,
  applyCampaignMatch,
  courtReputation,
  composeCampaignDelta,
  deriveDoctrineDrift,
  hallEntryLabel,
  isSovereignUnlocked,
  loadCampaignProgress,
  readDoctrineDrift,
  readStanding,
  resetCampaignProgress,
  seasonLabel,
  seasonPhaseAt,
  seasonStars,
  seasonStarsGlyph,
  standingBand,
  standingTone,
  standingToneLabel,
  SEASON_MS,
} from "../src/campaignProgress";

afterEach(() => {
  resetCampaignProgress();
});

describe("standingTone", () => {
  it("maps stored standing into map tones", () => {
    expect(standingTone(undefined)).toBe("unknown");
    expect(standingTone(0)).toBe("unsettled");
    expect(standingTone(0.2)).toBe("wary");
    expect(standingTone(0.5)).toBe("respect");
    expect(standingTone(-0.2)).toBe("cold");
    expect(standingTone(-0.5)).toBe("hostile");
    expect(standingToneLabel("hostile")).toBe("OPEN HOSTILITY");
  });
});

describe("composeCampaignDelta", () => {
  it("prefers a newly unlocked front", () => {
    const delta = composeCampaignDelta({
      opponent: "Empress Ruby",
      outcome: "total_conquest",
      unlockedFront: "Queen Marigold",
      standingBefore: 0,
      standingAfter: 0.28,
    });
    expect(delta.kind).toBe("unlock");
    expect(delta.label).toBe("NEXT ON THE MAP");
    expect(delta.headline).toMatch(/Marigold/i);
    expect(delta.standing).toBe("Your standing with Ruby improved.");
  });

  it("explains the consequence of surrender", () => {
    const delta = composeCampaignDelta({
      opponent: "Empress Ruby",
      outcome: "yielded",
      standingBefore: 0,
      standingAfter: -0.38,
    });
    expect(delta.kind).toBe("standing");
    expect(delta.headline).toMatch(/surrender counts as a loss/i);
    expect(delta.standing).toBe("Your standing with Ruby fell.");
  });
});

describe("applyCampaignMatch", () => {
  it("records a draw without lowering standing or dropping it from the ledger", () => {
    applyCampaignMatch("Empress Ruby", "territory_victory");
    const before = readStanding("Empress Ruby");
    const {delta} = applyCampaignMatch("Empress Ruby", "stalemate");
    expect(readStanding("Empress Ruby")).toBe(before);
    expect(loadCampaignProgress().seasonProgress.matches).toBe(2);
    expect(delta.headline).toContain("drew against Ruby");
    expect(delta.standing).toBe("Your standing with Ruby held steady.");
  });
  it("does not claim standing increased when it was already at its ceiling", () => {
    const delta = composeCampaignDelta({opponent:"Empress Ruby",outcome:"territory_victory",standingBefore:1,standingAfter:1});
    expect(delta.headline).toContain("beat Ruby");
  });
  it("unlocks the next front after the first Ruby match", () => {
    expect(isSovereignUnlocked("Queen Marigold")).toBe(false);
    const { delta } = applyCampaignMatch("Empress Ruby", "total_conquest");
    expect(delta.kind).toBe("unlock");
    expect(isSovereignUnlocked("Queen Marigold")).toBe(true);
    expect(readStanding("Empress Ruby")).toBeGreaterThan(0);
    expect(standingTone(readStanding("Empress Ruby"))).toBe("wary");
  });

  it("keeps surrender in the record without unlocking the next rival", () => {
    const { delta } = applyCampaignMatch("Empress Ruby", "yielded");
    expect(delta.kind).not.toBe("unlock");
    expect(loadCampaignProgress().seasonProgress.matches).toBe(1);
    expect(isSovereignUnlocked("Queen Marigold")).toBe(false);
    expect(applyCampaignMatch("Empress Ruby", "territory_defeat").firstFinish).toBe(true);
    expect(applyCampaignMatch("Empress Ruby", "total_conquest").firstFinish).toBe(false);
    expect(isSovereignUnlocked("Queen Marigold")).toBe(true);
  });

  it("ticks standing on a rematch without re-unlocking", () => {
    applyCampaignMatch("Empress Ruby", "total_conquest");
    const { delta } = applyCampaignMatch("Empress Ruby", "yielded");
    expect(delta.kind).not.toBe("unlock");
    expect(standingBand(readStanding("Empress Ruby"))).toMatch(
      /cold|unsettled|hostility/,
    );
    expect(loadCampaignProgress().faced).toEqual(["Empress Ruby"]);
  });

  it("derives standing from the match ledger, not a trusted stored band", () => {
    applyCampaignMatch("Empress Ruby", "total_conquest");
    applyCampaignMatch("Empress Ruby", "total_conquest");
    // 0.28 + 0.28 = 0.56 → respect
    expect(readStanding("Empress Ruby")).toBeCloseTo(0.56);
    expect(standingTone(readStanding("Empress Ruby"))).toBe("respect");
  });

  it("tracks season match count and doctrine drift", () => {
    applyCampaignMatch("Empress Ruby", "yielded");
    const progress = loadCampaignProgress();
    expect(progress.seasonProgress.matches).toBe(1);
    expect(progress.seasonProgress.stars).toBe(1);
    expect(progress.seasonProgress.phase).toBe("early");
    expect(seasonLabel(progress)).toMatch(/^EARLY SEASON · 1 MATCH · \d+D LEFT$/);
    expect(seasonStarsGlyph(progress.seasonProgress.stars)).toBe("★☆☆☆☆");
    expect(readDoctrineDrift("Empress Ruby", progress)).toMatch(
      /weighed twice|steel first|inevitable/i,
    );
    expect(deriveDoctrineDrift("Empress Ruby", -0.5)).toMatch(/steel first/i);
  });

  it("ages doctrine by season phase", () => {
    expect(deriveDoctrineDrift("Empress Ruby", 0, "early")).not.toMatch(
      /Mid-season|Late season/,
    );
    expect(deriveDoctrineDrift("Empress Ruby", 0, "mid")).toMatch(
      /Mid-season hardens/,
    );
    expect(deriveDoctrineDrift("Empress Ruby", 0, "late")).toMatch(
      /Late season/,
    );
  });

  it("climbs the light season star track on matches", () => {
    expect(seasonStars(0)).toBe(0);
    expect(seasonStars(1)).toBe(1);
    expect(seasonStars(2)).toBe(2);
    expect(seasonStars(4)).toBe(3);
    expect(seasonStars(7)).toBe(4);
    expect(seasonStars(12)).toBe(5);
  });

  it("splits the season window into early / mid / late", () => {
    const start = 1_000_000;
    expect(seasonPhaseAt(start, start)).toBe("early");
    expect(seasonPhaseAt(start, start + SEASON_MS / 2)).toBe("mid");
    expect(seasonPhaseAt(start, start + SEASON_MS * 0.9)).toBe("late");
  });

  it("rolls the season into the hall after the window ends", () => {
    applyCampaignMatch("Empress Ruby", "terms_sealed");
    const before = loadCampaignProgress();
    const after = __forceSeasonRollForTests();
    expect(after.seasonId).not.toBe(before.seasonId);
    expect(after.seasonProgress.matches).toBe(0);
    expect(after.seasonProgress.stars).toBe(0);
    expect(after.hall.length).toBe(before.hall.length + 1);
    const entry = after.hall.at(-1)!;
    expect(entry.matches).toBe(1);
    expect(entry.stars).toBe(1);
    expect(hallEntryLabel(entry)).toMatch(/1 match · ★☆☆☆☆/);
    // Standing survives the roll — ledger is permanent.
    expect(readStanding("Empress Ruby", after)).toBeCloseTo(0.12);
  });
});

it("shares the latest resolved oath across courts within one season",()=>{
  applyCampaignMatch("Empress Ruby","territory_victory",undefined,"broken");
  expect(courtReputation("Empress Ruby")).toBeUndefined();
  expect(courtReputation("Queen Marigold")).toEqual({source:"Empress Ruby",kept:false});
  applyCampaignMatch("Queen Marigold","stalemate",undefined,"kept");
  expect(courtReputation("Lord Cinder")).toEqual({source:"Queen Marigold",kept:true});
  __forceSeasonRollForTests();
  expect(courtReputation("Duke Bramble")).toBeUndefined();
});
