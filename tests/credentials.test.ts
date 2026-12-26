import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgetCredentialsVerdict,
  modelAnsweredEmpty,
  modelCredentialsRefused,
  runQueenTurn,
} from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";

// The blind spot behind "the whole game plays without a key".
//
// It is the right property and it has one bad consequence: a key that is
// configured and rejected looks exactly like no key at all. Every path degrades
// on purpose, `ask` swallows the failure on purpose, and the game runs happily
// on its deterministic answers while everyone believes a model is driving.
//
// That was not hypothetical. The key in `.env.local` returns 401, and the only
// symptom was Ruby sounding a little flat.

const board = [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 20, kind: "castle" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
];
const diplomacy = { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } };

const answering = (status: number) =>
  vi.stubGlobal("fetch", async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => (status === 200 ? { choices: [{ message: { content: "{}" } }] } : { error: "no" }),
  }));

const turn = () => runQueenTurn({ mode: "turn", monuments: board, diplomacy }, "a-key");

beforeEach(() => { forgetReadings(); forgetCredentialsVerdict(); });
afterEach(() => vi.unstubAllGlobals());

describe("a key the provider will not accept", () => {
  it("is remembered rather than shrugged off", async () => {
    answering(401);
    expect(modelCredentialsRefused()).toBeUndefined();
    await turn();
    expect(modelCredentialsRefused(), "a rejected key left no trace at all").toBeTruthy();
    expect(modelCredentialsRefused()).toContain("401");
  });

  it("is reported once, not on every turn for the rest of the match", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    answering(401);
    await turn();
    await turn();
    await turn();
    expect(warn.mock.calls.length).toBe(1);
    warn.mockRestore();
  });

  it("still lets the match play, because a broken key is not a broken game", async () => {
    answering(403);
    const result = await turn();
    expect(result.status).toBe(200);
    expect((result.body as { reply?: string }).reply?.length).toBeGreaterThan(0);
  });
});

// The failure that will happen next. `deepseek-v4-flash` is the default model
// id and has never been reached, because authentication fails before the model
// name is ever looked at. A wrong model id fails exactly like a wrong key —
// silently, into the fallbacks — so it has to be caught by the same net.
describe("a request the provider will not accept", () => {
  it("names the model as the likely cause", async () => {
    answering(404);
    await turn();
    expect(modelCredentialsRefused()).toContain("model name");
  });

  it("catches a rejected request as well as a rejected key", async () => {
    answering(400);
    await turn();
    expect(modelCredentialsRefused()).toBeTruthy();
  });
});

describe("failures that are not about credentials", () => {
  // A provider having a bad minute is not a misconfiguration, and crying wolf
  // about it would make the real warning worthless.
  it("says nothing about the key when the provider is merely unwell", async () => {
    answering(500);
    await turn();
    expect(modelCredentialsRefused()).toBeUndefined();
  });

  it("says nothing when the call times out", async () => {
    vi.stubGlobal("fetch", async () => { throw new Error("aborted"); });
    await turn();
    expect(modelCredentialsRefused()).toBeUndefined();
  });

  // Rate limiting passes on its own and is nobody's mistake. Warning about it
  // would teach whoever sees the warning to ignore it.
  it("says nothing when the provider is merely rate limiting", async () => {
    answering(429);
    await turn();
    expect(modelCredentialsRefused()).toBeUndefined();
  });

  it("says nothing when the key works", async () => {
    answering(200);
    await turn();
    expect(modelCredentialsRefused()).toBeUndefined();
  });
});

// Found the day the key finally worked: a reasoning model can return HTTP 200
// with `content: ""`. Not a refusal, so the credential net never fired, and the
// empty string slipped past `?? "{}"` into every caller's JSON.parse.
describe("a model that answers with nothing", () => {
  const saying = (content: string) =>
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      status: 200,
      json: async () => ({ choices: [{ message: { content, reasoning_content: "thinking..." } }] }),
    }));

  it("is noticed rather than parsed", async () => {
    saying("");
    await turn();
    expect(modelAnsweredEmpty(), "an empty 200 left no trace").toBeTruthy();
  });

  it("is noticed when the answer is only whitespace", async () => {
    saying("   \n  ");
    await turn();
    expect(modelAnsweredEmpty()).toBeTruthy();
  });

  it("is reported once, not every turn", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    saying("");
    await turn();
    await turn();
    expect(warn.mock.calls.length).toBe(1);
    warn.mockRestore();
  });

  it("still lets the match play", async () => {
    saying("");
    const result = await turn();
    expect(result.status).toBe(200);
  });

  it("says nothing when the model answers properly", async () => {
    saying('{"action":"wait","reason":"holding"}');
    await turn();
    expect(modelAnsweredEmpty()).toBeUndefined();
  });
});
