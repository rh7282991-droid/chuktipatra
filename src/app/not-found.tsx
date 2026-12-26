import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "পেজটা পাওয়া যায়নি" };

/** In both languages: clients abroad open these links too. */
export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="display text-3xl">পেজটা পাওয়া যায়নি</h1>
      <p className="mt-3 text-slate-600">লিংকটা ভুল হতে পারে, বা পেজটা আর নেই।</p>
      <p className="mt-1 text-sm text-slate-500">This page could not be found.</p>
      <Link href="/" className="btn-primary mt-7 px-5 py-2.5">
        শুরুতে ফিরে যান
      </Link>
    </div>
  );
}
