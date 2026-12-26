import "server-only";
import { z } from "zod";

/** Google Gemini, through the Interactions API: https://ai.google.dev/gemini-api/docs */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/interactions";
const key = () => process.env.GEMINI_API_KEY?.trim() ?? "";
const model = () => process.env.GEMINI_MODEL?.trim() || "gemini-helium";

export type AiStatus = { live: boolean; model: string | null };
export const aiStatus = (): AiStatus => (key() ? { live: true, model: model() } : { live: false, model: null });

export class PublicError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

export type Part = { type: "text"; text: string } | { type: "image"; data: string; mime_type: "image/jpeg" };
type Options<S extends z.ZodType> = { schema: S; system: string; content: string | Part[]; effort: "low" | "medium" };

const Reply = z.object({
  status: z.string(),
  steps: z.array(z.object({ type: z.string(), content: z.array(z.object({ type: z.string(), text: z.string().optional() })).optional() })).optional(),
});
const BLOCKED = new Set(["safety", "recitation", "language", "prohibited_content", "spii", "blocklist", "content_blocked"]);

/**
 * One structured request. `accept` validates the parsed output and throws a plain
 * description of any problem; the model gets one chance to correct it.
 */
export async function structured<S extends z.ZodType, T>(options: Options<S> & { accept: (output: z.infer<S>) => T }): Promise<T> {
  if (!aiStatus().live) throw new PublicError("Live AI isn’t set up on this server. Add GEMINI_API_KEY to its environment and redeploy.", 503);
  // Shorter than the routes' 300 s limit, so the teacher gets a message rather than a dropped request.
  const signal = AbortSignal.timeout(240_000);
  let problem = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const text = await call(options, problem, signal);
    try {
      return options.accept(options.schema.parse(JSON.parse(text)));
    } catch (error) {
      // JSON and schema errors can quote the output, so only our own messages are passed on.
      problem = error instanceof SyntaxError || error instanceof z.ZodError ? "the output did not match the schema" : (error as Error).message;
    }
  }
  console.error("Model output rejected twice");
  throw new PublicError("Gemini’s answer didn’t pass validation, so nothing was changed. Try again or simplify the request.");
}

async function call<S extends z.ZodType>({ schema, system, content, effort }: Options<S>, problem: string, signal: AbortSignal): Promise<string> {
  const { $schema: _dialect, ...jsonSchema } = z.toJSONSchema(schema);
  const input: Part[] = typeof content === "string" ? [{ type: "text", text: content }] : [...content];
  if (problem) input.push({ type: "text", text: `A previous attempt was rejected: ${problem}. Return a corrected result.` });
  const body = JSON.stringify({
    model: model(),
    system_instruction: system,
    input,
    response_format: { type: "text", mime_type: "application/json", schema: jsonSchema },
    generation_config: { thinking_level: effort, max_output_tokens: 32_000 },
    // Google keeps interactions by default. Student work must not be kept in the project's history.
    store: false,
  });

  for (let attempt = 0; ; attempt++) {
    let response: Response;
    let data: unknown;
    try {
      response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "x-goog-api-key": key(), "Content-Type": "application/json", "Api-Revision": "2026-05-20" },
        body, signal, cache: "no-store",
      });
      data = await response.json().catch(() => null);
    } catch {
      if (signal.aborted) throw new PublicError("Gemini took too long to answer. Try again.", 504);
      throw new PublicError("The server couldn’t reach Gemini. Try again in a moment.");
    }
    if (response.ok) return readReply(data);
    const code = errorCode(data);
    if ((response.status === 500 || response.status === 503) && attempt === 0) {
      await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 1000));
      continue;
    }
    // Never log the message: it can repeat what was sent.
    console.error("Gemini API error", response.status, code);
    throw failure(response.status, code);
  }
}

/** Most errors carry a text code. A bad key instead returns Google's older format: an array, a numeric code and a reason. */
function errorCode(data: unknown): string {
  const { error } = ((Array.isArray(data) ? data[0] : data) ?? {}) as { error?: { code?: unknown; status?: unknown; details?: { reason?: unknown }[] } };
  const reason = Array.isArray(error?.details) ? error.details.find((item) => typeof item?.reason === "string")?.reason : undefined;
  return String(reason ?? (typeof error?.code === "string" ? error.code : error?.status) ?? "");
}

function readReply(data: unknown): string {
  const reply = Reply.safeParse(data);
  if (!reply.success) throw new PublicError("Gemini’s answer couldn’t be read, so nothing was changed. Try again.");
  const { status, steps = [] } = reply.data;
  if (status === "incomplete") throw new PublicError("That answer was too long to finish. Ask for something shorter.", 422);
  if (status !== "completed") throw new PublicError("Gemini didn’t finish this request. Reword it and try again.", 422);
  return steps.filter((step) => step.type === "model_output").flatMap((step) => step.content ?? []).map((part) => (part.type === "text" ? part.text ?? "" : "")).join("");
}

function failure(status: number, code: string): PublicError {
  if (BLOCKED.has(code)) return new PublicError("Gemini declined this request. Reword it and try again.", 422);
  if (status === 401 || status === 403 || code.startsWith("API_KEY_")) return new PublicError("Google rejected the server’s API key. The site manager should check GEMINI_API_KEY.");
  if (status === 402) return new PublicError("The Google project has no prepaid credit left.", 402);
  if (code === "quota_exceeded") return new PublicError("Today’s Gemini allowance is used up. Try again tomorrow, or carry on by hand.", 429);
  if (status === 429) return new PublicError("Gemini is busy or over its limit. Wait a minute and try again.", 429);
  if (status === 404) return new PublicError("The Gemini model isn’t available to this key. The site manager should check GEMINI_MODEL.");
  if (status === 503) return new PublicError("Gemini is overloaded right now. Try again in a few minutes.", 503);
  if (status === 504) return new PublicError("Gemini took too long to answer. Try again.", 504);
  return new PublicError("Gemini couldn’t complete the request. Try again.");
}
