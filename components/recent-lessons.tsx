"use client";
import Link from "next/link";
import { useState } from "react";
import { ORIGIN_LABEL } from "@/lib/lesson";
import { loadLibrary } from "@/lib/store";

const day = new Intl.DateTimeFormat("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function RecentLessons() {
  const [{ lessons }] = useState(loadLibrary);
  if (!lessons.length) {
    return (
      <div className="panel p-5">
        <p className="font-medium">No lesson notes on this device yet</p>
        <p className="mt-0.5 text-dim">Notes you create are listed here so you can carry on with them. <Link className="link text-body" href="/planner?sample=1">Open a sample note</Link> to see what one looks like.</p>
      </div>
    );
  }
  return (
    <ul className="panel divide-y divide-line">
      {lessons.slice(0, 5).map((lesson) => (
        <li key={lesson.id}>
          <Link href={`/planner?lesson=${lesson.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 hover:bg-[#f8f9fa]">
            <span className="min-w-0 flex-1 basis-60">
              <span className="block font-medium wrap-anywhere">{lesson.content.title || lesson.input.topic}</span>
              <span className="hint">{lesson.input.classLevel} {lesson.input.subject}, week {lesson.input.week} · {day.format(lesson.updatedAt)}</span>
            </span>
            {lesson.origin === "sample" && <span className="tag">{ORIGIN_LABEL.sample}</span>}
            <span className={`tag ${lesson.checked ? "tag-good" : "tag-lead"}`}>{lesson.checked ? "Checked" : "Draft"}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
