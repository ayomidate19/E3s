import type { Metadata } from "next";
import Link from "next/link";
import { LABS } from "@/lib/labs/registry";
import { requireTeacher } from "@/lib/session";

export const metadata: Metadata = { title: "Virtual Lab" };

export default async function LabIndex() {
  await requireTeacher();
  return (
    <div className="max-w-3xl space-y-5">
      <h1 className="text-2xl font-semibold">Virtual Lab</h1>
      <p className="text-dim">Experiments that run on a phone or a shared screen, with no equipment.</p>
      <ul className="panel divide-y divide-line">
        {LABS.map((lab) => (
          <li key={lab.slug} className="flex flex-wrap items-center gap-4 p-5">
            <div className="min-w-0 flex-1 basis-64">
              <h2 className="text-lg font-semibold">{lab.title}</h2>
              <p className="hint">{lab.subject}, {lab.level.toLowerCase()}</p>
              <p className="mt-1">{lab.summary.charAt(0).toUpperCase() + lab.summary.slice(1)}</p>
            </div>
            <Link className="btn btn-main" href={`/lab/${lab.slug}`} aria-label={`Start ${lab.title}`}>Start</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
