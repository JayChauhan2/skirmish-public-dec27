export type LobbySfx =
  | "click"
  | "panel-open"
  | "tab-switch"
  | "save-confirm"
  | "cancel"
  | "notification"
  | "monument-place"
  | "troop-loss"
  | "troop-move"
  | "victory"
  | "defeat"
  | "deal-sealed"
  | "deal-broken"
  | "conjured"
  | "palace-hit";

export type LobbySfxOptions = {
  /** Playback rate also raises the pitch for short UI voice/message cues. */
  playbackRate?: number;
  volume?: number;
};

const sfxUrl = (file: string) => `${import.meta.env.BASE_URL}sfx/${file}`;
const sources: Record<LobbySfx, string> = {
  click: sfxUrl("ui-click.wav"),
  "panel-open": sfxUrl("panel-open.m4a"),
  "tab-switch": sfxUrl("tab-switch.m4a"),
  "save-confirm": sfxUrl("save-confirm.m4a"),
  cancel: sfxUrl("cancel.m4a"),
  notification: sfxUrl("notification.m4a"),
  "monument-place": sfxUrl("monument-place.m4a"),
  "troop-loss": sfxUrl("troop-loss.m4a"),
  "troop-move": sfxUrl("troop-move.m4a"),
  victory: sfxUrl("victory.m4a"),
  defeat: sfxUrl("defeat.m4a"),
  "deal-sealed": sfxUrl("deal-sealed.wav"),
  "deal-broken": sfxUrl("deal-broken.wav"),
  conjured: sfxUrl("conjured.wav"),
  "palace-hit": sfxUrl("palace-hit.wav"),
};

const volume = 0.42;
// v2: earlier builds could leave an "off" choice saved; a new key starts
// everyone with sound effects on. A later mute is still remembered.
const SFX_KEY = "skirmish-sfx-on.v2";
let sfxOn = true;

export const readSfxEnabled = () => {
  try {
    const stored = localStorage.getItem(SFX_KEY);
    if (stored === "0") sfxOn = false;
    if (stored === "1") sfxOn = true;
  } catch {
    // private mode
  }
  return sfxOn;
};

export const toggleSfx = () => {
  sfxOn = !readSfxEnabled();
  try {
    localStorage.setItem(SFX_KEY, sfxOn ? "1" : "0");
  } catch {
    // private mode
  }
  return sfxOn;
};
// The downloaded cancel sample has a short leading pause. Start it after that
// pause so the feedback is heard immediately when the button is pressed.
const startOffsets: Partial<Record<LobbySfx, number>> = {
  cancel: 0.12,
};
const audioPools = new Map<LobbySfx, HTMLAudioElement[]>();
const poolSize = 4;

export const playLobbySfx = (name: LobbySfx, options: LobbySfxOptions = {}) => {
  if (!readSfxEnabled() || typeof Audio === "undefined") return;
  const pool = audioPools.get(name) ?? [];
  const idle = pool.findIndex(sound => sound.paused || sound.ended);
  // Reuse idle clips first. Only overlapping cues need another audio element.
  const sound = idle >= 0 ? pool.splice(idle, 1)[0]
    : pool.length >= poolSize ? pool.shift()! : new Audio(sources[name]);
  pool.push(sound);
  audioPools.set(name, pool);
  if (!sound.paused) sound.pause();
  sound.volume = Math.max(0, Math.min(1, options.volume ?? volume));
  sound.playbackRate = Math.max(0.5, Math.min(2, options.playbackRate ?? 1));
  const startOffset = startOffsets[name] ?? 0;
  if (sound.currentTime !== startOffset) sound.currentTime = startOffset;
  sound.play().catch(() => undefined);
};

/** One diplomacy stinger from a batch of audit events (breach wins). */
export const diplomaticStinger = (
  events: ReadonlyArray<{ type: string }>,
): LobbySfx | undefined => {
  if (events.some((e) => e.type === "breached")) return "deal-broken";
  if (events.some((e) => e.type === "accepted" || e.type === "honored")) {
    return "deal-sealed";
  }
  return undefined;
};
