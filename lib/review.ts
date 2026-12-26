import { z } from "zod";

export const MAX_IMAGE_BYTES = 3_000_000;

export const Criterion = z.object({ id: z.string().regex(/^c\d{1,3}$/), description: z.string().trim().min(2).max(500), max: z.number().min(0.5).max(100).multipleOf(0.5) });
export type Criterion = z.infer<typeof Criterion>;
const Rubric = z.array(Criterion).min(1).max(12).refine((items) => new Set(items.map((item) => item.id)).size === items.length);

export const ReadInput = z.object({ image: z.string().max(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 4).regex(/^[A-Za-z0-9+/]+=*$/) });
export const ReadWire = z.object({
  legibility: z.enum(["good", "partly", "poor", "not_an_answer"]),
  text: z.string(),
  unclear: z.array(z.object({ text: z.string(), reason: z.string() })),
});
export const Transcript = ReadWire.extend({
  text: z.string().max(8000),
  unclear: z.array(z.object({ text: z.string().max(300), reason: z.string().max(300) })).max(60),
});
export type Transcript = z.infer<typeof Transcript>;

export const ScoreInput = z.object({ question: z.string().trim().min(3).max(3000), rubric: Rubric, answer: z.string().trim().min(1).max(8000) });
export type ScoreInput = z.infer<typeof ScoreInput>;
export const ScoreWire = z.object({
  criteria: z.array(z.object({
    id: z.string(), marks: z.number(), evidence: z.array(z.string()), reason: z.string(), confidence: z.enum(["high", "medium", "low"]),
  })),
  overall: z.string(),
});

export const Suggestion = z.object({
  id: z.string(),
  marks: z.number().min(0),
  evidence: z.array(z.object({ quote: z.string().max(1000), found: z.boolean() })).max(12),
  reason: z.string().max(1000),
  confidence: z.enum(["high", "medium", "low"]),
});
export type Suggestion = z.infer<typeof Suggestion>;
export const ScoreResult = z.object({ criteria: z.array(Suggestion), overall: z.string().max(1500) });
export type ScoreResult = z.infer<typeof ScoreResult>;

const plain = (text: string) => text.normalize("NFKC").toLowerCase().replace(/\[\?\]/g, " ").replace(/[“”"‘’'`]/g, "").replace(/\s+/g, " ").trim();

/** Check the marks against the rubric, and every quote against what the student wrote. */
export function acceptScore(output: z.infer<typeof ScoreWire>, input: ScoreInput): ScoreResult {
  if (output.criteria.length !== input.rubric.length) throw new Error("return exactly one result for each rubric criterion");
  const answer = plain(input.answer);
  const criteria = input.rubric.map(({ id, max }): Suggestion => {
    const item = output.criteria.find((other) => other.id === id);
    if (!item) throw new Error(`there is no result for criterion ${id}`);
    if (item.marks < 0 || item.marks > max || !Number.isInteger(item.marks * 2)) throw new Error(`marks for ${id} must be from 0 to ${max} in steps of 0.5`);
    const evidence = item.evidence.filter((quote) => plain(quote)).map((quote) => ({ quote, found: answer.includes(plain(quote)) }));
    // Marks that no real quote supports can't be shown as a confident suggestion.
    const unsupported = item.marks > 0 && !evidence.some((entry) => entry.found);
    return { id, marks: item.marks, evidence, reason: item.reason, confidence: unsupported ? "low" : item.confidence };
  });
  return ScoreResult.parse({ criteria, overall: output.overall });
}

/** JPEG files start with FF D8 FF. The browser always sends JPEG. */
export const isJpeg = (bytes: Uint8Array) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;

/** The total exists only once every criterion has valid marks. */
export function totalMarks(rubric: Criterion[], marks: Record<string, string>): number | null {
  let total = 0;
  for (const { id, max } of rubric) {
    const raw = marks[id]?.trim();
    const value = Number(raw);
    if (!raw || !Number.isFinite(value) || value < 0 || value > max) return null;
    total += value;
  }
  return total;
}

/** Invented for the demo. The picture was drawn by computer; no student wrote it. */
export const SAMPLE_REVIEW: { question: string; rubric: Criterion[]; transcript: Transcript; score: ScoreResult } = {
  question: "Describe how photosynthesis takes place in a green plant. (5 marks)",
  rubric: [
    { id: "c1", description: "Names the raw materials: carbon dioxide and water (1 mark each)", max: 2 },
    { id: "c2", description: "Says that chlorophyll absorbs sunlight", max: 1 },
    { id: "c3", description: "Names the products: glucose and oxygen (1 mark each)", max: 2 },
  ],
  transcript: {
    legibility: "good",
    text: "Photosynthesis is how green plants\nmake there food. The leaf takes in\ncarbon dioxide from the air and the\nroots bring water from the soil.\nChlorophyl in the leaf traps sunlight\nenergy. The plant then makes glucose\nwhich it can store as starch.",
    unclear: [],
  },
  score: {
    criteria: [
      { id: "c1", marks: 2, evidence: [{ quote: "carbon dioxide from the air", found: true }, { quote: "water from the soil", found: true }], reason: "Both raw materials are named, with where each comes from.", confidence: "high" },
      { id: "c2", marks: 1, evidence: [{ quote: "Chlorophyl in the leaf traps sunlight", found: true }], reason: "The idea is correct. The spelling of chlorophyll isn’t part of this criterion.", confidence: "high" },
      { id: "c3", marks: 1, evidence: [{ quote: "The plant then makes glucose", found: true }], reason: "Glucose is named, but oxygen isn’t mentioned.", confidence: "high" },
    ],
    overall: "A clear account of what goes in and where the energy comes from. The missing point is that oxygen is given off.",
  },
};
