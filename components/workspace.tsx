"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { EMPTY_HISTORY, current, goTo, load, push, save, type History, type Source } from "@/lib/history";
import { buildJsx } from "@/lib/jsx";
import { applyAllFixes, applyFix, lint } from "@/lib/lint";
import { DocSchema, EditResultSchema, PRESET_IDS, type PresetId, type UIDoc } from "@/lib/schema";
import { buildSpec, nodeLabel } from "@/lib/spec";
import { PRESETS } from "@/lib/tokens";
import { applyEdit, flatten, pathTo } from "@/lib/tree";
import { MicButton } from "./mic-button";
import { Preview, type DataState } from "./preview";
import { SpecView } from "./spec-view";

type Mode = "create" | "edit";
type Tab = "preview" | "json" | "spec";
type Failure = { message: string; retrySample?: () => void };

const EXAMPLES = [
  "A sign-in screen with email, password and a way to reset a forgotten password",
  "A bakery shop front with search and three products people can add to a basket",
  "A task table for a small team with owners, due dates and a button to add a task",
];
const TABS: { id: Tab; label: string }[] = [
  { id: "preview", label: "Live Preview" }, { id: "json", label: "UI JSON" }, { id: "spec", label: "Product Spec" },
];
const SOURCE_LABEL: Record<Source, string> = { live: "Claude", sample: "Sample", fix: "Fix", preset: "Preset" };
const time = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const fullTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "medium" });

