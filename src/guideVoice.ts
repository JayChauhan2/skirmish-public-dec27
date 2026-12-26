import { readSfxEnabled } from "./sfx";

/**
 * Rowan's voice: short, low pitched syllables that sound like speech without being
 * words. One blip is played per few typed characters, so the babble follows
 * the rhythm of the text as it appears.
 */

let context: AudioContext | undefined;

const audio = () => {
  if (typeof window === "undefined") return undefined;
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return undefined;
    context ??= new Ctor();
    if (context.state === "suspended") void context.resume();
    return context;
  } catch {
    return undefined;
  }
};

// A warm, low scale. The character picks the note, so the same
// sentence always "sounds" the same.
const SCALE = [0, 2, 3, 5, 7, 9, 10];
const BASE_HZ = 150;

/** Play one syllable for `char`. `emphasis` lifts the pitch (question marks, exclamations). */
export const guideBlip = (char: string, emphasis = 0) => {
  if (!readSfxEnabled()) return;
  const ctx = audio();
  if (!ctx) return;
  const code = char.toLowerCase().charCodeAt(0) || 97;
  const step = SCALE[code % SCALE.length] + emphasis;
  const freq = BASE_HZ * Math.pow(2, step / 12);
  const now = ctx.currentTime;
  const length = 0.09 + (code % 3) * 0.014;

  const voice = ctx.createOscillator();
  voice.type = "sawtooth";
  voice.frequency.setValueAtTime(freq * 0.96, now);
  voice.frequency.linearRampToValueAtTime(freq * (code % 2 ? 1.06 : 0.98), now + length);

  // A second, quieter partial gives it a vowel-like colour.
  const formant = ctx.createOscillator();
  formant.type = "sine";
  formant.frequency.setValueAtTime(freq * 2.01, now);

  const mouth = ctx.createBiquadFilter();
  mouth.type = "bandpass";
  mouth.frequency.setValueAtTime(420 + (code % 5) * 150, now);
  mouth.Q.value = 1.1;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.34, now + 0.014);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + length);

  const formantGain = ctx.createGain();
  formantGain.gain.value = 0.3;

  voice.connect(mouth);
  formant.connect(formantGain).connect(mouth);
  mouth.connect(gain).connect(ctx.destination);
  voice.start(now);
  formant.start(now);
  voice.stop(now + length + 0.02);
  formant.stop(now + length + 0.02);
};

/** A short two-note hum for greetings and goodbyes. */
export const guideChirp = (up = true) => {
  if (!readSfxEnabled()) return;
  const ctx = audio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(up ? 165 : 247, now);
  osc.frequency.exponentialRampToValueAtTime(up ? 247 : 147, now + 0.22);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.22, now + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.3);
};
