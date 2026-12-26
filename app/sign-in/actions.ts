"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { checkCode, endSession, startSession } from "@/lib/session";

const WINDOW_MS = 10 * 60_000;
const attempts = new Map<string, number[]>();

export async function signIn(_previous: string, form: FormData): Promise<string> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const now = Date.now();
  if (attempts.size > 5000) attempts.clear();
  const recent = (attempts.get(ip) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= 10) return "Too many attempts. Wait 10 minutes and try again.";
  if (!checkCode(String(form.get("code") ?? "").slice(0, 200))) {
    attempts.set(ip, [...recent, now]);
    return "That access code isn’t right. Check it with whoever manages E3S at your school.";
  }
  await startSession();
  redirect("/");
}

export async function signOut() {
  await endSession();
  redirect("/sign-in");
}
