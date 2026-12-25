import Link from "next/link";
import { Logo } from "@/components/logo";
import { MobileMenu } from "@/components/mobile-menu";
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
            <Link href="/#how" className="rounded-lg px-3 py-2 text-white transition-colors hover:bg-white/10">
              {t.nav.howItWorks}
            </Link>
            <Link href="/#pricing" className="rounded-lg px-3 py-2 text-white transition-colors hover:bg-white/10">
              {t.nav.plans}
            </Link>
          </nav>
        )}

        <div className="flex items-center gap-1 sm:gap-2">
          {signedIn ? (
            <Link href="/dashboard" className="rounded-lg px-3 py-2 text-white transition-colors hover:bg-white/10 text-sm font-semibold">
              {t.nav.dashboard}
            </Link>
          ) : (
            <>
              <Link href="/login" className="hidden rounded-lg px-3 py-2 text-white transition-colors hover:bg-white/10 text-sm font-semibold md:block">
                {t.login}
              </Link>
              <Link href="/signup" className="btn bg-white px-4 py-2 text-brand-800 hover:bg-brand-100">
                {t.signup}
              </Link>
              <div className="md:hidden">
                <MobileMenu labels={{ menu: t.nav.menu, close: t.nav.closeMenu }} heading={<Logo name={t.appName} size={24} />} onDark>
                  <nav className="flex flex-col text-base font-semibold">
                    {[
                      ["/#how", t.nav.howItWorks],
                      ["/#pricing", t.nav.plans],
                      ["/login", t.login],
                    ].map(([href, label]) => (
                      <Link key={href} href={href} className="rounded-lg px-2.5 py-3 text-ink transition-colors hover:bg-paper-dark">
                        {label}
                      </Link>
                    ))}
                  </nav>
                </MobileMenu>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
