import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg p-8">
      <h1 className="text-xl font-semibold">That page doesn’t exist</h1>
      <p className="mt-1 mb-4 text-dim">The link may be old or mistyped.</p>
      <Link href="/" className="btn btn-main">Go to Teacher Studio</Link>
    </main>
  );
}
