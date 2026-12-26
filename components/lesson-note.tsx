"use client";
import type { ReactNode } from "react";
import { ORIGIN_LABEL, describeSource, totalMinutes, type LessonContent, type SavedLesson } from "@/lib/lesson";

const Section = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="border-t border-line py-5">
    <h3 className="mb-2 text-lg font-semibold">{title}</h3>
    {children}
  </section>
);
const None = () => <p className="text-dim">Nothing added yet.</p>;

function Timing({ lesson }: { lesson: SavedLesson }) {
  const total = totalMinutes(lesson.content);
  return total === lesson.input.minutes ? null : (
    <p className="note mt-3">The steps add up to {total} minutes, but the lesson is {lesson.input.minutes} minutes.</p>
  );
}

export function LessonView({ lesson }: { lesson: SavedLesson }) {
  const { content, input, origin, checked } = lesson;
  return (
    <article className="panel px-5 pt-5 sm:px-8 sm:pt-7 [&_p]:whitespace-pre-line [&_p]:wrap-anywhere">
      <div className="mb-2 flex flex-wrap gap-2">
        <span className="tag">{ORIGIN_LABEL[origin]}</span>
        <span className={`tag ${checked ? "tag-good" : "tag-lead"}`}>{checked ? "Checked by you" : "Draft: check before use"}</span>
      </div>
      <h2 className="text-2xl font-semibold">{content.title || input.topic}</h2>
      <p className="mt-1">{input.classLevel} {input.subject}, {input.term.toLowerCase()}, week {input.week}. {input.minutes} minutes. Topic: {input.topic}</p>
      <p className="hint mt-2">Curriculum source: {describeSource(input, origin)}</p>
      <Timing lesson={lesson} />
      {content.checks.length > 0 && (
        <div className="note my-4">
          <p className="font-medium">Check before you teach</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">{content.checks.map((item, i) => <li key={i}>{item}</li>)}</ul>
        </div>
      )}
      <div className="mt-5">
        <Section title="Learning objectives">{content.objectives.length ? <ol className="list-decimal space-y-1 pl-5">{content.objectives.map((item, i) => <li key={i}>{item}</li>)}</ol> : <None />}</Section>
        <Section title="Materials">{content.materials.length ? <ul className="list-disc space-y-1 pl-5">{content.materials.map((item, i) => <li key={i}>{item}</li>)}</ul> : <None />}</Section>
        <Section title={`Introduction (${content.introduction.minutes} min)`}><p className="max-w-prose">{content.introduction.text || "Nothing added yet."}</p></Section>
        <Section title="Teaching steps">
          <ol className="space-y-5">
            {content.steps.map((step, i) => (
              <li key={i} className="break-inside-avoid">
                <h4 className="font-semibold">{i + 1}. {step.title || "Untitled step"} <span className="font-normal text-dim">({step.minutes} min)</span></h4>
                <div className="mt-1 grid gap-x-6 gap-y-2 md:grid-cols-[3fr_2fr]">
                  <div><p className="hint">Teacher</p><p>{step.teacher}</p></div>
                  <div><p className="hint">Students</p><p>{step.students}</p></div>
                </div>
              </li>
            ))}
          </ol>
        </Section>
        <Section title="Classroom activities">{content.activities.length ? <div className="space-y-3">{content.activities.map((item, i) => <div key={i}><h4 className="font-semibold">{item.title}</h4><p className="max-w-prose">{item.description}</p></div>)}</div> : <None />}</Section>
        <Section title="Assessment">
          <ol className="list-decimal space-y-3 pl-5">{content.assessment.map((item, i) => <li key={i}><p>{item.question}</p><p className="text-dim"><span className="font-medium">Answer:</span> {item.answer}</p></li>)}</ol>
        </Section>
        <Section title="Homework">{content.homework.length ? <ol className="list-decimal space-y-1 pl-5">{content.homework.map((item, i) => <li key={i}>{item}</li>)}</ol> : <None />}</Section>
      </div>
    </article>
  );
}

