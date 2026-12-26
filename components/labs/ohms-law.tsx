"use client";
import { useEffect, useState, type ReactNode } from "react";
import { QUESTIONS, matches, slope, solve, type Arrangement, type Circuit, type Question, type Reading } from "@/lib/labs/circuit";

const START: Circuit = { voltage: 6, r1: 10, r2: 10, arrangement: "single", closed: true };
const ARRANGEMENTS: [Arrangement, string][] = [["single", "One resistor"], ["series", "Series"], ["parallel", "Parallel"]];
const MAX_READINGS = 12;
const fix = (value: number, digits = 2) => value.toFixed(digits);

export function OhmsLawLab() {
  const [circuit, setCircuit] = useState(START);
  const [readings, setReadings] = useState<Reading[]>([]);
  const now = solve(circuit);
  const set = (patch: Partial<Circuit>) => setCircuit((state) => ({ ...state, ...patch }));
  const two = circuit.arrangement !== "single";
  const measured = slope(readings);

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
      <div className="space-y-5">
        <section aria-label="Circuit" className="panel overflow-hidden">
          <Diagram circuit={circuit} onSwitch={() => set({ closed: !circuit.closed })} />
          <dl aria-live="polite" className="grid grid-cols-2 border-t border-line sm:grid-cols-4 [&>div]:p-4">
            <Reader label="Voltage" value={`${fix(circuit.voltage, 1)} V`} />
            <Reader label="Total resistance" value={`${fix(now.resistance, 1)} Ω`} />
            <Reader label="Total current" value={`${fix(now.current)} A`} strong />
            <Reader label="Power" value={`${fix(now.power)} W`} />
          </dl>
          {two && (
            <p className="border-t border-line px-4 py-3 tabular-nums">
              {circuit.arrangement === "series"
                ? <>Same current through both. Voltage is shared: {fix(now.v1)} V across R₁ and {fix(now.v2)} V across R₂.</>
                : <>Same voltage across both. Current is shared: {fix(now.i1)} A in R₁ and {fix(now.i2)} A in R₂.</>}
            </p>
          )}
        </section>
        <section aria-labelledby="graph-title" className="panel p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="graph-title" className="text-lg font-semibold">Your readings</h2>
            <div className="flex gap-2">
              <button type="button" className="btn btn-main" disabled={!circuit.closed || readings.length >= MAX_READINGS}
                onClick={() => setReadings([...readings, { voltage: circuit.voltage, current: now.current, resistance: now.resistance, arrangement: circuit.arrangement }])}>Record reading</button>
              <button type="button" className="btn" disabled={!readings.length} onClick={() => setReadings([])}>Clear</button>
            </div>
          </div>
          {!readings.length ? <p className="mt-3 text-dim">{circuit.closed ? "Record a reading, change the voltage, then record another to build a graph." : "Close the switch to take a reading."}</p> : (
            <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
              <Graph readings={readings} gradient={measured} />
              <div>
                <table className="w-full text-left tabular-nums">
                  <thead><tr className="hint border-b border-line"><th scope="col" className="py-1 font-medium">V (V)</th><th scope="col" className="font-medium">I (A)</th><th scope="col" className="font-medium">R (Ω)</th></tr></thead>
                  <tbody>{readings.map((item, i) => <tr key={i} className="border-b border-line"><td className="py-1">{fix(item.voltage, 1)}</td><td>{fix(item.current)}</td><td>{fix(item.resistance, 1)}</td></tr>)}</tbody>
                </table>
                <p className="mt-3" role="status">
                  {measured !== null ? <>Slope = <strong>{fix(measured, 1)} Ω</strong>, the resistance of your circuit.</>
                    : readings.length < 2 ? "Take a second reading at another voltage to find the slope."
                    : "These readings come from circuits with different resistances, so one line doesn’t fit them all."}
                </p>
                {readings.length >= MAX_READINGS && <p className="hint mt-1">The table is full. Clear it to record more.</p>}
              </div>
            </div>
          )}
        </section>
      </div>

      <div className="space-y-5">
        <section aria-labelledby="controls" className="panel space-y-4 p-4 sm:p-5">
          <div className="flex items-center justify-between"><h2 id="controls" className="text-lg font-semibold">Set up the circuit</h2><button type="button" className="link min-h-8" onClick={() => setCircuit(START)}>Reset</button></div>
          <div className="seg" role="group" aria-label="Resistor arrangement">
            {ARRANGEMENTS.map(([id, label]) => <button key={id} type="button" className="px-1!" aria-pressed={circuit.arrangement === id} onClick={() => set({ arrangement: id })}>{label}</button>)}
          </div>
          <Slider id="voltage" label="Battery voltage" unit="V" min={1.5} max={12} step={0.5} value={circuit.voltage} onChange={(voltage) => set({ voltage })} />
          <Slider id="r1" label={two ? "Resistor R₁" : "Resistor"} unit="Ω" min={5} max={100} step={5} value={circuit.r1} onChange={(r1) => set({ r1 })} />
          {two && <Slider id="r2" label="Resistor R₂" unit="Ω" min={5} max={100} step={5} value={circuit.r2} onChange={(r2) => set({ r2 })} />}
          <button type="button" className="btn w-full" aria-pressed={circuit.closed} onClick={() => set({ closed: !circuit.closed })}>{circuit.closed ? "Open the switch" : "Close the switch"}</button>
        </section>
        <Quiz onSetup={(patch) => { setCircuit({ ...START, ...patch }); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
        <section aria-labelledby="idea" className="panel p-4 sm:p-5">
          <h2 id="idea" className="text-lg font-semibold">The idea</h2>
          <p className="mt-2">Voltage pushes charge around the circuit. Resistance makes it harder for charge to flow. <strong>Ohm’s law</strong> links them: V = I × R, as long as the temperature stays the same.</p>
          <h3 className="mt-4 font-semibold">What this model leaves out</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>Real batteries have internal resistance, so their voltage drops under load.</li>
            <li>Real resistors warm up, which changes their resistance.</li>
            <li>Real meters and wires affect the circuit, and readings vary.</li>
            <li>The moving dots show direction and relative speed, not real charges.</li>
          </ul>
          <p className="note mt-4">Use only low-voltage batteries for real circuits. Never use mains electricity.</p>
        </section>
      </div>
    </div>
  );
}

const Reader = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <div className={strong ? "bg-lead-soft" : ""}><dt className="hint">{label}</dt><dd className="text-xl font-semibold tabular-nums">{value}</dd></div>
);

