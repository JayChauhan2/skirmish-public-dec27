// How far the chat panel must scroll to put a decision within reach.
//
// Ruby's terms arrive as a card at the foot of the chat panel, and the panel is
// capped short. Twice this was got wrong in a way that looked fine and was not,
// so the arithmetic lives here where it can be tested rather than only looked at.
//
// First it scrolled nothing, and at 1024x768 both "accept" and "refuse" sat
// below the bottom of the window while the game paused on "Ruby awaits your
// decision" — no visible way to answer her.
//
// Then it aligned the card with the foot of the panel, which is not the floor:
// the message box is `position: sticky; bottom: 0` with a z-index above the
// content scrolling under it, so the buttons came to rest *behind the input* —
// on screen by every measurement, and dead to a click.
//
// The floor is therefore whichever is higher: the top of the pinned message box,
// or the bottom of the panel when nothing is pinned there — and never past the
// bottom of the window, since a panel can hang off a short screen.
export type DecisionReach = {
  /** Bottom of the terms card, in viewport coordinates. */
  cardBottom: number;
  /** Bottom of the scrolling chat panel. */
  panelBottom: number;
  /** Top of the message box, when it is pinned over the scrolling content. */
  composeTop?: number;
  /** Whether that message box is actually pinned (sticky or fixed). */
  composePinned?: boolean;
  viewportHeight: number;
  /** Breathing room so the buttons do not sit flush against what is below. */
  margin?: number;
};

/**
 * Pixels to add to the panel's `scrollTop`. Zero when the decision is already
 * clear of everything below it — this never scrolls a reachable card away.
 */
export const scrollToReachDecision = ({
  cardBottom,
  panelBottom,
  composeTop,
  composePinned,
  viewportHeight,
  margin = 6,
}: DecisionReach): number => {
  const pinned = composePinned && typeof composeTop === "number";
  const lowestUsable = pinned ? (composeTop as number) : panelBottom;
  const floor = Math.min(lowestUsable, viewportHeight) - margin;
  return Math.max(0, cardBottom - floor);
};
