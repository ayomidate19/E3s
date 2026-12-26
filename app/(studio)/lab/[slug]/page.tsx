import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { findLab } from "@/lib/labs/registry";
import { requireTeacher } from "@/lib/session";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: findLab((await params).slug)?.title };
}

export default async function LabPage({ params }: Props) {
  await requireTeacher();
  const lab = findLab((await params).slug);
  if (!lab) notFound();
  return (
    <div className="space-y-5">
      <div><h1 className="text-2xl font-semibold">{lab.title}</h1><p className="text-dim">{lab.subject}, {lab.level.toLowerCase()}</p></div>
      <lab.Simulation />
    </div>
  );
}
