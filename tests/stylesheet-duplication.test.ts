import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Declarations that cannot possibly do anything, found without guessing at the
// DOM.
//
// `src/ruby-battle-map.css` grew by accretion into twenty media blocks patching
// each other, and it had a hundred declarations that were simply overwritten
// later under the identical selector — `.ruby-chat{position:absolute}` followed
// by `.ruby-chat{position:relative}`, `.ruby-turn-indicator`'s `top` set four
// times. Reading the file, you cannot tell which one wins.
//
// The question deliberately stays narrow. Asking "does this ever win?" needs to
// know which elements exist and how they nest, and getting that wrong deletes
// live rules — an earlier attempt at exactly that changed 476 computed values,
// because a resolver that treats `.a .b` as matching any `.b` makes unrelated
// later rules look like they override earlier real ones.
//
// This asks instead: is there a LATER declaration of the SAME property under
// the EXACT SAME selector text, in a context that applies wherever this one
// does? Identical selector text means an identical match set whatever the DOM
// is, so the later one always wins. No element inventory, no false positives.

const css = readFileSync("src/ruby-battle-map.css", "utf8");

type Declaration = {
  selectorKey: string;
  property: string;
  important: boolean;
  condition: string | null;
  selectors: string;
  piece: string;
};

const declarationsIn = (source: string): Declaration[] => {
  // Comments blanked rather than removed, so offsets and content stay aligned.
  const text = source.replace(/\/\*[\s\S]*?\*\//g, hit => " ".repeat(hit.length));
  const segments: { condition: string | null; body: string }[] = [];
  const at = /@([a-z-]+)([^{]*)\{/gi;
  let cursor = 0, found: RegExpExecArray | null;
  while ((found = at.exec(text))) {
    if (found.index < cursor) continue;
    segments.push({ condition: null, body: text.slice(cursor, found.index) });
    let depth = 1, index = at.lastIndex;
    while (index < text.length && depth > 0) {
      if (text[index] === "{") depth++;
      else if (text[index] === "}") depth--;
      index++;
    }
    // Only @media holds ordinary rules. Everything else with a nested block —
    // @keyframes above all — is opaque, and treating it otherwise is not a
    // detail: `from{transform:...}` in one animation looks exactly like
    // `from{transform:...}` in another, so they deduplicate against each other
    // and gut both. That mistake corrupted four keyframe blocks once already.
    if (found[1].toLowerCase() === "media")
      segments.push({ condition: found[2].replace(/\s+/g, " ").trim(), body: text.slice(at.lastIndex, index - 1) });
    cursor = index;
    at.lastIndex = index;
  }
  segments.push({ condition: null, body: text.slice(cursor) });

  const declarations: Declaration[] = [];
  for (const segment of segments) {
    const rule = /([^{}]+)\{([^{}]*)\}/g;
    let match: RegExpExecArray | null;
    while ((match = rule.exec(segment.body))) {
      const selectors = match[1].trim();
      if (selectors.startsWith("@")) continue;
      for (const piece of match[2].split(";")) {
        const colon = piece.indexOf(":");
        if (colon < 0) continue;
        const value = piece.slice(colon + 1).trim();
        declarations.push({
          // Normalised so `a , b` and `b,a` count as the same rule.
          selectorKey: selectors.split(",").map(part => part.trim().replace(/\s+/g, " ")).sort().join(","),
          property: piece.slice(0, colon).trim().toLowerCase(),
          important: /!important$/i.test(value),
          condition: segment.condition,
          selectors,
          piece: piece.trim(),
        });
      }
    }
  }
  return declarations;
};

/** Every declaration a later one under the same selector must already beat. */
export const overwritten = (source: string) => {
  const declarations = declarationsIn(source);
  const dead: string[] = [];
  for (let i = 0; i < declarations.length; i++) {
    const earlier = declarations[i];
    // Importance ordering is a different game, and not one worth reasoning
    // about here — skipping it can only make this report fewer, never more.
    if (earlier.important) continue;
    for (let j = i + 1; j < declarations.length; j++) {
      const later = declarations[j];
      if (later.selectorKey !== earlier.selectorKey) continue;
      if (later.property !== earlier.property || later.important) continue;
      // The later one has to apply everywhere the earlier one does, or it
      // cannot be said to beat it: same media condition, or none at all.
      if (later.condition !== null && later.condition !== earlier.condition) continue;
      dead.push(`${earlier.selectors} { ${earlier.piece} }  — overwritten by { ${later.piece} }`);
      break;
    }
  }
  return dead;
};

describe("the battle stylesheet", () => {
  it("says each thing once", () => {
    expect(overwritten(css).slice(0, 20).join("\n")).toBe("");
  });

  // The detector has to be able to see one, or the test above passes by being
  // blind rather than by the sheet being clean.
  it("would notice one coming back", () => {
    const spoiled = css.replace(
      ".ruby-battle-map{position:fixed",
      ".ruby-battle-map{position:absolute}.ruby-battle-map{position:fixed",
    );
    expect(overwritten(spoiled)).toHaveLength(1);
  });

  // The mistake that corrupted the sheet the first time.
  it("never treats an animation's steps as ordinary rules", () => {
    const animations = `@keyframes a{from{transform:scale(.9)}to{transform:scale(1)}}`
      + `@keyframes b{from{transform:scale(.5)}to{transform:scale(2)}}`;
    expect(overwritten(animations)).toHaveLength(0);
  });
});