function Slider({ id, label, unit, value, onChange, ...range }: { id: string; label: string; unit: string; min: number; max: number; step: number; value: number; onChange: (value: number) => void }) {
  return (
    <div>
      <div className="flex justify-between"><label htmlFor={id} className="font-medium">{label}</label><output htmlFor={id} className="tabular-nums">{value} {unit}</output></div>
      <input id={id} type="range" {...range} value={value} aria-valuetext={`${value} ${unit}`} onChange={(event) => onChange(Number(event.target.value))} />
    </div>
  );
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

function Charges({ path, current }: { path: string; current: number }) {
  const seconds = Math.min(20, Math.max(1.6, 3.6 / current));
  return Array.from({ length: 8 }, (_, i) => (
    <circle key={`${seconds}-${i}`} r="4" fill="#d9860a"><animateMotion dur={`${seconds}s`} begin={`${(-i * seconds) / 8}s`} repeatCount="indefinite" path={path} /></circle>
  ));
}

function Diagram({ circuit, onSwitch }: { circuit: Circuit; onSwitch: () => void }) {
  const { arrangement, closed, r1, r2, voltage } = circuit;
  const now = solve(circuit);
  const reduced = useReducedMotion();
  const loop = (x: number) => `M60 200V50H${x}V250H60Z`;
  const resistor = (x: number, y: number, name: string, value: number): ReactNode => (
    <g key={name}>
      <rect x={x - 13} y={y - 27} width="26" height="54" fill="#fff" stroke="#14171a" strokeWidth="2.5" />
      <text x={x - 22} y={y - 2} textAnchor="end" fontSize="15" fontWeight="600">{name}</text>
      <text x={x - 22} y={y + 16} textAnchor="end" fontSize="15">{value} Ω</text>
    </g>
  );
  const description = `Circuit diagram: ${voltage} volt battery, ammeter, ${closed ? "closed" : "open"} switch and ${arrangement === "single" ? `one ${r1} ohm resistor` : `${r1} and ${r2} ohm resistors in ${arrangement}`}. The ammeter reads ${fix(now.current)} amps.`;
  return (
    <svg viewBox="0 0 440 290" className="block w-full" role="group" aria-label={description} fill="#14171a">
      <g fill="none" stroke="#14171a" strokeWidth="2.5">
        <path d="M60 135V50H225M275 50H390V250H60V163" />
        {arrangement === "parallel" && <path d="M300 50V250" />}
      </g>
      {arrangement === "parallel" && <g><circle cx="300" cy="50" r="4.5" /><circle cx="300" cy="250" r="4.5" /></g>}
      {closed && !reduced && (arrangement === "parallel"
        ? <><Charges path={loop(300)} current={now.i1} /><Charges path={loop(390)} current={now.i2} /></>
        : <Charges path={loop(390)} current={now.current} />)}
      <rect x="40" y="135" width="40" height="28" fill="#fff" />
      <path d="M38 137H82M48 161H72" stroke="#14171a" strokeWidth="3.5" />
      <text x="90" y="141" fontSize="17">+</text>
      <text x="90" y="163" fontSize="15" fontWeight="600">{voltage} V</text>
      <circle cx="145" cy="50" r="21" fill="#fff" stroke="#14171a" strokeWidth="2.5" />
      <text x="145" y="56" textAnchor="middle" fontSize="17" fontWeight="600">A</text>
      <text x="145" y="92" textAnchor="middle" fontSize="15">{fix(now.current)} A</text>
      <g role="button" tabIndex={0} aria-label={closed ? "Open the switch" : "Close the switch"} className="cursor-pointer" onClick={onSwitch}
        onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onSwitch(); } }}>
        <rect x="215" y="14" width="70" height="56" fill="#fff" fillOpacity="0" />
        <path d={closed ? "M225 50H275" : "M225 50L268 24"} stroke="#14171a" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="225" cy="50" r="4.5" /><circle cx="275" cy="50" r="4.5" />
      </g>
      {arrangement === "single" && resistor(390, 150, "R", r1)}
      {arrangement === "series" && [resistor(390, 105, "R₁", r1), resistor(390, 195, "R₂", r2)]}
      {arrangement === "parallel" && [resistor(300, 150, "R₁", r1), resistor(390, 150, "R₂", r2)]}
    </svg>
  );
}

