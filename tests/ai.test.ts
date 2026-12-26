import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { aiStatus, structured } from "@/lib/ai";
import { LessonWire, SchemeWire } from "@/lib/lesson";
import { ReadWire, ScoreWire } from "@/lib/review";

const schema = z.object({ n: z.number() });
const ask = (accept = (output: { n: number }) => output.n) => structured({ schema, system: "sys", content: "secret answer", effort: "low", accept });
const reply = (text: string, status = "completed") => Response.json({ status, steps: [{ type: "thought" }, { type: "model_output", content: [{ type: "text", text }] }] });
const fail = (status: number, code: string) => Response.json({ error: { code, message: "secret answer" } }, { status });
const queue = (...replies: Response[]) => {
  const mock = vi.fn<typeof fetch>(async () => replies.shift()!);
  vi.stubGlobal("fetch", mock);
  return mock;
};
const sent = (mock: ReturnType<typeof queue>, i = 0) => JSON.parse(mock.mock.calls[i][1]!.body as string);

describe("Gemini requests", () => {
  let log: ReturnType<typeof vi.spyOn>;
  beforeEach(() => { vi.stubEnv("GEMINI_API_KEY", "test-key"); log = vi.spyOn(console, "error").mockImplementation(() => {}); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("is off, and sends nothing, without a key", async () => {
    vi.stubEnv("GEMINI_API_KEY", " ");
    const mock = queue();
    expect(aiStatus()).toEqual({ live: false, model: null });
    await expect(ask()).rejects.toMatchObject({ status: 503 });
    expect(mock).not.toHaveBeenCalled();
  });
  it("opts out of storage and keeps the key out of the URL and body", async () => {
    const mock = queue(reply('{"n":4}'));
    expect(await ask()).toBe(4);
    const [url, init] = mock.mock.calls[0];
    expect(sent(mock)).toMatchObject({ store: false, model: "gemini-helium", system_instruction: "sys", response_format: { mime_type: "application/json" } });
    expect(`${url}${init!.body}`).not.toContain("test-key");
    expect(new Headers(init!.headers).get("x-goog-api-key")).toBe("test-key");
  });
  it("asks once for a correction, then gives up", async () => {
    let mock = queue(reply("not json"), reply('{"n":2}'));
    expect(await ask()).toBe(2);
    expect(sent(mock, 1).input.at(-1).text).toMatch(/rejected: the output did not match/);
    mock = queue(reply('{"n":1}'), reply('{"n":1}'));
    await expect(ask(() => { throw new Error("too small"); })).rejects.toThrow(/didn’t pass validation/);
    expect(sent(mock, 1).input.at(-1).text).toContain("too small");
  });
  it("explains errors without repeating or logging student text", async () => {
    for (const [status, code, message] of [[401, "authentication", /GEMINI_API_KEY/], [429, "quota_exceeded", /tomorrow/], [429, "rate_limit_exceeded", /Wait a minute/], [400, "safety", /declined/], [400, "invalid_request", /couldn’t complete/]] as const) {
      queue(fail(status, code));
      const error = await ask().catch((caught: Error) => caught);
      expect((error as Error).message).toMatch(message);
      expect((error as Error).message).not.toContain("secret");
    }
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  });
  it("recognises Google's older bad-key error", async () => {
    queue(Response.json([{ error: { code: 400, status: "INVALID_ARGUMENT", message: "x", details: [{ reason: "API_KEY_INVALID" }] } }], { status: 400 }));
    await expect(ask()).rejects.toThrow(/GEMINI_API_KEY/);
  });
  it("retries a brief outage and reports cut-off answers", async () => {
    queue(fail(503, "service_unavailable"), reply('{"n":3}'));
    expect(await ask()).toBe(3);
    queue(reply('{"n":', "incomplete"));
    await expect(ask()).rejects.toThrow(/too long/);
  });
  it("uses only schema features Gemini supports", () => {
    const allowed = new Set(["$schema", "type", "properties", "required", "additionalProperties", "items", "enum"]);
    const walk = (node: Record<string, unknown>) => {
      for (const name of Object.keys(node)) expect(allowed).toContain(name);
      for (const child of Object.values((node.properties ?? {}) as Record<string, Record<string, unknown>>)) walk(child);
      if (node.items) walk(node.items as Record<string, unknown>);
    };
    for (const wire of [LessonWire, SchemeWire, ReadWire, ScoreWire]) walk(z.toJSONSchema(wire) as Record<string, unknown>);
  });
});
