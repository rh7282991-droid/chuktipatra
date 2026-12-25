import Link from "next/link";
import type { DragEvent, ReactNode } from "react";
import { IconArrowRight } from "@/components/icons";

/** Where a paper stands: not out yet, with the client, late, done, or closed without a deal. "lead" and "offer" are for people and deals. */
export type Tone = "lead" | "offer" | "draft" | "wait" | "late" | "done" | "closed";

const PLAIN = { sheet: "fill-paper stroke-slate-300", fold: "stroke-slate-300", lines: "stroke-slate-300" };
export const TONE: Record<Tone, { bar: string; text: string; sheet: string; fold: string; lines: string }> = {
  lead: { bar: "bg-sky-500", text: "text-sky-800", ...PLAIN },
  offer: { bar: "bg-violet-500", text: "text-violet-800", ...PLAIN },
  draft: { bar: "bg-slate-400", text: "text-slate-700", ...PLAIN },
  wait: { bar: "bg-amber-500", text: "text-amber-800", sheet: "fill-white stroke-amber-400", fold: "stroke-amber-400", lines: "stroke-slate-300" },
  late: { bar: "bg-seal-500", text: "text-seal-700", sheet: "fill-white stroke-seal-500", fold: "stroke-seal-500", lines: "stroke-slate-300" },
  done: { bar: "bg-brand-600", text: "text-brand-800", sheet: "fill-brand-50 stroke-brand-400", fold: "stroke-brand-400", lines: "stroke-brand-300" },
  closed: { bar: "bg-slate-400", text: "text-slate-600", ...PLAIN },
};

/**
 * The paper as a small sheet, the way the logo draws it: blank until it is
 * sent, then marked with what has happened to it. A contract ends in a
 * signature and seal, a proposal in an answer, an invoice in a paid mark.
 */
