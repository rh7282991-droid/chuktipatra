import Link from "next/link";
import { LangToggle } from "@/components/lang-toggle";
import { Logo } from "@/components/logo";
import type { Dict, Lang } from "@/lib/i18n";

/** Light text buttons that read clearly on the green header. */
const NAV_BTN = "btn px-3 py-2 text-brand-100 hover:bg-white/10 hover:text-white";

export function SiteHeader({ t, lang, signedIn }: { t: Dict; lang: Lang; signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-900 text-brand-100">
      <div className={`mx-auto flex h-16 ${signedIn ? "max-w-7xl" : "max-w-6xl"} items-center justify-between gap-3 px-4 sm:px-6`}>
        <Link href={signedIn ? "/dashboard" : "/"} aria-label={t.appName}>
          <Logo name={t.appName} nameClassName="text-white" />
        </Link>

        {!signedIn && (
          <nav className="hidden items-center gap-1 text-sm font-medium text-brand-100 md:flex">
            <Link href="/#how" className="rounded-lg px-3 py-2 hover:bg-white/10 hover:text-white">
              {t.nav.howItWorks}
            </Link>
            <Link href="/#features" className="rounded-lg px-3 py-2 hover:bg-white/10 hover:text-white">
              {t.nav.features}
            </Link>
            <Link href="/#faq" className="rounded-lg px-3 py-2 hover:bg-white/10 hover:text-white">
              {t.nav.faq}
            </Link>
          </nav>
        )}

        <div className="flex items-center gap-1 sm:gap-2">
          <LangToggle label={t.switchLang} next={lang === "bn" ? "en" : "bn"} className={NAV_BTN} />
          {signedIn ? (
            <Link href="/dashboard" className={NAV_BTN}>
              {t.nav.dashboard}
            </Link>
          ) : (
            <>
              <Link href="/login" className={`${NAV_BTN} hidden sm:inline-flex`}>
                {t.login}
              </Link>
              <Link href="/signup" className="btn rounded-full bg-amber-400 px-4 py-2 font-bold text-brand-950 hover:bg-amber-300">
                {t.signup}
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
