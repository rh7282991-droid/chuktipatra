import Link from "next/link";
import { redirect } from "next/navigation";
import type { CSSProperties } from "react";
import { LinkDemo } from "@/components/link-demo";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";

const h2 = "text-3xl leading-[1.3] font-extrabold tracking-tight text-ink sm:text-[2.6rem]";
const wrap = "mx-auto max-w-6xl px-4 sm:px-6";

export default async function Home() {
  if (await getUser()) redirect("/dashboard");
  const { t } = await getDict();
  const L = t.landing;

  return (
    <>
      {/* ---------------- The promise, and the link itself to try ---------------- */}
      <section className="relative">
        <div className="absolute inset-x-0 top-0 bottom-28 bg-brand-800 lg:bottom-14" aria-hidden />
        <div className={`relative ${wrap} pt-12 sm:pt-16`}>
          <h1 className="text-[2.75rem] leading-[1.2] font-extrabold tracking-tight text-white sm:text-7xl sm:leading-[1.2] lg:text-[5rem]">
            {L.title}
          </h1>
          <div className="mt-6 grid gap-10 sm:mt-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14">
            <div>
              <p className="max-w-lg text-xl leading-relaxed text-brand-100">{L.text}</p>
              <Link
                href="/signup"
                className="mt-7 inline-block rounded-lg bg-white px-6 py-3.5 text-base font-bold text-brand-800 transition-colors hover:bg-brand-100"
              >
                {L.start}
              </Link>
            </div>
            <LinkDemo t={L.demo} />
          </div>
        </div>
      </section>

      {/* ---------------- How it works: three pictures ---------------- */}
      <section id="how" className="scroll-mt-16">
        <div className={`${wrap} py-20 sm:py-24`}>
          <h2 className={h2}>{L.how.title}</h2>
          <div className="mt-10 grid gap-10 md:grid-cols-3 md:gap-8">
            {(["price", "sign", "bill"] as const).map((k) => (
              <div key={k}>
                <StepPicture kind={k} total={L.how.paid} />
                <h3 className="mt-5 text-2xl font-bold text-ink">{L.how[k].title}</h3>
                <p className="mt-1.5 text-lg leading-relaxed text-slate-600">{L.how[k].text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- Why you need it ---------------- */}
      <section className="bg-brand-100">
        <div className={`${wrap} grid items-center gap-12 py-20 sm:py-24 lg:grid-cols-2 lg:gap-20`}>
          <div>
            <h2 className={h2}>{L.why.title}</h2>
            <dl className="mt-8 space-y-7">
              {L.why.items.map((w) => (
                <div key={w.title}>
                  <dt className="text-xl font-bold text-ink">{w.title}</dt>
                  <dd className="mt-1 text-lg leading-relaxed text-slate-700">{w.text}</dd>
                </div>
              ))}
            </dl>
          </div>
          <ProofSlip t={L.proof} />
        </div>
      </section>

      {/* ---------------- What else is in it ---------------- */}
      <section id="features" className="scroll-mt-16 bg-white">
        <div className={`${wrap} py-20 sm:py-24`}>
          <h2 className={h2}>{L.tools.title}</h2>
          <div className="mt-10 grid gap-x-8 gap-y-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
            <div>
              <DesignerPicture t={L.tools.designer} />
              <h3 className="mt-5 text-2xl font-bold text-ink">{L.tools.designer.title}</h3>
              <p className="mt-1.5 text-lg leading-relaxed text-slate-600">{L.tools.designer.text}</p>
            </div>
            <div>
              <InkPicture t={L.tools.ink} />
              <h3 className="mt-5 text-2xl font-bold text-ink">{L.tools.ink.title}</h3>
              <p className="mt-1.5 text-lg leading-relaxed text-slate-600">{L.tools.ink.text}</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- Questions ---------------- */}
      <section id="faq" className="scroll-mt-16">
        <div className={`${wrap} py-20 sm:py-24`}>
          <h2 className={h2}>{L.faq.title}</h2>
          <dl className="mt-10 grid gap-x-16 gap-y-9 md:grid-cols-2">
            {L.faq.items.map((f) => (
              <div key={f.q}>
                <dt className="text-xl leading-snug font-bold text-ink">{f.q}</dt>
                <dd className="mt-2 text-lg leading-relaxed text-slate-600">{f.a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* ---------------- Start ---------------- */}
      <section className="-mb-16 bg-brand-800 text-white">
        <div className={`${wrap} flex flex-col gap-8 py-16 sm:py-20 lg:flex-row lg:items-center lg:justify-between`}>
          <h2 className="max-w-2xl text-4xl leading-[1.3] font-extrabold tracking-tight sm:text-5xl sm:leading-[1.3]">{L.end}</h2>
          <Link
            href="/signup"
            className="shrink-0 rounded-lg bg-white px-8 py-4 text-center text-lg font-bold text-brand-800 transition-colors hover:bg-brand-100"
          >
            {L.start}
          </Link>
        </div>
      </section>
    </>
  );
}

/** One sheet per step: a price, a signature, a bill. */
function StepPicture({ kind, total }: { kind: "price" | "sign" | "bill"; total: string }) {
  const bar = (w: string) => <span className={`block h-2.5 rounded-full bg-slate-200 ${w}`} />;
  const ground = { price: "bg-brand-200", sign: "bg-brand-700", bill: "bg-brand-950" }[kind];
  return (
    <div className={`h-60 overflow-hidden rounded-xl px-8 pt-8 ${ground}`} aria-hidden>
      <div className="mx-auto h-full max-w-64 rounded-t-md bg-white px-6 pt-6">
        <div className="space-y-2.5">
          {bar("w-3/4")}
          {bar("w-full")}
        </div>
        {kind === "price" && (
          <div className="mt-6 border-t border-line pt-4">
            <p className="text-slate-600">{total}</p>
            <p className="text-3xl font-extrabold text-brand-800">৳৩৫,০০০</p>
          </div>
        )}
        {kind === "sign" && (
          <svg viewBox="0 0 200 84" className="mt-5 w-full">
            <path
              d="M16 54c12-32 29-44 34-32s-15 37 3 30 22-39 37-29-8 30 12 24 24-24 46-14 18 5 38-7"
              fill="none"
              stroke="#0f205a"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path d="M6 74h188" stroke="var(--color-brand-400)" strokeWidth="2" strokeDasharray="5 5" />
          </svg>
        )}
        {kind === "bill" && (
          <div className="mt-6 rounded-md bg-brand-700 px-4 py-4 text-white">
            <p className="text-brand-100">অগ্রিম</p>
            <p className="text-3xl font-extrabold">৳১৭,৫০০</p>
          </div>
        )}
      </div>
    </div>
  );
}

/** A page being arranged: one block is picked up, its place is marked. */
function DesignerPicture({ t }: { t: { heading: string; moving: string; colours: string } }) {
  const bar = (w: string) => <span className={`block h-2 rounded-full bg-slate-200 ${w}`} />;
  return (
    <div className="relative h-80 overflow-hidden rounded-xl bg-brand-700" aria-hidden>
      <div className="absolute top-8 left-6 h-96 w-[64%] rounded-t-md bg-white p-5 sm:left-12 sm:p-7">
        <p className="text-xl font-extrabold text-brand-800 sm:text-2xl">{t.heading}</p>
        <div className="mt-4 space-y-2.5">
          {bar("w-full")}
          {bar("w-4/5")}
        </div>
        <div className="mt-5 h-16 rounded border-2 border-dashed border-brand-400 bg-brand-50" />
        <div className="mt-5 space-y-2.5">
          {bar("w-11/12")}
          {bar("w-full")}
          {bar("w-3/5")}
        </div>
      </div>
      <div className="absolute top-[8.5rem] right-4 flex w-[56%] items-center gap-3 rounded-md bg-white px-4 py-4 shadow-[0_14px_28px_-10px_rgb(5_36_28/0.6)] ring-2 ring-brand-400 sm:right-16 sm:w-[48%]">
        <svg viewBox="0 0 10 16" className="h-5 shrink-0 text-slate-400">
          {[2, 8, 14].flatMap((y) => [2, 8].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.4" fill="currentColor" />))}
        </svg>
        <span className="font-bold text-ink">{t.moving}</span>
      </div>
      <div className="absolute right-4 bottom-6 flex items-center gap-2 rounded-md bg-brand-950 px-3.5 py-2.5 text-sm text-white sm:right-16">
        {t.colours}
        {["bg-brand-400", "bg-sky-500", "bg-seal-500", "bg-white"].map((c) => (
          <span key={c} className={`size-4 rounded-full ${c}`} />
        ))}
      </div>
    </div>
  );
}

/** The same signature twice: photographed on paper, then as clean ink. */
function InkPicture({ t }: { t: { photo: string; clean: string } }) {
  const ink = (
    <path
      d="M14 62c14-38 34-52 40-38s-18 44 4 36 26-46 44-34-10 36 14 28 28-28 54-16 22 6 46-8M30 78c50-8 112-10 160-6"
      fill="none"
      stroke="#0f205a"
      strokeWidth="3.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
  return (
    <div className="grid h-80 grid-rows-2 overflow-hidden rounded-xl text-sm" aria-hidden>
      <div className="relative bg-[#b9ab97]">
        <svg viewBox="0 0 400 160" preserveAspectRatio="xMidYMid slice" className="size-full">
          <path d="M40 22 372 4l14 170H54Z" fill="#8d806d" />
          <path d="M32 14 364-4l14 170H46Z" fill="#f4efe4" />
          <path d="M32 14 190 5 250 166H46Z" fill="#ded5c4" />
          <g transform="translate(92 34) rotate(-3)">{ink}</g>
        </svg>
        <span className="absolute bottom-3 left-4 rounded bg-brand-950 px-2 py-0.5 text-white">{t.photo}</span>
      </div>
      <div className="relative bg-brand-50">
        <svg viewBox="0 0 400 160" className="size-full">
          <g transform="translate(92 34)">{ink}</g>
        </svg>
        <span className="absolute bottom-3 left-4 rounded bg-brand-700 px-2 py-0.5 text-white">{t.clean}</span>
      </div>
    </div>
  );
}

/** The record kept with a signature, drawn as a torn-off slip with a red stamp. */
function ProofSlip({ t }: { t: { slip: string; rows: { k: string; v: string }[]; stamp: string; sample: string } }) {
  const teeth: CSSProperties = {
    maskImage:
      "conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg), linear-gradient(#000 0 0)",
    maskSize: "16px 8px, 100% calc(100% - 8px)",
    maskPosition: "bottom, top",
    maskRepeat: "repeat-x, no-repeat",
  };
  return (
    <div className="relative mx-auto w-full max-w-md">
      <div className="bg-white px-6 pt-7 pb-12 sm:px-8" style={{ ...teeth, transform: "none" }}>
        <p className="text-xl font-extrabold text-ink">{t.slip}</p>
        <dl className="mt-4 text-[15px]">
          {t.rows.map((r) => (
            <div key={r.k} className="flex justify-between gap-4 border-b border-dashed border-slate-300 py-2.5">
              <dt className="shrink-0 text-slate-600">{r.k}</dt>
              <dd className="min-w-0 text-right font-semibold break-words text-ink">{r.v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-sm text-slate-500">{t.sample}</p>
      </div>
      <span className="absolute right-6 bottom-6 rounded-md border-[3px] border-seal-600 px-3 py-1 text-lg font-extrabold text-seal-600 [transform:rotate(-8deg)]">
        {t.stamp}
      </span>
    </div>
  );
}
