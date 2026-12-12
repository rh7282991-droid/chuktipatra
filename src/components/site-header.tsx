import Link from "next/link";
import { Logo } from "@/components/logo";
import type { Dict } from "@/lib/i18n";

export function SiteHeader({ t, signedIn }: { t: Dict; signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-800">
      <div className={`mx-auto flex h-16 ${signedIn ? "max-w-7xl" : "max-w-6xl"} items-center justify-between gap-3 px-4 sm:px-6`}>
        <Link href={signedIn ? "/dashboard" : "/"} aria-label={t.appName}>
          <Logo name={t.appName} onDark />
        </Link>

        {!signedIn && (
          <nav className="hidden items-center gap-1 text-[15px] font-semibold md:flex">
            <Link href="/#how" className="rounded-lg px-3 py-2 text-white transition-colors hover:bg-white/10 hover:text-amber-300">
              {t.nav.howItWorks}
            </Link>
            <Link href="/#features" className="rounded-lg px-3 py-2 text-white transition-colors hover:bg-white/10 hover:text-amber-300">
              {t.nav.features}
            </Link>
            <Link href="/#faq" className="rounded-lg px-3 py-2 text-white transition-colors hover:bg-white/10 hover:text-amber-300">
              {t.nav.faq}
            </Link>
          </nav>
        )}

        <div className="flex items-center gap-1 sm:gap-2">
          {signedIn ? (
            <Link href="/dashboard" className="rounded-lg px-3 py-2 text-white transition-colors hover:bg-white/10 hover:text-amber-300 text-sm font-semibold">
              {t.nav.dashboard}
            </Link>
          ) : (
            <>
              <Link href="/login" className="rounded-lg px-3 py-2 text-white transition-colors hover:bg-white/10 hover:text-amber-300 text-sm font-semibold">
                {t.login}
              </Link>
              <Link href="/signup" className="btn rounded-full bg-amber-400 px-4 py-2 text-brand-950 hover:bg-amber-300">
                {t.signup}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
