import { rivalCanLaunch } from "./battle-rules.js";
import { acceptsPikemen, marchingTroops } from "./troop-rules.js";
import { rapidFireThreat, roomForMarch, spatiallyReachable, afterAttack, bestReplyScore, monumentValue, readTemper, stagingValue, type BattleState, type Monument } from "./sovereign-engine.js";
import { readRubyCognition } from "./ruby-cognition.js";

// L5. The shortlist Ruby chooses from.
//
// She was previously handed every legal move, flat and unordered — seventy on a
// wide board, with nothing to say which were worth considering. A menu that long
// with no ranking is why her choices sometimes read as arbitrary.
//
// This ranks them and hands her the best few. It does not decide: the validator
// still accepts any legal move she names, so a shortlist guides her without
// caging her. That is the line between this and the engine choosing for her.

export type Candidate = {
  from: string;
  to: string;
  amount: number;
  kind: "attack" | "reinforce";
  reclaim?: boolean;
  utility: number;
  /** What the player's best answer to this move would be worth to them. */
  exposes?: number;
};

const shortlistSize = 14;
// A turn spent moving troops behind her own lines wins nothing. It is worth what
// it enables, less the turn it costs.
const preparationDiscount = 0.55;
// She must always see both kinds of move, or one crowds the other off the list
// entirely and she stops considering it at all.
const reservedForPreparation = 4;

// Seeded, so a given board and state of mind always produce the same shortlist.
// A replay must not diverge because a queen rolled differently the second time.
const mulberry32 = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let drawn = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  drawn = (drawn + Math.imul(drawn ^ (drawn >>> 7), 61 | drawn)) ^ drawn;
  return ((drawn ^ (drawn >>> 14)) >>> 0) / 4294967296;
};

const hash = (value: string) => {
  let result = 2166136261;
  for (let index = 0; index < value.length; index++) result = Math.imul(result ^ value.charCodeAt(index), 16777619);
  return result >>> 0;
};

// Box–Muller from two seeded uniforms.
const gaussian = (next: () => number) => {
  const first = Math.max(next(), Number.EPSILON), second = next();
  return Math.sqrt(-2 * Math.log(first)) * Math.cos(2 * Math.PI * second);
};

// How unpredictable she is this turn. A calm, secure queen is readable; a cornered
// one is genuinely dangerous. This is a tell the player can learn to read, not a
// defect to be tuned away.
export const volatility = (rawCognition: unknown, recentActions: string[] = []) => {
  const mind = readRubyCognition(rawCognition);
  const discipline = mind.caution;
  let sigma = 0.12 * (1 + Math.max(0, mind.desperation)) * (1 - discipline * 0.5);
  // Anti-solvability floor: if her last eight moves have been the same few kinds,
  // she has become predictable and widens her own spread. An exploit-finder meets
  // a queen who varies, with no model involved.
  const window = recentActions.slice(-8);
  if (window.length === 8) {
    const counts = new Map<string, number>();
    for (const action of window) counts.set(action, (counts.get(action) ?? 0) + 1);
    let entropy = 0;
    for (const count of counts.values()) { const share = count / window.length; entropy -= share * Math.log2(share); }
    if (entropy < 0.8) sigma *= 1.5;
  }
  return sigma;
};

export const rankCandidates = (
  state: BattleState,
  rawCognition: unknown,
  attacksBlocked: boolean,
  recentActions: string[] = [],
  adjust?: (candidate: Candidate) => number,
): Candidate[] => {
  const board = state.monuments ?? [];
  const mine = board.filter((monument) => monument.owner === "ruby" && monument.troops > 0);
  const temper = readTemper(rawCognition);
  const stateKey = board.map((monument) => `${monument.name}:${monument.owner}:${monument.troops}`).sort().join("|");
  const next = mulberry32(hash(stateKey));
  const sigma = volatility(rawCognition, recentActions);
  const scored: Candidate[] = [];

  for (const source of mine) for (const target of board) {
    if (target.name === source.name) continue;
    const reinforcing = target.owner === "ruby";
    if (reinforcing && !acceptsPikemen(target)) continue;
    if (!reinforcing && (attacksBlocked || state.protectedFromRuby?.includes(target.name) || !rivalCanLaunch(source.kind, target.kind, target.origin))) continue;

    const mobile=marchingTroops(source);
    if(mobile<1||source.frozenMs!>0)continue;
    const amount = reinforcing
      ? Math.min(roomForMarch(source, target), Math.floor((mobile - target.troops) / 2))
      : mobile <= 2 ? mobile : Math.max(1, Math.floor(mobile * temper.commitment));
    if (amount < 1 || !spatiallyReachable(source,target,state.blockedHexes)) continue;

    const reclaim = !reinforcing && target.origin === "ruby";
    // Reinforcement and attack have to share one scale here, and they are not
    // worth the same thing: moving troops between her own monuments wins nothing
    // this turn, it only prepares. Undiscounted, staging outscored any attack with
    // a negative margin and she spent whole matches shuffling troops rearward.
    const gain = reinforcing
      ? (stagingValue(target) * 1.2 + (source.troops - target.troops) * 2.4) * preparationDiscount
      : monumentValue(target) * temper.valueWeight + (amount - target.troops) * temper.marginWeight + (reclaim ? temper.spite : 0);

    // Look one move ahead, the same way `decideRubyMove` does.
    //
    // This list is what she actually chooses from, and until now it was ranked
    // purely on what a move *wins* — so a capture that took a monument and left
    // her station empty and her castle open ranked top, and the emergency
    // fallback was seeing further than the path she really uses. How heavily the
    // reply counts against the gain is her own wariness, as it is there.
    const exposure = reinforcing
      ? 0
      : bestReplyScore(afterAttack(board, "ruby", source.name, target.name, amount, state), "player", state.nextTurnBlockedHexes);
    const utility = gain - exposure * temper.risk + rapidFireThreat(state, target);

    const candidate: Candidate = {
      from: source.name,
      to: target.name,
      amount,
      kind: reinforcing ? "reinforce" : "attack",
      ...(reclaim ? { reclaim: true } : {}),
      // Shown to her, not just used for the ordering: the number she is ranked by
      // should not hide the thing that moved it.
      ...(exposure > 0 ? { exposes: Number(exposure.toFixed(1)) } : {}),
      utility: Number((utility * (1 + gaussian(next) * sigma)).toFixed(2)),
    };
    // Learned response cost must enter BEFORE shortlist pruning. Otherwise a
    // vulnerable home can be discarded before the predictor ever sees it.
    if (adjust) candidate.utility += adjust(candidate);
    scored.push(candidate);
  }

  const byUtility = (first: Candidate, second: Candidate) => second.utility - first.utility;
  const attacks = scored.filter((candidate) => candidate.kind === "attack").sort(byUtility);
  const preparation = scored.filter((candidate) => candidate.kind === "reinforce").sort(byUtility);
  // Reserve room for preparation rather than letting attacks fill the list, and
  // give the rest to attacks. Whichever pool is short, the other takes the slack.
  const keptPreparation = preparation.slice(0, Math.min(reservedForPreparation, Math.max(shortlistSize - attacks.length, reservedForPreparation)));
  return [...attacks.slice(0, shortlistSize - keptPreparation.length), ...keptPreparation].sort(byUtility);
};