export function Sheet({ kind, tone }: { kind: "contract" | "proposal" | "invoice"; tone: Tone }) {
  const c = TONE[tone];
  return (
    <svg width="38" height="48" viewBox="0 0 38 48" fill="none" aria-hidden className="shrink-0">
      {kind === "invoice" ? (
        // A receipt: torn along the bottom edge.
        <path
          d="M4.5 1.5h26a3 3 0 0 1 3 3v41l-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3v-41a3 3 0 0 1 3-3Z"
          className={c.sheet}
          strokeWidth="1.25"
          strokeLinejoin="round"
        />
      ) : (
        <>
          <path
            d="M4.5 1.5h20l9 9v33a3 3 0 0 1-3 3h-26a3 3 0 0 1-3-3v-39a3 3 0 0 1 3-3Z"
            className={c.sheet}
            strokeWidth="1.25"
            strokeDasharray={tone === "draft" ? "3 2.5" : undefined}
          />
          <path d="M24.5 1.5v6a3 3 0 0 0 3 3h6" className={c.fold} strokeWidth="1.25" />
        </>
      )}

      {kind === "contract" && (
        <>
          <path d="M8 17h17M8 22.5h13" className={c.lines} strokeWidth="2" strokeLinecap="round" />
          {tone === "wait" && <path d="M8 38h13" className="stroke-amber-500" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="0.1 3.2" />}
          {tone === "done" && (
            <>
              <path
                d="M7.5 37c3-4 4.8-4.4 5.4-3 .7 1.6-1 3.6.7 3.6 1.9 0 3-4.2 4.9-4.2 1.5 0 .7 3 2.4 3"
                className="stroke-brand-700"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="29" cy="38" r="5.5" className="fill-seal-500 stroke-white" strokeWidth="2" />
            </>
          )}
        </>
      )}

      {kind === "proposal" && (
        // Lines of work, each with its price at the end.
        <path d="M8 17h10M25 17h2M8 23h7M25 23h2M8 29h9M25 29h2" className={c.lines} strokeWidth="2" strokeLinecap="round" />
      )}
      {kind === "invoice" && (
        <>
          <path d="M8 10h9" className={tone === "done" ? "stroke-brand-600" : tone === "late" ? "stroke-seal-500" : "stroke-amber-500"} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M8 18h11M25 18h2M8 24h8M25 24h2" className={c.lines} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
      {kind !== "contract" && <Mark tone={tone} />}
    </svg>
  );
}

/** The small round mark on the corner of a proposal or invoice. */
function Mark({ tone }: { tone: Tone }) {
  if (tone === "draft" || tone === "lead" || tone === "offer") return null;
  const fill = { wait: "fill-amber-500", late: "fill-seal-500", done: "fill-brand-600", closed: "fill-slate-400" }[tone];
  const sign = {
    wait: "M28.5 34.2V37l2 1.4",
    late: "M28.5 33.6v3.6M28.5 40.2v.1",
    done: "m25.9 37.2 1.9 1.9 3.4-3.9",
    closed: "m26.4 34.9 4.2 4.2M30.6 34.9l-4.2 4.2",
  }[tone];
  return (
    <>
      <circle cx="28.5" cy="37" r="7" className={`${fill} stroke-white`} strokeWidth="2" />
      <path d={sign} stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

/** Three short bars, filled up to the stage reached. */
export function Steps({ at, tone }: { at: number; tone: Tone }) {
  return (
    <span className="flex gap-1" aria-hidden>
      {[1, 2, 3].map((i) => (
        <span key={i} className={`h-1 w-4 rounded-full ${i <= at ? TONE[tone].bar : "bg-slate-200"}`} />
      ))}
    </span>
  );
}

/** One bar as long as the three steps, filled by the share of the money that has come in. */
export function PaidBar({ share, tone }: { share: number; tone: Tone }) {
  return (
    <span className={`h-1 w-14 overflow-hidden rounded-full ${tone === "late" ? "bg-seal-100" : "bg-slate-200"}`} aria-hidden>
      <span className="block h-full rounded-full bg-brand-600" style={{ width: `${Math.round(Math.min(1, Math.max(0, share)) * 100)}%` }} />
    </span>
  );
}

export interface DocRow {
  id: string;
  /** Left out for samples and deals, which have no page of their own. */
  href?: string;
  title: string;
  /** Left out where the list already belongs to one client. */
  client?: { name: string; id?: string | null };
  /** Short number of the paper. Hidden on narrow lists, unless it is what people call it by. */
  refNo?: string;
  keepRef?: boolean;
  /** What stands at the start of the row: a sheet, a face, a date. */
  sheet: ReactNode;
  bars: ReactNode;
  tone: Tone;
  status: ReactNode;
  note?: string;
  noteTone?: Tone;
  money: string;
  /** Under the money. Coloured when it needs attention. */
  date?: string;
  dateTone?: Tone;
  /** Says which date it is; dropped where there is little room. */
  dateLabel?: string;
  /** A button at the end of the row, where rows that open have their arrow. */
  action?: ReactNode;
  /** Rows that can be dragged onto a stage. */
  drag?: { onStart: (e: DragEvent) => void; onEnd: () => void; active: boolean };
}

/**
 * The list of papers (or people, or deals) on the workspace pages. The columns
 * follow the width of the list itself, so it also fits beside other panels.
 */
export function DocList({ rows }: { rows: DocRow[] }) {
  return (
    <div className="@container">
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-paper">
        {rows.map((r) => (
          <li
            key={r.id}
            draggable={r.drag ? true : undefined}
            onDragStart={r.drag?.onStart}
            onDragEnd={r.drag?.onEnd}
            className={`${r.drag ? `cursor-grab transition-colors hover:bg-brand-50/50 active:cursor-grabbing ${r.drag.active ? "opacity-50" : ""}` : ""} ${r.href ? "group transition-colors focus-within:bg-brand-50/50 hover:bg-brand-50/50" : ""} relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-4 @2xl:grid-cols-[auto_minmax(0,1fr)_13.5rem_9.5rem_auto] @2xl:gap-x-5 @2xl:px-6 @2xl:py-5`}
          >
            {r.sheet}

            <div className="min-w-0">
              {/* The title's link covers the whole row. */}
              {r.href ? (
                <Link
                  href={r.href}
                  className="line-clamp-2 text-base leading-snug font-semibold text-ink outline-none group-hover:text-brand-800 after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand-500"
                >
                  {r.title}
                </Link>
              ) : (
                <span className="line-clamp-2 text-base leading-snug font-semibold text-ink">{r.title}</span>
              )}
              <p className="mt-1 flex min-w-0 items-center gap-2 text-[13px] text-slate-500">
                {r.client &&
                  (r.client.id ? (
                    <Link href={`/clients/${r.client.id}`} draggable={false} className="relative z-10 truncate font-medium text-slate-700 hover:text-brand-700 hover:underline">
                      {r.client.name}
                    </Link>
                  ) : (
                    <span className="truncate font-medium text-slate-700">{r.client.name}</span>
                  ))}
                {r.client && r.refNo && (
                  <span aria-hidden className={`text-slate-300 ${r.keepRef ? "" : "hidden @md:inline"}`}>
                    /
                  </span>
                )}
                {r.refNo && <span className={`shrink-0 tabular-nums ${r.client && !r.keepRef ? "hidden @md:inline" : ""}`}>{r.refNo}</span>}
              </p>
            </div>

            <div className={`${r.action ? "" : "col-span-2"} col-start-2 row-start-2 flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 @2xl:col-span-1 @2xl:col-start-3 @2xl:row-start-1 @2xl:block`}>
              <div className="flex items-center gap-2.5">
                {r.bars}
                <span className={`text-[13px] font-semibold whitespace-nowrap ${TONE[r.tone].text}`}>{r.status}</span>
              </div>
              {r.note && <p className={`text-[13px] @2xl:mt-1.5 ${r.noteTone ? TONE[r.noteTone].text : "text-slate-500"}`}>{r.note}</p>}
            </div>

            <div className="col-start-3 row-start-1 text-right @2xl:col-start-4">
              <p className="font-display text-base font-bold whitespace-nowrap text-ink tabular-nums @2xl:text-lg">{r.money}</p>
              {r.date && (
                <p className={`mt-1 text-[13px] whitespace-nowrap ${r.dateTone ? `font-medium ${TONE[r.dateTone].text}` : "text-slate-500"}`}>
                  {r.dateLabel && <span className="hidden @2xl:inline">{r.dateLabel} </span>}
                  {r.date}
                </p>
              )}
            </div>

            {r.href && (
              <span
                aria-hidden
                className="col-start-5 row-start-1 hidden size-9 place-items-center rounded-full text-slate-400 ring-1 ring-line transition-colors ring-inset group-hover:bg-brand-700 group-hover:text-white group-hover:ring-brand-700 @2xl:grid"
              >
                <IconArrowRight size={16} />
              </span>
            )}
            {r.action && <div className="col-start-3 row-start-2 justify-self-end @2xl:col-start-5 @2xl:row-start-1">{r.action}</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}
