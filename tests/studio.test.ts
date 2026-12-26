import { afterEach, describe, expect, it, vi } from "vitest";
import { matches, QUESTIONS, slope, solve, type Circuit } from "@/lib/labs/circuit";
import { LessonContent, LessonInput, SavedLesson, SchemeRow, acceptLesson, acceptScheme, describeSource, lessonToText, totalMinutes } from "@/lib/lesson";
import { SAMPLE_REVIEW, acceptScore, isJpeg, totalMarks, type ScoreInput } from "@/lib/review";
import { SAMPLE_LESSON, SAMPLE_SCHEME } from "@/lib/sample-lesson";
import { checkCode, checkToken, createToken, signInConfigured } from "@/lib/session";
import { EMPTY_LIBRARY, MAX_SAVED, parseLibrary, upsert } from "@/lib/store";

describe("sign-in", () => {
  afterEach(() => vi.unstubAllEnvs());
  it("stays locked without a long enough code", () => {
    for (const value of ["", "short"]) {
      vi.stubEnv("TEACHER_ACCESS_CODE", value);
      expect(signInConfigured()).toBe(false);
      expect(checkCode(value)).toBe(false);
    }
  });
  it("accepts only the configured code", () => {
    vi.stubEnv("TEACHER_ACCESS_CODE", "example-code-for-tests");
    expect(checkCode(" example-code-for-tests ")).toBe(true);
    expect(checkCode("example-code-for-test")).toBe(false);
  });
  it("rejects expired, altered and foreign sessions", () => {
    const token = createToken("key-one", 2000);
    expect(checkToken("key-one", token, 1000)).toBe(true);
    expect(checkToken("key-one", token, 3000)).toBe(false);
    expect(checkToken("key-two", token, 1000)).toBe(false);
    expect(checkToken("key-one", token.replace("2000", "9000"), 1000)).toBe(false);
    for (const bad of [undefined, "", ".", "9999", "9999.", "NaN.x"]) expect(checkToken("key-one", bad, 1000)).toBe(false);
  });
});

describe("lessons", () => {
  const { input, content } = SAMPLE_LESSON;
  it("has valid samples whose timing adds up", () => {
    expect(LessonInput.parse(input)).toEqual(input);
    expect(totalMinutes(LessonContent.parse(content))).toBe(input.minutes);
    expect(SAMPLE_SCHEME.rows.map((row) => SchemeRow.parse(row).week)).toEqual([1, 2, 3, 4, 5, 6]);
  });
  it("rejects drafts with the wrong timing or empty sections", () => {
    expect(acceptLesson(content, input)).toEqual(content);
    expect(() => acceptLesson(content, { ...input, minutes: 80 })).toThrow(/40 minutes, not 80/);
    expect(() => acceptLesson({ ...content, homework: [] }, input)).toThrow(/homework/);
  });
  it("needs every week of a scheme, in order", () => {
    expect(acceptScheme({ weeks: SAMPLE_SCHEME.rows }, SAMPLE_SCHEME.input)).toHaveLength(6);
    expect(() => acceptScheme({ weeks: SAMPLE_SCHEME.rows.slice(1) }, SAMPLE_SCHEME.input)).toThrow(/week/);
  });
  it("never claims a curriculum source that wasn't supplied", () => {
    expect(describeSource({ sourceName: "NERDC Physics", sourceText: "" }, "ai")).toMatch(/^None supplied/);
    expect(describeSource({ sourceName: "My notes", sourceText: "Week 1" }, "ai")).toMatch(/supplied by the teacher: My notes.*not checked/);
    expect(describeSource({ sourceName: "", sourceText: "x" }, "sample")).toMatch(/sample content/);
  });
  it("keeps the draft status in copied text, and survives storage", () => {
    const saved: SavedLesson = { id: "a", updatedAt: 1, origin: "ai", checked: false, input, content };
    expect(lessonToText(saved)).toContain("Draft, not yet checked");
    const library = { lessons: [saved], schemes: [] };
    expect(parseLibrary(JSON.stringify(library))).toEqual(library);
    expect(parseLibrary("{broken")).toEqual(EMPTY_LIBRARY);
    let items: { id: string }[] = [];
    for (let i = 0; i < MAX_SAVED + 3; i++) items = upsert(items, { id: String(i) });
    expect(items).toHaveLength(MAX_SAVED);
  });
});

