import Link from "next/link";
import { Arrow } from "@/components/stage-panel";

export type RoadStop = {
  href: string;
  label: string;
  money: string;
  count: string;
  dot: string;
  /** Money past its date, said in red beside the count. */
  late?: string;
};

/**
 * Where the freelancer's money is right now: in talks, waiting on an answer,
 * on a signature, on a payment, and at the end, received.
 */
export function MoneyRoad({ label, stops, received }: { label: string; stops: RoadStop[]; received: { href: string; label: string; money: string; before: string } }) {
  return (
    <nav
      aria-label={label}
      className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-paper min-[73.75rem]:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.35fr)]"
    >
      {stops.map((s, i) => (
        <Link
          key={s.href}
          href={s.href}
          className="relative flex min-w-0 flex-col bg-white px-4 py-4 text-ink transition-colors hover:bg-brand-50/60 focus-visible:-outline-offset-4 sm:px-5 sm:py-5"
        >
          {i > 0 && <Arrow wide />}
          <span className="flex items-center gap-2 text-[13px] font-medium text-slate-600">
            <span aria-hidden className={`size-2 shrink-0 rounded-full ${s.dot}`} />
            {s.label}
          </span>
          <span className="mt-3 font-display text-[1.35rem] leading-tight font-bold tabular-nums">{s.money}</span>
          <span className="mt-auto flex flex-wrap gap-x-2 pt-2 text-[13px] text-slate-500">
            {s.count}
            {s.late && <span className="font-semibold text-seal-700">{s.late}</span>}
          </span>
        </Link>
      ))}
      <Link
        href={received.href}
        className="relative col-span-2 flex min-w-0 flex-col bg-brand-800 px-4 py-4 text-white transition-colors hover:bg-brand-900 focus-visible:-outline-offset-4 focus-visible:outline-white sm:px-5 sm:py-5 min-[73.75rem]:col-span-1 min-[73.75rem]:pl-7"
      >
        <Arrow wide />
        <span className="text-[13px] font-medium text-brand-100">{received.label}</span>
        <span className="mt-2.5 font-display text-[1.75rem] leading-tight font-bold tabular-nums">{received.money}</span>
        <span className="mt-auto pt-2 text-[13px] text-brand-100">{received.before}</span>
      </Link>
    </nav>
  );
}
