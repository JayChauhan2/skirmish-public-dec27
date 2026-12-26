import { describe, expect, it } from "vitest";
import {
  resolveDirectorBeat,
  type DirectorBeatSnapshot,
} from "../server/director-beats";

const snap = (
  overrides: Partial<DirectorBeatSnapshot> = {},
): DirectorBeatSnapshot => ({
  turn: 3,
  player: 7,
  ruby: 7,
  endgamePhase: "contest",
  pressureOn: "none",
  termsOnTable: false,
  faithBroken: false,
  ...overrides,
});

describe("resolveDirectorBeat", () => {
  it("stays quiet on the first sample", () => {
    expect(resolveDirectorBeat(undefined, snap())).toBeNull();
  });

  it("fires FIELD FLIPS when the lead changes hands", () => {
    const beat = resolveDirectorBeat(
      snap({ player: 8, ruby: 6 }),
      snap({ player: 6, ruby: 8 }),
    );
    expect(beat?.id).toBe("field_flips");
    expect(beat?.line).toBe("YOU LOST THE LEAD");
  });

  it("fires PRESSURE ON YOU when she widens a lead of 2+", () => {
    const beat = resolveDirectorBeat(
      snap({ player: 7, ruby: 7 }),
      snap({ player: 5, ruby: 9 }),
    );
    expect(beat?.id).toBe("pressure_on_you");
    expect(beat?.line).toBe("YOU TRAIL BY 4 POINTS");
  });

  it("fires YOU PUSH when you widen a lead of 2+", () => {
    const beat = resolveDirectorBeat(
      snap({ player: 7, ruby: 7 }),
      snap({ player: 9, ruby: 5 }),
    );
    expect(beat?.id).toBe("you_push");
    expect(beat?.line).toBe("YOU LEAD BY 4 POINTS");
  });

  it("fires SIEGE / LAST STAND urgently when endgame enters", () => {
    expect(
      resolveDirectorBeat(
        snap({ player: 6, ruby: 8 }),
        snap({
          player: 4,
          ruby: 10,
          endgamePhase: "siege",
          pressureOn: "player",
        }),
        { lastBeatTurn: 3 },
      )?.line,
    ).toContain("Taking a stronghold");

    expect(
      resolveDirectorBeat(
        snap({ player: 4, ruby: 10, endgamePhase: "siege", pressureOn: "player" }),
        snap({
          player: 1,
          ruby: 13,
          endgamePhase: "last_stand",
          pressureOn: "player",
          turn: 4,
        }),
        { lastBeatTurn: 3 },
      )?.line,
    ).toBe("Defend your last site");
  });

  it("fires TERMS ON TABLE when deals appear", () => {
    expect(
      resolveDirectorBeat(snap(), snap({ termsOnTable: true }))?.id,
    ).toBe("terms_on_table");
  });

  it("fires BREAK OF FAITH on a breach pulse", () => {
    expect(
      resolveDirectorBeat(snap(), snap({ faithBroken: true }))?.id,
    ).toBe("break_of_faith");
  });

  it("respects a 3-turn cooldown for non-urgent beats", () => {
    expect(
      resolveDirectorBeat(
        snap({ player: 7, ruby: 7, turn: 5 }),
        snap({ player: 5, ruby: 9, turn: 5 }),
        { lastBeatTurn: 4 },
      ),
    ).toBeNull();

    expect(
      resolveDirectorBeat(
        snap({ player: 7, ruby: 7, turn: 8 }),
        snap({ player: 5, ruby: 9, turn: 8 }),
        { lastBeatTurn: 4 },
      )?.id,
    ).toBe("pressure_on_you");
  });
});

it("does not promise a comeback outside the remaining turns", () => {
  const line = (ruby: number) => resolveDirectorBeat(snap(), snap({
    sharedTurns:5, player:10, ruby, endgamePhase:"siege", pressureOn:"player",
  }))?.line;
  expect(line(22)).toContain("just to tie");
  expect(line(24)).toContain("won’t close");
});