describe("script review", () => {
  const input: ScoreInput = { question: SAMPLE_REVIEW.question, rubric: SAMPLE_REVIEW.rubric, answer: SAMPLE_REVIEW.transcript.text };
  const wire = () => ({ overall: "", criteria: SAMPLE_REVIEW.score.criteria.map((item) => ({ ...item, evidence: item.evidence.map((entry) => entry.quote) })) });
  it("checks sample evidence against the sample answer", () => {
    expect(acceptScore(wire(), input).criteria).toEqual(SAMPLE_REVIEW.score.criteria);
  });
  it("flags invented quotes and lowers confidence", () => {
    const output = wire();
    output.criteria[2].evidence = ["oxygen is released"];
    expect(acceptScore(output, input).criteria[2]).toMatchObject({ confidence: "low", evidence: [{ found: false }] });
  });
  it("rejects impossible marks and missing or unknown parts", () => {
    for (const marks of [3, -1, 0.3]) {
      const output = wire();
      output.criteria[0].marks = marks;
      expect(() => acceptScore(output, input)).toThrow(/marks for c1/);
    }
    expect(() => acceptScore({ overall: "", criteria: wire().criteria.slice(1) }, input)).toThrow(/exactly one/);
    expect(() => acceptScore({ overall: "", criteria: wire().criteria.map((item) => ({ ...item, id: "c9" })) }, input)).toThrow(/no result/);
  });
  it("gives a total only when every part has valid marks", () => {
    expect(totalMarks(input.rubric, { c1: "2", c2: "0.5", c3: "0" })).toBe(2.5);
    for (const c3 of ["", "9", "-1", "x"]) expect(totalMarks(input.rubric, { c1: "2", c2: "1", c3 })).toBeNull();
  });
  it("recognises JPEG files", () => {
    expect(isJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0]))).toBe(true);
    expect(isJpeg(new Uint8Array([0x3c, 0x73, 0x76]))).toBe(false);
  });
});

describe("circuit", () => {
  const base: Circuit = { voltage: 6, r1: 10, r2: 20, arrangement: "single", closed: true };
  it("follows Ohm's law in each arrangement", () => {
    expect(solve(base)).toMatchObject({ resistance: 10, current: 0.6, i2: 0 });
    const series = solve({ ...base, arrangement: "series" });
    expect(series.current).toBeCloseTo(0.2);
    expect(series.v1 + series.v2).toBeCloseTo(6);
    const parallel = solve({ ...base, arrangement: "parallel" });
    expect(parallel.i1 + parallel.i2).toBeCloseTo(parallel.current);
    expect(parallel.v1).toBeCloseTo(parallel.v2);
    expect(solve({ ...base, closed: false })).toMatchObject({ current: 0, power: 0 });
  });
  it("finds the slope only for one circuit", () => {
    const at = (voltage: number, resistance: number) => ({ voltage, resistance, current: voltage / resistance, arrangement: "single" as const });
    expect(slope([at(3, 10), at(6, 10)])).toBeCloseTo(10);
    expect(slope([at(3, 10), at(6, 20)])).toBeNull();
    expect(slope([at(3, 10)])).toBeNull();
  });
  it("has question answers that agree with the model", () => {
    const run = (id: string) => solve({ ...base, ...QUESTIONS.find((item) => item.id === id)!.setup });
    expect(run("ohm").current).toBeCloseTo(0.6);
    expect(run("series").current).toBeCloseTo(0.3);
    expect(run("parallel").resistance).toBeCloseTo(5);
    for (const text of ["0.6", ".6", "0,6", "0.6 A", "0.60A"]) expect(matches(text, 0.6)).toBe(true);
    for (const text of ["", "6", "0.66", "abc", "0.6 or 6"]) expect(matches(text, 0.6)).toBe(false);
  });
});
