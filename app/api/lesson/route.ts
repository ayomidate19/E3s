import { structured } from "@/lib/claude";
import { handle } from "@/lib/http";
import { LessonInput, LessonWire, acceptLesson } from "@/lib/lesson";
import { LESSON_SYSTEM, lessonPrompt } from "@/lib/prompts";

export const maxDuration = 300;

export const POST = (request: Request) =>
  handle(request, LessonInput, async (input) => ({
    content: await structured({ schema: LessonWire, system: LESSON_SYSTEM, content: lessonPrompt(input), effort: "low", accept: (output) => acceptLesson(output, input) }),
  }));
