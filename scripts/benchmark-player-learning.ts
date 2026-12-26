// Run with node_modules/.bin/tsx scripts/benchmark-player-learning.ts [games per style].
// Both arms read the identical board, march history and prior mind. Alternate which
// drives each game. This measures decision changes and next-attack forecasts, not wins.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { applyHeadlessMarch } from "../server/headless-match";
import type { MatchMonumentRow } from "../server/match-trajectory";
import { trainPlayer } from "../server/player-network";
import type { MarchEvent } from "../server/player-trajectory";
import { runQueenTurn } from "../server/queen-turn";
import { playerLearning } from "../src/playerLearning";

const styles = ["homes", "outposts", "alternating", "random"] as const;
type Reply = {
  action: string; from?: string; to?: string; amount?: number; mind?: unknown;
  anticipation?: { controller?: string; changedRanking?: boolean; matchedRecommendation?: boolean; forecast: { targets: {name: string; probability: number}[] } };
};
const order = (r: Reply) => JSON.stringify([r.action, r.from, r.to, r.amount]);
const timing = (values: number[]) => {
  values.sort((a,b) => a-b);
  const at = (q: number) => +values[Math.ceil(q * values.length) - 1].toFixed(3);
  return { count: values.length, median: at(.5), p95: at(.95), max: at(1) };
};
let runId = 0;
export async function benchmark(gamesPerStyle = 60) {
  assert(Number.isInteger(gamesPerStyle) && gamesPerStyle > 0 && gamesPerStyle % 2 === 0);
  const id = ++runId;
  const baseline: number[] = [], learned: number[] = [], training: number[] = [];
  const rows = [];
  for (const style of styles) {
    const row = { style, games: gamesPerStyle, pairs: 0, adapted: 0, defenses: 0, trained: 0, changedOrder: 0,
      scored: 0, changedTop: 0, baseHits: 0, learnedHits: 0, baseBrier: 0, learnedBrier: 0 };
    for (let game = 0; game < gamesPerStyle; game++) {
      // Cohorts of six returning games. A new context each match, retained attack samples.
      const memory = playerLearning(`bench-${id}-${style}-${Math.floor(game / 6)}`);
      let seed = 12345 + game;
      const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
      let board: MatchMonumentRow[] = [];
      for (const owner of ["player", "ruby"] as const) for (let i=0; i<13; i++) {
        board.push({name: owner + i, origin: owner, owner, kind: !i ? "castle" : i < 7 ? "home" : "outpost",
          troops: !i ? 12 : 1 + Math.floor(4 * random())});
      }
      const events: MarchEvent[] = [];
      let mind: unknown;
      let previous: Reply[] | undefined;
      // 25 shared turns. Pikemen and marches only. Non-march Ruby actions consume a turn.
      for (let turn=1; turn<=13; turn++) {
        const from = board.filter(m => m.owner === "player" && m.kind !== "home" && m.troops > 0)
          .sort((a,b) => b.troops - a.troops)[0];
        const enemy = board.filter(m => m.owner === "ruby");
        if (!from || !enemy.length) break;
        const kind = style === "alternating" ? (turn % 2 ? "home" : "outpost") :
          style === "homes" ? "home" : "outpost";
        const favored = enemy.filter(m => m.kind === kind);
        const pool = style === "random" || !favored.length || random() < .15 ? enemy : favored;
        const to = pool[Math.floor(random() * pool.length)];
        if (previous) {
          const [a,b] = previous.map(r => r.anticipation?.forecast.targets);
          if (a?.length && b?.length) {
            const brier = (list: typeof a) => 1 + list.reduce((s,t) =>
              s + t.probability ** 2 - (t.name === to.name ? 2*t.probability : 0), 0);
            row.scored++;
            row.changedTop += Number(a[0].name !== b[0].name);
            row.baseHits += Number(a[0].name === to.name);
            row.learnedHits += Number(b[0].name === to.name);
            row.baseBrier += brier(a);
            row.learnedBrier += brier(b);
          }
        }
        const amount = Math.min(from.troops, to.troops + 1);
        const attack = applyHeadlessMarch(board, {actor:"player", from:from.name, to:to.name, amount});
        assert(attack.ok, attack.reason);
        const event: MarchEvent = {seq:turn, kind:"attack", target:to.name,
          targetKind:to.kind as MarchEvent["targetKind"], commitment:amount/from.troops,
          resistance:to.troops/(amount+to.troops)};
        events.push(event);
        memory.observe(event);
        board = attack.board;
        if (turn === 13 || !board.some(m => m.owner === "ruby")) break;
        const state = {mode:"turn", monuments:board, playerEvents:events, playerTurnsLeft:26-2*turn,
          diplomacy:{turn}, mind};
        const replies: Reply[] = [];
        const {samples, context} = memory.snapshot();
        let trained = false;
        for (const arm of (turn + game) % 2 ? [0,1] : [1,0]) {
          const request = structuredClone(state);
          const start = performance.now();
          const preference = arm ? trainPlayer(samples,context) : undefined;
          if (preference) { training.push(performance.now()-start); trained = true; }
          const {status,body} = await runQueenTurn({...request, preference});
          (arm ? learned : baseline).push(performance.now()-start);
          assert.equal(status,200);
          replies[arm] = body as Reply;
        }
        row.pairs++;
        if (trained) row.trained++;
        if (order(replies[0]) !== order(replies[1])) {
          assert(trained, "cold arms diverged");
          row.changedOrder++;
        }
        previous = trained ? replies : undefined;
        const active = replies[game % 2];
        mind = active.mind;
        if (active.action === "move_troops") {
          const move = applyHeadlessMarch(board, {actor:"ruby", from:active.from!, to:active.to!, amount:active.amount!});
          assert(move.ok, move.reason);
          const policy = active.anticipation;
          if (policy?.controller === "predictive" && policy.changedRanking && policy.matchedRecommendation) {
            row.adapted++;
            if (board.some(site => site.name === active.to && site.owner === "ruby")) row.defenses++;
          }
          board = move.board;
        }
      }
    }
    assert(row.scored > 0);
    row.baseBrier /= row.scored;
    row.learnedBrier /= row.scored;
    rows.push(row);
  }
  return {rows, milliseconds:{baseline:timing(baseline), learned:timing(learned), training:timing(training)}};
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  benchmark(Number(process.argv[2] ?? 60)).then(result => console.log(JSON.stringify(result,null,2)));
}
