import { describe, expect, it, vi } from "vitest";
import { diplomaticStinger, playLobbySfx } from "../src/sfx";

describe("diplomaticStinger", () => {
  it("plays deal-broken when any event is a breach", () => {
    expect(
      diplomaticStinger([
        { type: "accepted" },
        { type: "breached" },
      ]),
    ).toBe("deal-broken");
  });

  it("plays deal-sealed on accept or honor", () => {
    expect(diplomaticStinger([{ type: "accepted" }])).toBe("deal-sealed");
    expect(diplomaticStinger([{ type: "honored" }])).toBe("deal-sealed");
  });

  it("stays quiet for proposals and refusals", () => {
    expect(diplomaticStinger([{ type: "proposed" }])).toBeUndefined();
    expect(diplomaticStinger([{ type: "rejected" }])).toBeUndefined();
    expect(diplomaticStinger([])).toBeUndefined();
  });
});

it("loads one clip per overlapping cue and restarts the oldest at the cap", () => {
  const clips: Clip[] = [];
  class Clip {
    paused = true;
    currentTime = 0;
    constructor() { clips.push(this); }
    pause() { this.paused = true; }
    async play() { this.paused = false; }
  }
  vi.stubGlobal("Audio", Clip);
  try {
    playLobbySfx("click");
    expect(clips).toHaveLength(1);
    clips[0].pause();
    clips[0].currentTime = .3;
    playLobbySfx("click");
    expect(clips).toHaveLength(1);
    expect(clips[0].currentTime).toBe(0);
    clips[0].currentTime = .1;
    for (let n = 0; n < 4; n++) playLobbySfx("click");
    expect(clips).toHaveLength(4);
    expect(clips[0].currentTime).toBe(0);
  } finally {
    vi.unstubAllGlobals();
  }
});
