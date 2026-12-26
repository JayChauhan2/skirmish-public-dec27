import { describe, expect, it } from "vitest";
import {
  explainChatMarchFailure,
  parseChatMarch, smallerMarchPreview,
} from "../server/chat-march";
import { CONQUEST_LAYOUT_V1, neighbors } from "../server/conquest-map";
import { placeAliases } from "../server/place-names";
import type { BattleState } from "../server/sovereign-engine";

const conquestBoard = (): BattleState => ({
  monuments: CONQUEST_LAYOUT_V1.sites.map((site) => ({
    name: site.id,
    id: site.id,
    displayName: site.label,
    aliases: placeAliases(
      site.label,
      site.origin === "neutral" ? "neutral" : site.origin,
      "Ruby",
    ),
    owner: site.owner,
    origin: site.origin,
    troops: site.troops,
    kind: site.kind,
  })),
});

describe("parseChatMarch (conquest)", () => {
  it("reads a march from the castle to an adjacent node by bare letter", () => {
    const near = neighbors("P-Castle")[0]!;
    const label = CONQUEST_LAYOUT_V1.sites.find((s) => s.id === near)!.label;
    expect(
      parseChatMarch(`move 3 from my castle to ${label}`, conquestBoard()),
    ).toEqual({
      from: "P-Castle",
      to: near,
      amount: 3,
    });
  });

  it("rejects a non-adjacent march", () => {
    const far = neighbors("R-Castle")[0]!;
    const label = CONQUEST_LAYOUT_V1.sites.find((s) => s.id === far)!.label;
    expect(
      parseChatMarch(`move 3 from my castle to ${label}`, conquestBoard()),
    ).toBeUndefined();
    expect(
      explainChatMarchFailure(
        `move 3 from my castle to ${label}`,
        conquestBoard(),
      ),
    ).toMatch(/adjacent|border|reach|legal/i);
  });

  it("reads her castle as the palace from an adjacent claimed node", () => {
    const state = conquestBoard();
    const near = neighbors("R-Castle")[0]!;
    const row = state.monuments!.find((m) => m.id === near)!;
    row.owner = "player";
    row.troops = 6;
    row.aliases = placeAliases(row.displayName!, "player", "Ruby");
    expect(parseChatMarch(`move 2 from ${row.displayName} to her castle`, state)).toEqual({
      from: near,
      to: "R-Castle",
      amount: 2,
    });
  });
});

it("offers a smaller march only for unambiguous oversized orders, never as an executable order", () => {
  const board = conquestBoard();
  const near = neighbors("P-Castle")[0]!;
  const site = board.monuments!.find(m => m.name === near)!;
  Object.assign(site, { owner:"player", troops:4, troopCap:6 });
  const order = (n: string) => `move ${n} from my castle to ${site.displayName}`;
  expect(parseChatMarch(order("99"), board)).toBeUndefined();
  expect(smallerMarchPreview(order("99"), board)).toEqual({ from:"P-Castle", to:near, amount:2 });
  for (const n of ["1", "0", "-1", "1.5", "2 or 3"]) expect(smallerMarchPreview(order(n), board)).toBeUndefined();
  site.troops = 6;
  expect(smallerMarchPreview(order("99"), board)).toBeUndefined();
});
