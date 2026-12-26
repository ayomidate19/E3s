"use client";
import type { ReactNode } from "react";

export type Ai = { live: boolean; model: string | null };

export const Failure = ({ children }: { children: ReactNode }) => (children ? <p role="alert" className="note note-bad">{children}</p> : null);

export const Working = ({ label, seconds, onCancel }: { label: string; seconds: number; onCancel: () => void }) => (
  <div className="note flex flex-wrap items-center justify-between gap-3">
    <p><span role="status">{label}</span> <span className="tabular-nums">{seconds} s</span></p>
    <button type="button" className="link min-h-8" onClick={onCancel}>Cancel</button>
  </div>
);

export const AiNotice = ({ ai, children }: { ai: Ai; children: ReactNode }) =>
  ai.live ? null : (
    <div className="note no-print">
      <p className="font-medium">Live AI isn’t set up on this site</p>
      <p className="mt-0.5">{children} To turn it on, the site manager adds <code>ANTHROPIC_API_KEY</code> to the server’s environment and redeploys.</p>
    </div>
  );

export async function copyText(text: string): Promise<string> {
  try {
    await navigator.clipboard.writeText(text);
    return "Copied";
  } catch {
    return "Your browser blocked copying. Use Print instead.";
  }
}
