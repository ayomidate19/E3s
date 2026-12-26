import "server-only";
import type { z } from "zod";
import { PublicError } from "./claude";

const WINDOW_MS = 10 * 60_000;
const LIMIT = 20;
const hits = new Map<string, number[]>();

/** Best effort: each server instance counts separately, so also set a spend limit in the Claude Console. */
function rateLimit(request: Request) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now();
  if (hits.size > 5000) hits.clear();
  const recent = (hits.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= LIMIT) throw new PublicError("Too many requests. Wait a few minutes and try again.", 429);
  hits.set(ip, [...recent, now]);
}

export async function handle<S extends z.ZodType>(request: Request, schema: S, run: (body: z.infer<S>) => Promise<unknown>): Promise<Response> {
  try {
    // Block other sites from spending this deployment's credits from a visitor's browser.
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.headers.get("host")) throw new PublicError("Cross-site requests aren’t allowed.", 403);
    const raw = await request.text();
    if (raw.length > 400_000) throw new PublicError("That request is too large.", 413);
    let json: unknown;
    try { json = JSON.parse(raw); } catch { throw new PublicError("The request wasn’t valid JSON.", 400); }
    const body = schema.safeParse(json);
    if (!body.success) throw new PublicError("The request was missing something or had an invalid value.", 400);
    rateLimit(request);
    return Response.json(await run(body.data));
  } catch (error) {
    if (error instanceof PublicError) return Response.json({ error: error.message }, { status: error.status });
    console.error(error);
    return Response.json({ error: "Something went wrong on the server. Try again." }, { status: 500 });
  }
}
