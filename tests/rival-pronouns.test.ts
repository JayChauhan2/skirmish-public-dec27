import { describe, expect, it } from "vitest";
import {
  inOpponentVoice,
  opponentProfile,
} from "../server/rival-profiles";

describe("opponent pronouns", () => {
  it("keeps she/her for Ruby and Marigold", () => {
    expect(opponentProfile("Empress Ruby").pronouns.subject).toBe("she");
    expect(opponentProfile("Queen Marigold").pronouns.possessive).toBe("her");
  });

  it("uses he/his for Bramble and Cinder", () => {
    expect(opponentProfile("Duke Bramble").pronouns.subject).toBe("he");
    expect(opponentProfile("Lord Cinder").pronouns.possessive).toBe("his");
    expect(opponentProfile("Lord Cinder").pronouns.object).toBe("him");
  });

  it("rewrites an engine reason into the rival's voice", () => {
    const line = "Ruby preserves her strength until she wants it hers.";
    expect(inOpponentVoice(line, opponentProfile("Queen Marigold"))).toBe(
      "Marigold preserves her strength until she wants it hers.",
    );
    expect(inOpponentVoice(line, opponentProfile("Lord Cinder"))).toBe(
      "Cinder preserves his strength until he wants it his.",
    );
  });

  it("does not rewrite Empress Ruby inside a monument name", () => {
    expect(
      inOpponentVoice("Empress Ruby Palace stands.", opponentProfile("Duke Bramble")),
    ).toBe("Empress Ruby Palace stands.");
  });
});
