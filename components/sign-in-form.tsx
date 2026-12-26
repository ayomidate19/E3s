"use client";
import { useActionState, useState } from "react";
import { signIn } from "@/app/sign-in/actions";

export function SignInForm() {
  const [error, action, pending] = useActionState(signIn, "");
  const [show, setShow] = useState(false);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="code" className="label">Access code</label>
        <input id="code" name="code" type={show ? "text" : "password"} className="field" required autoComplete="current-password" autoCapitalize="none" spellCheck={false}
          aria-invalid={Boolean(error)} aria-describedby={error ? "code-error" : undefined} />
        <label className="mt-2 flex min-h-8 items-center gap-2 text-sm"><input type="checkbox" checked={show} onChange={(event) => setShow(event.target.checked)} /> Show code</label>
      </div>
      {error && <p id="code-error" role="alert" className="text-bad">{error}</p>}
      <button className="btn btn-main w-full" disabled={pending}>{pending ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}
