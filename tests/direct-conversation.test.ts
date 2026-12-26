import { describe, expect, it, vi } from "vitest";
import { runQueenTurn } from "../server/queen-turn";
import { forgetReadings } from "../server/ruby-gate";

const monuments = [
  { name: "Empress Ruby Palace", owner: "ruby", troops: 9, kind: "castle" },
  { name: "S7", id: "S7", owner: "ruby", troops: 4, kind: "outpost" },
  { name: "Your Castle", owner: "player", troops: 9, kind: "castle" },
  { name: "S1", id: "S1", owner: "player", troops: 5, kind: "outpost" },
];

const chat = (message: string, key?: string, mind?: unknown) => runQueenTurn({
  mode: "chat", message, monuments,
  diplomacy: { turn: 3, deals: [], history: [], memory: { playerHonoredDeals: 0, playerBrokeDeals: 0 } },
  mind,
}, key);

describe("direct conversation routing", () => {
  it("answers normal speech without the diplomacy refusal", async () => {
    forgetReadings();
    const result = await chat("What do you think of this war so far?");
    expect((result.body as { reply: string }).reply).not.toMatch(/not clearly enough|plain terms/i);
  });

  it("treats short human reactions as conversation", async () => {
    forgetReadings();
    for (const message of ["yo", "?", "what bro"]) {
      const result = await chat(message);
      expect((result.body as { reply: string }).reply).not.toMatch(/speak plainly|plain terms/i);
    }
  });

  it("uses one model call for a taunt", async () => {
    forgetReadings();
    const fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ reply: "Talk if you must. I am watching S1." }) } }] }),
    }));
    vi.stubGlobal("fetch", fetch);
    const result = await chat("You cannot possibly beat me.", "test-key");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect((result.body as { reply: string; chat: { source: string } }).reply).toBe("Talk if you must. I am watching Outpost S1.");
    expect((result.body as { chat: { source: string } }).chat.source).toBe("model");
    vi.unstubAllGlobals();
  });

  it("lets personal questions reach the chat model instead of the rules manual", async () => {
    forgetReadings();
    const fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ choices: [{ message: { content: JSON.stringify({ reply: "Of course. I do more than sit here looking expensive." }) } }] }),
    }));
    vi.stubGlobal("fetch", fetch);
    const result = await chat("can you fight?", "test-key");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect((result.body as { reply: string }).reply).toBe("Of course. I do more than sit here looking expensive.");
    vi.unstubAllGlobals();
  });

  it("does not turn a failed chat request into a stock taunt", async () => {
    forgetReadings();
    vi.stubGlobal("fetch", async () => ({ ok: false, status: 503, json: async () => ({}) }));
    const result = await chat("damn lol", "test-key");
    expect((result.body as { reply: string }).reply).toBe("I lost the thread. Say that again.");
    vi.unstubAllGlobals();
  });

  it("gives the next reply the recent exchange", async () => {
    forgetReadings();
    const prompts: string[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      prompts.push(JSON.parse(String(init.body)).messages[0].content);
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ reply: "I am here." }) } }] }) };
    });
    const first = await chat("yo", "test-key");
    const mind = (first.body as { mind: unknown }).mind;
    await chat("how are you?", "test-key", mind);
    expect(prompts[1]).toContain("Player: yo");
    expect(prompts[1]).toContain("Ruby: I am here.");
    vi.unstubAllGlobals();
  });

  it("answers a question about the first message from conversation memory", async () => {
    forgetReadings();
    const first = await chat("hi");
    const mind = (first.body as { mind: unknown }).mind;
    const second = await chat("what was the first thing i said to you", undefined, mind);
    expect((second.body as { reply: string; chat: { source: string } }).reply).toBe("The first thing you said was: “hi”");
    expect((second.body as { chat: { source: string } }).chat.source).toBe("memory");
  });

  it("can use a dedicated model for conversation", async () => {
    forgetReadings();
    let requestedModel = "";
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      requestedModel = JSON.parse(String(init.body)).model;
      return { ok: true, json: async () => ({ choices: [{ message: { content: JSON.stringify({ reply: "I am listening." }) } }] }) };
    });
    await runQueenTurn({ mode: "chat", message: "yo", monuments, diplomacy: { turn: 3, deals: [], history: [], memory: {} } }, {
      apiKey: "test-key", endpoint: "https://example.test/chat", model: "strategist", chatModel: "chatter",
    });
    expect(requestedModel).toBe("chatter");
    vi.unstubAllGlobals();
  });

  it("leaves a truce request on the diplomacy route", async () => {
    forgetReadings();
    const result = await chat("I request a truce for 2 turns.");
    expect((result.body as { diplomacy?: { deals?: unknown[] } }).diplomacy?.deals).toHaveLength(1);
  });
});
