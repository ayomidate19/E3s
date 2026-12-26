"use client";
import dynamic from "next/dynamic";

/** These read localStorage as they mount, so they render only in the browser. */
const loading = () => <p role="status" className="py-6 text-dim">Loading…</p>;
export const Planner = dynamic(() => import("./planner").then((m) => m.Planner), { ssr: false, loading });
export const RecentLessons = dynamic(() => import("./recent-lessons").then((m) => m.RecentLessons), { ssr: false, loading });
export const ScriptReview = dynamic(() => import("./script-review").then((m) => m.ScriptReview), { ssr: false, loading });
