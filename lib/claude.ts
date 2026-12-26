import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { z } from "zod";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-6";

/** Local sign-in is opt-in and never used on Vercel, so a deployment can only run on its own key. */
const usesLocalProfile = () => process.env.CLAUDE_USE_LOCAL_PROFILE === "1" && !process.env.VERCEL;

export type AiStatus = { live: boolean; model: string | null };
export const aiStatus = (): AiStatus =>
  process.env.ANTHROPIC_API_KEY || usesLocalProfile() ? { live: true, model: MODEL } : { live: false, model: null };

export class PublicError extends Error {
  constructor(message: string, readonly status = 502) {
    super(message);
  }
}

let client: Anthropic | undefined;
const getClient = () =>
  (client ??= process.env.ANTHROPIC_API_KEY
    ? new Anthropic({ timeout: 110_000, maxRetries: 1 })
    : // Name the profile so an empty ANTHROPIC_API_KEY= line can't shadow the sign-in.
      new Anthropic({ profile: process.env.ANTHROPIC_PROFILE || "default", timeout: 110_000, maxRetries: 1 }));

/**
 * One structured request. `accept` validates the parsed output and throws a plain
 * description of any problem; the model gets one chance to correct it.
 */
export async function structured<S extends z.ZodType, T>(options: {
  schema: S;
  system: string;
  content: string | Anthropic.Beta.BetaContentBlockParam[];
  effort: "low" | "medium";
  accept: (output: z.infer<S>) => T;
}): Promise<T> {
  if (!aiStatus().live) throw new PublicError("Live AI isn’t set up on this server. Add ANTHROPIC_API_KEY to its environment and redeploy.", 503);
  let problem = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await call(options, problem);
    if (response.stop_reason === "refusal") throw new PublicError("Claude declined this request. Reword it and try again.", 422);
    if (response.stop_reason === "max_tokens") throw new PublicError("That answer was too long to finish. Ask for something shorter.", 422);
    if (response.stop_reason === "end_turn" && response.parsed_output) {
      try {
        return options.accept(response.parsed_output);
      } catch (error) {
        problem = error instanceof Error ? error.message : "invalid output";
      }
    } else problem = "the output did not match the schema";
  }
  console.error("Model output rejected twice");
  throw new PublicError("Claude’s answer didn’t pass validation, so nothing was changed. Try again or simplify the request.");
}

async function call<S extends z.ZodType>(
  { schema, system, content, effort }: { schema: S; system: string; content: string | Anthropic.Beta.BetaContentBlockParam[]; effort: "low" | "medium" },
  problem: string,
) {
  try {
    return await getClient().beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      // If a safety classifier declines a benign request, the API retries it on a fallback model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system,
      messages: [{
        role: "user",
        content: [
          ...(typeof content === "string" ? [{ type: "text" as const, text: content }] : content),
          ...(problem ? [{ type: "text" as const, text: `A previous attempt was rejected: ${problem}. Return a corrected result.` }] : []),
        ],
      }],
      output_config: { effort, format: betaZodOutputFormat(schema) },
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError)
      throw new PublicError("Claude rejected the server’s credentials. Check the API key or sign in again.");
    if (error instanceof Anthropic.RateLimitError) throw new PublicError("Claude is rate limited right now. Wait a moment and try again.", 429);
    if (error instanceof Anthropic.APIConnectionTimeoutError) throw new PublicError("Claude took too long to answer. Try again.", 504);
    if (error instanceof Anthropic.APIConnectionError) throw new PublicError("The server couldn’t reach Claude. Check its connection and try again.");
    if (error instanceof Anthropic.APIError) {
      console.error("Claude API error", error.status, error.type, error.requestID);
      if (/credit balance/i.test(error.message)) throw new PublicError("The Claude Console organization has no credits left.", 402);
      throw new PublicError("Claude couldn’t complete the request. Try again.");
    }
    console.error("Unusable model output", error instanceof Error ? error.name : "");
    throw new PublicError("Claude’s answer couldn’t be read, so nothing was changed. Try again.");
  }
}
