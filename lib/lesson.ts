import { z } from "zod";

export const CLASSES = ["JSS 1", "JSS 2", "JSS 3", "SS 1", "SS 2", "SS 3"] as const;
export const TERMS = ["First term", "Second term", "Third term"] as const;
/** Common secondary subjects, offered as suggestions. This is not an official list. */
export const SUBJECTS = [
  "Agricultural Science", "Basic Science", "Basic Technology", "Biology", "Business Studies", "Chemistry", "Civic Education",
  "Commerce", "Computer Studies", "Economics", "English Language", "Financial Accounting", "Further Mathematics", "Geography",
  "Government", "Home Economics", "Literature in English", "Mathematics", "Physics", "Social Studies",
] as const;

const line = (max: number) => z.string().trim().max(max);
const SourceFields = {
  /** What the teacher says the pasted text is, e.g. "NERDC Basic Science JSS 2, page 14". */
  sourceName: line(160),
  sourceText: line(12_000),
};
const ClassFields = { classLevel: z.enum(CLASSES), subject: line(60).min(2), term: z.enum(TERMS) };

export const LessonInput = z.object({
  ...ClassFields, ...SourceFields,
  week: z.number().int().min(1).max(14),
  topic: line(160).min(3),
  objectives: line(1500),
  minutes: z.number().int().min(20).max(180),
});
export type LessonInput = z.infer<typeof LessonInput>;

export const SchemeInput = z.object({ ...ClassFields, ...SourceFields, weeks: z.number().int().min(4).max(14), topics: line(3000) });
export type SchemeInput = z.infer<typeof SchemeInput>;

/** What the model returns. Limits live in the stricter schemas below. */
export const LessonWire = z.object({
  title: z.string(),
  objectives: z.array(z.string()),
  materials: z.array(z.string()),
  introduction: z.object({ minutes: z.number(), text: z.string() }),
  steps: z.array(z.object({ title: z.string(), minutes: z.number(), teacher: z.string(), students: z.string() })),
  activities: z.array(z.object({ title: z.string(), description: z.string() })),
  assessment: z.array(z.object({ question: z.string(), answer: z.string() })),
  homework: z.array(z.string()),
  checks: z.array(z.string()),
});
const text = z.string().max(3000);
const minutes = z.number().min(0).max(180);
export const LessonContent = z.object({
  title: z.string().max(200),
  objectives: z.array(text).max(12),
  materials: z.array(text).max(25),
  introduction: z.object({ minutes, text }),
  steps: z.array(z.object({ title: z.string().max(200), minutes, teacher: text, students: text })).max(12),
  activities: z.array(z.object({ title: z.string().max(200), description: text })).max(8),
  assessment: z.array(z.object({ question: text, answer: text })).max(15),
  homework: z.array(text).max(8),
  checks: z.array(text).max(10),
});
export type LessonContent = z.infer<typeof LessonContent>;

export const totalMinutes = (content: LessonContent) =>
  content.introduction.minutes + content.steps.reduce((sum, step) => sum + step.minutes, 0);

/** Extra rules for generated notes. A teacher's own edits only have to satisfy LessonContent. */
export function acceptLesson(output: z.infer<typeof LessonWire>, input: LessonInput): LessonContent {
  const content = LessonContent.parse(output);
  const missing = (["objectives", "materials", "steps", "activities", "assessment", "homework"] as const).filter((key) => !content[key].length);
  if (missing.length) throw new Error(`these sections are empty: ${missing.join(", ")}`);
  const total = totalMinutes(content);
  if (total !== input.minutes) throw new Error(`the introduction and steps add up to ${total} minutes, not ${input.minutes}`);
  return content;
}

export const SchemeWire = z.object({
  weeks: z.array(z.object({ week: z.number(), topic: z.string(), objectives: z.string(), activities: z.string(), assessment: z.string() })),
});
const cell = z.string().max(800);
export const SchemeRow = z.object({ week: z.number().int().min(1).max(14), topic: cell, objectives: cell, activities: cell, assessment: cell });
export type SchemeRow = z.infer<typeof SchemeRow>;

export function acceptScheme(output: z.infer<typeof SchemeWire>, input: SchemeInput): SchemeRow[] {
  const rows = z.array(SchemeRow).parse(output.weeks);
  if (rows.length !== input.weeks || rows.some((row, i) => row.week !== i + 1)) throw new Error(`return exactly one row for each week from 1 to ${input.weeks}, in order`);
  if (rows.some((row) => !row.topic.trim())) throw new Error("every week needs a topic");
  return rows;
}

export const ORIGINS = ["ai", "sample", "manual"] as const;
export type Origin = (typeof ORIGINS)[number];
export const ORIGIN_LABEL: Record<Origin, string> = { ai: "AI draft", sample: "Sample data", manual: "Your own note" };

const Meta = { id: z.string(), updatedAt: z.number(), origin: z.enum(ORIGINS), checked: z.boolean() };
export const SavedLesson = z.object({ ...Meta, input: LessonInput, content: LessonContent });
export type SavedLesson = z.infer<typeof SavedLesson>;
export const SavedScheme = z.object({ ...Meta, input: SchemeInput, rows: z.array(SchemeRow).max(14) });
export type SavedScheme = z.infer<typeof SavedScheme>;

export function describeSource({ sourceName, sourceText }: { sourceName: string; sourceText: string }, origin: Origin): string {
  if (origin === "sample") return "None. This is sample content written for the demo, not taken from a curriculum document.";
  if (sourceText) return `Text supplied by the teacher${sourceName ? `: ${sourceName}` : ""}. E3S has not checked it against the official NERDC document.`;
  return "None supplied. Based only on the class, topic and objectives entered. Compare it with your NERDC curriculum or school scheme.";
}

export function lessonToText({ input, content, origin, checked }: SavedLesson): string {
  const list = (items: string[]) => items.map((item, i) => `${i + 1}. ${item}`);
  return [
    content.title,
    `${input.classLevel} ${input.subject} | ${input.term}, week ${input.week} | ${input.minutes} minutes`,
    `Topic: ${input.topic}`,
    `Status: ${checked ? "Checked by teacher" : "Draft, not yet checked"} (${ORIGIN_LABEL[origin]})`,
    `Curriculum source: ${describeSource(input, origin)}`,
    "", "LEARNING OBJECTIVES", ...list(content.objectives),
    "", "MATERIALS", ...content.materials.map((item) => `- ${item}`),
    "", `INTRODUCTION (${content.introduction.minutes} min)`, content.introduction.text,
    "", "TEACHING STEPS",
    ...content.steps.flatMap((step, i) => [`${i + 1}. ${step.title} (${step.minutes} min)`, `   Teacher: ${step.teacher}`, `   Students: ${step.students}`]),
    "", "CLASSROOM ACTIVITIES", ...content.activities.map((item, i) => `${i + 1}. ${item.title}: ${item.description}`),
    "", "ASSESSMENT", ...content.assessment.flatMap((item, i) => [`${i + 1}. ${item.question}`, `   Answer: ${item.answer}`]),
    "", "HOMEWORK", ...list(content.homework),
  ].join("\n");
}
