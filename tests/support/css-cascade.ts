// A small cascade resolver, enough to answer one question about a stylesheet:
// given a viewport, which declarations actually win for a given element?
//
// It exists because the Ruby battle HUD is laid out by nine stacked media
// queries that patch each other, and three separate bugs came from one block
// setting `top` while a later one set `bottom` — leaving an element anchored at
// both ends and stretched to fill the gap. That is a property of the CSS text,
// not of a rendered page, so it can be checked without a browser.
//
// It is deliberately not a CSS engine. It understands class compounds, `:not()`
// with a class argument, descendant selectors matched by their last compound,
// and the media features this stylesheet actually uses.

export type Viewport = { name: string; width: number; height: number };

export const orientationOf = (viewport: Viewport) =>
  viewport.width >= viewport.height ? "landscape" : "portrait";

type Declaration = { property: string; value: string; important: boolean; order: number; specificity: number; selector: string };

const withoutComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

// `(max-width: 700px) and (orientation: landscape)` against a viewport.
const mediaApplies = (condition: string, viewport: Viewport) => {
  const features = condition.match(/\(([^)]+)\)/g) ?? [];
  return features.every(feature => {
    const [rawName, rawValue] = feature.slice(1, -1).split(":").map(part => part.trim());
    const value = Number.parseFloat(rawValue);
    if (rawName === "max-width") return viewport.width <= value;
    if (rawName === "min-width") return viewport.width >= value;
    if (rawName === "max-height") return viewport.height <= value;
    if (rawName === "min-height") return viewport.height >= value;
    if (rawName === "orientation") return orientationOf(viewport) === rawValue;
    // An unrecognised feature must not silently widen the query.
    return false;
  });
};

// Enough of the specificity rules to order this stylesheet: no ids are used, and
// `:not()` contributes its argument rather than itself.
const specificityOf = (selector: string) => {
  const inner = selector.replace(/:not\(([^)]*)\)/g, " $1 ");
  const classes = (inner.match(/\.[A-Za-z0-9_-]+/g) ?? []).length;
  const pseudoClasses = (inner.match(/(?<!:):(?!:)[a-z-]+(?!\()/g) ?? []).length;
  const types = (inner.match(/(^|[\s>+~])[a-z][a-z0-9]*(?![\w-]*\()/g) ?? []).length;
  return classes * 100 + pseudoClasses * 100 + types;
};

// An element as this checker models it: the classes it carries, and optionally
// the tag, so `.ruby-battle-map header` can be matched.
export type Element = { key: string; classes: string[]; tag?: string };

const compoundMatches = (compound: string, element: Element): boolean => {
  const negations = [...compound.matchAll(/:not\(([^)]*)\)/g)].map(match => match[1].trim());
  const bare = compound.replace(/:not\([^)]*\)/g, "");
  for (const negated of negations)
    if (compoundMatches(negated, element)) return false;
  const classes = (bare.match(/\.[A-Za-z0-9_-]+/g) ?? []).map(name => name.slice(1));
  if (!classes.every(name => element.classes.includes(name))) return false;
  const tag = bare.match(/^[a-z][a-z0-9]*/)?.[0];
  if (tag && tag !== element.tag) return false;
  return true;
};

// The last compound decides what an element is; ancestors are assumed present,
// which is true for every selector in this stylesheet.
const selectorMatches = (selector: string, element: Element) => {
  const compounds = selector.trim().split(/\s*[>+~]\s*|\s+/).filter(Boolean);
  const last = compounds[compounds.length - 1];
  if (!last) return false;
  // A direct child of the map editor cannot be part of the battle HUD.
  if (selector.startsWith(".ruby-map-editor>") && !element.classes.includes("ruby-map-editor")) return false;
  if (compounds.length > 1 && !element.tag && /^[a-z]/.test(last)) return false;
  return compoundMatches(last, element);
};

export const declarationsFor = (css: string, viewport: Viewport, element: Element) => {
  const text = withoutComments(css);
  const found: Declaration[] = [];
  let order = 0;

  const collect = (body: string, active: boolean) => {
    const rule = /([^{}]+)\{([^{}]*)\}/g;
    let match: RegExpExecArray | null;
    while ((match = rule.exec(body))) {
      const selectors = match[1].trim();
      if (selectors.startsWith("@")) continue;
      const applies = active && selectors.split(",").some(part => selectorMatches(part, element));
      const chosen = selectors.split(",").map(part => part.trim()).find(part => selectorMatches(part, element));
      for (const piece of match[2].split(";")) {
        const colon = piece.indexOf(":");
        if (colon < 0) continue;
        order++;
        if (!applies) continue;
        const property = piece.slice(0, colon).trim().toLowerCase();
        let value = piece.slice(colon + 1).trim();
        const important = /!important$/i.test(value);
        if (important) value = value.replace(/!important$/i, "").trim();
        if (property) found.push({ property, value, important, order, specificity: specificityOf(chosen ?? ""), selector: chosen ?? "" });
      }
    }
  };

  // Top-level rules first, then each media block in source order, so `order`
  // reflects the document position the cascade actually uses.
  const media = /@media([^{]+)\{/g;
  let cursor = 0, match: RegExpExecArray | null;
  const segments: { body: string; active: boolean }[] = [];
  while ((match = media.exec(text))) {
    segments.push({ body: text.slice(cursor, match.index), active: true });
    let depth = 1, index = media.lastIndex;
    while (index < text.length && depth > 0) {
      if (text[index] === "{") depth++;
      else if (text[index] === "}") depth--;
      index++;
    }
    segments.push({ body: text.slice(media.lastIndex, index - 1), active: mediaApplies(match[1], viewport) });
    cursor = index;
    media.lastIndex = index;
  }
  segments.push({ body: text.slice(cursor), active: true });
  for (const segment of segments) collect(segment.body, segment.active);

  const winners = new Map<string, Declaration>();
  for (const declaration of found) {
    const standing = winners.get(declaration.property);
    if (!standing) { winners.set(declaration.property, declaration); continue; }
    const beats =
      (declaration.important ? 1 : 0) !== (standing.important ? 1 : 0)
        ? declaration.important
        : declaration.specificity !== standing.specificity
          ? declaration.specificity > standing.specificity
          : declaration.order > standing.order;
    if (beats) winners.set(declaration.property, declaration);
  }
  return winners;
};

export const resolved = (css: string, viewport: Viewport, element: Element, property: string) =>
  declarationsFor(css, viewport, element).get(property)?.value;
