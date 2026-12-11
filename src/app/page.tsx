import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { HeroFlow } from "@/components/hero-flow";
import {
  IconArrowRight,
  IconCheck,
  IconFile,
  IconFingerprint,
  IconLanguage,
  IconPen,
  IconReceipt,
  IconShield,
  IconUsers,
} from "@/components/icons";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";

const featureIcons = [IconPen, IconFile, IconFingerprint, IconUsers, IconReceipt, IconLanguage];
// Each feature card gets its own top rule, so the grid doesn't read as one repeated tile.
const featureTones = [
  "border-t-brand-600",
  "border-t-amber-400",
  "border-t-sky-500",
  "border-t-brand-600",
  "border-t-amber-400",
  "border-t-sky-500",
];

/** Small yellow tag above a section title. */
function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900 ring-1 ring-amber-300/70">
      {children}
    </span>
  );
}

/** Centered section heading: tag, a bold line with one coloured phrase, optional text. */
function SectionHead({
  tag,
  before,
  accent,
  after,
  text,
  dark,
}: {
  tag: string;
  before: string;
  accent: string;
  after?: string;
  text?: string;
  dark?: boolean;
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      <Tag>{tag}</Tag>
      <h2
        className={`mt-4 text-3xl leading-[1.25] font-extrabold tracking-tight sm:text-[2.6rem] ${
          dark ? "text-white" : "text-ink"
        }`}
      >
        {before} <span className={dark ? "text-amber-300" : "text-brand-700"}>{accent}</span>
        {after ? ` ${after}` : ""}
      </h2>
      {text && <p className={`mt-3 text-lg ${dark ? "text-brand-100" : "text-slate-600"}`}>{text}</p>}
    </div>
  );
}

