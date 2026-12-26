import { structured } from "@/lib/claude";
import { handle } from "@/lib/http";
import { SchemeInput, SchemeWire, acceptScheme } from "@/lib/lesson";
import { SCHEME_SYSTEM, schemePrompt } from "@/lib/prompts";

export const maxDuration = 300;

export const POST = (request: Request) =>
  handle(request, SchemeInput, async (input) => ({
    rows: await structured({ schema: SchemeWire, system: SCHEME_SYSTEM, content: schemePrompt(input), effort: "low", accept: (output) => acceptScheme(output, input) }),
  }));
