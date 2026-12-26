import { describe, expect, it } from "vitest";
import {
  initialCognitionFor,
  opponentProfile,
  OPPONENT_PROFILES,
} from "../server/rival-profiles";
import { readTemper } from "../server/sovereign-engine";
import { resumeRivalry } from "../server/ruby-rivalry";

describe("opponent profiles", () => {
  it("keeps Ruby's historical fixed traits", () => {
    const ruby = initialCognitionFor("Empress Ruby");
    expect(ruby.aggression).toBeCloseTo(0.97);
    expect(ruby.caution).toBeCloseTo(0.42);
  });

  it("gives each rival a distinct fixed-trait block", () => {
    const ids = Object.keys(OPPONENT_PROFILES) as (keyof typeof OPPONENT_PROFILES)[];
    const signatures = ids.map((id) =>
      JSON.stringify(opponentProfile(id).fixedTraits),
    );
    expect(new Set(signatures).size).toBe(ids.length);
  });

  it("gives each rival a public doctrine as well as a distinct trait block", () => {
    const ids = Object.keys(OPPONENT_PROFILES) as (keyof typeof OPPONENT_PROFILES)[];
    const doctrines = ids.map((id) => opponentProfile(id).doctrine);
    expect(doctrines.every(Boolean)).toBe(true);
    expect(new Set(doctrines).size).toBe(ids.length);
  });

  it("opens Marigold more cautious and honorable than Cinder", () => {
    const marigold = initialCognitionFor("Queen Marigold");
    const cinder = initialCognitionFor("Lord Cinder");
    expect(marigold.caution).toBeGreaterThan(cinder.caution);
    expect(marigold.honor).toBeGreaterThan(cinder.honor);
    expect(cinder.aggression).toBeGreaterThan(marigold.aggression);
    expect(cinder.vindictiveness).toBeGreaterThan(marigold.vindictiveness);
  });

  it("changes temper without new decision code", () => {
    const marigold = readTemper(initialCognitionFor("Queen Marigold"));
    const cinder = readTemper(initialCognitionFor("Lord Cinder"));
    // Cinder's aggression/caution gap pushes commitment and spite up.
    expect(cinder.commitment).toBeGreaterThan(marigold.commitment);
    expect(cinder.spite).toBeGreaterThan(marigold.spite);
  });

  it("preserves a rival's fixed traits across rivalry resume", () => {
    const base = initialCognitionFor("Duke Bramble");
    const opening = resumeRivalry(
      { trust: 0.2, grievance: 0.1, trustCeiling: 0.8 },
      base,
    );
    expect(opening.cognition.opportunism).toBeCloseTo(base.opportunism);
    expect(opening.cognition.honor).toBeCloseTo(base.honor);
    expect(opening.cognition.trust).toBeCloseTo(0.2);
  });
});
