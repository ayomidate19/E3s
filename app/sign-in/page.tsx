import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Mark } from "@/components/mark";
import { SignInForm } from "@/components/sign-in-form";
import { MIN_CODE_LENGTH, hasSession, signInConfigured } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function SignIn() {
  if (await hasSession()) redirect("/");
  return (
    <main className="grid min-h-dvh place-items-center bg-ink p-5">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-3 text-white"><Mark /><h1 className="text-xl font-semibold">E3S Teacher Studio</h1></div>
        <div className="rounded-xl bg-card p-6">
          {signInConfigured() ? (
            <>
              <h2 className="text-lg font-semibold">Teacher sign-in</h2>
              <p className="mt-1 mb-5 text-dim">Enter the access code your school gave you.</p>
              <SignInForm />
            </>
          ) : (
            <>
              <h2 className="text-lg font-semibold">Sign-in isn’t set up yet</h2>
              <p className="mt-2">Nobody can open E3S until the person who manages this site chooses an access code.</p>
              <ol className="mt-3 list-decimal space-y-2 pl-5">
                <li>In the Vercel project, open Settings, then Environment Variables.</li>
                <li>Add <code>TEACHER_ACCESS_CODE</code> with a private code of at least {MIN_CODE_LENGTH} characters.</li>
                <li>Redeploy, then share the code with your teachers only, not students.</li>
              </ol>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
