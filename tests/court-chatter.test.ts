import { afterEach, describe, expect, it } from "vitest";
import {
  applyCampaignMatch,
  loadCampaignProgress,
  resetCampaignProgress,
  SEASON_MS,
} from "../src/campaignProgress";
import {
  COURT_ADVISORS,
  resolveCourtChatter,
} from "../src/courtChatter";
import { emptyRivalry } from "../server/ruby-rivalry";

afterEach(() => {
  resetCampaignProgress();
});

describe("resolveCourtChatter", () => {
  it("welcomes a fresh campaign toward Ruby", () => {
    const chatter = resolveCourtChatter({
      progress: loadCampaignProgress(),
      rivalryFor: () => undefined,
    });
    expect(chatter.kind).toBe("welcome");
    expect(chatter.advisor.name).toBe("Warden Crumb");
    expect(chatter.line).toMatch(/Crimson Court|Ruby/i);
  });

  it("names the unlock gate when a locked keep is focused", () => {
    const chatter = resolveCourtChatter({
      progress: loadCampaignProgress(),
      focus: "Queen Marigold",
      rivalryFor: () => undefined,
    });
    expect(chatter.kind).toBe("unlock");
    expect(chatter.advisor).toEqual(COURT_ADVISORS["Queen Marigold"]);
    expect(chatter.line).toMatch(/Empress Ruby/i);
  });

  it("warns on a living feud without calling a model", () => {
    applyCampaignMatch("Empress Ruby", "terms_sealed");
    const betrayed = {
      ...emptyRivalry(),
      playerBrokeDeals: 1,
      grievance: 0.4,
    };
    const chatter = resolveCourtChatter({
      progress: loadCampaignProgress(),
      focus: "Empress Ruby",
      rivalryFor: (id) => (id === "Empress Ruby" ? betrayed : undefined),
    });
    expect(chatter.kind).toBe("feud");
    expect(chatter.line).toMatch(/Feud|steel/i);
  });

  it("reads standing after a match", () => {
    applyCampaignMatch("Empress Ruby", "total_conquest");
    applyCampaignMatch("Empress Ruby", "total_conquest");
    const chatter = resolveCourtChatter({
      progress: loadCampaignProgress(),
      focus: "Empress Ruby",
      rivalryFor: () => undefined,
    });
    expect(chatter.kind).toBe("standing");
    expect(chatter.line).toMatch(/respect|peer|wary/i);
  });

  it("points at the next open front when the map has no focus", () => {
    applyCampaignMatch("Empress Ruby", "territory_defeat");
    const chatter = resolveCourtChatter({
      progress: loadCampaignProgress(),
      rivalryFor: () => undefined,
    });
    expect(chatter.about).toBe("Queen Marigold");
    expect(chatter.advisor.name).toBe("Herald Pep");
    expect(chatter.line).toMatch(/Marigold|keep|march/i);
  });

  it("ages the open-map tip in late season", () => {
    applyCampaignMatch("Empress Ruby", "terms_sealed");
    const progress = loadCampaignProgress();
    const late = {
      ...progress,
      seasonProgress: {
        ...progress.seasonProgress,
        phase: "late" as const,
        fraction: 0.9,
        daysLeft: 2,
        daysElapsed: Math.floor((SEASON_MS * 0.9) / (24 * 60 * 60 * 1000)),
      },
    };
    const chatter = resolveCourtChatter({
      progress: late,
      rivalryFor: () => undefined,
    });
    expect(chatter.kind).toBe("season");
    expect(chatter.line).toMatch(/Late season/i);
  });
});
