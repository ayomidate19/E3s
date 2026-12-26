import Link from "next/link";
import { signOut } from "@/app/sign-in/actions";
import { Mark } from "@/components/mark";
import { Nav } from "@/components/nav";
import { requireTeacher } from "@/lib/session";

export default async function StudioLayout({ children }: { children: React.ReactNode }) {
  await requireTeacher();
  return (
    <>
      <a href="#main" className="skip">Skip to content</a>
      <header className="no-print bg-ink text-white">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2.5 sm:px-6">
          <Link href="/" className="flex min-h-11 items-center gap-2.5 font-semibold"><Mark />E3S Teacher Studio</Link>
          <Nav />
          <form action={signOut} className="ml-auto"><button className="min-h-11 px-2 text-sm text-[#c3cad1] hover:text-white">Sign out</button></form>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-6xl px-4 pt-6 pb-28 sm:px-6 sm:pt-8 sm:pb-16">{children}</main>
    </>
  );
}
