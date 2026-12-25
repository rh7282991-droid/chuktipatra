"use client";

/* eslint-disable @next/next/no-img-element -- local data URL preview */
import { useActionState, useRef, useState } from "react";
import { requestPlan, type PlanState } from "@/app/actions/plan";
import { IconCheck, IconPlus } from "@/components/icons";
import { shortMoney } from "@/lib/format";
import { resizeImage } from "@/lib/image-resize";
import type { PayMethod, Plan } from "@/lib/plan";
import { planText, put } from "@/lib/plan-text";

const t = planText.buy;
const MONTHS = [1, 3, 6, 12];
const bn = (n: number) => n.toLocaleString("bn-BD");

/** Choose a package, send the money, then send the proof: one page from top to bottom. */
export function BuyForm({
  plans,
  methods,
  note,
  initial,
  current,
}: {
  plans: Plan[];
  methods: PayMethod[];
  note: string;
  initial: string;
  current: string | null;
}) {
  const [state, action, pending] = useActionState<PlanState, FormData>(requestPlan, {});
  const [plan, setPlan] = useState(initial);
  const [months, setMonths] = useState(1);
  const [method, setMethod] = useState(methods[0]?.name ?? "");
  // Kept here, so an error doesn't empty the boxes.
  const [trx, setTrx] = useState("");
  const [sender, setSender] = useState("");
  const [shot, setShot] = useState<string | null>(null);
  const [badShot, setBadShot] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const picked = plans.find((p) => p.id === plan) ?? plans[0];
  const total = shortMoney(picked.price * months, "BDT");

  return (
    <form action={action} onReset={(e) => e.preventDefault()} className="overflow-hidden rounded-2xl border border-line bg-white shadow-paper">
      <input type="hidden" name="plan" value={picked.id} />
      <input type="hidden" name="months" value={months} />
      <input type="hidden" name="method" value={method} />
      <input type="hidden" name="screenshot" value={shot ?? ""} />

      <fieldset className="p-5 sm:p-7">
        <legend className="float-left mb-4 w-full font-display text-lg font-bold">{t.pick}</legend>
        <div className="clear-left grid gap-3 sm:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))]">
          {plans.map((p) => {
            const on = p.id === picked.id;
            return (
              <label
                key={p.id}
                className={`relative flex cursor-pointer flex-col rounded-xl p-5 ring-inset transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-500 ${
                  on ? "bg-brand-800 text-white" : "bg-paper ring-1 ring-line hover:bg-brand-50"
                }`}
              >
                <input type="radio" name="pick" checked={on} onChange={() => setPlan(p.id)} className="sr-only" />
                <span className="flex items-center justify-between gap-2">
                  <span className="text-base font-bold">{p.name}</span>
                  {p.id === current && (
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${on ? "bg-white/15" : "bg-brand-100 text-brand-800"}`}>
                      {t.current}
                    </span>
                  )}
                </span>
                <span className="mt-2 flex items-baseline gap-2">
                  <span className="font-display text-3xl font-bold tabular-nums">{shortMoney(p.price, "BDT")}</span>
                  <span className={`text-sm ${on ? "text-brand-100" : "text-slate-600"}`}>{t.perMonth}</span>
                </span>
                <span className={`mt-4 space-y-1.5 text-sm ${on ? "text-brand-50" : "text-slate-700"}`}>
                  {p.points.map((x) => (
                    <span key={x} className="flex gap-2">
                      <IconCheck size={16} strokeWidth={2.4} className={`mt-0.5 shrink-0 ${on ? "text-brand-300" : "text-brand-600"}`} />
                      {x}
                    </span>
                  ))}
                </span>
              </label>
            );
          })}
        </div>

        <div className="mt-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
          <div role="group" aria-label={t.months}>
            <p className="label">{t.months}</p>
            <div className="flex rounded-lg bg-paper-dark p-1">
              {MONTHS.map((m) => (
                <button
                  key={m}
                  type="button"
                  aria-pressed={m === months}
                  onClick={() => setMonths(m)}
                  className={`rounded-md px-3.5 py-2 text-sm font-semibold whitespace-nowrap transition-colors ${m === months ? "bg-white text-ink shadow-sm" : "text-slate-600 hover:text-ink"}`}
                >
                  {put(t.month, { n: bn(m) })}
                </button>
              ))}
            </div>
          </div>
          <p className="sm:text-right" aria-live="polite">
            <span className="block text-sm text-slate-600">{t.total}</span>
            <span className="font-display text-4xl leading-tight font-bold text-ink tabular-nums">{total}</span>
          </p>
        </div>
        {current === picked.id && <p className="mt-4 text-sm text-slate-600">{t.renew}</p>}
      </fieldset>

      <div className="grid border-t border-line lg:grid-cols-2 lg:divide-x lg:divide-line">
        <section className="bg-brand-50 p-5 sm:p-7">
          <h2 className="font-display text-lg font-bold">{t.send}</h2>
          <p className="mt-1 text-sm text-pretty text-slate-600">{t.sendHelp}</p>
          <ul className="mt-5 space-y-2.5">
            {methods.map((m) => (
              <li key={m.name}>
                <label
                  className={`flex cursor-pointer items-center gap-3.5 rounded-xl bg-white p-4 ring-inset has-focus-visible:outline-2 has-focus-visible:outline-brand-500 ${m.name === method ? "ring-2 ring-brand-700" : "ring-1 ring-line"}`}
                >
                  <input
                    type="radio"
                    name="pick_method"
                    checked={m.name === method}
                    onChange={() => setMethod(m.name)}
                    className="size-4.5 shrink-0 accent-brand-700"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm text-slate-600">
                      <b className="font-semibold text-ink">{m.name}</b>
                      {m.kind && <span className="ml-2">{m.kind}</span>}
                    </span>
                    <span className="mt-0.5 block font-display text-xl font-bold break-all tabular-nums">{m.number}</span>
                  </span>
                  <Copy text={m.number} />
                </label>
              </li>
            ))}
          </ul>
          {note && <p className="mt-4 text-sm whitespace-pre-line text-slate-700">{note}</p>}
        </section>

        <section className="space-y-4 p-5 sm:p-7">
          <h2 className="font-display text-lg font-bold">{t.proof}</h2>
          <div>
            <label htmlFor="trx" className="label">
              {t.trx}
            </label>
            <input
              id="trx"
              name="trx_id"
              required
              value={trx}
              onChange={(e) => setTrx(e.target.value)}
              maxLength={40}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              className="input font-semibold uppercase"
              aria-describedby="trx-help"
            />
            <p id="trx-help" className="hint">
              {t.trxHelp}
            </p>
          </div>
          <div>
            <label htmlFor="sender" className="label">
              {t.sender}
            </label>
            <input
              id="sender"
              name="sender"
              required
              value={sender}
              onChange={(e) => setSender(e.target.value)}
              maxLength={40}
              inputMode="tel"
              placeholder="01XXXXXXXXX"
              className="input"
            />
          </div>
          <div>
            <p className="label">{t.screenshot}</p>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => file.current?.click()}
                aria-label={`${t.screenshot}: ${shot ? t.change : t.choose}`}
                className="grid h-24 w-20 shrink-0 place-items-center overflow-hidden rounded-lg border border-dashed border-slate-300 bg-paper text-slate-500 hover:bg-brand-50"
              >
                {shot ? <img src={shot} alt="" className="size-full object-cover" /> : <IconPlus size={22} />}
              </button>
              <div className="min-w-0">
                <div className="flex gap-2">
                  <button type="button" onClick={() => file.current?.click()} className="btn-secondary px-3.5 py-1.5 text-[13px]">
                    {shot ? t.change : t.choose}
                  </button>
                  {shot && (
                    <button
                      type="button"
                      onClick={() => setShot(null)}
                      className="rounded-lg px-3 py-1.5 text-[13px] font-semibold text-seal-700 hover:bg-seal-50"
                    >
                      {t.remove}
                    </button>
                  )}
                </div>
                <p className="hint">{t.screenshotHelp}</p>
                {badShot && (
                  <p role="alert" className="mt-1.5 text-[13px] font-medium text-seal-700">
                    {t.badImage}
                  </p>
                )}
              </div>
            </div>
            <input
              ref={file}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label={t.screenshot}
              onChange={async (e) => {
                const chosen = e.target.files?.[0];
                e.target.value = "";
                if (!chosen) return;
                try {
                  setShot(await resizeImage(chosen, 1600, 700_000));
                  setBadShot(false);
                } catch {
                  setBadShot(true);
                }
              }}
            />
          </div>
          {state.error && !pending && (
            <p role="alert" className="rounded-lg bg-seal-50 px-3.5 py-2.5 text-sm font-medium text-seal-700">
              {state.error}
            </p>
          )}
          <button disabled={pending} className="btn-primary h-12 w-full text-base">
            {pending ? t.sending : `${t.submit} (${total})`}
          </button>
        </section>
      </div>
    </form>
  );
}

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          window.prompt("", text);
        }
      }}
      className="btn-secondary px-3 py-1.5 text-[13px]"
    >
      {done ? t.copied : t.copy}
    </button>
  );
}
