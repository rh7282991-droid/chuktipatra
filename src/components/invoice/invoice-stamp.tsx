import type { InvoiceState } from "@/lib/types";

const STAMP = {
  unpaid: null,
  overdue: { text: "OVERDUE", color: "#cc2539" },
  paid: { text: "PAID", color: "#006a4e" },
} as const;

/** The stamp in the corner of a designed invoice. Its parent must be `relative`. */
export function InvoiceStamp({ state }: { state: InvoiceState }) {
  const stamp = STAMP[state];
  if (!stamp) return null;
  return (
    <span
      aria-hidden
      style={{ color: stamp.color, borderColor: stamp.color }}
      className="pointer-events-none absolute top-6 right-6 rotate-[-10deg] rounded-lg border-[3px] bg-white/95 px-4 py-1 font-doc text-2xl font-bold tracking-[0.2em]"
    >
      {stamp.text}
    </span>
  );
}
