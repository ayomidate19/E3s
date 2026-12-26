"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** One cancellable request at a time, with an elapsed-seconds count for the waiting message. */
export function useRequest() {
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);

  useEffect(() => () => active.current?.abort(), []);
  useEffect(() => {
    if (!busy) return;
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.round((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [busy]);

  const cancel = useCallback(() => active.current?.abort(), []);
  const send = useCallback(async <T,>(url: string, body: unknown, onDone: (data: T) => void) => {
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setSeconds(0);
    setError("");
    try {
      const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: controller.signal });
      const data = await response.json().catch(() => null);
      if (response.status === 413) throw new Error("That upload is too large. Try a smaller photo.");
      if (!response.ok || !data) throw new Error(data?.error ?? "The server sent an unexpected answer. Try again.");
      if (!controller.signal.aborted) onDone(data as T);
    } catch (problem) {
      if (!controller.signal.aborted) {
        setError(problem instanceof TypeError ? "The server couldn’t be reached. Check your connection and try again." : problem instanceof Error ? problem.message : "Something went wrong. Try again.");
      }
    } finally {
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }, []);
  return { busy, seconds, error, setError, send, cancel };
}
