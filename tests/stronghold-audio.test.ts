import { afterEach, describe, expect, it, vi } from 'vitest';
import { createStrongholdAudio } from '../src/strongholdAudio';

afterEach(() => vi.unstubAllGlobals());

const setup = (birds = false) => {
  let enabled = true;
  vi.stubGlobal('localStorage', { getItem: () => enabled ? '1' : '0' });
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
  vi.stubGlobal('navigator', { userActivation: {hasBeenActive: true} });
  const parameter = () => ({ value: 0, setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() });
  const node = () => ({ connect: vi.fn(), disconnect: vi.fn() });
  const gains: ReturnType<typeof parameter>[] = [];
  const voices: Array<{ stop: ReturnType<typeof vi.fn> }> = [];
  const voice = () => {
    const source = { ...node(), frequency: parameter(), start: vi.fn(), stop: vi.fn() };
    voices.push(source);
    return source;
  };
  const context = {
    currentTime: 10, state: 'running', sampleRate: 100, destination: {},
    resume: vi.fn(async () => {}), close: vi.fn(async () => {}),
    createGain: () => { const gain = parameter(); gains.push(gain); return { ...node(), gain }; },
    createOscillator: vi.fn(voice), createBufferSource: vi.fn(voice),
    createBuffer: () => ({ getChannelData: () => new Float32Array(200) }),
    createBiquadFilter: () => ({ ...node(), frequency: parameter(), Q: parameter() }),
    createStereoPanner: () => ({ ...node(), pan: parameter() }),
  };
  const construct = vi.fn(function () { return context; });
  vi.stubGlobal('AudioContext', construct);
  const host = new EventTarget() as HTMLElement;
  const audio = createStrongholdAudio(host, birds);
  return { audio, host, context, construct, gains, voices, mute: () => { enabled = false; } };
};

describe('stronghold ambient sound', () => {
  it('waits for a gesture, respects mute, and closes voices and listeners on unmount', () => {
    const state = setup();
    state.audio.play('granary', 0.3, 0);
    expect(state.construct).not.toHaveBeenCalled();
    state.host.dispatchEvent(new Event('pointerdown'));
    expect(state.context.resume).toHaveBeenCalledOnce();
    state.audio.play('granary', 0.3, 0);
    expect(state.voices).toHaveLength(4);
    state.mute();
    state.audio.update(true);
    expect(state.gains[0].setTargetAtTime).toHaveBeenLastCalledWith(0, 10, 0.03);
    state.context.currentTime = 20;
    state.audio.play('shrine', 0.3, 0);
    expect(state.voices).toHaveLength(4);
    state.audio.dispose();
    expect(state.context.close).toHaveBeenCalledOnce();
    state.voices.forEach((voice) => expect(voice.stop).toHaveBeenCalledTimes(2));
    state.host.dispatchEvent(new Event('pointerdown'));
    expect(state.context.resume).toHaveBeenCalledOnce();
  });

  it('limits overlapping cues and ignores inaudible and background-tab sounds', () => {
    const state = setup();
    state.host.dispatchEvent(new Event('pointerdown'));
    state.audio.play('armoury', 0, 0);
    expect(state.voices).toHaveLength(0);
    state.audio.play('armoury', 0.3, 0);
    state.audio.play('shrine', 0.3, 0);
    expect(state.voices).toHaveLength(4);
    state.context.currentTime = 20;
    vi.stubGlobal('document', { hidden: true });
    state.audio.play('watchtower', 0.3, 0);
    expect(state.voices).toHaveLength(4);
    state.audio.dispose();
  });
});

it('spaces bird calls, mutes hidden battles, and stops scheduling after exit', () => {
  const {audio,context,voices,gains} = setup(true);
  audio.update(true);
  expect(voices).toHaveLength(0);
  context.currentTime += 2;
  audio.update(true);
  const notes = voices.length;
  expect([2,3]).toContain(notes);
  context.currentTime += 7;
  audio.update(true);
  expect(voices).toHaveLength(notes);
  Object.assign(document, {hidden:true});
  document.dispatchEvent(new Event('visibilitychange'));
  expect(gains[0].setTargetAtTime).toHaveBeenLastCalledWith(0,19,0.03);
  context.currentTime += 24;
  audio.update(true);
  expect(voices).toHaveLength(notes);
  Object.assign(document, {hidden:false});
  audio.update(true);
  expect(voices.length).toBeGreaterThan(notes);
  audio.dispose();
  context.currentTime += 25;
  audio.update(true);
  expect(voices.every(v=>v.stop.mock.calls.length === 2)).toBe(true);
});
