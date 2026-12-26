// Keep the worker with its caller. A lobby can outlive a deployment.
import { completeReply } from "../server/letter-integrity";
import RivalWorker from "./ruby.worker.ts?worker&inline";

export type DecisionSample = {
  mode: "chat" | "turn";
  elapsedMs: number;
  retried: boolean;
  failed: boolean;
};

function usable(mode: DecisionSample["mode"], body: unknown) {
  if (!body || typeof body !== "object") return false;
  const { reply, action, at, from, to, amount } = body as Record<string, unknown>;
  if (mode === "chat") return completeReply(reply);
  if (action === "wait") return true;
  if (action === "close_bridge") return typeof at === "string" && !!at;
  if (!from || !to || typeof from !== "string" || typeof to !== "string" || from === to) return false;
  return action === "arrow_attack" ||
    (action === "move_troops" && typeof amount === "number" && Number.isSafeInteger(amount) && amount > 0);
}

// One worker per match. A stalled engine cannot hold the player's turn hostage.
export function localRuby(report?: (sample: DecisionSample) => void) {
  let worker: Worker | undefined;
  let sequence = 0;
  let closed = false;
  const pending = new Map<number, (body?: unknown) => void>();
  function discard() {
    const old = worker;
    worker = undefined;
    old?.terminate();
    for (const finish of pending.values()) finish();
  }
  function close() {
    closed = true;
    discard();
  }
  function ensureWorker() {
    if (worker) return worker;
    const current = new RivalWorker();
    worker = current;
    current.onmessage = ({ data }) => {
      if (current === worker) pending.get(data?.id)?.(data.body);
    };
    current.onerror = current.onmessageerror = () => {
      if (current === worker) discard();
    };
    return current;
  }
  function warm() {
    if (closed) return;
    try { ensureWorker(); } catch { /* A real order will retry and report availability. */ }
  }
  function attempt(state: unknown, timeout: number, preview = false) {
    return new Promise<unknown>(resolve => {
      const active = ensureWorker();
      const id = ++sequence;
      const timer = setTimeout(() => {
        if (preview) pending.get(id)?.();
        else discard();
      }, timeout);
      pending.set(id, body => {
        clearTimeout(timer);
        pending.delete(id);
        resolve(body);
      });
      active.postMessage({ id, state });
    });
  }
  async function think(state: { mode: DecisionSample["mode"]; [key: string]: unknown }) {
    const start = performance.now();
    const snapshot = structuredClone(state);
    let retried = false;
    // Only the caller applies the result. Both attempts see the same board.
    // Letters share a shorter retry budget. Leave tactical turn search untouched.
    const limits = state.mode === "chat" ? [180, 450] : [1500, 4000];
    for (const limit of limits) {
      const remaining = limit - (performance.now() - start);
      if (closed || remaining <= 0) break;
      retried = limit === limits[1];
      const body = await attempt(snapshot, remaining).catch(() => undefined);
      if (closed) break;
      if (usable(state.mode, body)) {
        report?.({ mode: state.mode, elapsedMs: Math.round(performance.now() - start), retried, failed: false });
        return body;
      }
      discard();
    }
    // Chrome policies can disable workers. Only load the main-thread copy on failure.
    if (!closed && Array.isArray(snapshot.monuments) && snapshot.monuments.length) {
      // A stalled recovery download must not lock the battle controls.
      let timer: ReturnType<typeof setTimeout> | number | undefined;
      const backup = await Promise.race([
        import("./localDecision").catch(() => undefined),
        new Promise<undefined>(resolve => { timer = setTimeout(resolve, 2500); }),
      ]).finally(() => clearTimeout(timer));
      if (backup && !closed) {
        const body = await backup.localDecision(snapshot).catch(() => undefined);
        if (!closed && usable(state.mode, body)) {
          report?.({ mode: state.mode, elapsedMs: Math.round(performance.now() - start), retried: true, failed: false });
          return body;
        }
      }
    }
    if (!closed) report?.({ mode: state.mode, elapsedMs: Math.round(performance.now() - start), retried, failed: true });
    throw new Error("Local opponent unavailable");
  }
  // A speculative read must never retry, restart the worker, or count as a turn.
  async function preview(state: Record<string, unknown>) {
    if (closed || !worker || pending.size) return;
    const body = await attempt({...state, mode:"preview"}, 180, true).catch(() => undefined);
    if (!closed && usable("turn", body))
      return body as {action:string; from?:string; to?:string; amount?:number; nextTarget?:string};
  }
  return { warm, think, preview, close };
}
