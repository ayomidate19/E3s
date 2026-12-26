"use client";
import { useEffect, useRef, useState } from "react";
import {
  CLASSES, LessonContent, ORIGIN_LABEL, SUBJECTS, SchemeRow, TERMS, describeSource, lessonToText,
  type LessonInput, type Origin, type SavedLesson, type SavedScheme, type SchemeInput,
} from "@/lib/lesson";
import { useRequest } from "@/lib/request";
import { SAMPLE_LESSON, SAMPLE_SCHEME } from "@/lib/sample-lesson";
import { loadLibrary, saveLibrary, upsert } from "@/lib/store";
import { z } from "zod";
import { LessonEditor, LessonView } from "./lesson-note";
import { AiNotice, Failure, Working, copyText, type Ai } from "./ui";

type View = "lesson" | "scheme";
const BLANK: LessonInput = { classLevel: "SS 1", subject: "", term: "First term", week: 1, topic: "", objectives: "", minutes: 40, sourceName: "", sourceText: "" };
const make = (input: LessonInput, content: LessonContent, origin: Origin): SavedLesson =>
  ({ id: crypto.randomUUID(), updatedAt: Date.now(), origin, checked: false, input, content });

export function Planner({ ai, startView, openId, openSample }: { ai: Ai; startView: View; openId?: string; openSample: boolean }) {
  const [library, setLibrary] = useState(loadLibrary);
  const [view, setView] = useState<View>(startView);
  const [form, setForm] = useState<LessonInput>(() => library.lessons.find((item) => item.id === openId)?.input ?? BLANK);
  const [schemeForm, setSchemeForm] = useState<SchemeInput>({ classLevel: "SS 1", subject: "", term: "First term", weeks: 12, topics: "", sourceName: "", sourceText: "" });
  const [lessonId, setLessonId] = useState<string | null>(openId ?? null);
  const [schemeId, setSchemeId] = useState<string | null>(library.schemes[0]?.id ?? null);
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState("");
  const [saved, setSaved] = useState(true);
  const result = useRef<HTMLDivElement>(null);
  const lessonRequest = useRequest();
  const schemeRequest = useRequest();

  const lesson = library.lessons.find((item) => item.id === lessonId);
  const scheme = library.schemes.find((item) => item.id === schemeId);

  useEffect(() => { setSaved(saveLibrary(library)); }, [library]);

  const showResult = () => requestAnimationFrame(() => result.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const putLesson = (item: SavedLesson) => setLibrary((state) => ({ ...state, lessons: upsert(state.lessons, item) }));
  const putScheme = (item: SavedScheme) => setLibrary((state) => ({ ...state, schemes: upsert(state.schemes, item) }));
  const open = (item: SavedLesson, edit = false) => {
    setView("lesson");
    setForm(item.input);
    setLessonId(item.id);
    setEditing(edit);
    setNotice("");
    showResult();
  };
  const addAndOpen = (item: SavedLesson, edit = false) => { putLesson(item); open(item, edit); };
  const openSampleLesson = () => {
    const existing = library.lessons.find((item) => item.origin === "sample");
    if (existing) open(existing);
    else addAndOpen(make(SAMPLE_LESSON.input, SAMPLE_LESSON.content, "sample"));
  };
  const sampleOpened = useRef(false);
  useEffect(() => {
    if (!openSample || sampleOpened.current) return;
    sampleOpened.current = true;
    openSampleLesson();
  });

  const generateLesson = () => lessonRequest.send<{ content: unknown }>("/api/lesson", form, (data) => {
    const parsed = LessonContent.safeParse(data.content);
    if (!parsed.success) return lessonRequest.setError("The draft didn’t pass our checks, so it wasn’t saved. Try again.");
    addAndOpen(make(form, parsed.data, "ai"));
  });
  const blankLesson = () => {
    if (form.subject.trim().length < 2 || form.topic.trim().length < 3) return lessonRequest.setError("Enter a subject and a topic first.");
    lessonRequest.setError("");
    addAndOpen(make(form, {
      title: form.topic, objectives: form.objectives.split("\n").map((item) => item.trim()).filter(Boolean).slice(0, 12), materials: [],
      introduction: { minutes: 5, text: "" }, steps: [{ title: "", minutes: Math.max(form.minutes - 5, 0), teacher: "", students: "" }],
      activities: [], assessment: [{ question: "", answer: "" }], homework: [], checks: [],
    }, "manual"), true);
  };
  const generateScheme = () => schemeRequest.send<{ rows: unknown }>("/api/scheme", schemeForm, (data) => {
    const parsed = z.array(SchemeRow).safeParse(data.rows);
    if (!parsed.success) return schemeRequest.setError("The scheme didn’t pass our checks, so it wasn’t saved. Try again.");
    const item: SavedScheme = { id: crypto.randomUUID(), updatedAt: Date.now(), origin: "ai", checked: false, input: schemeForm, rows: parsed.data };
    putScheme(item);
    setSchemeId(item.id);
    showResult();
  });
  const openSampleScheme = () => {
    const existing = library.schemes.find((item) => item.origin === "sample");
    const item: SavedScheme = existing ?? { id: crypto.randomUUID(), updatedAt: Date.now(), origin: "sample", checked: false, ...SAMPLE_SCHEME };
    if (!existing) putScheme(item);
    setSchemeId(item.id);
    showResult();
  };
  const planWeek = (item: SavedScheme, row: SchemeRow) => {
    const { classLevel, subject, term, sourceName, sourceText } = item.input;
    setForm({ ...form, classLevel, subject, term, sourceName, sourceText, week: row.week, topic: row.topic.slice(0, 160), objectives: row.objectives });
    setLessonId(null);
    setView("lesson");
    window.scrollTo({ top: 0 });
  };
  const remove = (kind: "lessons" | "schemes", id: string) => {
    if (!window.confirm(`Delete this ${kind === "lessons" ? "lesson note" : "scheme of work"} from this device? This can’t be undone.`)) return;
    setLibrary((state) => ({ ...state, [kind]: state[kind].filter((item) => item.id !== id) }));
    if (kind === "lessons") setLessonId(null);
    else setSchemeId(library.schemes.find((item) => item.id !== id)?.id ?? null);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Lesson Planner</h1>
        <div className="seg w-full sm:w-auto" role="group" aria-label="Planner view">
          <button type="button" aria-pressed={view === "lesson"} onClick={() => setView("lesson")}>Lesson note</button>
          <button type="button" aria-pressed={view === "scheme"} onClick={() => setView("scheme")}>Scheme of work</button>
        </div>
      </div>
      <div className="no-print space-y-3 empty:hidden">
        <AiNotice ai={ai}>You can write a note yourself or open the sample.</AiNotice>
        {!saved && <Failure>This browser isn’t saving your notes. Copy or print them before you leave.</Failure>}
      </div>

      {view === "lesson" ? (
        <div className="grid items-start gap-6 lg:grid-cols-[340px_minmax(0,1fr)]">
          <form className="no-print panel space-y-4 p-5" onSubmit={(event) => { event.preventDefault(); void generateLesson(); }}>
            <ClassFields value={form} onChange={(patch) => setForm({ ...form, ...patch })} />
            <div className="grid grid-cols-2 gap-3">
              <NumberField id="week" label="Week" min={1} max={14} value={form.week} onChange={(week) => setForm({ ...form, week })} />
              <NumberField id="minutes" label="Minutes" min={20} max={180} value={form.minutes} onChange={(minutes) => setForm({ ...form, minutes })} />
            </div>
            <div>
              <label className="label" htmlFor="topic">Topic</label>
              <input id="topic" className="field" required minLength={3} maxLength={160} value={form.topic} onChange={(event) => setForm({ ...form, topic: event.target.value })} />
            </div>
            <div>
              <label className="label" htmlFor="objectives">Learning objectives (optional)</label>
              <textarea id="objectives" className="field" rows={3} maxLength={1500} placeholder="One on each line" value={form.objectives} onChange={(event) => setForm({ ...form, objectives: event.target.value })} />
            </div>
            <SourceFields value={form} onChange={(patch) => setForm({ ...form, ...patch })} />
            <Failure>{lessonRequest.error}</Failure>
            {lessonRequest.busy ? <Working label="Writing your lesson note. This can take a minute." seconds={lessonRequest.seconds} onCancel={lessonRequest.cancel} /> : (
              <div className="space-y-2">
                <button className="btn btn-main w-full" disabled={!ai.live}>Generate lesson note</button>
                <button type="button" className="btn w-full" onClick={blankLesson}>Write it myself</button>
              </div>
            )}
          </form>

          <div ref={result} className="min-w-0 scroll-mt-4 space-y-4">
            {lesson ? (
              <>
                <div className="no-print flex flex-wrap gap-2">
                  <button type="button" className="btn" onClick={() => setEditing(!editing)}>{editing ? "Done editing" : "Edit"}</button>
                  <button type="button" className={`btn ${lesson.checked ? "" : "btn-main"}`} onClick={() => putLesson({ ...lesson, checked: !lesson.checked, updatedAt: Date.now() })}>{lesson.checked ? "Move back to draft" : "Mark as checked"}</button>
                  <button type="button" className="btn" onClick={async () => setNotice(await copyText(lessonToText(lesson)))}>Copy text</button>
                  <button type="button" className="btn" onClick={() => { setEditing(false); setTimeout(() => window.print(), 100); }}>Print</button>
                  <button type="button" className="btn text-bad" onClick={() => remove("lessons", lesson.id)}>Delete</button>
                  <span role="status" className="hint self-center">{notice}</span>
                </div>
                {editing
                  ? <LessonEditor lesson={lesson} onChange={(content) => putLesson({ ...lesson, content, checked: false, updatedAt: Date.now() })} />
                  : <LessonView lesson={lesson} />}
              </>
            ) : (
              <div className="panel no-print p-6">
                <h2 className="text-lg font-semibold">Your lesson note will appear here</h2>
                <p className="mt-1 max-w-prose text-dim">Fill in the class and topic, then generate a draft. You can edit every part of it before you teach.</p>
                <button type="button" className="btn mt-4" onClick={openSampleLesson}>Open the sample note</button>
              </div>
            )}
            {library.lessons.some((item) => item.id !== lessonId) && (
              <section className="no-print" aria-labelledby="saved-notes">
                <h2 id="saved-notes" className="mt-6 mb-2 font-semibold">{lesson ? "Other notes on this device" : "Notes on this device"}</h2>
                <ul className="panel divide-y divide-line">
                  {library.lessons.filter((item) => item.id !== lessonId).map((item) => (
                    <li key={item.id}>
                      <button type="button" className="flex w-full flex-wrap items-center gap-2 px-4 py-3 text-left hover:bg-[#f8f9fa]" onClick={() => open(item)}>
                        <span className="min-w-0 flex-1 basis-52 wrap-anywhere">{item.content.title || item.input.topic} <span className="hint">{item.input.classLevel}, week {item.input.week}</span></span>
                        {item.origin === "sample" && <span className="tag">Sample data</span>}
                        <span className={`tag ${item.checked ? "tag-good" : "tag-lead"}`}>{item.checked ? "Checked" : "Draft"}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <p className="hint no-print">Notes are saved in this browser only. On a shared computer, delete them when you finish.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          <form className="no-print panel p-5" onSubmit={(event) => { event.preventDefault(); void generateScheme(); }}>
            <div className="grid gap-5 lg:grid-cols-2">
              <div className="space-y-4">
                <ClassFields value={schemeForm} onChange={(patch) => setSchemeForm({ ...schemeForm, ...patch })} />
                <NumberField id="weeks" label="Weeks in the term" min={4} max={14} value={schemeForm.weeks} onChange={(weeks) => setSchemeForm({ ...schemeForm, weeks })} />
              </div>
              <div className="space-y-4">
                <div>
                  <label className="label" htmlFor="topics">Topics to cover (optional)</label>
                  <textarea id="topics" className="field" rows={4} maxLength={3000} placeholder="One on each line, in teaching order" value={schemeForm.topics} onChange={(event) => setSchemeForm({ ...schemeForm, topics: event.target.value })} />
                </div>
                <SourceFields value={schemeForm} onChange={(patch) => setSchemeForm({ ...schemeForm, ...patch })} />
              </div>
            </div>
            <div className="mt-4 space-y-3">
              <Failure>{schemeRequest.error}</Failure>
              {schemeRequest.busy ? <Working label="Planning the term. This can take a minute." seconds={schemeRequest.seconds} onCancel={schemeRequest.cancel} /> : (
                <div className="flex flex-wrap gap-2">
                  <button className="btn btn-main" disabled={!ai.live}>Generate scheme of work</button>
                  <button type="button" className="btn" onClick={openSampleScheme}>Open the sample scheme</button>
                </div>
              )}
            </div>
          </form>
          <div ref={result} className="scroll-mt-4">
            {!scheme ? (
              <div className="panel p-6">
                <h2 className="text-lg font-semibold">No scheme of work yet</h2>
                <p className="mt-1 text-dim">Generate one above. You can then edit each week and turn it into a lesson note.</p>
              </div>
            ) : (
              <SchemeBoard
                key={scheme.id} scheme={scheme} others={library.schemes} onOpen={setSchemeId} onChange={putScheme} onPlan={planWeek}
                onDelete={() => remove("schemes", scheme.id)}
                findLesson={(week) => library.lessons.find(({ input }) => input.week === week && input.classLevel === scheme.input.classLevel && input.term === scheme.input.term && input.subject.trim().toLowerCase() === scheme.input.subject.trim().toLowerCase())}
                onOpenLesson={open}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

type Klass = Pick<LessonInput, "classLevel" | "subject" | "term">;
function ClassFields({ value, onChange }: { value: Klass; onChange: (patch: Partial<Klass>) => void }) {
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="class">Class</label>
          <select id="class" className="field" value={value.classLevel} onChange={(event) => onChange({ classLevel: event.target.value as Klass["classLevel"] })}>{CLASSES.map((item) => <option key={item}>{item}</option>)}</select>
        </div>
        <div>
          <label className="label" htmlFor="term">Term</label>
          <select id="term" className="field" value={value.term} onChange={(event) => onChange({ term: event.target.value as Klass["term"] })}>{TERMS.map((item) => <option key={item}>{item}</option>)}</select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="subject">Subject</label>
        <input id="subject" className="field" list="subjects" required minLength={2} maxLength={60} value={value.subject} onChange={(event) => onChange({ subject: event.target.value })} />
        <datalist id="subjects">{SUBJECTS.map((item) => <option key={item} value={item} />)}</datalist>
      </div>
    </>
  );
}

function NumberField({ id, label, min, max, value, onChange }: { id: string; label: string; min: number; max: number; value: number; onChange: (value: number) => void }) {
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} type="number" inputMode="numeric" className="field" required min={min} max={max} value={value || ""} onChange={(event) => onChange(Math.trunc(Number(event.target.value)))} />
    </div>
  );
}

type SourceValue = Pick<LessonInput, "sourceName" | "sourceText">;
function SourceFields({ value, onChange }: { value: SourceValue; onChange: (patch: Partial<SourceValue>) => void }) {
  return (
    <details className="rounded-lg border border-line p-3" open={Boolean(value.sourceText) || undefined}>
      <summary className="min-h-7 font-medium">Curriculum text {value.sourceText ? "(added)" : "(optional)"}</summary>
      <p className="hint mt-1 mb-3">E3S doesn’t include the NERDC curriculum. Paste the part you’re teaching and the draft will follow it. It’s sent to Google Gemini with your request, so leave out personal details.</p>
      <label className="label" htmlFor="source-text">Text from your curriculum or scheme</label>
      <textarea id="source-text" className="field max-h-60 overflow-auto" rows={4} maxLength={12000} value={value.sourceText} onChange={(event) => onChange({ sourceText: event.target.value })} />
      <label className="label mt-3" htmlFor="source-name">Where it’s from</label>
      <input id="source-name" className="field" maxLength={160} placeholder="Document name and page" value={value.sourceName} onChange={(event) => onChange({ sourceName: event.target.value })} />
    </details>
  );
}

const COLUMNS = [["topic", "Topic"], ["objectives", "Objectives"], ["activities", "Activities"], ["assessment", "Assessment"]] as const;

function SchemeBoard({ scheme, others, onOpen, onChange, onPlan, onDelete, findLesson, onOpenLesson }: {
  scheme: SavedScheme; others: SavedScheme[]; onOpen: (id: string) => void; onChange: (item: SavedScheme) => void;
  onPlan: (scheme: SavedScheme, row: SchemeRow) => void; onDelete: () => void;
  findLesson: (week: number) => SavedLesson | undefined; onOpenLesson: (lesson: SavedLesson) => void;
}) {
  const [editing, setEditing] = useState(false);
  const { input } = scheme;
  const title = (item: SavedScheme) => `${item.input.classLevel} ${item.input.subject}, ${item.input.term.toLowerCase()}`;
  const editCell = (week: number, key: keyof SchemeRow, value: string) =>
    onChange({ ...scheme, checked: false, updatedAt: Date.now(), rows: scheme.rows.map((row) => (row.week === week ? { ...row, [key]: value } : row)) });

  return (
    <section aria-labelledby="scheme-title" className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="scheme-title" className="mr-2 text-xl font-semibold">{title(scheme)}</h2>
        <span className="tag">{ORIGIN_LABEL[scheme.origin]}</span>
        <span className={`tag ${scheme.checked ? "tag-good" : "tag-lead"}`}>{scheme.checked ? "Checked by you" : "Draft: check before use"}</span>
      </div>
      <p className="hint">Curriculum source: {describeSource(input, scheme.origin)}</p>
      <div className="no-print flex flex-wrap items-center gap-2">
        <button type="button" className="btn" onClick={() => setEditing(!editing)}>{editing ? "Done editing" : "Edit"}</button>
        <button type="button" className={`btn ${scheme.checked ? "" : "btn-main"}`} onClick={() => onChange({ ...scheme, checked: !scheme.checked })}>{scheme.checked ? "Move back to draft" : "Mark as checked"}</button>
        <button type="button" className="btn" onClick={() => { setEditing(false); setTimeout(() => window.print(), 100); }}>Print</button>
        <button type="button" className="btn text-bad" onClick={onDelete}>Delete</button>
        {others.length > 1 && (
          <select aria-label="Open another scheme" className="field w-auto max-w-full" value={scheme.id} onChange={(event) => onOpen(event.target.value)}>
            {others.map((item) => <option key={item.id} value={item.id}>{title(item)}{item.origin === "sample" ? " (sample)" : ""}</option>)}
          </select>
        )}
      </div>
      <ol className="panel divide-y divide-line">
        {scheme.rows.map((row) => {
          const note = findLesson(row.week);
          return (
            <li key={row.week} className="grid gap-x-5 gap-y-3 p-4 sm:p-5 lg:grid-cols-[70px_minmax(0,1fr)_auto]">
              <p className="font-semibold">Week {row.week}</p>
              <dl className={`grid gap-x-5 gap-y-2 ${editing ? "md:grid-cols-2" : "md:grid-cols-4"}`}>
                {COLUMNS.map(([key, label]) => (
                  <div key={key} className="min-w-0">
                    <dt className="hint">{label}</dt>
                    <dd className={key === "topic" ? "font-medium" : ""}>
                      {editing ? <textarea aria-label={`Week ${row.week} ${label.toLowerCase()}`} className="field" rows={2} maxLength={800} value={row[key]} onChange={(event) => editCell(row.week, key, event.target.value)} /> : row[key]}
                    </dd>
                  </div>
                ))}
              </dl>
              <button type="button" className="btn no-print self-start" onClick={() => (note ? onOpenLesson(note) : onPlan(scheme, row))}>{note ? "Open note" : "Plan lesson"}</button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
