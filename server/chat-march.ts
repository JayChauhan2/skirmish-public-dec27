import { roomForMarch } from "./sovereign-engine.js";
import { acceptsPikemen, marchingTroops } from "./troop-rules.js";
import { playerRouteOpen as routeOpen } from "./battle-rules.js";
import { isAdjacent, siteById } from "./conquest-map.js";
import { placesMentioned } from "./place-names.js";
import type { BattleState, Monument } from "./sovereign-engine.js";
import { nearestMonument } from "./ruby-grounding.js";

export type ChatMarch = {
  from: string;
  to: string;
  amount: number;
};

const wordAmount: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};

export const looksLikeMarch = (text: string) => {
  if (/^go (?:sit|cry|sleep|away|to hell)\b/i.test(text)) return false;
  // Never treat diplomatic offers, truces, or tributes as tactical marches
  if (
    /\b(?:offer|tribute|truce|spare|deal|surrender|peace|promise|agree|rumou?r|bluff|decoy)\b/i.test(
      text,
    )
  ) {
    return false;
  }
  return (
    /\b(?:move|send|march|attack|reinforce|push|shift|transfer|redeploy|advance|strike|hit|rush|ferry|walk|go)\b/i.test(
      text,
    ) ||
    /\b\d+\s*(?:of\s+(?:my|our)\s+)?(?:troops?|soldiers?|men|units?)?\s+from\b/i.test(
      text,
    ) ||
    /\bfrom\s+.+\s+to\b/i.test(text)
  );
};

// A discussion about an order must never spend a turn.
const namesNonMarchingUnit = (text: string) => /\b(archers?|lancers?|knights?|scouts?|medics?|catapults?)\b/i.test(text);

