import { z } from "zod";
import { PublicError, liveStatus, structured } from "@/lib/claude";
import { handle } from "@/lib/http";
import { EDIT_SYSTEM } from "@/lib/prompts";
import { SAMPLE_EDIT_HELP, sampleEdit } from "@/lib/sample";
import { DocSchema, type EditResult } from "@/lib/schema";
import { applyEdit, findNode } from "@/lib/tree";
import { WireEdit, buildTree } from "@/lib/wire";

export const maxDuration = 300;

const Body = z.object({
  instruction: z.string().trim().min(2).max(2000), doc: DocSchema, targetId: z.string().max(48), sample: z.boolean().optional(),
});

export const POST = (request: Request) =>
  handle(request, Body, async ({ instruction, doc, targetId, sample }) => {
    const target = findNode(doc.root, targetId);
    if (!target) throw new PublicError("That element is no longer on the page.", 400);

    if (sample || liveStatus().mode === "sample") {
      const edit = sampleEdit(target, instruction);
      if (!edit) throw new PublicError(`Sample mode couldn’t apply that. ${SAMPLE_EDIT_HELP}`, 422);
      try { applyEdit(doc, targetId, edit); } catch (error) { throw new PublicError((error as Error).message, 422); }
      return { source: "sample", edit };
    }

    const edit = await structured({
      schema: WireEdit,
      system: EDIT_SYSTEM,
      content: `<page>\n${JSON.stringify(doc.root)}\n</page>\n\n<selected id="${target.id}" type="${target.type}">\n${JSON.stringify(target)}\n</selected>\n\n<instruction>\n${instruction}\n</instruction>`,
      effort: "low",
      accept: (output): EditResult => {
        const result: EditResult = {
          summary: output.summary.slice(0, 200) || "Edited the element",
          removed: output.removed,
          node: output.removed ? null : buildTree(output.nodes),
        };
        applyEdit(doc, targetId, result);
        return result;
      },
    });
    return { source: "live", edit };
  });
