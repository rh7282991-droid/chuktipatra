import Link from "next/link";
import { LangToggle } from "@/components/lang-toggle";
import { Logo } from "@/components/logo";
import type { Dict, Lang } from "@/lib/i18n";

export function SiteHeader({ t, lang, signedIn }: { t: Dict; lang: Lang; signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-paper/85 backdrop-blur-md">
      <div className={`mx-auto flex h-16 ${signedIn ? "max-w-7xl" : "max-w-6xl"} items-center justify-between gap-3 px-4 sm:px-6`}>
        <Link href={signedIn ? "/dashboard" : "/"} aria-label={t.appName}>
          <Logo name={t.appName} />
        </Link>

        {!signedIn && (
          <nav className="hidden items-center gap-1 text-sm font-medium text-slate-700 md:flex">
            <Link href="/#how" className="rounded-lg px-3 py-2 hover:bg-paper-dark hover:text-ink">
              {t.nav.howItWorks}
            </Link>
            <Link href="/#features" className="rounded-lg px-3 py-2 hover:bg-paper-dark hover:text-ink">
              {t.nav.features}
            </Link>
            <Link href="/#faq" className="rounded-lg px-3 py-2 hover:bg-paper-dark hover:text-ink">
              {t.nav.faq}
            </Link>
          </nav>
        )}

        <div className="flex items-center gap-1 sm:gap-2">
          <LangToggle label={t.switchLang} next={lang === "bn" ? "en" : "bn"} />
          {signedIn ? (
            <Link href="/dashboard" className="btn-ghost px-3 py-2">
              {t.nav.dashboard}
            </Link>
          ) : (
            <>
              <Link href="/login" className="btn-ghost hidden px-3 py-2 sm:inline-flex">
                {t.login}
              </Link>
              <Link href="/signup" className="btn-primary rounded-full px-4 py-2">
                {t.signup}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
