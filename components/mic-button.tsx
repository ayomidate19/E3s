"use client";
import { useRef } from "react";
import { useSpeech } from "./use-speech";

const HOLD_MS = 350;
const TEXT = { idle: "Hold to talk", recording: "Listening…", processing: "Finishing transcript…", error: "Hold to try again" };

export function MicButton({ onTranscript, disabled }: { onTranscript: (text: string) => void; disabled: boolean }) {
  const speech = useSpeech(onTranscript);
  const pressedAt = useRef(0);
  const { state } = speech;

  // Hold to talk; a short tap keeps listening until the next tap.
  const press = () => {
    if (state === "recording") {
      pressedAt.current = 0;
      speech.stop();
    } else if (state !== "processing") {
      pressedAt.current = Date.now();
      speech.start();
    }
  };
  const release = () => {
    if (pressedAt.current && Date.now() - pressedAt.current > HOLD_MS) speech.stop();
    pressedAt.current = 0;
  };
  const isKey = (key: string) => key === " " || key === "Enter";

  if (!speech.supported) {
    return (
      <p className="rounded-md border border-line bg-raised px-3 py-2.5 text-[13px] text-dim">
        Voice input isn’t available in this browser. Type below, or open this page in Chrome, Edge or Safari.
      </p>
    );
  }
  return (
    <div>
      <button
        type="button"
        className="mic"
        data-state={state}
        disabled={disabled || state === "processing"}
        aria-pressed={state === "recording"}
        aria-describedby="voice-privacy"
        onPointerDown={(event) => {
          if (event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          press();
        }}
        onPointerUp={release}
        onPointerCancel={release}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (!isKey(event.key)) return;
          event.preventDefault();
          if (!event.repeat) press();
        }}
        onKeyUp={(event) => {
          if (!isKey(event.key)) return;
          event.preventDefault();
          release();
        }}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <rect x="9" y="3" width="6" height="11" rx="3" />
          <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
        </svg>
        <span>{TEXT[state]}</span>
        <span className="ml-auto text-xs font-normal opacity-80">{state === "recording" ? "Let go or tap to stop" : "or tap to start"}</span>
      </button>
      <div aria-live="polite">
        {speech.interim && <p className="mt-2 text-[13px] text-dim italic">{speech.interim}</p>}
        {speech.error && <p className="mt-2 text-[13px] text-rec-text">{speech.error}</p>}
      </div>
      <p id="voice-privacy" className="mt-2 text-xs text-dim">
        Your browser turns speech into text, and some browsers send the audio to their own speech service to do it. This app never receives or stores audio.
      </p>
    </div>
  );
}
