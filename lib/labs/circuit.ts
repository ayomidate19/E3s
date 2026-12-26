/** An ideal DC circuit: Ohm's law only. Meters, wires, cells and temperature are perfect. */
export type Arrangement = "single" | "series" | "parallel";
export type Circuit = { voltage: number; r1: number; r2: number; arrangement: Arrangement; closed: boolean };
export type Reading = { voltage: number; current: number; resistance: number; arrangement: Arrangement };

export function solve({ voltage, r1, r2, arrangement, closed }: Circuit) {
  const resistance = arrangement === "single" ? r1 : arrangement === "series" ? r1 + r2 : (r1 * r2) / (r1 + r2);
  const current = closed ? voltage / resistance : 0;
  const i1 = arrangement === "parallel" ? (closed ? voltage / r1 : 0) : current;
  const i2 = arrangement === "single" ? 0 : arrangement === "parallel" ? (closed ? voltage / r2 : 0) : current;
  return { resistance, current, i1, i2, v1: i1 * r1, v2: i2 * r2, power: closed ? voltage * current : 0 };
}

/** Slope of the best line through the origin (V against I). Null when the readings mix circuits. */
export function slope(readings: Reading[]): number | null {
  if (readings.length < 2 || readings.some((item) => Math.abs(item.resistance - readings[0].resistance) > 1e-9)) return null;
  const squares = readings.reduce((sum, item) => sum + item.current ** 2, 0);
  return squares ? readings.reduce((sum, item) => sum + item.voltage * item.current, 0) / squares : null;
}

/** Accept answers like "0.6", "0.6 A" and "0,6". */
export function matches(input: string, expected: number): boolean {
  const value = input.trim().replace(",", ".").match(/^-?\d*\.?\d+(?=\s*[a-zA-ZΩ]*$)/)?.[0];
  return value !== undefined && Math.abs(Number(value) - expected) <= Math.max(0.005, Math.abs(expected) * 0.02);
}

type Base = { id: string; prompt: string; setup: Partial<Circuit>; hint: string; explain: string };
export type Question = Base & ({ kind: "number"; unit: string; answer: number } | { kind: "choice"; options: string[]; answer: string });

export const QUESTIONS: Question[] = [
  { id: "ohm", kind: "number", unit: "A", answer: 0.6, prompt: "A 10 Ω resistor is connected to a 6 V battery. What is the current?", setup: { arrangement: "single", r1: 10, voltage: 6, closed: true }, hint: "Current is voltage divided by resistance.", explain: "I = V ÷ R = 6 ÷ 10 = 0.6 A." },
  { id: "double", kind: "choice", options: ["It halves", "It stays the same", "It doubles"], answer: "It doubles", prompt: "Keep the 10 Ω resistor and change the battery from 3 V to 6 V. What happens to the current?", setup: { arrangement: "single", r1: 10, voltage: 3, closed: true }, hint: "Record a reading at 3 V and another at 6 V, then compare them.", explain: "With the same resistance, current is directly proportional to voltage. It goes from 0.3 A to 0.6 A." },
  { id: "series", kind: "number", unit: "A", answer: 0.3, prompt: "Two 10 Ω resistors are in series with a 6 V battery. What current flows?", setup: { arrangement: "series", r1: 10, r2: 10, voltage: 6, closed: true }, hint: "Resistors in series add up.", explain: "R = 10 + 10 = 20 Ω, so I = 6 ÷ 20 = 0.3 A." },
  { id: "parallel", kind: "number", unit: "Ω", answer: 5, prompt: "The same two 10 Ω resistors are now in parallel. What is their combined resistance?", setup: { arrangement: "parallel", r1: 10, r2: 10, voltage: 6, closed: true }, hint: "1/R = 1/10 + 1/10. The answer is smaller than either resistor.", explain: "1/R = 2/10, so R = 5 Ω. A second path makes it easier for charge to flow." },
  { id: "graph", kind: "choice", options: ["Current", "Resistance", "Power"], answer: "Resistance", prompt: "Voltage is on the vertical axis and current on the horizontal. What does the slope of the line give?", setup: { arrangement: "single", r1: 20, voltage: 4, closed: true }, hint: "Slope is the change in voltage divided by the change in current.", explain: "Slope = V ÷ I, which is the resistance." },
];
