/**
 * Replay a downloaded match JSON with no browser and no 3D map.
 *
 *   npm run replay-match -- path/to/skirmish-match-....json
 */

import { resolve } from "node:path";
import { replayMatchFile } from "../server/headless-match.js";

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: npm run replay-match -- <match.json>");
  process.exit(1);
}

const absolute = resolve(filePath);
const replay = replayMatchFile(absolute);
if (!replay) {
  console.error(`Could not load or parse match file: ${absolute}`);
  process.exit(1);
}

console.log(
  JSON.stringify(
    {
      path: absolute,
      ok: replay.ok,
      matchedFile: replay.matchedFile,
      result: replay.result,
      steps: replay.steps.length,
      closing: replay.closing.map((row) => ({
        name: row.name,
        owner: row.owner,
        troops: row.troops,
        displayName: row.displayName,
      })),
    },
    null,
    2,
  ),
);

process.exit(replay.ok ? 0 : 2);