function Graph({ readings, gradient }: { readings: Reading[]; gradient: number | null }) {
  const [left, bottom, width, height] = [44, 200, 256, 176];
  const nice = (value: number) => { const p = 10 ** Math.floor(Math.log10(value)); return ([1, 2, 5, 10].find((n) => n * p >= value) ?? 10) * p; };
  const maxI = nice(Math.max(...readings.map((item) => item.current)) * 1.05);
  const maxV = 12;
  const x = (current: number) => left + (current / maxI) * width;
  const y = (voltage: number) => bottom - (voltage / maxV) * height;
  const end = gradient ? Math.min(maxI, maxV / gradient) : 0;
  return (
    <svg viewBox="0 0 320 245" className="w-full" role="img" aria-label={`Graph of voltage against current with ${readings.length} ${readings.length === 1 ? "reading" : "readings"}${gradient ? ` and a slope of ${fix(gradient, 1)} ohms` : ""}`} fontSize="12" fill="#56616a">
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <path d={`M${left} ${y((maxV * i) / 4)}h${width}M${x((maxI * i) / 4)} ${bottom}v${-height}`} stroke="#dfe4e7" />
          <text x={left - 7} y={y((maxV * i) / 4) + 4} textAnchor="end">{(maxV * i) / 4}</text>
          <text x={x((maxI * i) / 4)} y={bottom + 16} textAnchor="middle">{Number(((maxI * i) / 4).toFixed(3))}</text>
        </g>
      ))}
      <path d={`M${left} ${bottom - height}V${bottom}H${left + width}`} fill="none" stroke="#56616a" strokeWidth="1.5" />
      {gradient !== null && <path d={`M${x(0)} ${y(0)}L${x(end)} ${y(end * gradient)}`} stroke="#14171a" strokeWidth="2" />}
      {readings.map((item, i) => <circle key={i} cx={x(item.current)} cy={y(item.voltage)} r="5" fill="#d9860a" stroke="#fff" strokeWidth="1.5" />)}
      <text x={left + width / 2} y={bottom + 36} textAnchor="middle" fontSize="13">Current (A)</text>
      <text transform={`translate(13 ${bottom - height / 2}) rotate(-90)`} textAnchor="middle" fontSize="13">Voltage (V)</text>
    </svg>
  );
}

