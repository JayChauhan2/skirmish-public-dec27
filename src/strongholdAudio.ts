import type { StrongholdRole } from '../server/stronghold-roles';
import { readSfxEnabled } from './sfx';

export const createStrongholdAudio = (host: HTMLElement, birds = false) => {
  let context: AudioContext | undefined;
  let master: GainNode | undefined;
  let lastCue = -10;
  let disposed = false;
  const active = new Set<AudioScheduledSourceNode>();
  let noise: AudioBuffer | undefined;
  const unlock = () => {
    if (disposed || !readSfxEnabled() || typeof AudioContext === 'undefined') return;
    try {
      context ??= new AudioContext();
      if (!master) {
        master = context.createGain();
        master.gain.value = 0.18;
        master.connect(context.destination);
        noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
      }
      void context.resume().catch(() => undefined);
    } catch { return; }
  };
  host.addEventListener('pointerdown', unlock);
  host.addEventListener('keydown', unlock);
  // Use the existing battle mixer. Short, uneven phrases leave long gaps for orders.
  let nextSong = 0;
  let audible = true;
  if (birds && navigator.userActivation?.hasBeenActive) unlock();
  const sing = (ctx: AudioContext, output: GainNode) => {
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.3 - 0.65;
    pan.connect(output);
    const pitch = 1720 + Math.random() * 830;
    const notes = Math.random() < 0.5 ? [1, 1.14, 0.92] : [1.1, 0.96];
    let start = ctx.currentTime + 0.02;
    notes.forEach((ratio, index) => {
      const tone = ctx.createOscillator();
      const gain = ctx.createGain();
      const length = 0.09 + Math.random() * 0.08;
      const hz = pitch * ratio;
      tone.frequency.setValueAtTime(hz * 0.84, start);
      tone.frequency.exponentialRampToValueAtTime(hz * 1.22, start + length * 0.42);
      tone.frequency.exponentialRampToValueAtTime(hz * (index ? 0.78 : 1.08), start + length);
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(0.055 + Math.random() * 0.045, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      tone.connect(gain);
      gain.connect(pan);
      active.add(tone);
      tone.onended = () => {
        active.delete(tone);
        tone.disconnect();
        gain.disconnect();
        if (index === notes.length - 1) pan.disconnect();
      };
      tone.start(start);
      tone.stop(start + length + 0.01);
      start += length + 0.04 + Math.random() * 0.09;
    });
  };
  const update = (enabled: boolean, quietBirds = false) => {
    if (!context || !master || disposed) return;
    const on = enabled && !document.hidden && readSfxEnabled();
    if (audible !== on) {
      audible = on;
      master.gain.setTargetAtTime(on ? 0.18 : 0, context.currentTime, 0.03);
    }
    if (quietBirds || !birds || !on || context.state !== 'running') return;
    const now = context.currentTime;
    if (!nextSong) nextSong = now + 2;
    if (now < nextSong || now - lastCue < 1.6) return;
    nextSong = now + 9 + Math.random() * 13;
    sing(context, master);
  };
  const visibility = () => { if (document.hidden) update(false); };
  if (birds) document.addEventListener('visibilitychange', visibility);
  const play = (role: StrongholdRole, volume: number, pan: number) => {
    if (disposed || !context || !master || context.state !== 'running' || !readSfxEnabled() ||
        document.hidden || volume < 0.01 || context.currentTime - lastCue < 1.6) return;
    lastCue = context.currentTime;
    const tones: Record<StrongholdRole, number[]> = {
      granary: [95, 143, 192], armoury: [580, 973, 1537],
      watchtower: [740, 1110], shrine: [523, 784, 1046], bridge_head: [72, 109, 163],
    };
    const duration = role === 'shrine' ? 1.4 : role === 'watchtower' ? 0.7 : 0.35;
    const panner = context.createStereoPanner();
    panner.pan.value = Math.max(-1, Math.min(1, pan));
    panner.connect(master);
    const hasNoise = role !== 'shrine';
    let remaining = tones[role].length + (hasNoise ? 1 : 0);
    if (hasNoise && noise) {
      const rustle = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const envelope = context.createGain();
      rustle.buffer = noise;
      filter.type = 'bandpass';
      filter.frequency.value = role === 'armoury' ? 2400 : role === 'granary' ? 650 : 350;
      filter.Q.value = 0.6;
      envelope.gain.setValueAtTime(0, lastCue);
      envelope.gain.linearRampToValueAtTime(volume * 0.45, lastCue + 0.025);
      envelope.gain.exponentialRampToValueAtTime(0.0001, lastCue + duration);
      rustle.connect(filter);
      filter.connect(envelope);
      envelope.connect(panner);
      active.add(rustle);
      rustle.onended = () => {
        active.delete(rustle);
        rustle.disconnect(); filter.disconnect(); envelope.disconnect();
        if (--remaining === 0) panner.disconnect();
      };
      rustle.start(lastCue);
      rustle.stop(lastCue + duration + 0.02);
    }
    tones[role].forEach((frequency, index) => {
      const oscillator = context!.createOscillator();
      const envelope = context!.createGain();
      oscillator.type = role === 'granary' || role === 'bridge_head' ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(frequency, lastCue);
      if (role === 'bridge_head') oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.7, lastCue + duration);
      envelope.gain.setValueAtTime(0, lastCue);
      envelope.gain.linearRampToValueAtTime(Math.min(1, volume) / (index + 2), lastCue + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, lastCue + duration);
      oscillator.connect(envelope);
      envelope.connect(panner);
      active.add(oscillator);
      oscillator.onended = () => {
        active.delete(oscillator);
        oscillator.disconnect();
        envelope.disconnect();
        if (--remaining === 0) panner.disconnect();
      };
      oscillator.start(lastCue);
      oscillator.stop(lastCue + duration + 0.02);
    });
  };
  return {
    update, play,
    dispose() {
      disposed = true;
      if (birds) document.removeEventListener('visibilitychange', visibility);
      host.removeEventListener('pointerdown', unlock);
      host.removeEventListener('keydown', unlock);
      active.forEach((oscillator) => { try { oscillator.stop(); } catch { return; } });
      active.clear();
      master?.disconnect();
      void context?.close().catch(() => undefined);
    },
  };
};
