import { z } from "zod";
import { liveStatus, structured } from "@/lib/claude";
import { handle } from "@/lib/http";
import { GENERATE_SYSTEM } from "@/lib/prompts";
import { sampleGenerate } from "@/lib/sample";
import { DocSchema, PRESET_IDS, describeIssues } from "@/lib/schema";
import { WireDoc, buildTree } from "@/lib/wire";

export const maxDuration = 300;

const Body = z.object({ prompt: z.string().trim().min(3).max(4000), preset: z.enum(PRESET_IDS), sample: z.boolean().optional() });

export const POST = (request: Request) =>
  handle(request, Body, async ({ prompt, preset, sample }) => {
    if (sample || liveStatus().mode === "sample") {
      return { source: "sample", ...sampleGenerate(prompt, preset) };
    }
    const doc = await structured({
      schema: WireDoc,
      system: GENERATE_SYSTEM,
      content: `<description>\n${prompt}\n</description>`,
      effort: "low",
      accept: (output) => {
        const parsed = DocSchema.safeParse({
          version: 1, title: output.title.slice(0, 120), description: output.description.slice(0, 600), preset, root: buildTree(output.nodes),
        });
        if (!parsed.success) throw new Error(describeIssues(parsed.error));
        return parsed.data;
      },
    });
    return { source: "live", doc };
  });
