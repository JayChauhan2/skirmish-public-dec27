/**
 * Score one or more downloaded match JSON files.
 *
 *   npm run evaluate-matches -- path/to/a.json path/to/b.json
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  evaluateMatchFiles,
  type MatchEvaluationSummary,
} from "../server/match-evaluation.js";
import { readMatchTrajectoryFile } from "../server/match-trajectory.js";

const paths = process.argv.slice(2);
if (!paths.length) {
  console.error("Usage: npm run evaluate-matches -- <match.json> [more.json]");
  process.exit(1);
}

const files = paths.flatMap((path) => {
  const absolute = resolve(path);
  try {
    const raw = JSON.parse(readFileSync(absolute, "utf8")) as unknown;
    const file = readMatchTrajectoryFile(raw);
    if (!file) {
      console.error(`Skipping unreadable match file: ${absolute}`);
      return [];
    }
    return [file];
  } catch (error) {
    console.error(`Skipping ${absolute}:`, error);
    return [];
  }
});

if (!files.length) {
  console.error("No valid match files to evaluate.");
  process.exit(1);
}

const summary: MatchEvaluationSummary = evaluateMatchFiles(files);
console.log(
  JSON.stringify(
    {
      matches: summary.matches,
      wins: summary.wins,
      losses: summary.losses,
      retreats: summary.retreats,
      unknown: summary.unknown,
      winRate: Number(summary.winRate.toFixed(3)),
      avgPlayerOrders: Number(summary.avgPlayerOrders.toFixed(2)),
      avgDurationSeconds: Number(summary.avgDurationSeconds.toFixed(2)),
      avgPlayerAttackShare: Number(summary.avgPlayerAttackShare.toFixed(3)),
      avgRubyRouteDiversity: Number(summary.avgRubyRouteDiversity.toFixed(2)),
      avgRubyCaptureRate: Number(summary.avgRubyCaptureRate.toFixed(3)),
      forecast: {
        scored: summary.forecast.scored,
        hits: summary.forecast.hits,
        rate: Number(summary.forecast.rate.toFixed(3)),
      },
      evaluations: summary.evaluations.map((row) => ({
        matchId: row.matchId,
        result: row.result,
        replayOk: row.replayOk,
        playerOrders: row.playerOrders,
        durationSeconds: row.durationSeconds,
        forecastRate: Number(row.forecast.rate.toFixed(3)),
      })),
    },
    null,
    2,
  ),
);
