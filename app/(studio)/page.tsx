import Link from "next/link";
import { RecentLessons } from "@/components/client-only";
import { AiNotice } from "@/components/ui";
import { aiStatus } from "@/lib/claude";
import { LABS } from "@/lib/labs/registry";
import { requireTeacher } from "@/lib/session";

const small = "link mt-auto pt-3 self-start";

export default async function Dashboard() {
  await requireTeacher();
  const ai = aiStatus();
  const lab = LABS[0];
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">What are you working on?</h1>
      <AiNotice ai={ai}>You can still write notes and mark answers by hand, open the samples and use the virtual lab.</AiNotice>
      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <section className="flex flex-col rounded-xl bg-ink p-6 text-white lg:row-span-2 lg:p-8">
          <h2 className="text-xl font-semibold">Lesson Planner</h2>
          <p className="mt-2 max-w-md text-[#d3d9de]">Turn a topic into a lesson note with timed steps, activities and questions with answers, or plan a whole term week by week.</p>
          <p className="mt-3 max-w-md text-[#d3d9de]">Paste your own curriculum text and the draft will follow it.</p>
          <div className="mt-6 flex flex-wrap gap-3 lg:mt-auto lg:pt-8">
            <Link href="/planner" className="btn border-lead bg-lead font-semibold text-[#1f1504] hover:bg-[#f7c57c]!">Plan a lesson</Link>
            <Link href="/planner?view=scheme" className="btn border-[#59636b] bg-transparent text-white hover:bg-[#2a3036]!">Scheme of work</Link>
          </div>
        </section>
        <section className="panel flex flex-col p-6">
          <h2 className="text-lg font-semibold">Script Review</h2>
          <p className="mt-1 text-dim">Photograph a handwritten answer, correct the transcript, and get suggested marks for each part of your rubric. You decide the score.</p>
          <Link href="/review" className={small}>Review an answer</Link>
        </section>
        <section className="panel flex flex-col p-6">
          <h2 className="text-lg font-semibold">Virtual Lab</h2>
          <p className="mt-1 text-dim">{lab.title}: {lab.summary}</p>
          <Link href={`/lab/${lab.slug}`} className={small}>Start the experiment</Link>
        </section>
      </div>
      <section aria-labelledby="recent">
        <h2 id="recent" className="mb-3 text-lg font-semibold">Recent lesson notes</h2>
        <RecentLessons />
      </section>
    </div>
  );
}