function Area({ label, value, onChange, hide, max = 3000 }: { label: string; value: string; onChange: (value: string) => void; hide?: boolean; max?: number }) {
  return (
    <label className="block min-w-0 flex-1">
      <span className={hide ? "sr-only" : "hint"}>{label}</span>
      <textarea className="field" rows={1} maxLength={max} value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Rows<T>({ title, noun, items, blank, max, onChange, children }: {
  title: string; noun: string; items: T[]; blank: T; max: number; onChange: (items: T[]) => void;
  children: (item: T, set: (next: T) => void, index: number) => ReactNode;
}) {
  return (
    <fieldset className="border-t border-line py-5">
      <legend className="float-left mb-3 w-full text-lg font-semibold">{title}</legend>
      <div className="clear-both space-y-3">
        {items.map((item, i) => (
          <div key={i} className="flex items-start gap-2">
            {children(item, (next) => onChange(items.map((other, j) => (j === i ? next : other))), i)}
            <button type="button" className="btn flex-none px-3 text-bad" aria-label={`Remove ${noun} ${i + 1}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button type="button" className="btn" disabled={items.length >= max} onClick={() => onChange([...items, blank])}>Add {noun}</button>
      </div>
    </fieldset>
  );
}

const Minutes = ({ value, label, onChange }: { value: number; label: string; onChange: (value: number) => void }) => (
  <label className="block w-24 flex-none"><span className="hint">Minutes</span>
    <input type="number" inputMode="numeric" min={0} max={180} aria-label={label} className="field" value={value} onChange={(event) => onChange(Math.min(180, Math.max(0, Math.trunc(Number(event.target.value) || 0))))} />
  </label>
);

export function LessonEditor({ lesson, onChange }: { lesson: SavedLesson; onChange: (content: LessonContent) => void }) {
  const { content } = lesson;
  const set = (patch: Partial<LessonContent>) => onChange({ ...content, ...patch });
  const lines = (title: string, noun: string, key: "objectives" | "materials" | "homework" | "checks", max: number) => (
    <Rows title={title} noun={noun} items={content[key]} blank="" max={max} onChange={(items) => set({ [key]: items })}>
      {(item, update, i) => <Area hide label={`${noun} ${i + 1}`} value={item} onChange={update} />}
    </Rows>
  );
  return (
    <div className="panel px-5 pt-5 sm:px-8 sm:pt-7">
      <Area label="Title" value={content.title} max={200} onChange={(title) => set({ title })} />
      <p className="hint mt-2">Changes save as you type and move the note back to draft.</p>
      <Timing lesson={lesson} />
      <div className="mt-5">
        {lines("Learning objectives", "objective", "objectives", 12)}
        {lines("Materials", "material", "materials", 25)}
        <fieldset className="border-t border-line py-5">
          <legend className="float-left mb-3 w-full text-lg font-semibold">Introduction</legend>
          <div className="clear-both flex flex-wrap gap-2">
            <Minutes label="Introduction minutes" value={content.introduction.minutes} onChange={(minutes) => set({ introduction: { ...content.introduction, minutes } })} />
            <Area label="What happens" value={content.introduction.text} onChange={(text) => set({ introduction: { ...content.introduction, text } })} />
          </div>
        </fieldset>
        <Rows title="Teaching steps" noun="step" items={content.steps} max={12} blank={{ title: "", minutes: 5, teacher: "", students: "" }} onChange={(steps) => set({ steps })}>
          {(step, update, i) => (
            <div className="min-w-0 flex-1 space-y-2 rounded-lg bg-page p-3">
              <div className="flex gap-2"><Area label={`Step ${i + 1}`} max={200} value={step.title} onChange={(title) => update({ ...step, title })} /><Minutes label={`Step ${i + 1} minutes`} value={step.minutes} onChange={(minutes) => update({ ...step, minutes })} /></div>
              <Area label="Teacher" value={step.teacher} onChange={(teacher) => update({ ...step, teacher })} />
              <Area label="Students" value={step.students} onChange={(students) => update({ ...step, students })} />
            </div>
          )}
        </Rows>
        <Rows title="Classroom activities" noun="activity" items={content.activities} max={8} blank={{ title: "", description: "" }} onChange={(activities) => set({ activities })}>
          {(item, update) => <div className="min-w-0 flex-1 space-y-2"><Area label="Name" max={200} value={item.title} onChange={(title) => update({ ...item, title })} /><Area label="What to do" value={item.description} onChange={(description) => update({ ...item, description })} /></div>}
        </Rows>
        <Rows title="Assessment" noun="question" items={content.assessment} max={15} blank={{ question: "", answer: "" }} onChange={(assessment) => set({ assessment })}>
          {(item, update, i) => <div className="min-w-0 flex-1 space-y-2"><Area label={`Question ${i + 1}`} value={item.question} onChange={(question) => update({ ...item, question })} /><Area label="Answer" value={item.answer} onChange={(answer) => update({ ...item, answer })} /></div>}
        </Rows>
        {lines("Homework", "task", "homework", 8)}
        {lines("Check before you teach", "reminder", "checks", 10)}
      </div>
    </div>
  );
}
