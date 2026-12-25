"use client";

import Link from "next/link";
import { useState } from "react";
import { shortMoney } from "@/lib/format";
import type { Currency } from "@/lib/types";

export interface MonthPoint {
  /** Short month name, e.g. "Dec". */
  label: string;
  /** Full label for the tooltip, e.g. "December 2026". */
  full: string;
  value: number;
}

export interface StatusRow {
  key: string;
  href: string;
  label: string;
  count: number;
  money: string;
  /** Tailwind background class (status colour: the label carries the meaning). */
  dot: string;
}

/**
 * Income per month. Every bar carries its own amount, so there is no axis to
 * read across to; this month stands out, the months before it are quieter.
 */
export function IncomeChart({
  title,
  hint,
  points,
  currency,
  empty,
}: {
  title: string;
  hint: string;
  points: MonthPoint[];
  currency: Currency;
  empty: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(...points.map((p) => p.value));
  const total = points.reduce((s, p) => s + p.value, 0);

  return (
    <section className="flex flex-col rounded-2xl border border-line bg-white p-5 shadow-paper sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        <p className="text-[13px] text-slate-500">
          {hint} {total > 0 && <span className="ml-1 font-display text-base font-bold text-ink tabular-nums">{shortMoney(total, currency)}</span>}
        </p>
      </div>

      {total === 0 ? (
        <p className="m-auto max-w-sm py-14 text-center text-sm leading-relaxed text-slate-500">{empty}</p>
      ) : (
        <ul className="mt-5 flex min-h-60 flex-1 items-stretch gap-2 sm:gap-4">
          {points.map((p, i) => {
            const now = i === points.length - 1;
            const on = hover === i;
            const money = shortMoney(p.value, currency);
            return (
              <li
                key={p.full}
                className="group flex min-w-0 flex-1 flex-col rounded-md"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                tabIndex={0}
                aria-label={`${p.full}: ${money}`}
              >
                {/* Room above the tallest bar for its amount. */}
                <div className="relative flex flex-1 items-end justify-center border-b border-line pt-7">
                  <div className="relative flex h-full w-full items-end justify-center">
                    <span
                      className={`w-full max-w-16 rounded-t-[4px] transition-colors ${now ? "bg-brand-700" : on ? "bg-brand-400" : "bg-brand-200"}`}
                      style={{ height: p.value > 0 ? `max(4px, ${(p.value / max) * 100}%)` : 0 }}
                    />
                    <span
                      className={`pointer-events-none absolute left-1/2 z-10 mb-1.5 -translate-x-1/2 whitespace-nowrap tabular-nums ${
                        on
                          ? "rounded-lg bg-ink px-2.5 py-1.5 text-center text-xs font-semibold text-white shadow-lg"
                          : `text-xs ${now ? "font-bold text-ink" : `text-slate-600 ${p.value > 0 ? "hidden sm:block" : "hidden"}`}`
                      }`}
                      style={{ bottom: `${(p.value / max) * 100}%` }}
                    >
                      {on && <span className="block text-[11px] font-normal text-slate-300">{p.full}</span>}
                      {money}
                    </span>
                  </div>
                </div>
                <span className={`mt-2 truncate text-center text-xs ${now ? "font-semibold text-ink" : "text-slate-500"}`}>{p.label}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** How a kind of paper is split over its states: one bar cut into shares, and a line for each that opens its list. */
export function StatusChart({ title, rows, empty, locale }: { title: string; rows: StatusRow[]; empty: string; locale: string }) {
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <section className="flex flex-1 flex-col rounded-2xl border border-line bg-white p-5 shadow-paper sm:p-6">
      <h2 className="text-base font-semibold text-ink">{title}</h2>
      {total === 0 ? (
        <p className="m-auto py-8 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <>
          <div aria-hidden className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full">
            {rows.map((r) => r.count > 0 && <span key={r.key} className={`min-w-2 ${r.dot}`} style={{ flexGrow: r.count, flexBasis: 0 }} />)}
          </div>
          <ul className="-mx-2 mt-3">
            {rows.map((r) => (
              <li key={r.key}>
                <Link href={r.href} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-[13px] transition-colors hover:bg-brand-50/60">
                  <span aria-hidden className={`size-2 shrink-0 rounded-full ${r.dot}`} />
                  <span className="font-medium text-slate-700">{r.label}</span>
                  <span className={`font-semibold ${r.count ? "text-ink" : "text-slate-400"}`}>{r.count.toLocaleString(locale)}</span>
                  {r.count > 0 && <span className="ml-auto text-right font-semibold text-slate-600 tabular-nums">{r.money}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
