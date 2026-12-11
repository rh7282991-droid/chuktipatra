import Link from "next/link";
import { Logo } from "@/components/logo";
import type { Dict } from "@/lib/i18n";

export function SiteFooter({ t, signedIn }: { t: Dict; signedIn: boolean }) {
  const year = new Date().getFullYear();
  return (
    <footer className="mt-16 border-t border-slate-200/80 bg-white/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div className="space-y-2">
          <Logo name={t.appName} size={28} />
          <p className="max-w-xs text-sm text-slate-600">{t.tagline}</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-slate-700">
          {signedIn ? (
            <>
              <Link href="/dashboard" className="hover:text-brand-700">{t.nav.dashboard}</Link>
              <Link href="/contracts/new" className="hover:text-brand-700">{t.newContract}</Link>
            </>
          ) : (
            <>
              <Link href="/#how" className="hover:text-brand-700">{t.nav.howItWorks}</Link>
              <Link href="/#features" className="hover:text-brand-700">{t.nav.features}</Link>
              <Link href="/#faq" className="hover:text-brand-700">{t.nav.faq}</Link>
              <Link href="/login" className="hover:text-brand-700">{t.login}</Link>
              <Link href="/signup" className="hover:text-brand-700">{t.signup}</Link>
            </>
          )}
        </nav>
      </div>
      <div className="border-t border-slate-200/70">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4 text-xs text-slate-500 sm:flex-row sm:justify-between sm:px-6">
          <p>© {year} {t.appName}. {t.footer.rights}</p>
          <p>{t.footer.made} 🇧🇩</p>
        </div>
      </div>
    </footer>
  );
}
