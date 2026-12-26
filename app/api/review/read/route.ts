import { PublicError, structured } from "@/lib/claude";
import { handle } from "@/lib/http";
import { READ_SYSTEM } from "@/lib/prompts";
import { MAX_IMAGE_BYTES, ReadInput, ReadWire, Transcript, isJpeg } from "@/lib/review";

export const maxDuration = 300;

/** The photo passes through memory only. It is never written to disk or logged. */
export const POST = (request: Request) =>
  handle(request, ReadInput, async ({ image }) => {
    const bytes = Buffer.from(image, "base64");
    if (!isJpeg(bytes) || bytes.length > MAX_IMAGE_BYTES) throw new PublicError("That file isn’t a photo E3S can read. Try a JPG or PNG.", 400);
    return structured({
      schema: ReadWire,
      system: READ_SYSTEM,
      content: [
        { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
        { type: "text", text: "Transcribe the handwritten answer in this photo." },
      ],
      effort: "low",
      accept: (output) => Transcript.parse(output),
    });
  });
