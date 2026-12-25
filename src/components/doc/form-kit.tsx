"use client";

/**
 * Shared building blocks for the "new proposal / contract / invoice" forms:
 * steps that tick themselves off, a line-items table, and the total with the
 * button at the end.
 */

import type { ReactNode } from "react";
import { IconCheck, IconPlus, IconTrash } from "@/components/icons";
import { shortMoney } from "@/lib/format";
import type { Currency } from "@/lib/types";

/** One part of the form. Its number turns into a tick once the part is filled in. */
export function Step({
  n,
  title,
  hint,
  done = false,
  aside,
  children,
}: {
  n: number;
  title: string;
  hint?: string;
  done?: boolean;
  /** A small control at the end of the heading. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-line bg-white px-5 pt-5 pb-6 shadow-paper sm:px-7 sm:pt-6 sm:pb-7">
      <header className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-3">
        <span
          className={`grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold tabular-nums transition-colors ${done ? "bg-brand-700 text-white" : "bg-brand-100 text-brand-800"}`}
        >
          {done ? <IconCheck size={16} strokeWidth={2.8} /> : n}
        </span>
        <h2 className="min-w-0 font-display text-lg leading-tight font-bold text-ink">{title}</h2>
        {aside && <div className="ml-auto">{aside}</div>}
        {hint && <p className="w-full text-[13px] text-pretty text-slate-600">{hint}</p>}
      </header>
      {children}
    </section>
  );
}

/** The look of one answer in a row of ready answers. */
export const chip = (on: boolean) =>
  `h-11 rounded-lg px-4 text-sm font-semibold tabular-nums transition-colors ${
    on ? "bg-brand-800 text-white" : "bg-white text-slate-700 ring-1 ring-inset ring-slate-300/80 hover:bg-brand-50 hover:ring-brand-300"
  }`;

export function CurrencyToggle({ value, onChange, label }: { value: Currency; onChange: (c: Currency) => void; label: string }) {
  return (
    <div className="inline-flex rounded-lg bg-paper-dark p-1 text-[13px] font-semibold" role="radiogroup" aria-label={label}>
      {(["BDT", "USD"] as Currency[]).map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          onClick={() => onChange(c)}
          className={`rounded-md px-2 py-1.5 transition-colors sm:px-3 ${value === c ? "bg-white text-brand-800 shadow-[0_1px_2px_rgb(20_21_24/0.12)]" : "text-slate-600 hover:text-ink"}`}
        >
          {c === "BDT" ? "৳ BDT" : "$ USD"}
        </button>
      ))}
    </div>
  );
}

export interface Line {
  key: number;
  description: string;
  amount: string;
}
let nextKey = 1;
export const newLine = (description = "", amount = ""): Line => ({ key: nextKey++, description, amount });
export const linesTotal = (lines: Line[]) => lines.reduce((s, l) => s + (Number(l.amount) > 0 ? Number(l.amount) : 0), 0);
export const linesItems = (lines: Line[]) =>
  lines.filter((l) => l.description.trim() && Number(l.amount) > 0).map((l) => ({ description: l.description.trim(), amount: Number(l.amount) }));

