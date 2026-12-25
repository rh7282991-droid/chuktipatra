import { IconCheck } from "@/components/icons";

export interface TrackStep {
  title: string;
  sub: string;
  /** Finished, under way, or not there yet. "late" needs attention. */
  is: "done" | "now" | "next" | "late";
}

const DOT = {
  done: "bg-brand-700 text-white",
  now: "bg-white ring-2 ring-inset ring-amber-500",
  late: "bg-white ring-2 ring-inset ring-seal-500",
  next: "bg-white ring-2 ring-inset ring-slate-300",
};
const CORE = { now: "bg-amber-500", late: "bg-seal-500", next: "" };

/** Where the invoice stands, left to right: made, seen, paid. */
export function InvoiceTrack({ steps }: { steps: TrackStep[] }) {
  return (
    <ol className="grid rounded-2xl border border-line bg-white px-5 py-4 shadow-paper sm:grid-cols-3 sm:px-6">
      {steps.map((s, i) => (
        <li key={s.title} className="relative flex gap-3 pb-4 last:pb-0 sm:block sm:pr-4 sm:pb-0">
          {i < steps.length - 1 && (
            <span
              aria-hidden
              className={`absolute top-6 bottom-0 left-[11px] w-0.5 sm:top-[11px] sm:right-0 sm:bottom-auto sm:left-6 sm:h-0.5 sm:w-auto ${s.is === "done" && steps[i + 1].is !== "next" ? "bg-brand-700" : "bg-slate-200"}`}
            />
          )}
          <span className={`relative grid size-6 shrink-0 place-items-center rounded-full ${DOT[s.is]}`}>
            {s.is === "done" ? <IconCheck size={13} strokeWidth={3} /> : <span className={`size-2 rounded-full ${CORE[s.is]}`} />}
          </span>
          <span className="min-w-0 sm:mt-2.5 sm:block">
            <span className={`block text-sm font-semibold ${s.is === "next" ? "text-slate-600" : "text-ink"}`}>{s.title}</span>
            <span className={`block text-[13px] ${s.is === "late" ? "font-semibold text-seal-700" : "text-slate-600"}`}>{s.sub}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}
