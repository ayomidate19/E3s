"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div role="alert" className="max-w-lg py-10">
      <h1 className="text-xl font-semibold">This page couldn’t be shown</h1>
      <p className="mt-1 mb-4 text-dim">Your saved lesson notes are still on this device.</p>
      <button className="btn btn-main" onClick={reset}>Try again</button>
    </div>
  );
}
