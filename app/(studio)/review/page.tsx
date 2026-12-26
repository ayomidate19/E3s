import type { Metadata } from "next";
import { ScriptReview } from "@/components/client-only";
import { aiStatus } from "@/lib/claude";
import { requireTeacher } from "@/lib/session";

export const metadata: Metadata = { title: "Script Review" };

export default async function ReviewPage() {
  await requireTeacher();
  return <ScriptReview ai={aiStatus()} />;
}
