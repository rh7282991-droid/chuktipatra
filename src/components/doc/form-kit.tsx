"use client";

/**
 * Shared building blocks for the "new proposal / contract / invoice" forms:
 * numbered steps, a one-line design choice that opens the gallery on demand,
 * a line-items table, and the summary card on the right.
 */

import { useState, type ReactNode } from "react";
import { TemplatePicker, type SavedTemplate } from "@/components/doc/template-picker";
import { IconCheck, IconTrash } from "@/components/icons";
import { INVOICE_TEMPLATES } from "@/lib/doc/invoice-templates";
import type { DocKind } from "@/lib/doc/model";
import { PROPOSAL_TEMPLATES } from "@/lib/doc/proposal-templates";
import { TEMPLATES } from "@/lib/doc/templates";
import { formatMoney } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import type { Currency } from "@/lib/types";

export function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="card p-0">
      <header className="flex items-start gap-3 border-b border-line px-5 py-4 sm:px-6">
        <span className="mt-px grid size-6 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white tabular-nums">{n}</span>
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
          {hint && <p className="mt-0.5 text-[13px] text-slate-500">{hint}</p>}
        </div>
      </header>
      <div className="px-5 py-5 sm:px-6">{children}</div>
    </section>
  );
}

/** The selected design in one line; the full gallery only when asked for. */
export function DesignChoice({
  value,
  onChange,
  kind,
  lang,
  t,
  mine,
}: {
  value: string;
  onChange: (id: string) => void;
  kind: DocKind;
  lang: Lang;
  t: Dict["builder"]["start"];
  mine: SavedTemplate[];
}) {
  const [open, setOpen] = useState(false);
  const metas = kind === "invoice" ? INVOICE_TEMPLATES : kind === "proposal" ? PROPOSAL_TEMPLATES : TEMPLATES;
  const name =
    value === "blank"
      ? t.blank
      : value.startsWith("u:")
        ? (mine.find((m) => `u:${m.id}` === value)?.name ?? "")
        : (metas.find((m) => m.id === value)?.name[lang] ?? "");

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700">
            <IconCheck size={16} strokeWidth={2.4} />
          </span>
          <div className="min-w-0">
            <p className="text-[13px] text-slate-500">{t.designPicked}</p>
            <p className="truncate text-sm font-semibold text-ink">{name}</p>
          </div>
        </div>
        <button type="button" onClick={() => setOpen((v) => !v)} className="btn-secondary h-9 py-0 text-[13px]">
          {open ? t.designClose : t.designChange}
        </button>
      </div>
      {open && (
        <div className="mt-5 border-t border-line pt-5">
          <TemplatePicker
            value={value}
            onChange={(id) => {
              onChange(id);
              setOpen(false);
            }}
            lang={lang}
            t={{ ...t, templateHint: t.designLater }}
            mine={mine}
            kind={kind}
          />
        </div>
      )}
    </div>
  );
}