/** Work on the left, money on the right, total at the bottom, like on the paper itself. */
export function LineItems({
  lines,
  setLines,
  currency,
  labels,
  placeholder,
  total = linesTotal(lines),
  children,
}: {
  lines: Line[];
  setLines: (fn: (ls: Line[]) => Line[]) => void;
  currency: Currency;
  labels: { itemDesc: string; itemAmount: string; remove: string; addItem: string; total: string };
  placeholder: string;
  /** When something is taken off or added on top of the lines. */
  total?: number;
  /** `SumRow`s between the lines and the total. */
  children?: ReactNode;
}) {
  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const cols = "grid-cols-[minmax(0,1fr)_6.5rem_2.75rem] sm:grid-cols-[minmax(0,1fr)_9.5rem_2.75rem]";
  return (
    <div className="overflow-hidden rounded-xl border border-line">
      <div className={`grid ${cols} bg-brand-50 py-2.5 text-[13px] font-semibold text-brand-900`}>
        <span className="px-4">{labels.itemDesc}</span>
        <span className="px-3 text-right">{labels.itemAmount}</span>
      </div>
      {lines.map((l, i) => (
        <div key={l.key} className={`grid ${cols} border-t border-line focus-within:bg-brand-50/40`}>
          <input
            aria-label={`${labels.itemDesc} ${i + 1}`}
            value={l.description}
            maxLength={300}
            onChange={(e) => update(l.key, { description: e.target.value })}
            placeholder={i === 0 ? placeholder : ""}
            className="min-w-0 bg-transparent px-4 py-3.5 text-base text-ink outline-none placeholder:text-slate-400 focus-visible:shadow-[inset_0_-2px_0_var(--color-brand-600)]"
          />
          <input
            aria-label={`${labels.itemAmount} ${i + 1}`}
            value={l.amount}
            inputMode="decimal"
            type="number"
            min="0"
            step="0.01"
            onChange={(e) => update(l.key, { amount: e.target.value })}
            placeholder="0"
            className={`min-w-0 bg-transparent px-3 py-3.5 text-right text-base font-semibold text-ink tabular-nums outline-none placeholder:font-normal placeholder:text-slate-400 focus-visible:shadow-[inset_0_-2px_0_var(--color-brand-600)] ${NO_SPIN}`}
          />
          <button
            type="button"
            onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [newLine()]))}
            className="grid place-items-center text-slate-400 transition-colors hover:bg-seal-50 hover:text-seal-600 focus-visible:-outline-offset-2"
            aria-label={`${labels.remove} ${i + 1}`}
            title={labels.remove}
          >
            <IconTrash size={16} />
          </button>
        </div>
      ))}
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4 border-t border-line bg-paper p-4">
        <button
          type="button"
          onClick={() => setLines((ls) => [...ls, newLine()])}
          disabled={lines.length >= 50}
          className="btn bg-brand-100 text-brand-800 hover:bg-brand-200"
        >
          <IconPlus size={15} strokeWidth={2.4} />
          {labels.addItem.replace(/^\+\s*/, "")}
        </button>
        <div className="w-full space-y-2.5 sm:ml-auto sm:w-64 sm:pr-1">
          {children}
          <p className={`flex items-baseline justify-between gap-4 text-sm font-semibold text-ink ${children ? "border-t border-line pt-3" : "pt-1"}`}>
            {labels.total}
            <b className="font-display text-xl leading-none font-bold tabular-nums">{shortMoney(total, currency)}</b>
          </p>
        </div>
      </div>
    </div>
  );
}

const NO_SPIN = "[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

/** A small figure to fill in above the total: a discount, VAT. */
export function SumRow({
  id,
  label,
  unit,
  value,
  onChange,
  max,
}: {
  id: string;
  label: string;
  unit: string;
  value: string;
  onChange: (v: string) => void;
  max?: number;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <label htmlFor={id} className="text-sm text-slate-600">
        {label}
      </label>
      <span className="flex h-10 w-28 items-center rounded-lg border border-slate-300/80 bg-white pr-3 focus-within:border-brand-600 focus-within:ring-[3px] focus-within:ring-brand-500/15">
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min="0"
          max={max}
          step="0.01"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="0"
          className={`h-full min-w-0 flex-1 bg-transparent pr-1.5 pl-3 text-right text-base font-semibold text-ink tabular-nums outline-none placeholder:font-normal placeholder:text-slate-400 ${NO_SPIN}`}
        />
        <span aria-hidden className="text-sm text-slate-500">
          {unit}
        </span>
      </span>
    </div>
  );
}

/** Folded-away settings most people never need. */
export function MoreOptions({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <details className="group rounded-2xl border border-line bg-white shadow-paper">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-2xl px-5 py-5 sm:px-7 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-display text-base font-bold text-ink">{title}</span>
          <span className="mt-0.5 block text-[13px] text-slate-600">{hint}</span>
        </span>
        <svg viewBox="0 0 12 12" className="size-4 text-slate-600 transition-transform group-open:rotate-180" aria-hidden>
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="space-y-5 border-t border-line px-5 py-6 sm:px-7">{children}</div>
    </details>
  );
}

/** The end of a form that has the whole page: what it adds up to, and the button. */
export function FormEnd({
  rows,
  note,
  error,
  submit,
  disabled,
  disabledHint,
}: {
  rows: { label: ReactNode; value: ReactNode }[];
  /** One line on what happens after the button. */
  note: string;
  error?: string;
  submit: ReactNode;
  disabled: boolean;
  disabledHint?: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-white px-5 py-5 shadow-paper sm:px-7">
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-seal-50 px-3 py-2 text-sm font-medium text-seal-700">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {rows.map((r, i) => (
            <div key={i}>
              <dt className="text-[13px] text-slate-600">{r.label}</dt>
              <dd className="mt-0.5 font-display text-2xl leading-tight font-bold text-ink tabular-nums">{r.value}</dd>
            </div>
          ))}
        </dl>
        <button disabled={disabled} className="btn-primary h-12 px-8 text-base sm:min-w-56">
          {submit}
        </button>
      </div>
      <p className="mt-3 text-[13px] text-pretty text-slate-600 sm:text-right">{disabled && disabledHint ? disabledHint : note}</p>
    </div>
  );
}
