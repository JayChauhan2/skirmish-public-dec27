import { sampleLimit, siteKinds, validSample, type AttackSample } from "../server/player-network";
import { followsFrom, validChoice, type MarchEvent, type Choice, type ThreatForecast } from "../server/player-trajectory";
import { playtestCampaign, playtestTesterId } from "./playtestLedger";

const memory = new Map<string, AttackSample[]>();
const learningKey = () => "skirmish-learning-v1:" + (playtestCampaign() ? playtestTesterId() : "local");

export function playerLearning(key = learningKey()) {
  let samples = memory.get(key) ?? [];
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? "[]");
    if (!memory.has(key) && Array.isArray(saved)) samples = saved.slice(-sampleLimit).filter(validSample);
  } catch { /* Storage is optional. */ }
  let context: AttackSample = [3, 5, 5, 0];
  function observe(event: MarchEvent) {
    if (event.kind !== "attack") return;
    const kind = siteKinds.indexOf(event.targetKind);
    const next: AttackSample = [kind, Math.round(event.commitment * 10), Math.round(event.resistance * 10), 0];
    if (!validSample(next)) return;
    const sample: AttackSample = [context[0], context[1], context[2], kind];
    context = next;
    samples = [...samples, sample].slice(-sampleLimit);
    try {
      localStorage.setItem(key, JSON.stringify(samples));
      memory.delete(key);
    } catch { memory.set(key, samples); }
  }
  return { observe, snapshot: () => ({ samples, context }) };
}

const replies = new Map<string, boolean[]>();
const choices = new Map<string, Choice>();
function historyFor(replyKey: string) {
  let prior = replies.get(replyKey) ?? [];
  try {
    const stored = JSON.parse(localStorage.getItem(replyKey) ?? "[]");
    if (!replies.has(replyKey) && Array.isArray(stored) && stored.every(v => typeof v === "boolean"))
      prior = stored.slice(-16);
  } catch { /* Private storage can be unavailable. */ }
  // Freeze the prior at battle start. Current replies are already in playerEvents.
  let history = prior;
  return { prior, add(hit: boolean) {
    history = [...history, hit].slice(-16);
    try {
      localStorage.setItem(replyKey, JSON.stringify(history));
      replies.delete(replyKey);
    } catch { replies.set(replyKey, history); }
  }};
}

// New rivals start with the player's general habits and learn their own matchup.
export function rivalLearning(opponent: string, key = learningKey()) {
  const shared = playerLearning(key);
  const personal = playerLearning(key + ":" + opponent);
  const choiceKey = key + ":" + opponent + ":choice";
  let choice = choices.get(choiceKey);
  try {
    const saved = JSON.parse(localStorage.getItem(choiceKey) ?? "null");
    if (!choice && validChoice(saved)) choice = saved;
  } catch { /* Match learning also works without storage. */ }
  const prefix = key + ":" + opponent + ":";
  const retakes = historyFor(prefix + "retakes");
  const chains = { attack: historyFor(prefix + "attackChains"), reinforce: historyFor(prefix + "reinforceChains") };
  let previous: MarchEvent | undefined;
  return {
    observe(event: MarchEvent, options?: ThreatForecast["targets"]) {
      // One softmax gradient step against the alternatives available before this attack.
      // A forced choice tells us nothing about preference.
      if (event.kind === "attack" && options && options.length > 1) {
        const chosen = options.find(o => o.name === event.target)?.features;
        if (chosen && options.every(o => o.features)) {
          const update = (k: number) => {
            if (options.every(o => o.features![k] === chosen[k])) return choice?.[k] ?? 0;
            const expected = options.reduce((sum,o) => sum + o.probability * o.features![k], 0);
            return Math.max(-1, Math.min(1, .85 * (choice?.[k] ?? 0) + .3 * (chosen[k] - expected)));
          };
          choice = [update(0),update(1),update(2)];
          try {
            localStorage.setItem(choiceKey, JSON.stringify(choice));
            choices.delete(choiceKey);
          } catch { choices.set(choiceKey, choice); }
        }
      }
      shared.observe(event);
      personal.observe(event);
      const hit = followsFrom(previous, event);
      if (previous && hit !== undefined) chains[previous.kind].add(hit);
      previous = event;
      if (event.contested) retakes.add(event.kind === "attack" && event.target === event.contested);
    },
    snapshot: () => ({ ...shared.snapshot(), personal: personal.snapshot().samples, retakes: retakes.prior, choice,
      chains: { attack: chains.attack.prior, reinforce: chains.reinforce.prior } }),
  };
}
