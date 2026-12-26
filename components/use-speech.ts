"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionClass = new () => Recognition;

const getClass = (): RecognitionClass | undefined => {
  if (typeof window === "undefined") return undefined;
  const scope = window as unknown as { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
};

const ERRORS: Record<string, string> = {
  "not-allowed": "Microphone access is blocked. Allow it in your browser’s site settings, or type instead.",
  "service-not-allowed": "This browser doesn’t allow speech recognition here. Type instead.",
  "audio-capture": "No microphone was found. Connect one, or type instead.",
  network: "The browser’s speech service couldn’t be reached. Check your connection, or type instead.",
  "language-not-supported": "Speech recognition doesn’t support your browser’s language. Type instead.",
};
const NOTHING_HEARD = "No speech was heard. Hold the button while you speak, then let go.";

export type SpeechState = "idle" | "recording" | "processing" | "error";

export function useSpeech(onTranscript: (text: string) => void) {
  const [state, setState] = useState<SpeechState>("idle");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const active = useRef<Recognition | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const deliver = useRef(onTranscript);
  useEffect(() => { deliver.current = onTranscript; });

  useEffect(() => () => {
    clearTimeout(timer.current);
    const recognition = active.current;
    active.current = null;
    recognition?.abort();
  }, []);

  const start = useCallback(() => {
    const Recognizer = getClass();
    if (!Recognizer || active.current) return;
    const recognition = new Recognizer();
    recognition.lang = navigator.language || "en-US";
    recognition.continuous = true;
    recognition.interimResults = true;
    let text = "";
    let problem = "";

    const finish = () => {
      if (active.current !== recognition) return;
      active.current = null;
      clearTimeout(timer.current);
      setInterim("");
      const heard = text.trim();
      if (heard) deliver.current(heard);
      const message = problem || (heard ? "" : NOTHING_HEARD);
      setError(message);
      setState(message ? "error" : "idle");
    };
    recognition.onresult = (event) => {
      text = Array.from(event.results, (result) => result[0].transcript.trim()).join(" ");
      if (active.current === recognition) setInterim(text);
    };
    recognition.onerror = (event) => {
      if (event.error !== "aborted" && event.error !== "no-speech") problem = ERRORS[event.error] ?? "Speech recognition stopped unexpectedly. Try again, or type instead.";
    };
    recognition.onend = finish;

    active.current = recognition;
    setError("");
    setInterim("");
    setState("recording");
    try {
      recognition.start();
    } catch {
      problem = "Speech recognition couldn’t start. Try again, or type instead.";
      finish();
    }
  }, []);

  const stop = useCallback(() => {
    const recognition = active.current;
    if (!recognition) return;
    setState("processing");
    recognition.stop();
    // Some browsers never fire `end`; aborting delivers whatever was heard.
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      recognition.abort();
      recognition.onend?.();
    }, 5000);
  }, []);

  return { supported: Boolean(getClass()), state, interim, error, start, stop };
}
