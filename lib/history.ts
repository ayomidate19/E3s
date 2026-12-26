import { z } from "zod";
import { DocSchema, PRESET_IDS, type PresetId, type UIDoc } from "./schema";

export const SOURCES = ["live", "sample", "fix", "preset"] as const;
export type Source = (typeof SOURCES)[number];

export type Entry = { id: string; at: number; label: string; source: Source; doc: UIDoc };
export type History = { entries: Entry[]; index: number };

export const EMPTY_HISTORY: History = { entries: [], index: -1 };
export const MAX_ENTRIES = 50;

export const current = (history: History): Entry | undefined => history.entries[history.index];

/** Add a version. Anything that had been undone is dropped, as in any editor. */
export function push(history: History, entry: Entry): History {
  const entries = [...history.entries.slice(0, history.index + 1), entry].slice(-MAX_ENTRIES);
  return { entries, index: entries.length - 1 };
}

export const goTo = (history: History, index: number): History =>
  index >= 0 && index < history.entries.length ? { ...history, index } : history;

const KEY = "voice-ui-prototyper:v1";
const Saved = z.object({
  history: z.object({
    entries: z.array(z.object({ id: z.string(), at: z.number(), label: z.string(), source: z.enum(SOURCES), doc: DocSchema })).max(MAX_ENTRIES),
    index: z.number().int(),
  }),
  preset: z.enum(PRESET_IDS),
  prompt: z.string().max(4000),
});
export type Saved = { history: History; preset: PresetId; prompt: string };

export function parseSaved(raw: string | null): Saved | null {
  if (!raw) return null;
  try {
    const parsed = Saved.safeParse(JSON.parse(raw));
    if (!parsed.success) return null;
    const { history } = parsed.data;
    const index = Math.min(Math.max(history.index, history.entries.length ? 0 : -1), history.entries.length - 1);
    return { ...parsed.data, history: { ...history, index } };
  } catch {
    return null;
  }
}

export function load(): Saved | null {
  try { return parseSaved(localStorage.getItem(KEY)); } catch { return null; }
}

/** Returns false when the browser refuses to store the data. */
export function save(state: Saved): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}