async function post(url: string, body: unknown, signal: AbortSignal): Promise<Record<string, unknown>> {
  let response: Response;
  try {
    response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new Error("The server couldn’t be reached. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data) throw new Error(data?.error ?? "The server sent an unexpected answer. Try again.");
  return data;
}

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Workspace() {
  const [saved] = useState(load);
  const [history, setHistory] = useState<History>(saved?.history ?? EMPTY_HISTORY);
  const [preset, setPreset] = useState<PresetId>(saved?.preset ?? "quiet-minimal");
  const [prompt, setPrompt] = useState(saved?.prompt ?? "");
  const [instruction, setInstruction] = useState("");
  const [mode, setMode] = useState<Mode>("create");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("preview");
  const [device, setDevice] = useState<"desktop" | "mobile">("desktop");
  const [selecting, setSelecting] = useState(true);
  const [dataState, setDataState] = useState<DataState>("default");
  const [status, setStatus] = useState<{ mode: "live" | "sample" | "unknown"; model: string | null } | null>(null);
  const [busy, setBusy] = useState<Mode | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [notice, setNotice] = useState("");
  const [storageOk, setStorageOk] = useState(true);
  const request = useRef<AbortController | null>(null);

  const entry = current(history);
  const doc = entry?.doc;
  const path = useMemo(() => (doc && selectedId ? pathTo(doc.root, selectedId) : []), [doc, selectedId]);
  const selected = path.at(-1);
  const findings = useMemo(() => (doc ? lint(doc) : []), [doc]);
  const json = useMemo(() => (doc ? JSON.stringify(doc, null, 2) : ""), [doc]);
  const spec = useMemo(() => (doc ? buildSpec(doc) : ""), [doc]);
  const elements = useMemo(() => (doc ? flatten(doc.root) : []), [doc]);
  const fixable = findings.filter((finding) => finding.fix).length;
  const canUndo = !busy && history.index > 0;
  const canRedo = !busy && history.index < history.entries.length - 1;

  useEffect(() => {
    fetch("/api/status").then((response) => response.json()).then(setStatus).catch(() => setStatus({ mode: "unknown", model: null }));
    return () => request.current?.abort();
  }, []);
  useEffect(() => { setStorageOk(save({ history, preset, prompt })); }, [history, preset, prompt]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const commit = (next: UIDoc, label: string, source: Source) =>
    setHistory((state) => push(state, { id: crypto.randomUUID(), at: Date.now(), label, source, doc: next }));

  const select = (id: string) => {
    setSelectedId(id);
    setMode("edit");
    setFailure(null);
  };
  const jump = (index: number) => {
    if (busy) return;
    setHistory((state) => goTo(state, index));
    setPreset(history.entries[index]?.doc.preset ?? preset);
  };

  async function run(kind: Mode, task: (signal: AbortSignal) => Promise<void>, retrySample?: () => void) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(kind);
    setFailure(null);
    try {
      await task(controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) setFailure({ message: error instanceof Error ? error.message : "Something went wrong. Try again.", retrySample });
    } finally {
      if (request.current === controller) {
        request.current = null;
        setBusy(null);
      }
    }
  }

  const generate = (sample = false) =>
    run("create", async (signal) => {
      const data = await post("/api/generate", { prompt, preset, sample }, signal);
      const parsed = DocSchema.safeParse(data.doc);
      if (!parsed.success) throw new Error("The generated page didn’t pass validation, so nothing was changed. Try again.");
      const isSample = data.source === "sample";
      commit(parsed.data, isSample ? `Sample template: ${data.template}` : `Generated “${parsed.data.title}”`, isSample ? "sample" : "live");
      setSelectedId(null);
      setDataState("default");
      setTab("preview");
      if (isSample) setNotice(data.matched ? `Showing the “${data.template}” sample, matched by keyword.` : `No sample matches that description, so this is the “${data.template}” sample.`);
    }, !sample && status?.mode === "live" ? () => generate(true) : undefined);

  const edit = (sample = false) => {
    if (!doc || !selected) return;
    const target = selected;
    return run("edit", async (signal) => {
      const data = await post("/api/edit", { instruction, doc, targetId: target.id, sample }, signal);
      const parsed = EditResultSchema.safeParse(data.edit);
      if (!parsed.success) throw new Error("The edit didn’t pass validation, so nothing was changed. Try again.");
      commit(applyEdit(doc, target.id, parsed.data), parsed.data.summary, data.source === "sample" ? "sample" : "live");
      setInstruction("");
      if (parsed.data.removed) setSelectedId(path.at(-2)?.id ?? null);
    }, !sample && status?.mode === "live" ? () => edit(true) : undefined);
  };

  const changePreset = (id: PresetId) => {
    setPreset(id);
    if (doc && doc.preset !== id) commit({ ...doc, preset: id }, `Switched to ${PRESETS[id].name}`, "preset");
  };
  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(`${what} copied`);
    } catch {
      setNotice(`The browser blocked copying. ${what === "React + Tailwind" ? "Allow clipboard access and try again." : "Use Download instead."}`);
    }
  };
  const addTranscript = (text: string) => {
    const append = (value: string) => (value.trim() ? `${value.trim()} ${text}` : text);
    if (mode === "edit") setInstruction((value) => append(value).slice(0, 2000));
    else setPrompt((value) => append(value).slice(0, 4000));
  };
  const clearAll = () => {
    if (!window.confirm("Clear the page, its edit history and your description from this browser? This can’t be undone.")) return;
    request.current?.abort();
    setHistory(EMPTY_HISTORY);
    setPrompt("");
    setInstruction("");
    setSelectedId(null);
    setMode("create");
    setFailure(null);
  };

  const draft = mode === "create" ? prompt : instruction;
  const ready = mode === "create" ? prompt.trim().length >= 3 : Boolean(selected) && instruction.trim().length >= 2;
  const submit = () => { if (ready && !busy) void (mode === "create" ? generate() : edit()); };
  const slug = doc?.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "screen";

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-panel px-4 py-2.5">
        <h1 className="text-[15px] font-semibold">Voice-Driven UI Prototyper</h1>
        <p className="text-[13px] text-dim" role="status">
          {!status ? "Checking for Claude…"
            : status.mode === "live" ? <><span className="text-ok">Live</span>, using {status.model}</>
            : status.mode === "sample" ? <><span className="font-medium text-lead">Sample mode</span>: built-in templates, not AI</>
            : "The server couldn’t be reached"}
        </p>
        <div className="ml-auto flex items-center gap-2">
          <button type="button" className="btn" disabled={!canUndo} onClick={() => jump(history.index - 1)}>Undo</button>
          <button type="button" className="btn" disabled={!canRedo} onClick={() => jump(history.index + 1)}>Redo</button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(320px,30%)_minmax(0,1fr)]">
        <aside aria-label="Describe and edit" className="flex min-h-0 flex-col gap-5 border-line bg-panel p-4 max-lg:border-b lg:overflow-y-auto lg:border-r">
          <section aria-label="Request">
            <div className="seg mb-3 w-full *:flex-1" role="group" aria-label="What to do">
              <button type="button" aria-pressed={mode === "create"} onClick={() => { setMode("create"); setFailure(null); }}>New screen</button>
              <button type="button" aria-pressed={mode === "edit"} disabled={!doc} onClick={() => { setMode("edit"); setFailure(null); }}>Edit element</button>
            </div>

            {mode === "edit" && doc && (
              <div className="mb-3 rounded-md border border-line bg-raised p-3">
                <label htmlFor="element" className="mb-1.5 block text-[13px] font-medium">Selected element</label>
                <select id="element" className="field" value={selected?.id ?? ""} onChange={(event) => setSelectedId(event.target.value || null)}>
                  <option value="">Click one in the preview, or choose here</option>
                  {elements.map(({ node, depth }) => (
                    <option key={node.id} value={node.id}>{`${"\u00a0\u00a0".repeat(depth)}${node.type}: ${nodeLabel(node).slice(0, 40)}`}</option>
                  ))}
                </select>
                {selected && (
                  <>
                    <dl className="mt-2.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[13px]">
                      <dt className="text-dim">ID</dt><dd className="font-mono wrap-anywhere">{selected.id}</dd>
                      <dt className="text-dim">Type</dt><dd className="font-mono">{selected.type}</dd>
                    </dl>
                    {path.length > 1 && (
                      <button type="button" className="mt-2 text-[13px] text-lead underline underline-offset-3" onClick={() => setSelectedId(path.at(-2)!.id)}>
                        Select its parent, {path.at(-2)!.id}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            <MicButton onTranscript={addTranscript} disabled={Boolean(busy)} />

            <label htmlFor="draft" className="mt-4 mb-1.5 block text-[13px] font-medium">
              {mode === "create" ? "Description or transcript" : "Change to make"}
            </label>
            <textarea
              id="draft" className="field resize-y" rows={mode === "create" ? 5 : 3} value={draft}
              maxLength={mode === "create" ? 4000 : 2000}
              placeholder={mode === "create" ? "Say or type what the screen is for and what’s on it." : "Make this button rounded and blue"}
              onChange={(event) => (mode === "create" ? setPrompt : setInstruction)(event.target.value)}
              onKeyDown={(event) => { if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) submit(); }}
            />
            <div className="mt-2.5 flex gap-2">
              <button type="button" className="btn btn-lead min-h-10 flex-1" disabled={!ready || Boolean(busy)} onClick={submit}>
                {busy === "create" ? "Generating…" : busy === "edit" ? "Applying…" : mode === "create" ? (status?.mode === "sample" ? "Show matching sample" : "Generate screen") : "Apply change"}
              </button>
              {busy && <button type="button" className="btn" onClick={() => request.current?.abort()}>Cancel</button>}
            </div>
            {busy && status?.mode === "live" && <p className="mt-2 text-[13px] text-dim" role="status">Claude is working. A full screen can take up to a minute.</p>}
            {failure && (
              <div role="alert" className="mt-3 rounded-md border border-rec bg-[#2a1613] p-3 text-[13px]">
                <p>{failure.message}</p>
                {failure.retrySample && <button type="button" className="mt-1.5 text-lead underline underline-offset-3" onClick={failure.retrySample}>{mode === "create" ? "Use a sample template instead" : "Try a rule-based edit instead"}</button>}
              </div>
            )}
            {status?.mode === "sample" && (
              <details className="mt-3 text-[13px] text-dim">
                <summary className="text-body">How to turn on live generation</summary>
                <p className="mt-1.5">Add <code className="font-mono text-body">ANTHROPIC_API_KEY</code> to the server’s environment, then restart or redeploy. Until then, descriptions are matched to templates by keyword and edits follow simple rules.</p>
              </details>
            )}
          </section>

          <section aria-labelledby="preset-title">
            <h2 id="preset-title" className="mb-2 text-[13px] font-medium">Design preset</h2>
            <div className="grid grid-cols-2 gap-2">
              {PRESET_IDS.map((id) => {
                const { name, colors, blurb } = PRESETS[id];
                return (
                  <button key={id} type="button" title={blurb} aria-pressed={preset === id} disabled={Boolean(busy)} onClick={() => changePreset(id)}
                    className="flex items-center gap-2 rounded-md border border-line bg-raised px-2.5 py-2 text-left text-[13px] hover:border-dim aria-pressed:border-lead">
                    <span aria-hidden="true" className="flex flex-none overflow-hidden rounded-[4px] border border-line">
                      {[colors.background, colors.primary, colors.text].map((color, i) => <span key={i} className="h-5 w-2.5" style={{ background: color }} />)}
                    </span>
                    {name}
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="history-title" className="min-h-0">
            <div className="mb-2 flex items-center justify-between">
              <h2 id="history-title" className="text-[13px] font-medium">Edit history</h2>
              {(doc || prompt) && <button type="button" className="text-[13px] text-dim underline underline-offset-3 hover:text-body" onClick={clearAll}>Clear all</button>}
            </div>
            {!storageOk && <p className="mb-2 text-[13px] text-rec-text">This browser isn’t saving your work. Download the UI JSON before you leave.</p>}
            {!history.entries.length ? <p className="text-[13px] text-dim">Each change is listed here, and you can go back to any of them.</p> : (
              <ol className="flex flex-col">
                {history.entries.map((item, index) => ({ item, index })).reverse().map(({ item, index }) => (
                  <li key={item.id}>
                    <button type="button" disabled={Boolean(busy)} aria-current={index === history.index ? "step" : undefined} onClick={() => jump(index)}
                      className={`w-full border-l-2 px-3 py-1.5 text-left text-[13px] hover:bg-raised ${index === history.index ? "border-lead bg-raised" : "border-line"} ${index > history.index ? "opacity-60" : ""}`}>
                      <span className="block wrap-anywhere">{item.label}</span>
                      <span className="text-xs text-dim tabular-nums" title={fullTime.format(item.at)}>{time.format(item.at)} · {SOURCE_LABEL[item.source]}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </aside>

        <section aria-label="Result" className="flex min-h-[85dvh] min-w-0 flex-col lg:min-h-0">
          <div className="flex flex-wrap items-center gap-2 border-b border-line bg-panel px-3 py-2">
            <div className="seg" role="tablist" aria-label="Result views">
              {TABS.map(({ id, label }, index) => (
                <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls="result-panel" tabIndex={tab === id ? 0 : -1}
                  onClick={() => setTab(id)}
                  onKeyDown={(event) => {
                    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                    if (!step) return;
                    const next = TABS[(index + step + TABS.length) % TABS.length].id;
                    setTab(next);
                    document.getElementById(`tab-${next}`)?.focus();
                  }}>
                  {label}
                </button>
              ))}
            </div>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {tab === "json" && doc && <>
                <button type="button" className="btn" onClick={() => copy(json, "UI JSON")}>Copy JSON</button>
                <button type="button" className="btn" onClick={() => download(`${slug}.ui.json`, json, "application/json")}>Download JSON</button>
              </>}
              {tab === "spec" && doc && <>
                <button type="button" className="btn" onClick={() => copy(spec, "Product spec")}>Copy spec</button>
                <button type="button" className="btn" onClick={() => download(`${slug}-spec.md`, spec, "text/markdown")}>Download spec</button>
              </>}
              <button type="button" className="btn" disabled={!doc} onClick={() => doc && copy(buildJsx(doc), "React + Tailwind")}>Copy React + Tailwind</button>
            </div>
          </div>

          <div id="result-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex min-h-0 flex-1 flex-col">
            {!doc ? (
              <div className="grid flex-1 place-items-center p-6">
                <div className="w-full max-w-lg">
                  <h2 className="text-lg font-semibold">Describe a screen to see it here</h2>
                  <p className="mt-1 text-dim">Hold the microphone button and talk, or type. You can also start from one of these.</p>
                  <ul className="mt-4 flex flex-col gap-2">
                    {EXAMPLES.map((example) => (
                      <li key={example}>
                        <button type="button" className="w-full rounded-md border border-line bg-panel px-3.5 py-2.5 text-left hover:border-dim" onClick={() => { setMode("create"); setPrompt(example); document.getElementById("draft")?.focus(); }}>{example}</button>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : tab === "json" ? <pre className="code flex-1 p-5" tabIndex={0} aria-label="UI JSON">{json}</pre>
              : tab === "spec" ? <div className="flex-1 overflow-auto" tabIndex={0} aria-label="Product spec"><SpecView markdown={spec} /></div>
              : (
                <>
                  <div className="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
                    <div className="seg" role="group" aria-label="Preview behaviour">
                      <button type="button" aria-pressed={selecting} onClick={() => setSelecting(true)}>Select</button>
                      <button type="button" aria-pressed={!selecting} onClick={() => setSelecting(false)}>Try it</button>
                    </div>
                    <div className="seg" role="group" aria-label="Preview size">
                      <button type="button" aria-pressed={device === "desktop"} onClick={() => setDevice("desktop")}>Desktop</button>
                      <button type="button" aria-pressed={device === "mobile"} onClick={() => setDevice("mobile")}>Mobile</button>
                    </div>
                    <label className="ml-auto flex items-center gap-2 text-[13px] text-dim">
                      Data state
                      <select className="field w-auto text-body" value={dataState} onChange={(event) => setDataState(event.target.value as DataState)}>
                        <option value="default">Filled</option><option value="empty">Empty</option><option value="error">Error</option>
                      </select>
                    </label>
                  </div>
                  <div className={`min-h-0 flex-1 overflow-auto bg-ink ${device === "mobile" ? "p-5" : ""}`} aria-busy={Boolean(busy)}>
                    <Preview key={history.entries[0]?.id} doc={doc} selecting={selecting} selectedId={selected?.id ?? null} onSelect={select} device={device} dataState={dataState} />
                  </div>
                  <details className="max-h-[45%] flex-none overflow-auto border-t border-line bg-panel" open={findings.length > 0 || undefined}>
                    <summary className="px-4 py-2.5 text-[13px] font-medium">
                      {findings.length ? `Design checks: ${findings.length} to review` : "Design checks: no issues found"}
                    </summary>
                    {findings.length > 0 && (
                      <div className="px-4 pb-3">
                        {fixable > 1 && <button type="button" className="btn mb-1" disabled={Boolean(busy)} onClick={() => commit(applyAllFixes(doc), "Applied all suggested fixes", "fix")}>Apply {fixable} suggested fixes</button>}
                        <ul>
                          {findings.map((finding) => (
                            <li key={finding.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2 text-[13px] last:border-0">
                              <span className={finding.severity === "error" ? "text-rec-text" : "text-lead"}>{finding.severity === "error" ? "Problem" : "Suggestion"}</span>
                              <button type="button" className="font-mono text-xs underline underline-offset-3" onClick={() => select(finding.nodeId)}>{finding.nodeId}</button>
                              <span className="min-w-40 flex-1">{finding.message}</span>
                              {finding.fix && <button type="button" className="btn" disabled={Boolean(busy)} onClick={() => commit(applyFix(doc, finding), `${finding.fix!.label} (${finding.nodeId})`, "fix")}>{finding.fix.label}</button>}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </details>
                </>
              )}
          </div>
        </section>
      </div>
      <p role="status" className={`fixed top-2 left-1/2 z-10 w-max max-w-[90vw] -translate-x-1/2 lg:right-44 lg:left-auto lg:translate-x-0 rounded-md border border-dim bg-raised px-4 py-1.5 text-[13px] shadow-lg ${notice ? "" : "sr-only"}`}>{notice}</p>
    </div>
  );
}
