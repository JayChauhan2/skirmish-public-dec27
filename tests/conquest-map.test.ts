import { describe, expect, it } from "vitest";
import {
  CONQUEST_LAYOUT_V1,
  countConquestHoldings,
  countSideTroops,
  evaluateConquestWinner,
  isAdjacent,
  neighbors,
  producesTroops,
} from "../server/conquest-map";
import { canPlayerMove, canRubyMove } from "../server/battle-rules";
import {
  applyRageToAttackers,
  armRage,
  barracksSpawnBonus,
  canBuildOnNode,
  defenseAt,
  initialConquestUpgrades,
  placeBuilding,
} from "../server/conquest-upgrades";

describe("CONQUEST_LAYOUT_V1", () => {
  it("puts castles on the wide east↔west axis with many neutral nodes between", () => {
    const player = CONQUEST_LAYOUT_V1.sites.find((s) => s.id === "P-Castle")!;
    const ruby = CONQUEST_LAYOUT_V1.sites.find((s) => s.id === "R-Castle")!;
    const nodes = CONQUEST_LAYOUT_V1.sites.filter((s) => s.kind === "node");
    expect(player.x).toBeGreaterThan(20);
    expect(ruby.x).toBeLessThan(-45);
    expect(Math.abs(player.x - ruby.x)).toBeGreaterThan(70);
    expect(Math.abs(player.x - ruby.x)).toBeGreaterThan(
      Math.max(...nodes.map((n) => n.z)) - Math.min(...nodes.map((n) => n.z)),
    );
    expect(nodes.length).toBeGreaterThanOrEqual(24);
    expect(nodes.every((s) => s.owner === "neutral")).toBe(true);
    expect(player.troops).toBe(8);
    expect(ruby.troops).toBe(8);
  });

  it("connects the player castle only to the near east belt", () => {
    const front = neighbors("P-Castle");
    expect(front.length).toBeGreaterThanOrEqual(3);
    expect(isAdjacent("P-Castle", "R-Castle")).toBe(false);
    expect(front.every((id) => id.startsWith("N-"))).toBe(true);
  });

  it("does not produce troops anywhere", () => {
    expect(producesTroops("castle")).toBe(false);
    expect(producesTroops("node")).toBe(false);
    expect(producesTroops("home")).toBe(false);
  });
});

describe("adjacency movement", () => {
  it("lets the player claim an adjacent neutral from the castle", () => {
    const near = neighbors("P-Castle")[0]!;
    expect(
      canPlayerMove(
        { id: "P-Castle", owner: "player", kind: "castle", originOwner: "player" },
        { id: near, owner: "neutral", kind: "node", originOwner: "neutral" },
      ),
    ).toBe(true);
  });

  it("blocks non-adjacent marches", () => {
    const far = neighbors("R-Castle")[0]!;
    expect(
      canPlayerMove(
        { id: "P-Castle", owner: "player", kind: "castle", originOwner: "player" },
        { id: far, owner: "neutral", kind: "node", originOwner: "neutral" },
      ),
    ).toBe(false);
  });

  it("lets ruby march along edges the same way", () => {
    const near = neighbors("R-Castle")[0]!;
    expect(
      canRubyMove(
        { id: "R-Castle", owner: "ruby", kind: "castle", originOwner: "ruby" },
        { id: near, owner: "neutral", kind: "node", originOwner: "neutral" },
      ),
    ).toBe(true);
  });
});

describe("conquest win", () => {
  const board = (owners: Record<string, string>) =>
    CONQUEST_LAYOUT_V1.sites.map((site) => ({
      owner: owners[site.id] ?? site.owner,
    }));

  it("does not award a wipe while neutrals remain", () => {
    expect(evaluateConquestWinner(board({}), { turnsLeft: 10 })).toBe("none");
  });

  it("awards a wipe only when every site is held", () => {
    const allPlayer = Object.fromEntries(
      CONQUEST_LAYOUT_V1.sites.map((s) => [s.id, "player"]),
    );
    expect(evaluateConquestWinner(board(allPlayer), { turnsLeft: 10 })).toBe(
      "player",
    );
  });

  it("uses majority when turns run out", () => {
    const owners: Record<string, string> = {
      "P-Castle": "player",
      "R-Castle": "ruby",
    };
    for (const site of CONQUEST_LAYOUT_V1.sites) {
      if (site.kind !== "node") continue;
      owners[site.id] = site.x > 0 ? "player" : "ruby";
    }
    const holdings = countConquestHoldings(board(owners));
    expect(holdings.player).toBeGreaterThan(0);
    expect(holdings.ruby).toBeGreaterThan(0);
    expect(holdings.neutral).toBe(0);
    expect(evaluateConquestWinner(board(owners), { turnsLeft: 0 })).toBe(
      holdings.player > holdings.ruby
        ? "player"
        : holdings.ruby > holdings.player
          ? "ruby"
          : "ruby",
    );
  });

  it("gives ruby the win on equal holdings at time-up", () => {
    const half = CONQUEST_LAYOUT_V1.sites.map((site, i) => ({
      owner: i % 2 === 0 ? "player" : "ruby",
    }));
    expect(evaluateConquestWinner(half, { turnsLeft: 0 })).toBe("ruby");
  });

  it("ends immediately when either side has no troops left", () => {
    const playerWiped = CONQUEST_LAYOUT_V1.sites.map((site) => ({
      owner: site.owner,
      troops: site.id === "R-Castle" ? 3 : 0,
    }));
    expect(countSideTroops(playerWiped)).toEqual({ player: 0, ruby: 3 });
    expect(evaluateConquestWinner(playerWiped, { turnsLeft: 10 })).toBe("ruby");
    const rubyWiped = CONQUEST_LAYOUT_V1.sites.map((site) => ({
      owner: site.owner,
      troops: site.id === "P-Castle" ? 2 : 0,
    }));
    expect(countSideTroops(rubyWiped)).toEqual({ player: 2, ruby: 0 });
    expect(evaluateConquestWinner(rubyWiped, { turnsLeft: 10 })).toBe("player");
  });
});

describe("conquest upgrades", () => {
  it("places a watchtower once on an owned node", () => {
    const nodeId = neighbors("P-Castle")[0]!;
    let state = initialConquestUpgrades();
    expect(
      canBuildOnNode(state, "player", "watchtower", nodeId, {
        owner: "player",
        kind: "node",
      }),
    ).toBe(true);
    state = placeBuilding(state, "player", "watchtower", nodeId)!;
    expect(defenseAt(state, nodeId)).toBe(2);
    const other = neighbors("P-Castle").find((id) => id !== nodeId)!;
    expect(
      canBuildOnNode(state, "player", "watchtower", other, {
        owner: "player",
        kind: "node",
      }),
    ).toBe(false);
  });

  it("barracks boost castle spawn and rage buffs one march", () => {
    const nodeId = neighbors("P-Castle")[0]!;
    let state = placeBuilding(
      initialConquestUpgrades(),
      "player",
      "barracks",
      nodeId,
    )!;
    expect(barracksSpawnBonus(state, "player")).toBe(1);
    state = armRage(state)!;
    const hit = applyRageToAttackers(state, 4);
    expect(hit.attackers).toBe(6);
    expect(hit.state.rageArmed).toBe(false);
    expect(armRage(hit.state)).toBeUndefined();
  });
});
