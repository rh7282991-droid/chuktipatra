import type { ContractStatus } from "@/lib/types";

const styles: Record<ContractStatus, { pill: string; dot: string }> = {
  draft: { pill: "bg-slate-100 text-slate-700 ring-slate-200", dot: "bg-slate-400" },
  sent: { pill: "bg-amber-50 text-amber-800 ring-amber-200", dot: "bg-amber-500" },
  signed: { pill: "bg-brand-50 text-brand-800 ring-brand-200", dot: "bg-brand-600" },
};

export function StatusBadge({ status, label }: { status: ContractStatus; label: string }) {
  const s = styles[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${s.pill}`}
    >
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {label}
    </span>
  );
}

/** Draft → Sent → Signed progress line. */
export function StatusSteps({
  status,
  labels,
}: {
  status: ContractStatus;
  labels: Record<ContractStatus, string>;
}) {
  const order: ContractStatus[] = ["draft", "sent", "signed"];
  const current = order.indexOf(status);
  return (
    <ol className="flex items-center gap-2 text-xs font-semibold sm:text-sm">
      {order.map((s, i) => {
        const done = i < current || status === "signed";
        const active = i === current && status !== "signed";
        return (
          <li key={s} className="flex items-center gap-2">
            <span
              className={`grid size-6 place-items-center rounded-full text-[11px] ${
                done
                  ? "bg-brand-700 text-white"
                  : active
                    ? "bg-white text-brand-700 ring-2 ring-brand-600"
                    : "bg-slate-200 text-slate-500"
              }`}
            >
              {done ? "✓" : i + 1}
            </span>
            <span className={done || active ? "text-ink" : "text-slate-400"}>{labels[s]}</span>
            {i < order.length - 1 && (
              <span className={`h-0.5 w-6 rounded-full sm:w-10 ${i < current ? "bg-brand-600" : "bg-slate-200"}`} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