export function CurrencyToggle({ value, onChange, label }: { value: Currency; onChange: (c: Currency) => void; label: string }) {
  return (
    <div className="inline-flex rounded-lg bg-paper-dark p-0.5 text-[13px] font-medium" role="radiogroup" aria-label={label}>
      {(["BDT", "USD"] as Currency[]).map((c) => (
        <button
          key={c}
          type="button"
          role="radio"
          aria-checked={value === c}
          onClick={() => onChange(c)}
          className={`rounded-md px-3 py-1 transition ${value === c ? "bg-white text-ink shadow-[0_1px_2px_rgb(20_21_24/0.08)]" : "text-slate-500 hover:text-ink"}`}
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

/** Work on the left, money on the right, total at the bottom. */
export function LineItems({
  lines,
  setLines,
  currency,
  labels,
  placeholder,
}: {
  lines: Line[];
  setLines: (fn: (ls: Line[]) => Line[]) => void;
  currency: Currency;
  labels: { itemDesc: string; itemAmount: string; remove: string; addItem: string; total: string };
  placeholder: string;
}) {
  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const cols = "grid-cols-[minmax(0,1fr)_6.5rem_2.25rem] sm:grid-cols-[minmax(0,1fr)_9rem_2.25rem]";
  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <div className={`grid ${cols} bg-paper px-3 py-2 text-[11px] font-semibold tracking-wide text-slate-500 uppercase`}>
        <span>{labels.itemDesc}</span>
        <span className="text-right">{labels.itemAmount}</span>
        <span />
      </div>
      {lines.map((l, i) => (
        <div key={l.key} className={`grid ${cols} items-center border-t border-line`}>
          <input
            aria-label={`${labels.itemDesc} ${i + 1}`}
            value={l.description}
            maxLength={300}
            onChange={(e) => update(l.key, { description: e.target.value })}
            placeholder={i === 0 ? placeholder : ""}
            className="min-w-0 bg-transparent px-3 py-2.5 text-sm outline-none placeholder:text-slate-400 focus:bg-brand-50/40"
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
            className="min-w-0 border-l border-line bg-transparent px-3 py-2.5 text-right text-sm tabular-nums outline-none focus:bg-brand-50/40"
          />
          <button
            type="button"
            onClick={() => setLines((ls) => (ls.length > 1 ? ls.filter((x) => x.key !== l.key) : [newLine()]))}
            className="grid h-full place-items-center text-slate-300 transition hover:bg-seal-50 hover:text-seal-600"
            aria-label={`${labels.remove} ${i + 1}`}
            title={labels.remove}
          >
            <IconTrash size={14} />
          </button>
        </div>
      ))}
      <div className="flex items-center justify-between border-t border-line bg-paper px-3 py-2.5">
        <button
          type="button"
          onClick={() => setLines((ls) => [...ls, newLine()])}
          disabled={lines.length >= 50}
          className="text-[13px] font-semibold text-brand-700 hover:underline"
        >
          {labels.addItem}
        </button>
        <p className="text-sm text-slate-500">
          {labels.total} <b className="ml-2 text-base font-semibold text-ink tabular-nums">{formatMoney(linesTotal(lines), currency)}</b>
        </p>
      </div>
    </div>
  );
}

/** Folded-away settings most people never need. */
export function MoreOptions({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return (
    <details className="group card p-0">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-[15px] font-semibold text-ink">{title}</span>
          <span className="block text-[13px] text-slate-500">{hint}</span>
        </span>
        <svg viewBox="0 0 12 12" className="size-3.5 text-slate-400 transition-transform group-open:rotate-180" aria-hidden>
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="space-y-5 border-t border-line px-5 py-5 sm:px-6">{children}</div>
    </details>
  );
}

/** The sticky card on the right: figures, what happens next, and the button. */
export function SummaryCard({
  title,
  rows,
  nextTitle,
  next,
  error,
  submit,
  disabled,
  disabledHint,
}: {
  title: string;
  rows: { label: ReactNode; value: ReactNode; strong?: boolean }[];
  nextTitle: string;
  next: string[];
  error?: string;
  submit: ReactNode;
  disabled: boolean;
  disabledHint?: string;
}) {
  return (
    <aside className="lg:sticky lg:top-8">
      <div className="card p-0">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        </div>
        <dl className="space-y-3 px-5 py-4 text-sm">
          {rows.map((r, i) => (
            <div key={i} className="flex justify-between gap-4">
              <dt className="shrink-0 text-slate-500">{r.label}</dt>
              <dd className={`min-w-0 truncate text-right text-ink tabular-nums ${r.strong ? "font-semibold" : "font-medium"}`}>{r.value}</dd>
            </div>
          ))}
        </dl>
        <div className="border-t border-line px-5 py-4">
          <p className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase">{nextTitle}</p>
          <ol className="mt-3 space-y-2.5">
            {next.map((s, i) => (
              <li key={i} className="flex gap-2.5 text-[13px] leading-snug text-slate-600">
                <span className="mt-px grid size-[18px] shrink-0 place-items-center rounded-full bg-paper-dark text-[10px] font-semibold text-slate-500 tabular-nums">
                  {i + 1}
                </span>
                {s}
              </li>
            ))}
          </ol>
        </div>
        <div className="border-t border-line px-5 py-4">
          {error && <p className="mb-3 rounded-lg bg-seal-50 px-3 py-2 text-[13px] font-medium text-seal-700">{error}</p>}
          <button disabled={disabled} className="btn-primary w-full py-2.5 disabled:opacity-40">
            {submit}
          </button>
          {disabled && disabledHint && <p className="mt-2 text-center text-xs text-slate-400">{disabledHint}</p>}
        </div>
      </div>
    </aside>
  );
}
