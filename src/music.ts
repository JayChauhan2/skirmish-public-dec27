// Background music.
//
// The track is fetched from a URL at runtime rather than imported as a module
// asset, deliberately: it means the audio file is *dropped in* rather than built
// in. Swapping the track needs no code change and no rebuild, and a missing file
// is a silent no-op instead of a failed build — which matters because the repo
// ships without one. See `public/music/README.md`.
//
// Everything here is defensive. Audio is the one part of a page that the browser
// is entitled to refuse, and none of those refusals should ever surface as an
// error to someone who just wanted to play a game.

const trackUrl = `${import.meta.env.BASE_URL}music/lobby.mp3`;
const defaultVolume = 0.35;
const fadeSeconds = 0.55;
const fadeStepMs = 60;

export type MusicState = { on: boolean; volume: number };

let musicState: MusicState = { on: true, volume: defaultVolume };

export const readMusicState = (): MusicState => ({ ...musicState });

const writeMusicState = (state: MusicState) => {
  musicState = { ...state };
};

let element: HTMLAudioElement | undefined;
// Undefined until the browser has told us one way or the other. Distinguishing
// "no file" from "not tried yet" is what lets the toggle say something useful.
let available: boolean | undefined;
let fade: number | undefined;
let awaitingGesture = false;
let gestureUnlocked = false;

const setAwaitingGesture = (value: boolean) => {
  if (awaitingGesture === value) return;
  awaitingGesture = value;
  window.dispatchEvent(new CustomEvent('skirmish-music-status', { detail: { awaitingGesture: value } }));
};

const audio = () => {
  if (element) return element;
  element = new Audio(trackUrl);
  element.loop = true;
  element.preload = "auto";
  element.volume = 0;
  element.addEventListener("canplaythrough", () => (available = true));
  element.addEventListener("error", () => (available = false));
  return element;
};

const fadeTo = (target: number, whenSilent?: () => void) => {
  const track = audio();
  if (fade) window.clearInterval(fade);
  const step = (fadeStepMs / (fadeSeconds * 1000)) * (target || 1);
  fade = window.setInterval(() => {
    const distance = target - track.volume;
    if (Math.abs(distance) <= step) {
      track.volume = target;
      window.clearInterval(fade);
      fade = undefined;
      if (!target) whenSilent?.();
      return;
    }
    track.volume = Math.max(0, Math.min(1, track.volume + Math.sign(distance) * step));
  }, fadeStepMs);
};

const play = () => {
  const state = readMusicState();
  if (!state.on) return;
  const track = audio();
  if (!gestureUnlocked) setAwaitingGesture(true);
  track.play().then(
    () => {
      if (!readMusicState().on) {
        track.pause();
        track.volume = 0;
        return;
      }
      fadeTo(state.volume);
    },
    () => {
      if (readMusicState().on) setAwaitingGesture(true);
    },
  );
};

/**
 * Call once at start-up. Browsers refuse to start audio until the page has been
 * interacted with, so this tries immediately and then again on the first gesture.
 */
export const primeMusic = () => {
  if (!gestureUnlocked) setAwaitingGesture(true);
  play();
  const onGesture = () => {
    gestureUnlocked = true;
    setAwaitingGesture(false);
    play();
    window.removeEventListener("pointerdown", onGesture);
    window.removeEventListener("keydown", onGesture);
  };
  window.addEventListener("pointerdown", onGesture);
  window.addEventListener("keydown", onGesture);
  return () => {
    window.removeEventListener("pointerdown", onGesture);
    window.removeEventListener("keydown", onGesture);
  };
};

/** Stops lobby music without destroying the audio element or its position. */
export const stopMusic = () => {
  setAwaitingGesture(false);
  if (!element) return;
  if (fade) window.clearInterval(fade);
  fade = undefined;
  element.pause();
  element.volume = 0;
};

export const musicAwaitingGesture = () => awaitingGesture;
export const musicGestureUnlocked = () => gestureUnlocked;

/** Use the click to unlock playback if the browser has kept the lobby track silent. */
export const prepareLobbyMusicFromGesture = () => {
  if (!readMusicState().on) return;
  const track = audio();
  if (!track.paused) {
    gestureUnlocked = true;
    setAwaitingGesture(false);
    return;
  }
  track.volume = 0;
  void track.play().then(() => {
    gestureUnlocked = true;
    setAwaitingGesture(false);
  }, () => {});
};

/** Flips the setting, persists it, and fades rather than cutting. */
export const toggleMusic = (allowPlayback = true): MusicState => {
  const next = { ...readMusicState(), on: !readMusicState().on };
  writeMusicState(next);
  if (next.on && allowPlayback) play();
  else {
    const track = audio();
    if (fade) window.clearInterval(fade);
    fade = undefined;
    track.pause();
    track.volume = 0;
  }
  return next;
};

export const setMusicVolume = (volume: number): MusicState => {
  const next = { ...readMusicState(), volume: Math.max(0, Math.min(1, volume)) };
  writeMusicState(next);
  if (next.on && !fade) audio().volume = next.volume;
  return next;
};

/**
 * `true` playing, `false` no track file present, `undefined` not yet known.
 * The caller uses this to say why nothing is happening.
 */
export const musicAvailable = () => available;
