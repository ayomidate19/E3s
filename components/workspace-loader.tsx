"use client";
import dynamic from "next/dynamic";

/** The workspace restores itself from localStorage, so it only renders in the browser. */
export const WorkspaceLoader = dynamic(() => import("./workspace").then((module) => module.Workspace), {
  ssr: false,
  loading: () => <p className="p-6 text-dim">Loading workspace…</p>,
});