const directOrder = (text: string) =>
  /^(?:please[ ,]+)?(?:move|send|march|attack|reinforce|push|shift|transfer|redeploy|advance|strike|hit|rush|ferry|walk|go|take|capture|assault|from|\d+)\b/i.test(text) &&
  !/[?;]|\b(?:if|unless|or|and|then|not|never|don['’]?t|instead|maybe|cancel|should|would|could)\b/i.test(text);

const readAmount = (text: string) => {
  const counts = text.toLowerCase().match(/\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/g) ?? [];
  if (counts.length > 1 || /[+−-]\s*\d|\d[./,]\d|\b(?:zero|all|half|every|both|none|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred)\b/i.test(text)) return 0;
  if (!counts[0]) return undefined;
  return wordAmount[counts[0]] ?? Number(counts[0]);
};

const byName = (monuments: Monument[], name: string) =>
  monuments.find(
    (monument) =>
      monument.name === name ||
      monument.id === name ||
      monument.displayName === name,
  );

const labelOf = (monument: Monument) =>
  monument.displayName ?? monument.name;

const resolvePlace = (raw: string, battle?: BattleState) => {
  const trimmed = raw.trim().replace(/[.,!?]+$/g, "");
  if (!trimmed) return undefined;
  return (
    nearestMonument(trimmed, battle) ??
    byName(battle?.monuments ?? [], trimmed) ??
    nearestMonument(`my ${trimmed}`, battle)
  );
};

const letterSide = (possessive?: string): "player" | "ruby" | undefined => {
  if (!possessive) return undefined;
  return /^(?:my|our)\b/i.test(possessive.trim()) ? "player" : "ruby";
};

/** Letter books follow who holds the place now, not who raised it. */
const letterBook = (monument: {
  owner: "player" | "ruby" | "neutral";
  origin?: "player" | "ruby" | "neutral";
}) => monument.owner;

/** A bare letter that exists on both sides (legacy dual alphabets only). */
const sharedLetter = (
  possessive: string | undefined,
  token: string,
  battle?: BattleState,
) => {
  if (possessive || !/^[a-z]{1,3}$/i.test(token)) return undefined;
  const letter = token.toUpperCase();
  const matches = (battle?.monuments ?? []).filter(
    (monument) => (monument.displayName ?? "").toUpperCase() === letter,
  );
  const sides = new Set(matches.map((monument) => letterBook(monument)));
  return sides.has("player") && sides.has("ruby") ? letter : undefined;
};

const monumentForLetter = (
  possessive: string | undefined,
  token: string,
  battle?: BattleState,
) => {
  if (!/^[a-z]{1,3}$/i.test(token)) return undefined;
  const letter = token.toUpperCase();
  const matches = (battle?.monuments ?? []).filter(
    (monument) => (monument.displayName ?? "").toUpperCase() === letter,
  );
  const side = letterSide(possessive);
  if (side) return matches.find((monument) => letterBook(monument) === side);
  // Conquest board: one letter = one place (including gray neutrals).
  if (matches.length === 1) return matches[0];
  const mine = matches.filter((monument) => letterBook(monument) === "player");
  const hers = matches.filter((monument) => letterBook(monument) === "ruby");
  if (mine.length && hers.length) return undefined;
  return mine[0] ?? hers[0] ?? matches.find((m) => m.owner === "neutral");
};

const readFromTo = (text: string, battle?: BattleState) => {
  const hits = placesMentioned(text, battle?.monuments ?? []);
  let fromName = hits[0]?.name;
  let toName = hits[1]?.name;

  if (
    /\b(?:attack|strike|hit|rush|take|capture|assault)\b/i.test(text) &&
    hits.length >= 2
  ) {
    toName = hits[0]?.name;
    fromName = hits[1]?.name;
  }
  if (
    /\b(?:reinforce|fortify|bolster)\b/i.test(text) &&
    hits.length >= 2
  ) {
    toName = hits[0]?.name;
    fromName = hits[1]?.name;
  }

  const fromMatch = text.match(
    /\bfrom\s+((?:my|our|her|the queen'?s|queen's|\w+'s)\s+)?([A-Za-z][A-Za-z0-9-]*)/i,
  );
  const toMatch = text.match(
    /\b(?:to|onto|into|against|at)\s+((?:my|our|her|the queen'?s|queen's|\w+'s)\s+)?([A-Za-z][A-Za-z0-9-]*)/i,
  );
  const ambiguous: string[] = [];
  const take = (
    match: RegExpMatchArray | null,
    assign: (name: string) => void,
  ) => {
    if (!match) return;
    const shared = sharedLetter(match[1], match[2], battle);
    if (shared) {
      ambiguous.push(shared);
      return;
    }
    const named = monumentForLetter(match[1], match[2], battle);
    if (named) {
      assign(named.name);
      return;
    }
    const phrase = `${match[1] ?? ""}${match[2]}`.trim();
    const resolved = resolvePlace(phrase, battle);
    if (resolved) assign(resolved.name);
  };
  take(fromMatch, (name) => {
    fromName = name;
  });
  take(toMatch, (name) => {
    toName = name;
  });
  return { fromName, toName, ambiguous: [...new Set(ambiguous)] };
};

export type MarchChoice = { label: string; message: string };

const placePattern =
  "((?:my|our|her|the queen'?s|queen's|\\w+'s)\\s+)?([A-Za-z][A-Za-z0-9-]*)";

/** One button per reading of a shared letter, so the player can tap instead of retyping. */
export const marchClarificationChoices = (
  raw: string,
  battle?: BattleState,
): MarchChoice[] => {
  const text = raw.trim();
  if (!text || !looksLikeMarch(text)) return [];
  const fromMatch = text.match(new RegExp(String.raw`\bfrom\s+${placePattern}`, "i"));
  const toMatch = text.match(
    new RegExp(String.raw`\b(to|onto|into|against|at)\s+${placePattern}`, "i"),
  );
  if (!fromMatch || !toMatch) return [];
  const slots = [
    { prep: "from", possessive: fromMatch[1], token: fromMatch[2] },
    { prep: toMatch[1], possessive: toMatch[2], token: toMatch[3] },
  ].map((slot) => ({
    ...slot,
    shared: Boolean(sharedLetter(slot.possessive, slot.token, battle)),
  }));
  if (!slots.some((slot) => slot.shared)) return [];
  const sides = ["my", "her"] as const;
  const fromSides = slots[0].shared ? sides : [null];
  const toSides = slots[1].shared ? sides : [null];
  const spoken = (side: "my" | "her" | null, possessive: string | undefined, token: string) => {
    if (side === "my") return `my ${token.toUpperCase()}`;
    if (side === "her") return `her ${token.toUpperCase()}`;
    return `${(possessive ?? "").trim()} ${token}`.trim();
  };
  const choices: MarchChoice[] = [];
  for (const fromSide of fromSides) {
    for (const toSide of toSides) {
      let message = text;
      const rewrite = (prep: string, token: string, side: "my" | "her" | null) => {
        if (!side) return;
        message = message.replace(
          new RegExp(
            String.raw`\b${prep}\s+(?:(?:my|our|her|the queen'?s|queen's|\w+'s)\s+)?${token}\b`,
            "i",
          ),
          `${prep} ${side} ${token.toUpperCase()}`,
        );
      };
      rewrite(slots[0].prep, slots[0].token, fromSide);
      rewrite(slots[1].prep, slots[1].token, toSide);
      choices.push({
        label: `${spoken(fromSide, slots[0].possessive, slots[0].token)} → ${spoken(toSide, slots[1].possessive, slots[1].token)}`,
        message,
      });
    }
  }
  return choices;
};

const clarification = (_text: string, letters: string[]) => {
  const places = letters.length === 1 ? letters[0] : letters.join(" and ");
  return `Which ${places}? That letter is on both sides.`;
};

const routeAdvice = (source: Monument, destination: Monument) => {
  const from = labelOf(source);
  const to = labelOf(destination);
  if (source.kind === "home" && destination.owner !== "player") {
    return `Pikemen can’t attack ${to} directly from Home ${from}. Move them to a blue outpost first.`;
  }
  if (destination.owner === "player" && !acceptsPikemen(destination)) {
    return `${to} already has another troop type. Pikemen can’t join them.`;
  }
  if (source.position || destination.position) {
    if (destination.owner === "player") {
      return `There’s no open route from ${from} to ${to}.`;
    }
    return `Troops can’t reach ${to} from ${from}. They can move up to five spaces and must cross water at a bridge or shallow crossing.`;
  }
  const fromId = source.id ?? source.name;
  const toId = destination.id ?? destination.name;
  if (siteById(fromId) && siteById(toId) && !isAdjacent(fromId, toId)) {
    return `${from} does not border ${to}. Pick a site next to ${from}.`;
  }
  if (source.kind === "home") {
    return `Troops from ${from} can’t reach ${to}. Pick a site next to your home.`;
  }
  if (source.kind === "castle") {
    return `Troops from ${from} can’t reach ${to}. Pick a site next to your castle.`;
  }
  if (source.kind === "outpost" && destination.kind === "home") {
    return `That route is closed. Choose a site next to ${from}.`;
  }
  return `Your troops can’t reach ${to} from ${from}.`;
};

/**
 * Read a free-form order into a legal player march.
 *
 * Naming: letters A, B, C… are unique on the conquest field. Bare letters work.
 * "my" / "her" are optional. Amount defaults to half the source garrison
 * (rounded up, leaving at least one behind when possible) when omitted.
 */
export const parseChatMarch = (raw: string, battle?: BattleState, blocked?: ReadonlySet<string>) =>
  readMarch(raw, battle, blocked, false);

// Only the board can offer this alternative. Never execute it as the typed order.
export const smallerMarchPreview = (raw: string, battle: BattleState, blocked?: ReadonlySet<string>) =>
  readMarch(raw, battle, blocked, true);

const readMarch = (
  raw: string,
  battle?: BattleState,
  blocked?: ReadonlySet<string>,
  correction = false,
): ChatMarch | undefined => {
  const text = raw.trim();
  const monuments = battle?.monuments ?? [];
  if (!text || !monuments.length || !directOrder(text) || !looksLikeMarch(text) || namesNonMarchingUnit(text)) return undefined;

  const { fromName, toName, ambiguous } = readFromTo(text, battle);
  if (ambiguous.length) return undefined;
  if (!fromName || !toName || fromName === toName) return undefined;
  const source = byName(monuments, fromName);
  const destination = byName(monuments, toName);
  if (!source || !destination) return undefined;
  if (source.owner !== "player") return undefined;
  if (!routeOpen(source, destination, blocked)) return undefined;

  const asked = readAmount(text);
  // A named count may take the last troop ("send 1" from a garrison of 1).
  // An omitted count still leaves one behind.
  const ceiling =
    asked === undefined
      ? Math.max(0, Math.min(marchingTroops(source),source.troops-1))
      : marchingTroops(source);
  if (correction) {
    const amount = Math.min(ceiling, roomForMarch(source, destination));
    return amount > 0 && asked !== undefined && asked > amount
      ? {from: source.name, to: destination.name, amount} : undefined;
  }
  if (ceiling < 1 || (asked !== undefined && (asked < 1 || asked > ceiling))) return undefined;
  const amount = Math.max(
    1,
    Math.min(ceiling, asked ?? Math.max(1, Math.ceil(marchingTroops(source) / 2))),
  );
  if (amount > roomForMarch(source, destination)) return undefined;
  return { from: source.name, to: destination.name, amount };
};

/** Plain reason when a march-shaped line cannot run — never a diplomacy shrug. */
export const explainChatMarchFailure = (
  raw: string,
  battle?: BattleState,
  blocked?: ReadonlySet<string>,
  allowAlternative = true,
): string => {
  const text = raw.trim();
  const monuments = battle?.monuments ?? [];
  if (!directOrder(text) || !looksLikeMarch(text)) {
    return "No troops moved. Give one direct order, such as “send 3 from Castle to B”.";
  }
  const { fromName, toName, ambiguous } = readFromTo(text, battle);
  if (ambiguous.length) return clarification(text, ambiguous);
  if (!fromName || !toName) {
    return "Name both places with the letters on the field (A, B, C…) or Castle / Palace. Example: move 6 from D to G.";
  }
  if (fromName === toName) {
    return "Pick two different places.";
  }
  const source = byName(monuments, fromName);
  const destination = byName(monuments, toName);
  if (!source || !destination) {
    return "I do not know one of those places. Use the letters on the field.";
  }
  const asked = readAmount(text);
  // Keep the requested count and destination. Never issue a substitute order.
  const alternative = (reason: string) => {
    if (!allowAlternative || !asked || namesNonMarchingUnit(text)) return reason;
    const options = monuments.filter(site => site !== source && site.owner === "player" &&
      marchingTroops(site) >= asked && site.troops > asked && roomForMarch(site, destination) >= asked &&
      routeOpen(site, destination, blocked)).sort((a,b) => b.troops - a.troops);
    for (const site of options) {
      const order = `move ${asked} from ${labelOf(site)} to ${labelOf(destination)}`;
      const check = parseChatMarch(order, battle, blocked);
      if (check?.from === site.name && check.to === destination.name && check.amount === asked)
        return `${reason} You could say “${order}”. That would leave ${site.troops - asked} at ${labelOf(site)}.`;
    }
    return reason;
  };
  if (source.owner !== "player") return alternative(`You do not hold ${labelOf(source)}. No troops moved.`);
  if (source.troops < 1) return alternative(`${labelOf(source)} has no troops to send.`);
  if (source.frozenMs! > 0) return alternative(`${labelOf(source)} is frozen. Wait for the ice to clear.`);
  if (marchingTroops(source) === 0 || namesNonMarchingUnit(text)) return "Only pikemen can move. Archers stay at their building and fire arrows.";
  if (!routeOpen(source, destination, blocked)) {
    const routes = monuments.filter(site => roomForMarch(source, site) && routeOpen(source, site, blocked)).map(labelOf);
    const advice = blocked?.size && routeOpen(source, destination)
      ? `The crossing from ${labelOf(source)} to ${labelOf(destination)} is closed.`
      : routeAdvice(source, destination);
    const suggestion = alternative(advice);
    if (suggestion !== advice) return suggestion;
    return routes.length ? `${advice} From ${labelOf(source)} you can reach ${routes.join(", ")}.` : advice;
  }
  if (asked === 0) return "No troops moved. Enter one positive whole number in digits.";
  if (asked !== undefined && asked > marchingTroops(source)) {
    return `No troops moved. ${labelOf(source)} can send at most ${marchingTroops(source)}. Choose fewer troops.`;
  }
  const room = roomForMarch(source, destination);
  if (!room) return `${labelOf(destination)} is full. No troops moved.`;
  if ((asked ?? Math.min(source.troops - 1, Math.ceil(marchingTroops(source) / 2))) > room)
    return `No troops moved. ${labelOf(destination)} has room for ${room} more.`;
  if (asked === undefined && source.troops < 2) {
    return `${labelOf(source)} has no spare troops to send.`;
  }
  return "No troops moved. Give one direct order, such as “send 3 from Castle to B”.";
};

export const chatMarchReply = (march: ChatMarch, battle?: BattleState) => {
  const source = byName(battle?.monuments ?? [], march.from);
  const destination = byName(battle?.monuments ?? [], march.to);
  const from = labelOf(source ?? { name: march.from, owner: "player", troops: 0 });
  const to = labelOf(destination ?? { name: march.to, owner: "ruby", troops: 0 });
  if (destination?.owner === "ruby") {
    return `You’re sending ${march.amount} from ${from} to attack ${to}.`;
  }
  if (destination?.owner === "neutral") {
    return `You’re sending ${march.amount} from ${from} to claim ${to}.`;
  }
  return `You’re moving ${march.amount} from ${from} to ${to}.`;
};
