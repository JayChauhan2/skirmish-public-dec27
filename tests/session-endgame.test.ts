import { describe, expect, it } from "vitest";
import {
  canDemandPlayerSurrender,
  canOpenSurrender,
  endgameFromBattle,
  resolveEndgame,
  surrenderPending,
} from "../server/session-endgame";

describe("resolveEndgame", () => {
  it("stays contest while the board is even or thin", () => {
    expect(resolveEndgame({ player: 5, ruby: 5 }).phase).toBe("contest");
    expect(resolveEndgame({ player: 1, ruby: 1 }).phase).toBe("contest");
  });

  it("enters siege when one side holds two-thirds and the trailer still has ground", () => {
    // 14 monuments → siege line ceil(14 * 2/3) = 10
    const siege = resolveEndgame({ player: 4, ruby: 10 });
    expect(siege.phase).toBe("siege");
    expect(siege.pressureOn).toBe("player");
    expect(siege.banner).toBe("YOU’RE BEHIND");
    expect(siege.surrenderOpener).toBe("player");
    expect(canOpenSurrender("player", siege)).toBe(true);
    expect(canOpenSurrender("ruby", siege)).toBe(false);
    expect(canDemandPlayerSurrender(siege)).toBe(true);
  });

  it("blocks the winner from offering surrender during siege", () => {
    const siege = resolveEndgame({ player: 10, ruby: 4 });
    expect(siege.phase).toBe("siege");
    expect(siege.pressureOn).toBe("ruby");
    expect(canOpenSurrender("player", siege)).toBe(false);
    expect(canOpenSurrender("ruby", siege)).toBe(true);
    expect(canDemandPlayerSurrender(siege)).toBe(false);
  });

  it("enters last stand when the trailer is down to one holding", () => {
    const last = resolveEndgame({ player: 1, ruby: 13 });
    expect(last.phase).toBe("last_stand");
    expect(last.banner).toBe("YOUR LAST SITE");
    expect(last.surrenderOpener).toBe("player");

    const theirs = resolveEndgame({ player: 13, ruby: 1 });
    expect(theirs.phase).toBe("last_stand");
    expect(theirs.banner).toBe("ONE ENEMY SITE LEFT");
    expect(theirs.surrenderOpener).toBe("ruby");
  });

  it("becomes sued for peace when surrender terms are pending", () => {
    const sued = resolveEndgame({
      player: 4,
      ruby: 10,
      pendingSurrender: true,
    });
    expect(sued.phase).toBe("sued_for_peace");
    expect(sued.banner).toBe("SURRENDER OFFER");
    expect(sued.surrenderOpener).toBe("either");
  });
});

describe("endgameFromBattle", () => {
  it("reads holdings and pending surrender deals from battle/diplomacy", () => {
    const battle = {
      monuments: [
        ...Array.from({ length: 10 }, (_, i) => ({
          owner: "ruby" as const,
          name: `R${i}`,
        })),
        ...Array.from({ length: 4 }, (_, i) => ({
          owner: "player" as const,
          name: `P${i}`,
        })),
      ],
    };
    expect(endgameFromBattle(battle).phase).toBe("siege");

    const withDeal = endgameFromBattle(battle, {
      deals: [
        {
          status: "proposed",
          clauses: [{ kind: "surrender" }],
        },
      ],
    });
    expect(withDeal.phase).toBe("sued_for_peace");
    expect(surrenderPending({ deals: [{ status: "proposed", clauses: [{ kind: "surrender" }] }] })).toBe(
      true,
    );
  });
});
