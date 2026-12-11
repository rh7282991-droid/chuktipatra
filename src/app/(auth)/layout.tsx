import { IconCheck } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { getDict } from "@/lib/i18n";

/** Login and sign-up: form on the left, brand panel on the right. */
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getDict();
  return (
    <div className="page">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-paper lg:grid-cols-2">
        <div className="p-6 sm:p-10 lg:p-12">{children}</div>

        <aside className="relative hidden overflow-hidden bg-brand-800 p-12 text-white lg:block">
          <div className="bg-dots pointer-events-none absolute inset-0 opacity-25 invert" />
          <div className="pointer-events-none absolute -right-20 -bottom-20 size-72 rounded-full bg-brand-500/40 blur-3xl" />
          <div className="relative flex flex-col">
            <LogoMark size={44} />
            <h2 className="mt-8 font-display text-3xl leading-snug font-bold">{t.authSide.title}</h2>
            <ul className="mt-8 space-y-4">
              {t.authSide.points.map((p) => (
                <li key={p} className="flex items-center gap-3 text-brand-50">
                  <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/15">
                    <IconCheck size={14} strokeWidth={2.6} />
                  </span>
                  {p}
                </li>
              ))}
            </ul>

            {/* Mini signed card */}
            <div className="mt-10 rotate-[-2deg] rounded-2xl bg-white p-5 text-ink shadow-lift">
              <div className="flex items-center justify-between text-[11px] font-bold tracking-widest text-slate-500">
                <span>CLIENT</span>
                <span className="rounded border-2 border-seal-500 px-1.5 text-seal-500">SIGNED</span>
              </div>
              <svg viewBox="0 0 160 40" className="mt-2 h-10 w-40" aria-hidden>
                <path
                  d="M4 30c10-16 20-24 26-18s-8 20 4 18 14-26 26-20-4 18 8 16 14-12 22-10 10 6 20 2"
                  fill="none"
                  stroke="#0f205a"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
              <div className="mt-1 border-t border-slate-200 pt-2 text-xs text-slate-500">
                2026-12-10 09:10 UTC · SHA-256 9f2c…a41e
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
