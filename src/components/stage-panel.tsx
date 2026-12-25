import Link from "next/link";
import type { DragEvent, ReactNode } from "react";
import { IconArrowRight } from "@/components/icons";

export type StageCell = {
  key: string;
  href: string;
  label: string;
  count: string;
  /** Left out where the stops hold no money. */
  money?: string;
  /** A second, quieter figure at the end of the money line. */
  extra?: string;
  dot?: string;
  active: boolean;
  /** Follows on from the stage before it: draws the arrow between them. */
  next?: boolean;
  /** Set while a row is being dragged: this stop takes it, and it is held over it. */
  drop?: { over: boolean; onOver: (e: DragEvent) => void; onLeave: () => void; onDrop: (e: DragEvent) => void };
};

const COLS: Record<number, string> = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "sm:grid-cols-3 min-[73.75rem]:grid-cols-6" };

/**
 * The road of a paper, draft to done, with the count and money resting at each
 * stop. It is also the filter: choosing a stop lists only what rests there.
 */
export function StagePanel({ label, cells }: { label: string; cells: StageCell[] }) {
  return (
    <nav aria-label={label} className={`grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-paper ${COLS[cells.length] ?? ""}`}>
      {cells.map((c, i) => (
        <Link
          key={c.key}
          href={c.href}
          scroll={false}
          aria-current={c.active ? "page" : undefined}
          onDragOver={c.drop?.onOver}
          onDragLeave={c.drop?.onLeave}
          onDrop={c.drop?.onDrop}
          className={`relative flex min-w-0 flex-col px-4 py-4 transition-colors focus-visible:-outline-offset-4 sm:px-6 sm:py-5 ${
            i === 0 && cells.length % 2 ? "col-span-2 lg:col-span-1" : ""
          } ${c.active ? "bg-brand-800 text-white focus-visible:outline-white" : "bg-white text-ink hover:bg-brand-50/60"} ${
            c.drop ? `outline-2 -outline-offset-6 outline-dashed ${c.drop.over ? "outline-brand-500" : c.active ? "outline-white/40" : "outline-brand-200"}` : ""
          } ${c.drop?.over && !c.active ? "bg-brand-100" : ""} ${cells.length === 6 ? "min-[73.75rem]:px-5" : ""}`}
        >
          {c.next && <Arrow wide={cells.length === 6} />}
          <span className={`flex items-center gap-2 text-[13px] font-medium ${c.active ? "text-brand-100" : "text-slate-600"}`}>
            {c.dot && <span aria-hidden className={`size-2 shrink-0 rounded-full ${c.dot} ${c.active ? "ring-2 ring-white/40" : ""}`} />}
            {c.label}
          </span>
          <span className="mt-3 font-display text-[2rem] leading-none font-bold tabular-nums">{c.count}</span>
          {c.money !== undefined && (
            <span className={`mt-3 flex flex-wrap items-baseline justify-between gap-x-3 text-sm font-semibold tabular-nums ${c.active ? "text-brand-100" : "text-slate-500"}`}>
              {c.money}
              {c.extra && <span className="text-[13px] font-medium">{c.extra}</span>}
            </span>
          )}
        </Link>
      ))}
    </nav>
  );
}

/** Only where all the stops stand in one row. */
export function Arrow({ wide }: { wide: boolean }): ReactNode {
  return (
    <span
      aria-hidden
      className={`pointer-events-none absolute top-1/2 left-0 z-10 hidden size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-line bg-white text-slate-500 ${wide ? "min-[73.75rem]:grid" : "lg:grid"}`}
    >
      <IconArrowRight size={13} />
    </span>
  );
}
