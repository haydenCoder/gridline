import { afterEach, describe, expect, it, vi } from 'vitest';
import { encodeCwSequence } from '../domain/cw';
import { mockAudioContext } from '../test/audioContextMock';
import { playCwSequence } from './cwPlayer';

afterEach(() => { vi.useRealTimers(); });

describe('CW audio playback', () => {
  it('schedules one sine oscillator with the requested pitch and model timing', async () => {
    const audio = mockAudioContext();
    const sequence = encodeCwSequence('E', 20);
    const player = playCwSequence(sequence, 700, { createContext: () => audio.context });
    await player.ready;
    expect(audio.context.resume).not.toHaveBeenCalled();
    expect(audio.context.createOscillator).toHaveBeenCalledTimes(1);
    expect(audio.oscillator.type).toBe('sine');
    expect(audio.oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(700, 1.3);
    expect(audio.oscillator.start).toHaveBeenCalledWith(1.3);
    expect(audio.oscillator.stop.mock.calls[0][0]).toBeCloseTo(1.8, 5);
    player.stop();
  });

  it('resumes a suspended browser context before scheduling sound', async () => {
    const audio = mockAudioContext('suspended');
    const player = playCwSequence(encodeCwSequence('E', 20), 700, { createContext: () => audio.context });
    await player.ready;
    expect(audio.context.resume).toHaveBeenCalledTimes(1);
    expect(audio.oscillator.frequency.setValueAtTime).toHaveBeenCalledWith(700, 1.3);
    player.stop();
  });

  it('validates pitch without allocating a browser audio context', async () => {
    const factory = vi.fn();
    const player = playCwSequence(encodeCwSequence('E', 20), 1299, { createContext: factory });
    await expect(player.ready).rejects.toThrow(/300 to 1200 Hz/);
    expect(factory).not.toHaveBeenCalled();
  });

  it('cancels pending resumes before creating an oscillator', async () => {
    const audio = mockAudioContext('suspended');
    let releaseResume!: () => void;
    audio.context.resume = vi.fn(() => new Promise<void>(resolve => { releaseResume = resolve; }));
    const completed = vi.fn();
    const player = playCwSequence(encodeCwSequence('E', 20), 700, { createContext: () => audio.context, onComplete: completed });
    player.stop();
    await expect(player.ready).rejects.toMatchObject({ name: 'AbortError' });
    expect(audio.context.createOscillator).not.toHaveBeenCalled();
    expect(audio.context.close).toHaveBeenCalled();
    expect(completed).not.toHaveBeenCalled();
    releaseResume();
  });
});
