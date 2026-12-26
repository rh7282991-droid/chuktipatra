import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import waiting from "@/assets/waiting-for-payment.jpg";
import { Process } from "@/components/process";
import { IconCheck } from "@/components/icons";
import { getDict } from "@/lib/i18n";
import { getPlans } from "@/lib/plan";
import { publicPage, siteData } from "@/lib/seo";
import { getUser } from "@/lib/supabase/server";

const serif = "font-[family-name:var(--font-serif-bn)] font-bold";

const ABOUT = "ফ্রিল্যান্সার আর ছোট এজেন্সির জন্য। প্রপোজাল পাঠান, ক্লায়েন্টকে দিয়ে মোবাইলেই কন্ট্রাক্ট সাইন করান, অ্যাডভান্সের ইনভয়েস পাঠান। ফ্রিতেই শুরু করা যায়।";

export const metadata: Metadata = publicPage({
  path: "/",
  title: "চুক্তিপত্র (Chuktipatra): অনলাইন কন্ট্রাক্ট, প্রপোজাল আর ইনভয়েস",
  description: ABOUT,
});

/** One problem, one fix, one button. */
export default async function Home() {
  if (await getUser()) redirect("/dashboard");
  const { t } = await getDict();
  const L = t.landing;
  const saved = (await getPlans()).filter((p) => p.active);
  // The prices the admin has set; the written ones only until the database has any.
  const plans = saved.length
    ? saved.map((p) => ({
        id: p.id,
        name: p.name,
        who: p.tagline,
        price: `৳${p.price.toLocaleString("bn-BD")}`,
        free: !p.price,
        items: p.points,
      }))
    : (["starter", "business"] as const).map((id) => ({ id, free: false, ...L.plans[id] }));

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: siteData(ABOUT, saved) }} />
      {/* ---------------- The problem ---------------- */}
      <section className="relative overflow-hidden bg-[#070808] text-white">
        <div className="relative h-[21rem] sm:h-[30rem] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[74%]">
          <Image
            src={waiting}
            alt={L.photoAlt}
            fill
            preload
            placeholder="blur"
            sizes="(min-width: 1024px) 74vw, 100vw"
            className="object-cover object-[55%_22%] lg:object-[50%_30%]"
          />
          <div className="absolute inset-0 bg-linear-to-t from-[#070808] via-transparent to-transparent lg:bg-linear-to-r lg:via-[#070808]/30 lg:via-25%" />
        </div>

        <div className="relative mx-auto flex max-w-6xl flex-col gap-12 px-4 pb-14 sm:px-6 lg:min-h-[min(50rem,calc(100svh-4rem))] lg:flex-row lg:items-end lg:justify-between lg:pt-20 lg:pb-20">
          <div className="-mt-10 lg:mt-0 lg:self-center">
            <h1 className={`${serif} text-[3.4rem] leading-[1.25] sm:text-8xl sm:leading-[1.25] xl:text-[6.5rem]`}>
              {L.titleTop}
              <br />
              {L.titleBottom}
            </h1>
            <p className="mt-6 max-w-md text-xl leading-relaxed text-white/80">{L.text}</p>
            <Link
              href="/signup"
              className="mt-9 inline-block rounded-xl bg-white px-8 py-4 text-lg font-bold text-brand-900 transition-colors hover:bg-brand-100"
            >
              {L.start}
            </Link>
            <p className="mt-4 text-white/70">{plans.some((p) => p.free) ? L.fromFree : L.from}</p>
          </div>

          {/* The chat every freelancer knows */}
          <ol className="flex w-full max-w-xs flex-col gap-2.5 text-[15px] lg:mb-2" aria-label={L.chatLabel}>
            {L.chat.map((m, i) => (
              <li key={i} className={`flex flex-col ${m.me ? "items-end" : "items-start"}`}>
                {m.when && <span className="mt-2 mb-1.5 self-center text-sm text-white/60">{m.when}</span>}
                <span className={`rounded-2xl px-4 py-2.5 ${m.me ? "rounded-br-md bg-brand-600 text-white" : "rounded-bl-md bg-white text-ink"}`}>
                  {m.text}
                </span>
                {m.seen && <span className="mt-1.5 text-sm text-white/60">{m.seen}</span>}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- The fix: one form, three steps ---------------- */}
      <Process t={L.process} />

      {/* ---------------- Plans ---------------- */}
      <section id="pricing" className="scroll-mt-16 bg-brand-50">
        <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <h2 className={`${serif} text-4xl text-ink sm:text-5xl`}>{L.plans.title}</h2>
          <div
            className={`mt-10 grid overflow-hidden rounded-3xl ${plans.length === 2 ? "md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]" : plans.length > 2 ? "md:grid-cols-2 lg:grid-cols-3" : ""}`}
          >
            {plans.map((plan, i) => {
              const dark = i === plans.length - 1;
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col p-7 sm:p-11 ${dark ? "bg-brand-800 text-white" : "bg-white text-ink"} ${i > 0 && !dark ? "border-line max-md:border-t md:border-l" : ""}`}
                >
                  <h3 className="text-2xl font-bold">{plan.name}</h3>
                  <p className={`mt-1 text-lg leading-relaxed ${plans.length > 2 ? "lg:min-h-[2lh]" : ""} ${dark ? "text-brand-100" : "text-slate-600"}`}>
                    {plan.who}
                  </p>
                  <p className="mt-7 flex items-baseline gap-3">
                    <span className={`${serif} text-6xl ${plans.length > 2 ? "" : "sm:text-7xl"}`}>{plan.price}</span>
                    {!plan.free && <span className={`text-lg ${dark ? "text-brand-100" : "text-slate-600"}`}>{L.plans.month}</span>}
                  </p>
                  <ul className="mt-8 mb-10 space-y-3 text-lg">
                    {plan.items.map((x) => (
                      <li key={x} className="flex gap-3">
                        <IconCheck size={20} strokeWidth={2.4} className={`mt-1 shrink-0 ${dark ? "text-brand-300" : "text-brand-600"}`} />
                        {x}
                      </li>
                    ))}
                  </ul>
                  <Link
                    href={plan.free ? "/signup" : `/signup?next=${encodeURIComponent(`/plan?plan=${plan.id}`)}`}
                    className={`mt-auto block rounded-xl py-4 text-center text-lg font-bold transition-colors ${
                      dark ? "bg-white text-brand-900 hover:bg-brand-100" : "bg-brand-700 text-white hover:bg-brand-800"
                    }`}
                  >
                    {plan.free ? L.plans.takeFree : `${plan.name} ${L.plans.take}`}
                  </Link>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------------- Start ---------------- */}
      <section className="-mb-16 bg-brand-900 text-white">
        <div className="mx-auto max-w-6xl px-4 py-24 text-center sm:px-6 sm:py-32">
          <h2 className={`${serif} text-4xl leading-[1.4] sm:text-6xl sm:leading-[1.4]`}>{L.end}</h2>
          <Link
            href="/signup"
            className="mt-10 inline-block rounded-xl bg-white px-8 py-4 text-lg font-bold text-brand-900 transition-colors hover:bg-brand-100"
          >
            {L.start}
          </Link>
        </div>
      </section>
    </>
  );
}
