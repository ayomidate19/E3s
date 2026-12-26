import { structured } from "@/lib/claude";
import { handle } from "@/lib/http";
import { SCORE_SYSTEM } from "@/lib/prompts";
import { ScoreInput, ScoreWire, acceptScore } from "@/lib/review";

export const maxDuration = 300;

export const POST = (request: Request) =>
  handle(request, ScoreInput, async (input) =>
    structured({
      schema: ScoreWire,
      system: SCORE_SYSTEM,
      content: `<question>\n${input.question}\n</question>\n\n<rubric>\n${input.rubric.map((item) => `${item.id} (0 to ${item.max}): ${item.description}`).join("\n")}\n</rubric>\n\n<student_answer>\n${input.answer}\n</student_answer>`,
      effort: "medium",
      accept: (output) => acceptScore(output, input),
    }));
