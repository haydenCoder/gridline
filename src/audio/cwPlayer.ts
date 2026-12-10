import type { CwSequence } from '../domain/cw';

export const MIN_CW_PITCH_HZ = 300;
export const MAX_CW_PITCH_HZ = 1200;

export interface CwPlayback {
  /** Resolves after the oscillator is scheduled, or rejects with AudioContext/AbortError. */
  ready: Promise<void>;
  stop: () => void;
}

interface Options {
  createContext?: () => AudioContext;
  onProgress?: (fraction: number) => void;
  onComplete?: () => void;
}

function browserContext(): AudioContext {
  const scope = window as Window & { webkitAudioContext?: typeof AudioContext };
  const Constructor = window.AudioContext ?? scope.webkitAudioContext;
  if (!Constructor) throw new Error('This browser does not support Web Audio playback.');
  return new Constructor();
}

function cancelled(): DOMException {
  return new DOMException('CW playback was stopped.', 'AbortError');
}

export function playCwSequence(sequence: CwSequence, pitchHz: number, options: Options = {}): CwPlayback {
  const reject = (error: unknown): CwPlayback => ({ ready: Promise.reject(error), stop: () => {} });
  if (!Number.isInteger(pitchHz) || pitchHz < MIN_CW_PITCH_HZ || pitchHz > MAX_CW_PITCH_HZ) {
    return reject(new Error('Choose a whole-number CW pitch from 300 to 1200 Hz.'));
  }
  if (!Number.isFinite(sequence.unitMs) || sequence.unitMs <= 0 || !Number.isFinite(sequence.durationMs) || sequence.durationMs <= 0) {
    return reject(new Error('CW timing must have a positive, finite duration.'));
  }
  if (!sequence.segments.length) return reject(new Error('There is no CW sequence to play.'));

  let context: AudioContext;
  try { context = (options.createContext ?? browserContext)(); }
  catch (error) { return reject(error); }

  let stopped = false;
  let released = false;
  let oscillator: OscillatorNode | undefined;
  let gain: GainNode | undefined;
  let progressTimer: number | undefined;
  let resumeTimer: number | undefined;
  let cancelResume: (reason: unknown) => void = () => {};

  function closeResources() {
    if (released) return;
    released = true;
    try { oscillator?.disconnect(); } catch { /* Already disconnected. */ }
    try { gain?.disconnect(); } catch { /* Already disconnected. */ }
    if (context.state !== 'closed') void context.close().catch(() => { /* Closing is best-effort. */ });
  }

  function stop() {
    if (stopped) return;
    stopped = true;
    cancelResume(cancelled());
    if (progressTimer !== undefined) window.clearInterval(progressTimer);
    if (resumeTimer !== undefined) window.clearTimeout(resumeTimer);
    try {
      if (oscillator) {
        gain?.gain.cancelScheduledValues(context.currentTime);
        gain?.gain.setTargetAtTime(0, context.currentTime, 0.003);
        oscillator.stop(context.currentTime + 0.01);
      }
    } catch { /* A not-yet-started source is released below. */ }
    closeResources();
  }

  const ready = (async () => {
    try {
      if (stopped) throw cancelled();
      if (context.state !== 'running') {
        await Promise.race([
          context.resume(),
          new Promise<void>((_, rejectResume) => {
            cancelResume = rejectResume;
            resumeTimer = window.setTimeout(() => rejectResume(new Error('Audio could not start. Check browser playback permission.')), 2000);
          }),
        ]);
        if (resumeTimer !== undefined) window.clearTimeout(resumeTimer);
      }
      if (stopped) throw cancelled();
      if (context.state !== 'running') throw new Error('Audio is suspended. Allow browser audio, then try again.');

      const startAt = context.currentTime + 0.05;
      const duration = sequence.durationMs / 1000;
      gain = context.createGain();
      oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(pitchHz, startAt);
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.connect(context.destination);
      oscillator.connect(gain);

      let cursor = startAt;
      for (const segment of sequence.segments) {
        const durationSeconds = segment.units * sequence.unitMs / 1000;
        if (segment.tone) {
          const edge = Math.min(0.004, durationSeconds / 4);
          gain.gain.setValueAtTime(0, cursor);
          gain.gain.linearRampToValueAtTime(0.12, cursor + edge);
          gain.gain.linearRampToValueAtTime(0.12, cursor + durationSeconds - edge);
          gain.gain.linearRampToValueAtTime(0, cursor + durationSeconds);
        }
        cursor += durationSeconds;
      }

      const finish = () => {
        if (stopped) return;
        stopped = true;
        if (progressTimer !== undefined) window.clearInterval(progressTimer);
        options.onProgress?.(1);
        closeResources();
        options.onComplete?.();
      };
      oscillator.onended = finish;
      oscillator.start(startAt);
      oscillator.stop(cursor + 0.02);
      options.onProgress?.(0);
      progressTimer = window.setInterval(() => {
        if (stopped) return;
        options.onProgress?.(Math.max(0, Math.min(1, (context.currentTime - startAt) / duration)));
      }, 75);
    } catch (error) {
      stop();
      throw error;
    }
  })();

  return { ready, stop };
}
