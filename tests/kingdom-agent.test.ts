import { describe, expect, it } from "vitest";
import {
  collectAgentActions,
  humanAgent,
  observeForKingdom,
  scriptedHoldAgent,
} from "../server/kingdom-agent";
import type { MatchMonumentRow } from "../server/match-trajectory";

const board: MatchMonumentRow[] = [
  {
    name: "R-A",
    displayName: "A",
    owner: "ruby",
    origin: "ruby",
    kind: "outpost",
    troops: 1,
  },
  {
    name: "R-Castle",
    displayName: "Palace",
    owner: "ruby",
    origin: "ruby",
    kind: "castle",
    troops: 6,
  },
  {
    name: "P-A",
    displayName: "A",
    owner: "player",
    origin: "player",
    kind: "outpost",
    troops: 4,
  },
];

describe("kingdom agent interface", () => {
  it("builds a per-kingdom observation that hides no board rows but lists rivals", () => {
    const observation = observeForKingdom({
      self: "ruby",
      board,
      kingdoms: ["player", "ruby", "marigold"],
      turnsLeft: 12,
    });
    expect(observation.self).toBe("ruby");
    expect(observation.rivals).toEqual(["player", "marigold"]);
    expect(observation.board).toHaveLength(3);
    expect(observation.turnsLeft).toBe(12);
  });

  it("lets a scripted agent reinforce its thinnest post", async () => {
    const ruby = scriptedHoldAgent("ruby");
    const action = await ruby.decide(
      observeForKingdom({
        self: "ruby",
        board,
        kingdoms: ["player", "ruby"],
      }),
    );
    expect(action).toMatchObject({
      kind: "march",
      from: "R-Castle",
      to: "R-A",
    });
  });

  it("skips humans when collecting simultaneous agent actions", async () => {
    const actions = await collectAgentActions(
      [humanAgent("player"), scriptedHoldAgent("ruby")],
      (id) =>
        observeForKingdom({
          self: id,
          board,
          kingdoms: ["player", "ruby"],
        }),
    );
    expect(actions).toHaveLength(1);
    expect(actions[0]?.id).toBe("ruby");
    expect(actions[0]?.action.kind).toBe("march");
  });
});
