import { expect, it, vi } from "vitest";
import { frameReport, mapFrame, mapLoading } from "../src/playtestSession";
import { measureBattles } from "../server/playtest-metrics";

it("omits hidden and non-playing frame intervals", () => {
  vi.stubGlobal("document", { hidden: false });
  try {
    mapLoading();
    const t = performance.now();
    mapFrame(t, "webgl2", true);
    mapFrame(t + 16, "webgl2", true);
    mapFrame(t + 70, "webgl2", true);
    mapFrame(t + 80, "webgl2", false);
    mapFrame(t + 2000, "webgl2", true);
    vi.stubGlobal("document", { hidden: true });
    mapFrame(t + 3000, "webgl2", true);
    expect(frameReport()).toMatchObject({ intervals: 2, over50: 1 });
  } finally { vi.unstubAllGlobals(); }
});

it("excludes absent predictions and older matches from new metrics", () => {
  const report = measureBattles([1, 0].map(version => ({
    match_id: String(version), practice: false, commands: [
      { name: "turn_start" }, { name: "order_rejected" },
      ...[true, false, null].map(matched => ({ name: "prediction_check", detail: { matched } })),
      { name: "match_summary", detail: { telemetryVersion: 2, sessionMetricsVersion: version,
        exhibition: false, turnsPlayed: 1 } },
    ],
  })));
  expect(report.lines.join(" ")).toContain("rejected orders 1/1");
  expect(report.lines.join(" ")).toContain("scored predictions 1/2");
});
