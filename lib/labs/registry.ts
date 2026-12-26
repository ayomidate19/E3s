import type { ComponentType } from "react";
import { OhmsLawLab } from "@/components/labs/ohms-law";

export type Lab = { slug: string; title: string; subject: string; level: string; summary: string; Simulation: ComponentType };

/** To add a simulation: build its component in components/labs and add one entry here. */
export const LABS: [Lab, ...Lab[]] = [
  {
    slug: "ohms-law", title: "Ohm’s law circuit", subject: "Physics", level: "Senior secondary",
    summary: "change the battery and resistors, take readings and plot a voltage–current graph.",
    Simulation: OhmsLawLab,
  },
];
export const findLab = (slug: string) => LABS.find((lab) => lab.slug === slug);
