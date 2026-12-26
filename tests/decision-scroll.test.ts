import { describe, expect, it } from "vitest";
import { scrollToReachDecision } from "../src/decisionScroll";

// The two ways this was wrong, and the cases around them.
describe("reaching a decision in the chat panel", () => {
  // 1024x768, as measured: the card's foot sat below the window entirely.
  it("scrolls a card whose buttons are past the bottom of the window", () => {
    expect(
      scrollToReachDecision({ cardBottom: 816, panelBottom: 762, viewportHeight: 768 }),
    ).toBeGreaterThan(0);
  });

  // The second mistake: the panel's own foot is not the floor when the message
  // box is pinned over it, and the buttons came to rest behind the input.
  it("clears a pinned message box rather than the panel's foot", () => {
    const pinned = scrollToReachDecision({
      cardBottom: 378, panelBottom: 384, composeTop: 345, composePinned: true, viewportHeight: 390,
    });
    const unpinned = scrollToReachDecision({
      cardBottom: 378, panelBottom: 384, composeTop: 345, composePinned: false, viewportHeight: 390,
    });
    expect(pinned).toBeGreaterThan(unpinned);
    expect(378 - pinned).toBeLessThanOrEqual(345);
  });

  it("ignores the message box when it scrolls with the content", () => {
    expect(
      scrollToReachDecision({
        cardBottom: 700, panelBottom: 762, composeTop: 705, composePinned: false, viewportHeight: 768,
      }),
    ).toBe(0);
  });

  // A panel can hang off a short screen, and the window is the harder limit.
  it("never leaves the decision below the window, even inside a taller panel", () => {
    const moved = scrollToReachDecision({
      cardBottom: 500, panelBottom: 900, viewportHeight: 420,
    });
    expect(500 - moved).toBeLessThanOrEqual(420);
  });

  // It must never scroll a decision that is already reachable out of view.
  it("leaves a card that is already clear alone", () => {
    expect(
      scrollToReachDecision({
        cardBottom: 600, panelBottom: 762, composeTop: 723, composePinned: true, viewportHeight: 768,
      }),
    ).toBe(0);
  });

  it("keeps the buttons off the very edge of what is below", () => {
    const moved = scrollToReachDecision({
      cardBottom: 400, panelBottom: 400, viewportHeight: 768, margin: 6,
    });
    expect(moved).toBe(6);
  });
});
