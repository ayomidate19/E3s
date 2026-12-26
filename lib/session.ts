import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Sign-in with one access code shared by a school's teachers. There are no individual
 * accounts. Without a configured code nobody can sign in, and no page or API opens.
 */
export const MIN_CODE_LENGTH = 12;
const COOKIE = "e3s_session";
const HOURS = 12;

const code = () => {
  const value = process.env.TEACHER_ACCESS_CODE?.trim() ?? "";
  return value.length >= MIN_CODE_LENGTH ? value : null;
};
export const signInConfigured = () => code() !== null;

// Keyed by the code itself, so changing the code signs everyone out.
const mac = (key: string, text: string) => createHmac("sha256", key).update(text).digest();
const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

export function createToken(key: string, expires: number): string {
  return `${expires}.${mac(key, `session:${expires}`).toString("base64url")}`;
}
export function checkToken(key: string, token: string | undefined, now = Date.now()): boolean {
  const [expires, signature] = token?.split(".") ?? [];
  if (!expires || !signature || !(Number(expires) > now)) return false;
  return same(Buffer.from(signature, "base64url"), mac(key, `session:${expires}`));
}

export function checkCode(attempt: string): boolean {
  const expected = code();
  return expected !== null && same(mac("compare", attempt.trim()), mac("compare", expected));
}

export async function startSession() {
  const key = code();
  if (!key) return;
  (await cookies()).set(COOKIE, createToken(key, Date.now() + HOURS * 3_600_000), {
    httpOnly: true, sameSite: "lax", secure: Boolean(process.env.VERCEL), path: "/", maxAge: HOURS * 3600,
  });
}
export const endSession = async () => void (await cookies()).delete(COOKIE);

export async function hasSession(): Promise<boolean> {
  const key = code();
  return key !== null && checkToken(key, (await cookies()).get(COOKIE)?.value);
}
export async function requireTeacher() {
  if (!(await hasSession())) redirect("/sign-in");
}
