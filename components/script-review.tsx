"use client";
import { useEffect, useRef, useState } from "react";
import { preparePhoto, toBase64 } from "@/lib/photo";
import { useRequest } from "@/lib/request";
import { SAMPLE_REVIEW, ScoreResult, Transcript, totalMarks, type Criterion } from "@/lib/review";
import { AiNotice, Failure, Working, copyText, type Ai } from "./ui";

/** Everything here lives in memory only. Do not persist it: it is student work. */
type Row = { id: string; description: string; max: string };
type Marks = Record<string, string>;
const CONFIDENCE = { high: ["Clear match", "tag-good"], medium: ["Fairly clear", ""], low: ["Check closely", "tag-bad"] } as const;
const LEGIBILITY = {
  good: "The handwriting was readable. Compare the text with the photo before marking.",
  partly: "Parts of the handwriting were hard to read. Compare the text with the photo and fix the marked words.",
  poor: "Most of the handwriting was hard to read. Check every line, or take a clearer photo.",
  not_an_answer: "No written answer was found in this photo. Try another photo, or type the answer.",
};
let counter = 1;
const newRow = (): Row => ({ id: `c${(counter = (counter % 999) + 1)}`, description: "", max: "" });

export function ScriptReview({ ai }: { ai: Ai }) {
  const [question, setQuestion] = useState("");
  const [rows, setRows] = useState<Row[]>(() => [newRow(), newRow()]);
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [covered, setCovered] = useState(false);
  const [transcript, setTranscript] = useState<Transcript | null>(null);
  const [answer, setAnswer] = useState("");
  const [score, setScore] = useState<ScoreResult | null>(null);
  const [scoredAnswer, setScoredAnswer] = useState("");
  const [marking, setMarking] = useState(false);
  const [marks, setMarks] = useState<Marks>({});
  const [comment, setComment] = useState("");
  const [approvedAt, setApprovedAt] = useState<Date | null>(null);
  const [sample, setSample] = useState(false);
  const [photoError, setPhotoError] = useState("");
  const [setupError, setSetupError] = useState("");
  const [notice, setNotice] = useState("");
  const read = useRequest();
  const grade = useRequest();
  const marksSection = useRef<HTMLElement>(null);

  const rubric: Criterion[] = rows.map((row) => ({ id: row.id, description: row.description.trim(), max: Number(row.max) }));
  const possible = rubric.reduce((sum, item) => sum + (item.max || 0), 0);
  const total = totalMarks(rubric, marks);
  const dirty = Boolean(photo || answer || Object.values(marks).some(Boolean));
  const stale = Boolean(score) && answer !== scoredAnswer;
  const low = score?.criteria.filter((item) => item.confidence === "low").length ?? 0;

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);
  useEffect(() => {
    if (!dirty || sample) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, sample]);

  const resetMarks = () => { setScore(null); setMarking(false); setMarks({}); setComment(""); setApprovedAt(null); setNotice(""); };
  const clear = () => {
    if (dirty && !sample && !window.confirm("Clear this answer, its photo and the marks? They aren’t saved anywhere.")) return;
    read.cancel(); grade.cancel(); read.setError(""); grade.setError("");
    setPhoto(null); setCovered(false); setTranscript(null); setAnswer(""); setPhotoError(""); setSetupError(""); resetMarks();
    if (sample) { setQuestion(""); setRows([newRow(), newRow()]); }
    setSample(false);
    window.scrollTo({ top: 0 });
  };
  const choosePhoto = async (file: Blob | undefined) => {
    if (!file) return;
    setPhotoError("");
    read.setError("");
    try {
      const blob = await preparePhoto(file);
      setPhoto({ blob, url: URL.createObjectURL(blob) });
      setTranscript(null); setAnswer(""); setCovered(false); resetMarks();
    } catch (error) {
      setPhotoError((error as Error).message);
    }
  };
  const loadSample = async (finished: boolean) => {
    if (dirty && !sample && !window.confirm("Replace this answer with the sample? Your current one isn’t saved.")) return;
    setPhotoError(""); setSetupError(""); read.setError(""); grade.setError("");
    try {
      const response = await fetch("/sample-script.jpg");
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      setPhoto({ blob, url: URL.createObjectURL(blob) });
    } catch {
      return setPhotoError("The sample photo couldn’t be loaded. Check your connection and try again.");
    }
    setSample(true); setCovered(true); setQuestion(SAMPLE_REVIEW.question);
    setRows(SAMPLE_REVIEW.rubric.map((item) => ({ ...item, max: String(item.max) })));
    resetMarks();
    setTranscript(finished ? SAMPLE_REVIEW.transcript : null);
    setAnswer(finished ? SAMPLE_REVIEW.transcript.text : "");
    if (finished) showScore(SAMPLE_REVIEW.score, SAMPLE_REVIEW.transcript.text);
  };
  const showScore = (result: ScoreResult, text: string) => {
    setScore(result); setScoredAnswer(text); setMarking(true); setApprovedAt(null);
    setMarks(Object.fromEntries(result.criteria.map((item) => [item.id, String(item.marks)])));
    setComment(result.overall);
  };

  const readPhoto = async () => {
    if (!photo) return;
    await read.send<unknown>("/api/review/read", { image: await toBase64(photo.blob) }, (data) => {
      const parsed = Transcript.safeParse(data);
      if (!parsed.success) return read.setError("The transcript didn’t pass our checks. Try again.");
      setTranscript(parsed.data);
      setAnswer(parsed.data.text);
      resetMarks();
    });
  };
  const checkSetup = () => {
    const problem = question.trim().length < 3 ? "Enter the question first."
      : !rows.length ? "Add at least one part to the rubric."
      : rubric.some((item) => item.description.length < 2) ? "Describe every part of the rubric, or remove the empty ones."
      : rubric.some((item) => !(item.max >= 0.5 && item.max <= 100 && Number.isInteger(item.max * 2))) ? "Give every part of the rubric a maximum mark, in whole or half marks."
      : !answer.trim() ? "Add the student’s answer first." : "";
    setSetupError(problem);
    return !problem;
  };
  const toMarks = () => requestAnimationFrame(() => marksSection.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  const suggest = () => {
    if (!checkSetup()) return;
    const text = answer;
    void grade.send<unknown>("/api/review/score", { question, rubric, answer: text }, (data) => {
      const parsed = ScoreResult.safeParse(data);
      if (!parsed.success) return grade.setError("The suggested marks didn’t pass our checks. Try again, or mark it yourself.");
      showScore(parsed.data, text);
      toMarks();
    });
  };
  const markMyself = () => {
    if (!checkSetup()) return;
    resetMarks();
    setMarking(true);
    toMarks();
  };
  const changeRow = (id: string, patch: Partial<Row>) => {
    setRows(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
    resetMarks();
  };
  const summary = () => [
    ...(sample ? ["SAMPLE DATA: not a real student"] : []),
    `Question: ${question}`, "",
    ...rubric.map((item) => `${item.description}: ${marks[item.id]} / ${item.max}`),
    "", `Final score, approved by teacher: ${total} / ${possible}`, ...(comment ? [`Comment: ${comment}`] : []),
  ].join("\n");

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Script Review {sample && <span className="tag ml-1 align-middle">Sample data</span>}</h1>
        <div className="no-print flex flex-wrap gap-2">
          {!dirty && <button type="button" className="btn" onClick={() => loadSample(!ai.live)}>{ai.live ? "Try a sample answer" : "Open the sample review"}</button>}
          {dirty && <button type="button" className="btn" onClick={clear}>Clear and start again</button>}
        </div>
      </div>
      <AiNotice ai={ai}>You can type an answer and mark it yourself, or open the finished sample.</AiNotice>
      {sample && score === SAMPLE_REVIEW.score && <p className="note">This transcript and these marks were written for the demo. They didn’t come from live AI.</p>}

      <section aria-labelledby="setup" className="panel no-print p-5 sm:p-6">
        <h2 id="setup" className="text-lg font-semibold">Question and rubric</h2>
        <label className="label mt-4" htmlFor="question">Question</label>
        <textarea id="question" className="field" rows={2} maxLength={3000} value={question} onChange={(event) => { setQuestion(event.target.value); resetMarks(); }} />
        <fieldset className="mt-4">
          <legend className="label">What earns marks</legend>
          <div className="space-y-3">
            {rows.map((row, i) => (
              <div key={row.id} className="flex flex-wrap items-start gap-2">
                <textarea aria-label={`Rubric part ${i + 1}`} className="field min-w-0 flex-1 basis-60" rows={1} maxLength={500} placeholder={i ? "" : "Names the raw materials"} value={row.description} onChange={(event) => changeRow(row.id, { description: event.target.value })} />
                <input aria-label={`Maximum marks for part ${i + 1}`} type="number" inputMode="decimal" min={0.5} max={100} step={0.5} placeholder="Marks" className="field w-24" value={row.max} onChange={(event) => changeRow(row.id, { max: event.target.value })} />
                <button type="button" className="btn px-3 text-bad" aria-label={`Remove rubric part ${i + 1}`} onClick={() => { setRows(rows.filter((other) => other.id !== row.id)); resetMarks(); }}>Remove</button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <button type="button" className="btn" disabled={rows.length >= 12} onClick={() => { let row = newRow(); while (rows.some((other) => other.id === row.id)) row = newRow(); setRows([...rows, row]); resetMarks(); }}>Add a part</button>
            <span className="tabular-nums">Total: {possible} {possible === 1 ? "mark" : "marks"}</span>
          </div>
        </fieldset>
      </section>

      <section aria-labelledby="answer-title" className="panel no-print p-5 sm:p-6">
        <h2 id="answer-title" className="text-lg font-semibold">Student’s answer</h2>
        <p className="mt-1 max-w-prose text-dim">E3S doesn’t save the photo, the text or the marks. The photo and text go to Google Gemini only when you ask for a transcript or suggested marks.</p>
        {ai.live && <p className="note mt-3 max-w-prose">On Gemini’s free plan, Google may use what you send to improve its products, and people may read it. Use made-up answers unless your school has a paid Gemini plan and allows this.</p>}
        <div className="mt-4 grid items-start gap-6 md:grid-cols-2">
          <div className="space-y-3">
            {photo && (
              // eslint-disable-next-line @next/next/no-img-element
              <a href={photo.url} target="_blank" rel="noreferrer" className="block"><img src={photo.url} alt="The handwritten answer. Opens full size." className="max-h-[520px] w-full rounded-lg border border-line bg-soft object-contain" /></a>
            )}
            <div>
              <label className="label" htmlFor="photo">{photo ? "Use a different photo" : "Photo of the answer"}</label>
              <input id="photo" type="file" accept="image/*" className="field file:mr-3 file:rounded file:border-0 file:bg-soft file:px-3 file:py-1" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; setSample(false); void choosePhoto(file); }} />
              {!photo && <p className="hint mt-1.5">Use good light and lay the page flat. Cover or crop out the student’s name.</p>}
            </div>
            <Failure>{photoError}</Failure>
            {photo && !sample && <label className="flex items-start gap-3"><input type="checkbox" className="mt-1" checked={covered} onChange={(event) => setCovered(event.target.checked)} /> No name, admission number or face is visible in this photo</label>}
            {photo && ai.live && (read.busy
              ? <Working label="Reading the handwriting." seconds={read.seconds} onCancel={read.cancel} />
              : <button type="button" className={`btn w-full ${answer ? "" : "btn-main"}`} disabled={!covered} onClick={readPhoto}>{transcript ? "Read the photo again" : "Read the handwriting"}</button>)}
            <Failure>{read.error}</Failure>
          </div>
          <div className="space-y-3">
            {transcript && <p className={`note ${transcript.legibility === "good" ? "note-good" : ""}`}>{LEGIBILITY[transcript.legibility]}</p>}
            <div>
              <label className="label" htmlFor="answer">{transcript ? "Transcript: correct any mistakes" : "Or type the answer"}</label>
              <textarea id="answer" className="field min-h-52" rows={8} maxLength={8000} value={answer} onChange={(event) => { setAnswer(event.target.value); setApprovedAt(null); }} />
              {transcript && <p className="hint mt-1">Keep the student’s own spelling and mistakes. Words marked [?] are uncertain.</p>}
            </div>
            {transcript && transcript.unclear.length > 0 && (
              <div>
                <h3 className="font-medium">Unclear handwriting</h3>
                <ul className="mt-1 list-disc space-y-1 pl-5">{transcript.unclear.map((item, i) => <li key={i}><q>{item.text}</q>: {item.reason}</li>)}</ul>
              </div>
            )}
          </div>
        </div>
        <div className="mt-6 space-y-3 border-t border-line pt-5">
          <Failure>{setupError || grade.error}</Failure>
          {grade.busy ? <Working label="Comparing the answer with your rubric." seconds={grade.seconds} onCancel={grade.cancel} /> : (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={`btn ${answer && !score ? "btn-main" : ""}`} disabled={!ai.live || !answer.trim()} onClick={suggest}>{score ? "Suggest marks again" : "Suggest marks"}</button>
              <button type="button" className="btn" disabled={!answer.trim()} onClick={markMyself}>Mark it myself</button>
            </div>
          )}
        </div>
      </section>

      {marking && (
        <section ref={marksSection} aria-labelledby="marks-title" className="panel scroll-mt-4 p-5 sm:p-6">
          <h2 id="marks-title" className="text-lg font-semibold">{approvedAt ? "Approved marks" : score ? "Suggested marks" : "Your marks"}</h2>
          {score && !approvedAt && <p className="mt-1 max-w-prose text-dim">These are suggestions, and they can be wrong. Check each one against the answer, change what you disagree with, then approve the score.</p>}
          {low > 0 && !approvedAt && <p className="note note-bad mt-3">{low === 1 ? "1 part needs" : `${low} parts need`} a closer look before you approve.</p>}
          {stale && <p className="note mt-3">You changed the answer after these marks were suggested. Ask for new suggestions or adjust the marks yourself.</p>}
          <ul className="mt-4 divide-y divide-line border-y border-line">
            {rubric.map((item) => {
              const suggestion = score?.criteria.find((other) => other.id === item.id);
              const value = marks[item.id] ?? "";
              const invalid = value !== "" && !(Number(value) >= 0 && Number(value) <= item.max);
              return (
                <li key={item.id} className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6">
                  <div className="min-w-0">
                    <h3 className="font-medium">{item.description}</h3>
                    {suggestion && (
                      <div className="mt-1.5 space-y-1.5">
                        <p><span className={`tag ${CONFIDENCE[suggestion.confidence][1]}`}>{CONFIDENCE[suggestion.confidence][0]}</span> <span className="ml-1">Suggested {suggestion.marks} of {item.max}. {suggestion.reason}</span></p>
                        {suggestion.evidence.length ? (
                          <ul className="space-y-1" aria-label="Evidence from the answer">
                            {suggestion.evidence.map((entry, i) => (
                              <li key={i}><mark className={`rounded px-1 ${entry.found ? "bg-lead-soft" : "bg-bad-soft"}`}>“{entry.quote}”</mark>{!entry.found && <span className="text-bad"> These exact words aren’t in the answer.</span>}</li>
                            ))}
                          </ul>
                        ) : <p className="text-dim">Nothing in the answer was linked to this part.</p>}
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="hint mb-1 block" htmlFor={`marks-${item.id}`}>Marks out of {item.max}</label>
                    <input id={`marks-${item.id}`} type="number" inputMode="decimal" min={0} max={item.max} step={0.5} className="field w-28 tabular-nums" aria-invalid={invalid} value={value}
                      onChange={(event) => { setMarks({ ...marks, [item.id]: event.target.value }); setApprovedAt(null); }} />
                    {invalid && <p className="mt-1 text-sm text-bad">Enter 0 to {item.max}</p>}
                  </div>
                </li>
              );
            })}
          </ul>
          <label className="label mt-4" htmlFor="comment">Comment (optional)</label>
          <textarea id="comment" className="field" rows={2} maxLength={1500} value={comment} onChange={(event) => { setComment(event.target.value); setApprovedAt(null); }} />
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
            <p className="text-xl font-semibold tabular-nums">{total === null ? "–" : total} / {possible}</p>
            {approvedAt ? (
              <>
                <p role="status" className="tag tag-good px-3 py-1.5 text-[15px]">Approved by you at {approvedAt.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit" })}</p>
                <div className="no-print flex flex-wrap gap-2">
                  <button type="button" className="btn" onClick={async () => setNotice(await copyText(summary()))}>Copy result</button>
                  <button type="button" className="btn" onClick={() => window.print()}>Print</button>
                  <button type="button" className="btn" onClick={() => setApprovedAt(null)}>Change marks</button>
                </div>
              </>
            ) : <button type="button" className="btn btn-main no-print" disabled={total === null} onClick={() => { setApprovedAt(new Date()); setNotice(""); }}>Approve this score</button>}
            <span role="status" className="hint">{notice}</span>
          </div>
          {total === null && <p className="hint mt-2">Enter marks for every part to get a total.</p>}
          {approvedAt && <p className="hint no-print mt-3">This score isn’t saved. Copy or print it before you leave.</p>}
        </section>
      )}
    </div>
  );
}
