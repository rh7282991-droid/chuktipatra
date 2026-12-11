"use client";

import { useState } from "react";

export interface MonthPoint {
  /** Short month name, e.g. "Dec". */
  label: string;
  /** Full label for the tooltip, e.g. "December 2026". */
  full: string;
  value: number;
}

export interface StatusRow {
  key: string;
  label: string;
  count: number;
  /** Shown after the count, e.g. "BDT 12,000". */
  amount?: string;
  /** Tailwind background class of the bar (status colour: the label carries the meaning). */
  bar: string;
}

/** Rounds the axis top up to a friendly number (1, 2, 2.5, 5 × 10ⁿ). */
function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** Income per month: one series, so one colour, with a hover tooltip on each bar. */
export function IncomeChart({
  title,
  hint,
  points,
  currency,
  locale,
  empty,
}: {
  title: string;
  hint: string;
  points: MonthPoint[];
  currency: string;
  locale: string;
  empty: string;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const max = niceMax(Math.max(...points.map((p) => p.value)));
  const fmt = (n: number) => `${currency} ${n.toLocaleString(locale, { maximumFractionDigits: 0 })}`;
  const short = (n: number) => n.toLocaleString(locale, { notation: "compact", maximumFractionDigits: 1 });
  const total = points.reduce((s, p) => s + p.value, 0);
  const ticks = [max, max / 2, 0];

  return (
    <section className="card">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
          <p className="mt-0.5 text-[13px] text-slate-500">{hint}</p>
        </div>
        {total > 0 && <p className="text-xl font-semibold text-ink tabular-nums">{fmt(total)}</p>}
      </div>

      {total === 0 ? (
        <p className="py-14 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <div className="mt-6 flex gap-3">
          {/* Y axis */}
          <div className="flex h-48 flex-col justify-between pb-6 text-right text-[11px] text-slate-400 tabular-nums">
            {ticks.map((t) => (
              <span key={t} className="-translate-y-1/2 leading-none">
                {short(t)}
              </span>
            ))}
          </div>
          <div className="relative flex-1">
            {/* Grid */}
            <div className="pointer-events-none absolute inset-x-0 top-0 h-42 border-b border-line">
              <div className="h-1/2 border-t border-dashed border-slate-200" />
              <div className="h-1/2 border-t border-dashed border-slate-200" />
            </div>
            <ul className="relative flex h-48 items-end gap-[2px]">
              {points.map((p, i) => {
                const h = (p.value / max) * 168;
                const on = hover === i;
                return (
                  <li
                    key={p.full}
                    className="relative flex h-full flex-1 flex-col items-center justify-end"
                    onMouseEnter={() => setHover(i)}
                    onMouseLeave={() => setHover(null)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                    tabIndex={0}
                    aria-label={`${p.full}: ${fmt(p.value)}`}
                  >
                    {on && (
                      <span
                        className="pointer-events-none absolute z-10 rounded-lg bg-ink px-2.5 py-1.5 text-center text-xs whitespace-nowrap text-white shadow-lg"
                        style={{ bottom: Math.max(h, 2) + 32 }}
                      >
                        <span className="block text-[11px] text-slate-300">{p.full}</span>
                        <span className="font-semibold tabular-nums">{fmt(p.value)}</span>
                      </span>
                    )}
                    <span
                      className={`w-full max-w-12 rounded-t-[4px] transition-colors ${on ? "bg-brand-700" : "bg-brand-500"}`}
                      style={{ height: p.value > 0 ? Math.max(h, 3) : 0 }}
                    />
                    <span className={`mt-2 h-4 text-[11px] leading-4 ${on ? "font-semibold text-ink" : "text-slate-500"}`}>{p.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

/** Counts by status as labelled horizontal bars (the label and number say what the colour means). */
export function StatusChart({ title, rows, empty }: { title: string; rows: StatusRow[]; empty: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <section className="card">
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      {total === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="mt-5 space-y-4">
          {rows.map((r) => (
            <li key={r.key} title={r.amount ? `${r.label}: ${r.count} · ${r.amount}` : `${r.label}: ${r.count}`}>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="font-medium text-slate-700">{r.label}</span>
                <span className="text-slate-500 tabular-nums">
                  <span className="font-semibold text-ink">{r.count}</span>
                  {r.amount ? ` · ${r.amount}` : ""}
                </span>
              </div>
              <div className="mt-1.5 h-2 rounded-full bg-paper-dark">
                <div className={`h-full rounded-full ${r.bar}`} style={{ width: r.count ? `${Math.max(3, (r.count / max) * 100)}%` : 0 }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
