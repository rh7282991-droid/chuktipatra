"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties } from "react";
import signing from "@/assets/signing.jpg";
import type { Dict } from "@/lib/i18n";

const ORDER = ["price", "sign", "bill"] as const;
type Step = (typeof ORDER)[number];

const Line = ({ label, value }: { label: string; value: string }) => (
  <p className="flex justify-between gap-3 border-b border-line py-2.5 text-[15px] text-slate-600">
    <span>{label}</span>
    <span className="tabular-nums">{value}</span>
  </p>
);

/**
 * Landing: the fix, as the client's own phone. The three lines of text and the
 * phone share one state, so tapping either side moves the deal along.
 */
export function Solution({ t }: { t: Dict["landing"]["fix"] }) {
  const [step, setStep] = useState<Step>("price");
  const [signed, setSigned] = useState(false);

  const go = (s: Step) => {
    setSigned(false);
    setStep(s);
  };

  // Let the signature finish drawing, then show the bill it triggers.
  useEffect(() => {
    if (!signed) return;
    const id = setTimeout(() => {
      setSigned(false);
      setStep("bill");
    }, 1700);
    return () => clearTimeout(id);
  }, [signed]);

  const button = "w-full rounded-xl bg-brand-700 py-3.5 text-base font-bold text-white transition-colors hover:bg-brand-800";

  return (
    <section id="how" className="flex scroll-mt-16 flex-col-reverse bg-white lg:grid lg:min-h-[48rem] lg:grid-cols-2">
      {/* The photo, with the phone lying on the same table */}
      <div className="relative flex min-h-[40rem] items-center justify-center overflow-hidden py-14 lg:justify-start lg:pl-16 xl:pl-20">
        <Image
          src={signing}
          alt={t.photoAlt}
          fill
          placeholder="blur"
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover object-[30%_0%]"
        />
        <div className="relative w-[18.5rem] rounded-[2.6rem] bg-[#0b0d0d] p-2.5 shadow-[0_40px_70px_-20px_rgb(0_0_0/0.75)] ring-1 ring-white/20">
          <div className="flex h-[34rem] flex-col overflow-hidden rounded-[2rem] bg-white">
            <div className="bg-brand-800 px-5 pt-7 pb-5 text-white">
              <p className="text-sm text-brand-200">{t.job}</p>
              <p className="mt-0.5 text-2xl font-bold">{t.screens[step]}</p>
            </div>
            <div key={step} className="flex flex-1 flex-col px-5 py-4" aria-live="polite">
              {step === "price" && (
                <>
                  <Line label={t.design} value="৳২৮,০০০" />
                  <Line label={t.content} value="৳৭,০০০" />
                  <p className="mt-5 text-slate-600">{t.total}</p>
                  <p className="text-4xl font-extrabold text-ink">৳৩৫,০০০</p>
                  <button type="button" className={`${button} mt-auto`} onClick={() => go("sign")}>
                    {t.agree}
                  </button>
                </>
              )}
              {step === "sign" && (
                <>
                  {t.terms.map((x) => (
                    <Line key={x.k} label={x.k} value={x.v} />
                  ))}
                  <button
                    type="button"
                    disabled={signed}
                    onClick={() => setSigned(true)}
                    className="mt-auto grid h-40 w-full place-items-center rounded-xl border-2 border-dashed border-brand-400 bg-brand-50 text-base font-bold text-brand-800 transition-colors hover:border-brand-700 disabled:border-solid disabled:border-brand-200"
                  >
                    {signed ? (
                      <svg viewBox="0 0 160 60" className="h-24" role="img" aria-label={t.signed}>
                        <path
                          d="M8 44c10-26 24-36 28-26s-12 30 2 24 18-30 30-22-6 24 10 18 20-18 38-10 14 4 34-6M20 53c36-5 78-7 112-4"
                          fill="none"
                          stroke="#0f205a"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="animate-draw"
                          style={{ "--len": 420, "--delay": "0s" } as CSSProperties}
                        />
                      </svg>
                    ) : (
                      t.signHere
                    )}
                  </button>
                </>
              )}
              {step === "bill" && (
                <>
                  <Line label={t.total} value="৳৩৫,০০০" />
                  <p className="mt-5 text-slate-600">{t.advance}</p>
                  <p className="text-4xl font-extrabold text-brand-700">৳১৭,৫০০</p>
                  <p className="mt-5 rounded-xl bg-brand-50 px-4 py-3 text-[15px] leading-relaxed text-brand-900">{t.payTo}</p>
                  <button
                    type="button"
                    onClick={() => go("price")}
                    className="mt-auto w-full rounded-xl py-3.5 text-base font-bold text-brand-800 ring-1 ring-brand-300 transition-colors ring-inset hover:bg-brand-50"
                  >
                    {t.again}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* What is happening, one line each */}
      <div className="flex items-center px-4 py-16 sm:px-10 lg:px-16 xl:px-24">
        <div className="w-full max-w-lg">
          <h2 className="font-[family-name:var(--font-serif-bn)] text-4xl leading-[1.35] font-bold text-ink sm:text-[3.25rem]">
            {t.titleTop}
            <br />
            {t.titleBottom}
          </h2>
          <ol className="mt-10">
            {ORDER.map((k) => (
              <li key={k} className="border-t border-slate-200 last:border-b">
                <button
                  type="button"
                  onClick={() => go(k)}
                  aria-current={step === k ? "step" : undefined}
                  className={`block w-full py-5 text-left transition-colors ${
                    step === k ? "text-ink" : "text-slate-500 hover:text-ink"
                  }`}
                >
                  <span className="block text-2xl font-bold">{t.steps[k].title}</span>
                  <span
                    className={`grid text-lg leading-relaxed text-slate-600 transition-[grid-template-rows] duration-300 ${
                      step === k ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <span className="overflow-hidden">
                      <span className="block pt-1.5">{t.steps[k].text}</span>
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-slate-600">{t.note}</p>
        </div>
      </div>
    </section>
  );
}
