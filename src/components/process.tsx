"use client";

import Image from "next/image";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import signing from "@/assets/signing.jpg";
import type { Dict } from "@/lib/i18n";

const ORDER = ["proposal", "contract", "invoice"] as const;
type Step = (typeof ORDER)[number];

const bn = (n: number) => n.toLocaleString("bn-BD");
const taka = (n: number) => `৳${bn(n)}`;
/** Reads a typed number in Bangla or English digits. */
const toNumber = (s: string) =>
  Number(s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d))).replace(/\D/g, "").slice(0, 8)) || 0;

const Line = ({ label, value }: { label: string; value: string }) => (
  <p className="flex justify-between gap-3 border-b border-line py-2.5 text-[15px] text-slate-600">
    <span className="shrink-0">{label}</span>
    <span className="min-w-0 truncate tabular-nums">{value}</span>
  </p>
);

const Field = ({ id, label, children }: { id: string; label: string; children: ReactNode }) => (
  <div>
    <label htmlFor={id} className="mb-1.5 block font-semibold text-slate-700">
      {label}
    </label>
    {children}
  </div>
);

/**
 * Landing: the whole job in one form — proposal, contract, invoice. What is
 * typed on one side shows up on the client's phone on the other. A sample:
 * nothing is sent or saved.
 */