export default async function Home() {
  if (await getUser()) redirect("/dashboard");
  const { lang, t } = await getDict();
  const L = t.landing;
  const num = (n: number) => n.toLocaleString(lang === "bn" ? "bn-BD" : "en", { minimumIntegerDigits: 2 });

  return (
    <>
      {/* ---------------- Announcement strip ---------------- */}
      <div className="bg-brand-950 px-4 py-2.5 text-center text-sm text-brand-100">
        <span className="mr-2 rounded bg-amber-400 px-1.5 py-0.5 text-[11px] font-bold text-brand-950">NEW</span>
        {L.announce}
        <Link href="#how" className="ml-2 font-bold text-amber-300 underline-offset-4 hover:underline">
          {L.announceLink} →
        </Link>
      </div>

      {/* ---------------- Hero ---------------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-brand-900 to-brand-700 text-white">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(to_bottom,black,transparent_92%)]" />
        <div className="pointer-events-none absolute -top-32 -right-24 size-[30rem] rounded-full bg-brand-400/25 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 size-96 rounded-full bg-amber-400/10 blur-3xl" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 pt-14 pb-32 sm:px-6 sm:pt-20 sm:pb-40 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full bg-amber-400 px-3.5 py-1 text-xs font-bold tracking-wide text-brand-950">
              <span className="size-1.5 rounded-full bg-seal-600" />
              {L.eyebrow}
            </span>
            <h1 className="mt-6 text-[2.5rem] leading-[1.15] font-extrabold tracking-tight sm:text-5xl xl:text-[3.6rem]">
              {L.heroTop}
              <span className="mt-1 block text-amber-300">{L.heroAccent}</span>
            </h1>
            <p className="mt-5 flex flex-wrap items-center gap-x-2.5 text-lg font-bold text-white/90">
              {L.heroSub.map((s, i) => (
                <span key={s} className="flex items-center gap-2.5">
                  {i > 0 && <IconArrowRight size={16} className="text-amber-300" />}
                  {s}
                </span>
              ))}
            </p>
            <p className="mt-4 max-w-xl text-[17px] leading-relaxed text-brand-100">{L.heroText}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Link href="/signup" className="btn-gold">
                {L.ctaPrimary}
                <IconArrowRight size={18} />
              </Link>
              <Link
                href="#how"
                className="btn rounded-xl px-6 py-3.5 text-base text-white ring-1 ring-white/40 hover:bg-white/10"
              >
                {L.ctaSecondary}
              </Link>
            </div>
            <p className="mt-4 text-sm text-brand-200">{L.heroNote}</p>
          </div>
          <div className="px-2 sm:px-6">
            <HeroFlow />
          </div>
        </div>
      </section>

      {/* ---------------- Numbers, overlapping the hero ---------------- */}
      <div className="relative z-10 mx-auto -mt-20 max-w-5xl px-4 sm:-mt-24 sm:px-6">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-slate-200 shadow-[0_24px_50px_-24px_rgb(5_36_28/0.45)] ring-1 ring-slate-200 md:grid-cols-4">
          {L.stats.map((s) => (
            <div key={s.label} className="bg-white px-4 py-6 text-center">
              <dt className="sr-only">{s.label}</dt>
              <dd className="text-4xl font-extrabold text-brand-700 tabular-nums">{s.value}</dd>
              <dd className="mt-1.5 text-sm text-slate-600">{s.label}</dd>
            </div>
          ))}
        </dl>
      </div>

      {/* ---------------- Who it's for ---------------- */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
        <SectionHead tag={L.forTag} before={L.forBefore} accent={L.forAccent} after={L.forAfter} />
        <ul className="mx-auto mt-12 grid max-w-5xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {L.forItems.map((item) => (
            <li key={item} className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-5">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand-700 text-white">
                <IconCheck size={14} strokeWidth={2.8} />
              </span>
              <span className="font-semibold leading-relaxed text-ink">{item}</span>
            </li>
          ))}
        </ul>
        <div className="mt-10 text-center">
          <Link href="/signup" className="btn-gold">
            {L.ctaPrimary}
            <IconArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* ---------------- Problems → fixes ---------------- */}
      <section className="bg-brand-50/60">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Tag>{L.fixTag}</Tag>
            <h2 className="mt-4 text-3xl leading-[1.25] font-extrabold tracking-tight text-ink sm:text-[2.6rem]">
              {L.fixTop}
              <span className="block text-brand-700">{L.fixAccent}</span>
            </h2>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-2">
            {L.fixes.map((f) => (
              <div key={f.problem} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="border-b border-dashed border-slate-200 bg-seal-50/50 px-5 py-4">
                  <p className="text-xs font-bold text-seal-700">✕ {L.fixProblem}</p>
                  <p className="mt-1 font-semibold text-slate-700">{f.problem}</p>
                </div>
                <div className="px-5 py-4">
                  <p className="text-xs font-bold text-brand-700">✓ {L.fixSolution}</p>
                  <p className="mt-1 leading-relaxed font-semibold text-ink">{f.fix}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- How it works: numbered timeline ---------------- */}
      <section id="how" className="scroll-mt-20">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <SectionHead tag={L.flowTag} before={L.flowBefore} accent={L.flowAccent} text={L.flowText} />
          <ol className="relative mx-auto mt-14 max-w-3xl">
            <span className="absolute top-2 bottom-2 left-5 w-0.5 bg-gradient-to-b from-brand-600 via-brand-300 to-amber-400" aria-hidden />
            {L.steps.map((s, i) => (
              <li key={s.title} className="relative pb-6 pl-16 last:pb-0">
                <span className="absolute top-3 left-0 grid size-10 place-items-center rounded-full bg-brand-700 text-sm font-extrabold text-white ring-4 ring-paper">
                  {num(i + 1)}
                </span>
                <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgb(23_33_29/0.05)]">
                  <span
                    className={`text-xs font-bold ${
                      i === L.steps.length - 1 ? "text-amber-700" : i === 2 ? "text-sky-700" : "text-brand-700"
                    }`}
                  >
                    {s.tag}
                  </span>
                  <h3 className="mt-1 text-lg font-extrabold text-ink">{s.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-slate-600">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- Features ---------------- */}
      <section id="features" className="scroll-mt-20 border-t border-slate-200/70 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-24">
          <SectionHead tag={L.featuresTag} before={L.featuresBefore} accent={L.featuresAccent} />
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {L.features.map((f, i) => {
              const Icon = featureIcons[i];
              return (
                <div
                  key={f.title}
                  className={`rounded-xl border border-t-4 border-slate-200 bg-white p-6 transition-shadow hover:shadow-[0_18px_36px_-22px_rgb(5_36_28/0.35)] ${featureTones[i]}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="grid size-10 place-items-center rounded-lg bg-paper-dark text-brand-800">
                      <Icon size={20} />
                    </span>
                    <span className="rounded-full bg-brand-700 px-2.5 py-0.5 text-[11px] font-bold text-white">{num(i + 1)}</span>
                  </div>
                  <h3 className="mt-4 text-lg font-extrabold text-ink">{f.title}</h3>
                  <p className="mt-2 leading-relaxed text-slate-600">{f.text}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------- Proof: dark band ---------------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand-950 to-brand-800">
        <div className="bg-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-20 sm:px-6 sm:py-24 lg:grid-cols-2">
          <div>
            <Tag>{L.proofTag}</Tag>
            <h2 className="mt-4 text-3xl leading-[1.25] font-extrabold tracking-tight text-white sm:text-[2.6rem]">
              {L.proofTitle}
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-brand-100">{L.proofText}</p>
          </div>
          <div className="rounded-2xl bg-white p-2 shadow-[0_30px_60px_-30px_rgb(0_0_0/0.7)] sm:p-3">
            <div className="flex items-center gap-2 px-3 pt-2 pb-3">
              <IconShield size={18} className="text-brand-700" />
              <span className="text-sm font-bold text-ink">Audit trail</span>
              <span className="ml-auto rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-brand-200">
                ✓ Signed
              </span>
            </div>
            {L.proofItems.map((item, i) => (
              <div key={item} className="flex items-center gap-3 rounded-lg px-3 py-3 odd:bg-paper">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-700 text-white">
                  <IconCheck size={13} strokeWidth={2.8} />
                </span>
                <span className="font-semibold text-ink">{item}</span>
                {i === L.proofItems.length - 1 && (
                  <code className="ml-auto hidden truncate font-mono text-xs text-slate-400 sm:block">9f2c…a41e</code>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- FAQ ---------------- */}
      <section id="faq" className="scroll-mt-20">
        <div className="mx-auto max-w-3xl px-4 py-20 sm:px-6 sm:py-24">
          <div className="text-center">
            <Tag>{L.faqTag}</Tag>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-[2.6rem]">{L.faqTitle}</h2>
          </div>
          <div className="mt-10 space-y-3">
            {L.faqs.map((f, i) => (
              <details
                key={f.q}
                className="group rounded-xl border border-slate-200 bg-white px-5 open:border-brand-300 open:shadow-[0_12px_30px_-20px_rgb(5_36_28/0.4)] sm:px-6"
                open={i === 0}
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-left font-bold text-ink [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span className="grid size-7 shrink-0 place-items-center rounded-full bg-paper-dark text-brand-800 transition group-open:rotate-45 group-open:bg-amber-400 group-open:text-brand-950">
                    +
                  </span>
                </summary>
                <p className="-mt-1 pb-5 leading-relaxed text-slate-600">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- Final call to action ---------------- */}
      <section className="px-4 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 to-brand-950 px-6 py-14 text-center sm:px-12 sm:py-16">
          <div className="bg-grid pointer-events-none absolute inset-0" />
          <div className="pointer-events-none absolute -top-24 -right-16 size-72 rounded-full bg-amber-400/20 blur-3xl" />
          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-3xl leading-[1.25] font-extrabold tracking-tight text-white sm:text-4xl">
              {L.ctaTitle}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-lg text-brand-100">{L.ctaText}</p>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/signup" className="btn-gold">
                {L.ctaPrimary}
                <IconArrowRight size={18} />
              </Link>
              <Link href="/login" className="btn rounded-xl px-6 py-3.5 text-base text-white ring-1 ring-white/40 hover:bg-white/10">
                {t.login}
              </Link>
            </div>
            <p className="mt-4 text-sm text-brand-200">{L.heroNote}</p>
          </div>
        </div>
      </section>
    </>
  );
}
