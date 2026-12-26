import { TONE } from "@/components/doc-list";
import type { Access } from "@/lib/plan";
import { daysLeft } from "@/lib/plan";
import { planText as t, put } from "@/lib/plan-text";

export const bn = (n: number) => n.toLocaleString("bn-BD");

/** How a customer's package stands: which one, and how long it still runs. */
export function AccessLine({ a }: { a: Access }) {
  const left = daysLeft(a.ends_at);
  const tone = a.admin
    ? "lead"
    : a.free && a.state === "active"
      ? "lead"
      : a.state === "active"
        ? left !== null && left <= 7
          ? "wait"
          : "done"
        : a.state === "expired"
          ? "late"
          : "closed";
  const line =
    a.admin || a.state === "none"
      ? null
      : a.state !== "active"
        ? t.state[a.state]
        : left === null
          ? a.ended
            ? t.ended.title
            : a.client_limit != null
              ? put(t.clientsShort, { used: bn(a.clients ?? 0), limit: bn(a.client_limit) })
              : t.noEnd
          : left === 0
            ? t.lastDay
            : put(t.daysLeft, { n: bn(left) });
  return (
    <span className="flex items-start gap-2">
      <span aria-hidden className={`mt-[0.45rem] size-2 shrink-0 rounded-full ${TONE[tone].bar}`} />
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-ink">{a.admin ? t.admin : (a.plan ?? t.none)}</span>
        {line && <span className={`block text-[13px] ${TONE[tone].text}`}>{line}</span>}
      </span>
    </span>
  );
}
