import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { localRuby } from "../src/localRuby";

const workers: FakeWorker[] = [];
class FakeWorker {
  constructor() { workers.push(this); }
  terminate = vi.fn();
  postMessage = vi.fn();
  onerror!: () => void;
  onmessage!: (message: unknown) => void;
  answer(body: unknown) {
    this.onmessage({ data: { id: this.postMessage.mock.calls[0][0].id, body } });
  }
}
beforeEach(() => {
  workers.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal("Worker", FakeWorker);
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it("retries the same snapshot and ignores stale or duplicate replies", async () => {
  const report = vi.fn();
  const engine = localRuby(report);
  const state = { mode: "chat" as const, terms: { payment: 2 } };
  const result = engine.think(state);
  state.terms.payment = 12;
  workers[0].onerror();
  await vi.advanceTimersByTimeAsync(1);
  expect(workers[1].postMessage.mock.calls[0][0].state.terms.payment).toBe(2);
  workers[0].answer({ reply: "late" });
  workers[0].onerror();
  workers[1].answer({ reply: "accepted" });
  workers[1].answer({ reply: "duplicate" });
  expect(await result).toEqual({ reply: "accepted" });
  expect(report).toHaveBeenCalledExactlyOnceWith({ mode:"chat", retried:true, failed:false, elapsedMs:1 });
  expect(vi.getTimerCount()).toBe(0);
});
it("bounds two silent attempts to four seconds and accepts the next order", async () => {
  const report = vi.fn();
  const engine = localRuby(report);
  const result = expect(engine.think({ mode:"turn" })).rejects.toThrow("unavailable");
  await vi.advanceTimersByTimeAsync(4000);
  await result;
  expect(workers).toHaveLength(2);
  expect(report).toHaveBeenCalledExactlyOnceWith({ mode:"turn", elapsedMs:4000, retried:true, failed:true });
  const next = engine.think({ mode:"turn" });
  workers[2].answer({ action:"wait" });
  expect(await next).toEqual({ action:"wait" });
});
it("rejects malformed decisions and never restarts a closed match", async () => {
  const report = vi.fn();
  const engine = localRuby(report);
  const result = engine.think({ mode:"turn" });
  workers[0].answer({ action:"move_troops", from:"A", to:"B", amount:-1 });
  await vi.advanceTimersByTimeAsync(1);
  workers[1].answer(null);
  await expect(result).rejects.toThrow("unavailable");
  const last = engine.think({mode:"chat"});
  engine.close();
  await expect(last).rejects.toThrow("unavailable");
  await expect(engine.think({mode:"turn"})).rejects.toThrow("unavailable");
  expect(workers).toHaveLength(3);
  expect(report).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
});

it("loads the opponent before the first order without spending a turn or recording a decision", async () => {
  const report = vi.fn();
  const engine = localRuby(report);
  engine.warm();
  engine.warm();
  expect(workers).toHaveLength(1);
  expect(workers[0].postMessage).not.toHaveBeenCalled();
  expect(report).not.toHaveBeenCalled();
  const result = engine.think({mode:"turn"});
  workers[0].answer({action:"wait"});
  await expect(result).resolves.toEqual({action:"wait"});
  expect(report).toHaveBeenCalledTimes(1);
  engine.close();
  engine.warm();
  expect(workers).toHaveLength(1);
});

it("runs the same local opponent when worker creation is blocked", async () => {
  vi.useRealTimers();
  vi.stubGlobal("Worker", class { constructor() { throw new Error("Worker blocked"); } });
  const report = vi.fn();
  const engine = localRuby(report);
  const result = await engine.think({ mode: "turn", struck: true, ignored: true, playerTurnsLeft: 12,
    liveContext: { tacticalSearch: true }, monuments: [
      { name:"R-M", owner:"ruby", kind:"outpost", troops:4, position:{x:10,z:10} },
      { name:"P-B", owner:"player", kind:"outpost", troops:1, position:{x:12,z:10} },
    ] });
  expect(result).toMatchObject({action:"move_troops",from:"R-M",to:"P-B"});
  expect(report).toHaveBeenCalledWith(expect.objectContaining({retried:true,failed:false}));
  engine.close();
});

it("keeps a late forecast separate from the actual turn and its timing sample", async () => {
  const report = vi.fn();
  const engine = localRuby(report);
  engine.warm();
  const forecast = engine.preview({opponent:"Lord Cinder"});
  const worker = workers[0];
  expect(worker.postMessage.mock.calls[0][0].state.mode).toBe("preview");
  const order = engine.think({mode:"turn"});
  await vi.advanceTimersByTimeAsync(181);
  expect(await forecast).toBeUndefined();
  worker.answer({action:"move_troops", from:"O", to:"A", amount:2});
  expect(report).not.toHaveBeenCalled();
  expect(worker.terminate).not.toHaveBeenCalled();
  worker.onmessage({data:{id:worker.postMessage.mock.calls[1][0].id,body:{action:"wait"}}});
  expect(await order).toEqual({action:"wait"});
  expect(report).toHaveBeenCalledTimes(1);
  expect(vi.getTimerCount()).toBe(0);
  engine.close();
});

it.each(["", "I’ll spare A if", "Your price is undefined.", "I can send…", "�", null])("discards broken speech %j with its side effects", async reply => {
  const engine = localRuby();
  const result = engine.think({mode:"chat", message:"what do you want?"});
  workers[0].answer({reply, endsTurn:true, battleOutcome:"defeat"});
  await vi.advanceTimersByTimeAsync(1);
  expect(workers[1].postMessage.mock.calls[0][0].state).toEqual(workers[0].postMessage.mock.calls[0][0].state);
  workers[1].answer({reply:"Leave my guards alone."});
  expect(await result).toEqual({reply:"Leave my guards alone."});
  engine.close();
});

it("recovers a stalled letter on a fresh worker without waiting for the turn budget",async()=>{
  const report=vi.fn();
  const engine=localRuby(report);
  const result=engine.think({mode:"chat",message:"that was hilarious"});
  await vi.advanceTimersByTimeAsync(181);
  expect(workers[0].terminate).toHaveBeenCalledOnce();
  workers[0].answer({reply:"Late.",endsTurn:true});
  workers[1].answer({reply:"A decent joke. I’ll take it off your bill."});
  expect(await result).toEqual({reply:"A decent joke. I’ll take it off your bill."});
  expect(report).toHaveBeenCalledExactlyOnceWith({mode:"chat",elapsedMs:181,retried:true,failed:false});
  engine.close();
});
