/**
 * Build a training corpus JSON from downloaded match files.
 *
 *   npm run build-match-corpus -- out.json path/to/a.json path/to/b.json
 */

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { buildMatchCorpus, rubyCorpusExamples } from "../server/match-corpus.js";
import { readMatchTrajectoryFile } from "../server/match-trajectory.js";

const [outPath, ...inputs] = process.argv.slice(2);
if (!outPath || !inputs.length) {
  console.error(
    "Usage: npm run build-match-corpus -- <out.json> <match.json> [more.json]",
  );
  process.exit(1);
}

const files = inputs.flatMap((path) => {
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
  console.error("No valid match files for the corpus.");
  process.exit(1);
}

const corpus = buildMatchCorpus(files);
const absoluteOut = resolve(outPath);
writeFileSync(absoluteOut, JSON.stringify(corpus, null, 2), "utf8");
console.log(
  JSON.stringify(
    {
      out: absoluteOut,
      matches: corpus.matches,
      exampleCount: corpus.exampleCount,
      rubyExamples: rubyCorpusExamples(corpus).length,
    },
    null,
    2,
  ),
);
