import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  encodeCwSequence,
  MAX_CW_WPM,
  MAX_CW_TEXT_LENGTH,
  MIN_CW_WPM,
} from "../domain/cw";
import {
  playCwSequence,
  MIN_CW_PITCH_HZ,
  MAX_CW_PITCH_HZ,
  type CwPlayback,
} from "../audio/cwPlayer";
import "./CwWorkbench.css";

type Phase = "idle" | "starting" | "playing" | "stopped" | "complete";
const statusText: Record<Phase, string> = {
  idle: "Ready",
  starting: "Starting audio",
  playing: "Playing locally",
  stopped: "Stopped",
  complete: "Playback complete",
};

export default function CwWorkbench({
  createAudioContext,
}: {
  createAudioContext?: () => AudioContext;
}) {
  const [text, setText] = useState("CQ CQ");
  const [wpmText, setWpmText] = useState("20");
  const [pitchText, setPitchText] = useState("700");
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [audioError, setAudioError] = useState("");
  const playback = useRef<CwPlayback | null>(null);
  const generation = useRef(0);
  const mounted = useRef(true);

  useEffect(
    () => () => {
      mounted.current = false;
      generation.current += 1;
      playback.current?.stop();
      playback.current = null;
    },
    [],
  );

  const wpm = Number(wpmText);
  const pitch = Number(pitchText);
  const result = useMemo(() => {
    try {
      return { sequence: encodeCwSequence(text, wpm), error: "" };
    } catch (reason) {
      return {
        sequence: null,
        error:
          reason instanceof Error
            ? reason.message
            : "Check your CW practice text.",
      };
    }
  }, [text, wpm]);
  const pitchValid =
    Number.isInteger(pitch) &&
    pitch >= MIN_CW_PITCH_HZ &&
    pitch <= MAX_CW_PITCH_HZ;
  const pitchError = pitchValid
    ? ""
    : "Choose a whole-number pitch from 300 to 1200 Hz.";
  const active = phase === "starting" || phase === "playing";
  const percent = Math.round(progress * 100);
  const sequence = result.sequence;

  function cancelForEdit() {
    generation.current += 1;
    playback.current?.stop();
    playback.current = null;
    setProgress(0);
    setPhase("idle");
    setAudioError("");
  }

  function stopPlayback() {
    generation.current += 1;
    playback.current?.stop();
    playback.current = null;
    setProgress(0);
    setPhase("stopped");
  }

  async function startPlayback() {
    if (!sequence || !pitchValid) return;
    generation.current += 1;
    const currentGeneration = generation.current;
    playback.current?.stop();
    setProgress(0);
    setAudioError("");
    setPhase("starting");
    const player = playCwSequence(sequence, pitch, {
      ...(createAudioContext ? { createContext: createAudioContext } : {}),
      onProgress: (value) => {
        if (mounted.current && currentGeneration === generation.current)
          setProgress(value);
      },
      onComplete: () => {
        if (!mounted.current || currentGeneration !== generation.current)
          return;
        playback.current = null;
        setProgress(1);
        setPhase("complete");
      },
    });
    playback.current = player;
    try {
      await player.ready;
      if (mounted.current && currentGeneration === generation.current)
        setPhase("playing");
    } catch (reason) {
      if (!mounted.current || currentGeneration !== generation.current) return;
      playback.current = null;
      if (!(reason instanceof DOMException && reason.name === "AbortError")) {
        setAudioError(
          reason instanceof Error
            ? reason.message
            : "Browser audio could not start.",
        );
      }
      setPhase("idle");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void startPlayback();
  }

  const errors = [result.error, pitchError, audioError].filter(Boolean);
  return (
    <section className="cw-page" aria-labelledby="cw-page-title">
      <div className="page-heading">
        <div>
          <p className="eyebrow">AMATEUR RADIO / MORSE CODE</p>
          <h1 id="cw-page-title">CW practice</h1>
          <p className="page-description">
            Choose a phrase, a speed and a tone pitch. Your browser plays
            practice tones; there is no microphone, radio control or RF
            transmission.
          </p>
        </div>
      </div>
      <div className="cw-layout">
        <section
          className="panel cw-controls"
          aria-labelledby="cw-practice-title"
        >
          <div className="panel-heading">
            <div>
              <p className="eyebrow">TEXT TO TONE</p>
              <h2 id="cw-practice-title">Practice settings</h2>
            </div>
            <span className="live-label">
              <i />
              PARIS
            </span>
          </div>
          <form onSubmit={submit} noValidate>
            <label>
              CW text
              <textarea
                aria-label="CW text"
                className="cw-text-input"
                rows={3}
                maxLength={MAX_CW_TEXT_LENGTH}
                spellCheck={false}
                value={text}
                onChange={(event) => {
                  cancelForEdit();
                  setText(event.target.value);
                }}
              />
            </label>
            <p className="cw-help">
              A–Z, 0–9, common punctuation and spaces. Use &lt;AR&gt;,
              &lt;AS&gt;, &lt;BT&gt;, &lt;KA&gt;, &lt;KN&gt; or &lt;SK&gt; for
              joined prosigns.
            </p>
            <div className="field-row cw-number-fields">
              <label>
                Speed (WPM)
                <input
                  aria-label="Speed (WPM)"
                  type="number"
                  min={MIN_CW_WPM}
                  max={MAX_CW_WPM}
                  step={1}
                  value={wpmText}
                  onChange={(event) => {
                    cancelForEdit();
                    setWpmText(event.target.value);
                  }}
                />
              </label>
              <label>
                Pitch (Hz)
                <input
                  aria-label="Pitch (Hz)"
                  type="number"
                  min={MIN_CW_PITCH_HZ}
                  max={MAX_CW_PITCH_HZ}
                  step={10}
                  value={pitchText}
                  onChange={(event) => {
                    cancelForEdit();
                    setPitchText(event.target.value);
                  }}
                />
              </label>
            </div>
            {errors.length > 0 && (
              <div className="cw-errors" role="alert">
                {errors.map((error, index) => (
                  <p key={index}>{error}</p>
                ))}
              </div>
            )}
            <div className="cw-actions">
              <button
                className="primary-button"
                type="submit"
                disabled={!sequence || !pitchValid}
              >
                {active ? "Restart CW" : "Play CW"}
              </button>
              <button
                className="secondary-button"
                type="button"
                onClick={stopPlayback}
                disabled={!active}
              >
                Stop playback
              </button>
            </div>
            <p className="cw-playback-status" role="status">
              {statusText[phase]}
            </p>
          </form>
        </section>
        <section
          className="panel cw-preview"
          aria-labelledby="cw-preview-title"
        >
          <div className="panel-heading">
            <div>
              <p className="eyebrow">MORSE PREVIEW</p>
              <h2 id="cw-preview-title">Symbols and timing</h2>
            </div>
            <span className="cw-duration" data-testid="cw-duration">
              {sequence ? `${(sequence.durationMs / 1000).toFixed(2)} s` : "—"}
            </span>
          </div>
          <div className="cw-metrics">
            <div>
              <span>TIME UNIT</span>
              <strong>
                {sequence ? `${sequence.unitMs.toFixed(1)} ms` : "—"}
              </strong>
              <small>PARIS · {wpmText} WPM</small>
            </div>
            <div>
              <span>TONE PITCH</span>
              <strong>{pitchText} Hz</strong>
              <small>Browser audio output</small>
            </div>
            <div>
              <span>SYMBOLS</span>
              <strong>{sequence?.symbols.length ?? 0}</strong>
              <small>No RF carrier</small>
            </div>
          </div>
          {sequence ? (
            <ol className="cw-symbol-grid" aria-label="Morse code pattern">
              {sequence.symbols.map((symbol, index) => (
                <li
                  key={index}
                  className="cw-symbol"
                  aria-label={`${symbol.label}, ${[...symbol.code].map((mark) => (mark === "." ? "dit" : "dah")).join(" ")}`}
                >
                  <strong aria-hidden="true">{symbol.label}</strong>
                  <code aria-hidden="true">{symbol.code}</code>
                </li>
              ))}
            </ol>
          ) : (
            <p className="cw-empty">
              Enter valid text to preview the Morse pattern.
            </p>
          )}
          <div
            className="cw-progress"
            role="progressbar"
            aria-label="CW playback progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
          >
            <span style={{ width: `${percent}%` }} />
          </div>
          <p className="cw-timing-note">
            Dit = 1 unit · dah = 3 · gaps = 1 / 3 / 7 units. The final word gap
            is included. Speaker output only; no microphone, rig control or RF
            transmission. Practice text is not saved.
          </p>
        </section>
      </div>
    </section>
  );
}
