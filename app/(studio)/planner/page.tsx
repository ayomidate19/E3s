import type { Metadata } from "next";
import { Planner } from "@/components/client-only";
import { aiStatus } from "@/lib/claude";
import { requireTeacher } from "@/lib/session";

export const metadata: Metadata = { title: "Lesson Planner" };

export default async function PlannerPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireTeacher();
  const { view, lesson, sample } = await searchParams;
  return <Planner ai={aiStatus()} startView={view === "scheme" ? "scheme" : "lesson"} openId={typeof lesson === "string" ? lesson : undefined} openSample={sample === "1"} />;
}
