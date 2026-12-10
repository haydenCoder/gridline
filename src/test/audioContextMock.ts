import { vi } from 'vitest';

export function mockAudioContext(state: AudioContextState = 'running') {
  const gainParam = {
    setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn(),
  };
  const gain = { gain: gainParam, connect: vi.fn(), disconnect: vi.fn() };
  const oscillator = {
    type: 'sine', frequency: { setValueAtTime: vi.fn() },
    connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
  };
  const context = {
    state: state as AudioContextState, currentTime: 1.25, sampleRate: 48000, destination: { name: 'output' },
    createGain: vi.fn(() => gain),
    createOscillator: vi.fn(() => oscillator),
    resume: vi.fn(async () => { context.state = 'running'; }),
    close: vi.fn(async () => { context.state = 'closed'; }),
  };
  return { context: context as unknown as AudioContext, raw: context, gain, oscillator };
}
