"use client";

import { useEffect, useState, type CSSProperties } from "react";
import type { Dict } from "@/lib/i18n";

type Step = "proposal" | "contract" | "invoice";

const Line = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <p className={`flex justify-between gap-4 py-1.5 ${strong ? "font-bold text-ink" : "text-slate-600"}`}>
    <span>{label}</span>
    <span className="tabular-nums">{value}</span>
  </p>
);

/**
 * Landing hero: a working sample of the link a client gets. Agree, sign, and
 * the same page turns into the advance invoice. Nothing is sent or saved.
 */
export function LinkDemo({ t }: { t: Dict["landing"]["demo"] }) {
  const [step, setStep] = useState<Step>("proposal");
  const [signed, setSigned] = useState(false);

  // Let the signature finish drawing, then show what it triggers.
  useEffect(() => {
    if (!signed) return;
    const id = setTimeout(() => setStep("invoice"), 1500);
    return () => clearTimeout(id);
  }, [signed]);

  const doc = t[step];
  const action = "w-full rounded-lg bg-brand-700 px-4 py-3 text-base font-bold text-white transition-colors hover:bg-brand-800";

  return (
    <div className="overflow-hidden rounded-2xl bg-white text-ink shadow-[0_18px_40px_-20px_rgb(5_36_28/0.5)]">
      {/* The one thing that never changes: the link */}
      <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 text-sm sm:px-6">
        <p className="flex min-w-0 items-center gap-2 text-slate-600">
          <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-brand-700" aria-hidden>
            <path
              d="M6.5 9.5 9.5 6.5M7 4.5l1.6-1.6a2.8 2.8 0 0 1 4 4L11 8.5M9 11.5l-1.6 1.6a2.8 2.8 0 0 1-4-4L5 7.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>
          <span className="truncate">{t.link}</span>
        </p>
        <span className="shrink-0 text-slate-500">{t.sample}</span>
      </div>

      <div className="grid sm:min-h-[19rem] sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" aria-live="polite">
        {/* The document */}
        <div className="px-5 py-5 sm:px-8 sm:py-7">
          <p className="text-2xl font-extrabold">{doc.title}</p>
          <p className="mt-1 text-sm text-slate-500">{t.job}</p>
          <div className="mt-4 text-[15px]">
            {step === "proposal" && (
              <>
                <Line label={t.design} value="৳২৮,০০০" />
                <Line label={t.content} value="৳৭,০০০" />
                <div className="mt-1 border-t border-line pt-1">
                  <Line label={t.total} value="৳৩৫,০০০" strong />
                </div>
              </>
            )}
            {step === "contract" && (
              <ul className="space-y-2 leading-relaxed text-slate-600">
                {t.terms.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
            )}
            {step === "invoice" && (
              <>
                <Line label={t.total} value="৳৩৫,০০০" />
                <Line label={t.advance} value="৳১৭,৫০০" />
                <div className="mt-1 border-t border-line pt-1">
                  <Line label={t.due} value="৳১৭,৫০০" strong />
                </div>
              </>
            )}
          </div>
        </div>

        {/* What the client does here */}
        <div className="flex flex-col justify-end gap-3 bg-brand-50 px-5 py-5 sm:px-6 sm:py-7">
          <p className="leading-relaxed text-slate-700 sm:mb-auto">{doc.note}</p>
          {step === "proposal" && (
            <button type="button" className={action} onClick={() => setStep("contract")}>
              {t.agree}
            </button>
          )}
          {step === "contract" && (
            <button
              type="button"
              onClick={() => setSigned(true)}
              disabled={signed}
              className="relative h-24 w-full rounded-lg border-2 border-dashed border-brand-400 bg-white text-base font-bold text-brand-800 transition-colors hover:border-brand-700 disabled:border-solid disabled:border-brand-200"
            >
              {signed ? (
                <svg viewBox="0 0 160 60" className="mx-auto h-16" role="img" aria-label={t.signed}>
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
                t.sign
              )}
            </button>
          )}
          {step === "invoice" && (
            <button
              type="button"
              onClick={() => {
                setSigned(false);
                setStep("proposal");
              }}
              className="w-full rounded-lg bg-white px-4 py-3 text-base font-bold text-brand-800 ring-1 ring-brand-300 transition-colors ring-inset hover:bg-brand-100"
            >
              {t.again}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