export function Process({ t }: { t: Dict["landing"]["process"] }) {
  const [step, setStep] = useState<Step>("proposal");
  const [signed, setSigned] = useState(false);
  const [job, setJob] = useState(t.jobSample);
  const [price, setPrice] = useState("৩৫,০০০");
  const [percent, setPercent] = useState(50);
  const [work, setWork] = useState(t.workSample);
  const [days, setDays] = useState("২১");
  const [payTo, setPayTo] = useState(t.payToSample);

  const total = toNumber(price);
  const advance = Math.round((total * percent) / 100);
  const at = ORDER.indexOf(step);
  const go = (s: Step) => {
    setSigned(false);
    setStep(s);
  };

  // Let the signature finish drawing, then show the invoice it triggers.
  useEffect(() => {
    if (!signed) return;
    const id = setTimeout(() => {
      setSigned(false);
      setStep("invoice");
    }, 1700);
    return () => clearTimeout(id);
  }, [signed]);

  const phoneButton = "mt-auto w-full rounded-xl bg-brand-700 py-3.5 text-base font-bold text-white transition-colors hover:bg-brand-800";
  const nextButton = "rounded-lg bg-brand-700 px-5 py-3 text-base font-bold text-white transition-colors hover:bg-brand-800";

  const forms: Record<Step, ReactNode> = {
    proposal: (
      <>
        <Field id="pc-job" label={t.job}>
          <input id="pc-job" className="input" maxLength={40} value={job} onChange={(e) => setJob(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field id="pc-price" label={t.price}>
            <input
              id="pc-price"
              className="input tabular-nums"
              inputMode="numeric"
              maxLength={11}
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              onBlur={() => setPrice(bn(total))}
            />
          </Field>
          <Field id="pc-adv" label={t.advance}>
            <select id="pc-adv" className="input" value={percent} onChange={(e) => setPercent(Number(e.target.value))}>
              {[30, 50, 100].map((p) => (
                <option key={p} value={p}>
                  {bn(p)}%
                </option>
              ))}
            </select>
          </Field>
        </div>
        <button type="button" className={nextButton} onClick={() => go("contract")}>
          {t.toContract}
        </button>
      </>
    ),
    contract: (
      <>
        <Field id="pc-work" label={t.work}>
          <input id="pc-work" className="input" maxLength={60} value={work} onChange={(e) => setWork(e.target.value)} />
        </Field>
        <Field id="pc-days" label={t.days}>
          <input id="pc-days" className="input tabular-nums" inputMode="numeric" maxLength={3} value={days} onChange={(e) => setDays(e.target.value)} />
        </Field>
        <button type="button" className={nextButton} onClick={() => go("invoice")}>
          {t.toInvoice}
        </button>
      </>
    ),
    invoice: (
      <>
        <p className="rounded-lg bg-brand-50 px-4 py-3 leading-relaxed text-brand-900">
          {t.auto} <b className="tabular-nums">{taka(advance)}</b>
        </p>
        <Field id="pc-pay" label={t.payTo}>
          <input id="pc-pay" className="input" maxLength={40} value={payTo} onChange={(e) => setPayTo(e.target.value)} />
        </Field>
      </>
    ),
  };

  return (
    <section
      id="how"
      className="flex scroll-mt-16 flex-col-reverse bg-white lg:grid lg:min-h-[56rem] lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
    >
      {/* What the client gets, on a photo of a contract being signed */}
      <div className="relative flex min-h-[44rem] flex-col items-center justify-center overflow-hidden py-14">
        <Image
          src={signing}
          alt={t.photoAlt}
          fill
          placeholder="blur"
          sizes="(min-width: 1024px) 45vw, 100vw"
          className="object-cover object-[30%_0%]"
        />
        <p className="relative mb-4 rounded-full bg-[#0b0d0d] px-4 py-1.5 text-[15px] font-semibold text-white">{t.clientSees}</p>
        <div className="relative w-[18.5rem] rounded-[2.6rem] bg-[#0b0d0d] p-2.5 shadow-[0_40px_70px_-20px_rgb(0_0_0/0.75)] ring-1 ring-white/20">
          <div className="flex h-[34rem] flex-col overflow-hidden rounded-[2rem] bg-white">
            <div className="bg-brand-800 px-5 pt-7 pb-5 text-white">
              <p className="truncate text-sm text-brand-200">{job || t.job}</p>
              <p className="mt-0.5 text-2xl font-bold">{t.steps[step].name}</p>
            </div>
            <div className="flex flex-1 flex-col px-5 py-4">
              {step === "proposal" && (
                <>
                  <Line label={t.advance} value={`${bn(percent)}%`} />
                  <p className="mt-5 text-slate-600">{t.price}</p>
                  <p className="text-4xl font-extrabold text-ink tabular-nums">{taka(total)}</p>
                  <button type="button" className={phoneButton} onClick={() => go("contract")}>
                    {t.agree}
                  </button>
                </>
              )}
              {step === "contract" && (
                <>
                  <p className="border-b border-line pt-1 pb-3 text-[15px] leading-relaxed break-words text-slate-600">{work}</p>
                  <Line label={t.time} value={`${bn(toNumber(days))} ${t.day}`} />
                  <Line label={t.price} value={taka(total)} />
                  <button
                    type="button"
                    disabled={signed}
                    onClick={() => setSigned(true)}
                    className="mt-auto grid h-36 w-full place-items-center rounded-xl border-2 border-dashed border-brand-400 bg-brand-50 text-base font-bold text-brand-800 transition-colors hover:border-brand-700 disabled:border-solid disabled:border-brand-200"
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
              {step === "invoice" && (
                <>
                  <Line label={t.price} value={taka(total)} />
                  <p className="mt-5 text-slate-600">{t.due}</p>
                  <p className="text-4xl font-extrabold text-brand-700 tabular-nums">{taka(advance)}</p>
                  <p className="mt-5 rounded-xl bg-brand-50 px-4 py-3 text-[15px] leading-relaxed break-words text-brand-900">
                    {t.sendTo}
                    <b className="block">{payTo}</b>
                  </p>
                  <button
                    type="button"
                    onClick={() => go("proposal")}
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

      {/* The one form */}
      <div className="px-4 py-16 sm:px-10 lg:px-14 lg:py-20 xl:px-20">
        <div className="w-full max-w-xl">
          <h2 className="font-[family-name:var(--font-serif-bn)] text-4xl leading-[1.35] font-bold text-ink sm:text-5xl sm:leading-[1.35]">
            {t.title}
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-slate-600">{t.text}</p>
          <ol className="mt-9">
            {ORDER.map((k, i) => {
              const open = step === k;
              const done = i < at;
              return (
                <li key={k} className="relative pb-7 pl-14 last:pb-0">
                  {i < 2 && (
                    <span className={`absolute top-11 bottom-1 left-[1.2rem] w-0.5 ${done ? "bg-brand-700" : "bg-slate-200"}`} aria-hidden />
                  )}
                  <span
                    className={`absolute top-0 left-0 grid size-10 place-items-center rounded-full text-lg font-bold ${
                      open || done ? "bg-brand-700 text-white" : "bg-white text-slate-600 ring-2 ring-slate-300 ring-inset"
                    }`}
                    aria-hidden
                  >
                    {done ? "✓" : bn(i + 1)}
                  </span>
                  <button type="button" onClick={() => go(k)} aria-expanded={open} className="block w-full text-left">
                    <span className="block pt-1 text-2xl leading-tight font-bold text-ink">{t.steps[k].title}</span>
                    <span className="mt-1.5 block text-lg leading-relaxed text-slate-600">{t.steps[k].text}</span>
                  </button>
                  {open && <div className="mt-5 space-y-4">{forms[k]}</div>}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
