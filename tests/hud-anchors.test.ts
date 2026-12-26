import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { declarationsFor, orientationOf, resolved, type Element, type Viewport } from "./support/css-cascade";

const css = readFileSync(new URL("../src/ruby-battle-map.css", import.meta.url), "utf8");

// Every phone this is actually played on, plus the two small tablets that fall
// into the same media queries. Landscape first: portrait is behind the
// ROTATE YOUR PHONE lock, so a landscape regression is the one that ships.
const viewports: Viewport[] = [
  { name: "phone landscape 640x360", width: 640, height: 360 },
  { name: "phone landscape 667x375", width: 667, height: 375 },
  { name: "phone landscape 740x360", width: 740, height: 360 },
  { name: "phone landscape 844x390", width: 844, height: 390 },
  { name: "phone landscape 896x414", width: 896, height: 414 },
  { name: "phone landscape 932x430", width: 932, height: 430 },
  { name: "tablet landscape 1024x600", width: 1024, height: 600 },
  { name: "phone portrait 360x640", width: 360, height: 640 },
  { name: "phone portrait 375x667", width: 375, height: 667 },
  { name: "phone portrait 390x844", width: 390, height: 844 },
  { name: "phone portrait 430x932", width: 430, height: 932 },
  { name: "desktop 1280x800", width: 1280, height: 800 },
];

// The floating pieces of the HUD. Each is positioned absolutely against the
// battle map, which is what makes the anchor rule below meaningful.
const panels: Element[] = [
  { key: ".ruby-battle-map header", classes: ["ruby-battle-map"], tag: "header" },
  { key: ".ruby-retreat", classes: ["ruby-retreat"] },
  { key: ".ruby-manual-open", classes: ["ruby-manual-open"] },
  { key: ".ruby-music-toggle", classes: ["ruby-music-toggle"] },
  { key: ".ruby-turn-indicator", classes: ["ruby-turn-indicator"] },
  { key: ".ruby-end-turn-early", classes: ["ruby-end-turn-early"] },
  { key: ".ruby-match-clock", classes: ["ruby-match-clock"] },
  { key: ".ruby-side-panel (open)", classes: ["ruby-side-panel"] },
  { key: ".ruby-side-panel.closed", classes: ["ruby-side-panel", "closed"] },
  { key: ".ruby-chat-stack", classes: ["ruby-chat-stack"] },
  { key: ".ruby-truce-status", classes: ["ruby-truce-status"] },
  { key: ".ruby-truce-lab", classes: ["ruby-truce-lab"] },
];

const anchored = (viewport: Viewport, panel: Element, axis: "vertical" | "horizontal") => {
  const [start, end] = axis === "vertical" ? ["top", "bottom"] : ["left", "right"];
  const declarations = declarationsFor(css, viewport, panel);
  const held = (side: string) => {
    const value = declarations.get(side)?.value;
    return value !== undefined && value !== "auto";
  };
  return held(start) && held(end);
};

describe("no HUD panel is anchored at both ends", () => {
  // An absolutely positioned box with `top` and `bottom` both set ignores its
  // own height and stretches to the gap between them. That is never what these
  // panels want, and it is how the side panel became a 217px empty box and the
  // commands panel grew from 198px to 287px — each time because one breakpoint
  // set one edge and a later one set the other, and neither released the first.
  for (const viewport of viewports)
    for (const panel of panels) {
      it(`${panel.key} on ${viewport.name}`, () => {
        expect({ panel: panel.key, stretchedVertically: anchored(viewport, panel, "vertical") })
          .toEqual({ panel: panel.key, stretchedVertically: false });
        expect({ panel: panel.key, stretchedHorizontally: anchored(viewport, panel, "horizontal") })
          .toEqual({ panel: panel.key, stretchedHorizontally: false });
      });
    }
});

describe("the chat can always be answered", () => {
  const chat: Element = { key: ".ruby-chat", classes: ["ruby-chat"] };

  // A terms card is ~104px inside a 245px chat. With the box capped and clipped
  // rather than scrolled, Accept and Refuse were cut off the bottom and no deal
  // could be sealed or refused on a landscape phone at all.
  //
  // The rule is conditional on purpose: a chat with no max-height grows to fit
  // its cards and clips nothing, which is what happens on a desktop window.
  // Capping the height is what creates the obligation to scroll.
  for (const viewport of viewports)
    it(`scrolls whenever its height is capped, on ${viewport.name}`, () => {
      const capped = resolved(css, viewport, chat, "max-height") !== undefined;
      const overflow = resolved(css, viewport, chat, "overflow");
      const overflowY = resolved(css, viewport, chat, "overflow-y");
      const clipped = overflowY === "hidden" || (overflowY === undefined && overflow === "hidden");
      expect({ viewport: viewport.name, cappedAndClipped: capped && clipped })
        .toEqual({ viewport: viewport.name, cappedAndClipped: false });
    });

  it("keeps the compose row reachable while a card is on the table", () => {
    // Sticky, so however tall the cards get the input stays on screen.
    const compose: Element = { key: ".ruby-chat-compose", classes: ["ruby-chat-compose"] };
    for (const viewport of viewports.filter(v => orientationOf(v) === "landscape" && v.height <= 560))
      expect({ v: viewport.name, position: resolved(css, viewport, compose, "position") })
        .toEqual({ v: viewport.name, position: "sticky" });
  });
});

describe("the resolver itself", () => {
  // If these stop describing the stylesheet the checks above are worthless.
  const panel: Element = { key: ".ruby-side-panel.closed", classes: ["ruby-side-panel", "closed"] };
  const landscape = { name: "667x375", width: 667, height: 375 };

  it("prefers a later rule at equal specificity", () => {
    expect(resolved(css, landscape, { key: "c", classes: ["ruby-commands"] }, "left")).toBe("8px");
  });

  it("prefers higher specificity over source order", () => {
    // `.ruby-side-panel.closed` outranks every single-class rule after it.
    expect(resolved(css, landscape, panel, "max-height")).toBe("none");
  });

  it("reads a media query's features rather than ignoring them", () => {
    const fixture = `
      .clock {top:10px}
      @media (max-width:700px) { .clock {top:5px} }
      @media (max-width:700px) and (orientation:landscape) { .clock {top:1px} }
    `;
    const at = (width: number, height: number) =>
      resolved(fixture, { name: `${width}x${height}`, width, height }, { key:"clock", classes:["clock"] }, "top");
    expect(at(1280, 800)).toBe("10px");
    expect(at(667, 375)).toBe("1px");
    expect(at(375, 667)).toBe("5px");
  });

  it("honours :not()", () => {
    const open: Element = { key: "open", classes: ["ruby-side-panel"] };
    expect(resolved(css, landscape, open, "z-index")).toBe("5");
    expect(resolved(css, landscape, panel, "z-index")).toBe("2");
  });
});