function Quiz({ onSetup }: { onSetup: (patch: Partial<Circuit>) => void }) {
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<Record<string, boolean>>({});
  const question: Question = QUESTIONS[index];
  const value = answers[question.id] ?? "";
  const outcome = result[question.id];
  const solved = QUESTIONS.filter((item) => result[item.id]).length;
  const answer = (next: string) => {
    setAnswers({ ...answers, [question.id]: next });
    const { [question.id]: _old, ...rest } = result;
    setResult(rest);
  };
  return (
    <section aria-labelledby="quiz" className="panel p-4 sm:p-5">
      <div className="flex items-baseline justify-between"><h2 id="quiz" className="text-lg font-semibold">Guided questions</h2><span className="hint">{solved} of {QUESTIONS.length} correct</span></div>
      <form className="mt-3 space-y-3" onSubmit={(event) => {
        event.preventDefault();
        setResult({ ...result, [question.id]: question.kind === "number" ? matches(value, question.answer) : value === question.answer });
      }}>
        {question.kind === "number" ? (
          <>
            <label htmlFor={question.id} className="block font-medium">{index + 1}. {question.prompt}</label>
            <div className="flex items-center gap-2"><input id={question.id} className="field w-32" inputMode="decimal" autoComplete="off" value={value} onChange={(event) => answer(event.target.value)} /> {question.unit}</div>
          </>
        ) : (
          <fieldset>
            <legend className="font-medium">{index + 1}. {question.prompt}</legend>
            <div className="mt-2">{question.options.map((option) => <label key={option} className="flex min-h-11 items-center gap-3"><input type="radio" name={question.id} value={option} checked={value === option} onChange={() => answer(option)} /> {option}</label>)}</div>
          </fieldset>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-main" disabled={!value.trim()}>Check answer</button>
          <button type="button" className="btn" onClick={() => onSetup(question.setup)}>Set up this circuit</button>
        </div>
        <div aria-live="polite">{outcome === true && <p className="note note-good">Correct. {question.explain}</p>}{outcome === false && <p className="note">Not yet. {question.hint}</p>}</div>
      </form>
      <div className="mt-4 flex justify-between border-t border-line pt-3">
        <button type="button" className="link min-h-9 disabled:no-underline" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
        <button type="button" className="link min-h-9 disabled:no-underline" disabled={index === QUESTIONS.length - 1} onClick={() => setIndex(index + 1)}>Next question</button>
      </div>
    </section>
  );
}
