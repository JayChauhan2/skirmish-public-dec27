type Snapshot = {
  id: string; tester: string; campaign: string | null; revision: number;
  started: number; activeMs: number; visibleMs: number; returning: boolean | null;
  interrupted: number; reloads: number; open: string | null;
};
const key = "skirmish-visit-v1";
let visit: Snapshot | undefined;
let cleanup: (() => void) | undefined;
let save: (() => void) | undefined;
let previousFrame = 0;
const frames = new Uint32Array(1002);
let backend = "";
let firstFrameMs: number | null = null;
let loadingAt = 0;
export function mapLoading() { loadingAt = performance.now(); previousFrame = 0; }
export function mapFrame(time: number, renderer: string, playing: boolean) {
  if (document.hidden) return;
  backend = renderer;
  if (loadingAt) {
    firstFrameMs = Math.round(performance.now() - loadingAt);
    loadingAt = 0;
  }
  if (playing && previousFrame && time > previousFrame)
    frames[Math.min(1001, Math.round(time - previousFrame))]++;
  previousFrame = playing ? time : 0;
}
export function frameReport() {
  let count = 0, over50 = 0, median = 0, sum = 0;
  for (let i = 0; i < frames.length; i++) {
    count += frames[i];
    if (i > 50) over50 += frames[i];
  }
  while (median < 1001 && (sum += frames[median]) < count / 2) median++;
  return { backend: backend || null, firstFrameMs, intervals: count, over50,
    medianFps: count && median && median < 1001 ? Math.round(1000 / median) : null };
}
export const visitId = () => visit?.id;
export const checkpoint = () => save?.();
export function visitMatch(id: string | null) {
  if (!visit) return;
  visit.open = id;
  if (id) { frames.fill(0); previousFrame = 0; }
  checkpoint();
}

export function startVisit(tester: string, campaign: string | null,
  details: () => object, config: () => {url: string; key: string} | null, fresh?: () => void) {
  cleanup?.();
  visit = undefined;
  save = undefined;
  if (typeof document === "undefined" || !globalThis.crypto?.randomUUID) return;
  const now = Date.now();
  let v: Snapshot = { id: crypto.randomUUID(), tester, campaign, revision: 0,
    started: now, activeMs: 0, visibleMs: 0, returning: null, interrupted: 0, reloads: 0, open: null };
  try {
    const old = JSON.parse(sessionStorage.getItem(key) || "null");
    if (old?.tester === tester && old.campaign === campaign && old.id &&
        (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)?.type === "reload") {
      v = old;
      v.reloads++;
      if (v.open) v.interrupted++;
      v.open = null;
    } else if (campaign) {
      const seen = key + ":" + tester;
      v.returning = localStorage.getItem(seen) === "1";
      localStorage.setItem(seen, "1");
    }
  } catch { /* Storage unavailable. Keep in-memory tracking. */ }
  visit = v;
  if (!v.reloads) fresh?.();
  let visible = !document.hidden, last = performance.now(), input = -Infinity;
  const tick = () => {
    const t = performance.now();
    if (visible) {
      v.visibleMs += Math.round(t - last);
      v.activeMs += Math.max(0, Math.round(Math.min(t, input + 30000) - last));
    }
    last = t;
  };
  const activity = () => { tick(); input = last; };
  save = () => {
    tick();
    v.revision++;
    try { sessionStorage.setItem(key, JSON.stringify(v)); } catch {}
    const cfg = config();
    if (!cfg) return;
    const body = JSON.stringify({ visit: v.id, tester, cohort: campaign, seq: v.revision,
      payload: { ...v, observedAt: Date.now(), visible, ...details() } });
    void fetch(cfg.url + "/rest/v1/rpc/checkpoint_playtest", {
      method: "POST", keepalive: body.length < 14000,
      headers: { apikey: cfg.key, Authorization: "Bearer " + cfg.key, "Content-Type": "application/json" },
      body,
    }).then(r => { if (!r.ok) console.warn("Session checkpoint rejected", r.status); })
      .catch(() => console.warn("Session checkpoint pending next sync"));
  };
  const visibility = () => {
    tick(); visible = !document.hidden; previousFrame = 0; input = -Infinity; checkpoint();
  };
  const events = ["pointerdown", "keydown", "wheel"];
  for (const e of events) window.addEventListener(e, activity, true);
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("online", checkpoint);
  window.addEventListener("pagehide", checkpoint);
  const timer = window.setInterval(() => { if (visible) checkpoint(); }, 60000);
  cleanup = () => {
    clearInterval(timer);
    for (const e of events) window.removeEventListener(e, activity, true);
    document.removeEventListener("visibilitychange", visibility);
    window.removeEventListener("online", checkpoint);
    window.removeEventListener("pagehide", checkpoint);
  };
  checkpoint();
}
