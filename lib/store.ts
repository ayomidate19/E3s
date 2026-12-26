import { z } from "zod";
import { SavedLesson, SavedScheme } from "./lesson";

/**
 * Lesson notes and schemes are kept in this browser only. Student work must never be
 * added here: Script Review holds it in memory and drops it when the page closes.
 */
const KEY = "e3s-teacher-studio:v1";
export const MAX_SAVED = 40;
const Library = z.object({ lessons: z.array(SavedLesson), schemes: z.array(SavedScheme) });
export type Library = z.infer<typeof Library>;
export const EMPTY_LIBRARY: Library = { lessons: [], schemes: [] };

export function parseLibrary(raw: string | null): Library {
  if (!raw) return EMPTY_LIBRARY;
  try {
    const parsed = Library.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : EMPTY_LIBRARY;
  } catch {
    return EMPTY_LIBRARY;
  }
}
export function loadLibrary(): Library {
  try { return parseLibrary(localStorage.getItem(KEY)); } catch { return EMPTY_LIBRARY; }
}
export function saveLibrary(library: Library): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(library));
    return true;
  } catch {
    return false;
  }
}
/** Newest first; an item with the same id is replaced in place. */
export function upsert<T extends { id: string }>(items: T[], item: T): T[] {
  return items.some((other) => other.id === item.id) ? items.map((other) => (other.id === item.id ? item : other)) : [item, ...items].slice(0, MAX_SAVED);
}
