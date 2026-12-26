import { expect, it } from "vitest";
import { benchmark } from "../scripts/benchmark-player-learning";

it("replays identical paired decisions with fresh profiles and no timing assumptions", async () => {
  const { rows, milliseconds } = await benchmark(2);
  expect((await benchmark(2)).rows).toEqual(rows);
  expect(rows).toHaveLength(4);
  for (const row of rows) {
    expect(row.pairs - row.trained).toBe(row.style === "outposts" ? 2 : 5);
    expect(row.scored).toBeGreaterThan(0);
    expect(row.scored).toBeLessThanOrEqual(row.trained);
    expect(row.changedOrder).toBeLessThanOrEqual(row.trained);
    expect(row.adapted).toBeGreaterThan(0);
    expect(row.adapted).toBeLessThanOrEqual(row.pairs);
    expect(row.defenses).toBeLessThanOrEqual(row.adapted);
  }
  expect(milliseconds.baseline.count).toEqual(milliseconds.learned.count);
  expect(milliseconds.training.count).toEqual(rows.reduce((s,r) => s+r.trained,0));
});
