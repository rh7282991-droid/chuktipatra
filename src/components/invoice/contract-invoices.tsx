import Link from "next/link";
import { IconPlus, IconReceipt } from "@/components/icons";
import { InvoiceBadge } from "@/components/invoice/invoice-badge";
import { formatMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { beforeCharges, invoiceRef, invoiceState, received, todayISO } from "@/lib/invoices";
import type { Currency, Invoice } from "@/lib/types";

type Row = Pick<Invoice, "id" | "number" | "title" | "total" | "paid_amount" | "discount" | "vat_percent" | "currency" | "status" | "due_date">;

/** Side card on a signed contract: its invoices, what's been paid and what's left. */
export function ContractInvoices({
  contractId,
  total,
  currency,
  invoices,
  t,
}: {
  contractId: string;
  total: number;
  currency: Currency;
  invoices: Row[];
  t: Dict["invoices"];
}) {
  const today = todayISO();
  const same = invoices.filter((i) => i.currency === currency);
  const invoiced = same.reduce((s, i) => s + beforeCharges(i), 0);
  const got = same.reduce((s, i) => s + received(i), 0);
  const left = Math.max(0, total - invoiced);
  const pct = total > 0 ? Math.min(100, (got / total) * 100) : 0;

  return (
    <div className="card space-y-4">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold">
        <IconReceipt size={20} className="text-brand-700" />
        {t.contractCard.title}
      </h2>

      {total > 0 && (
        <div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">{t.contractCard.received}</span>
            <span className="font-semibold tabular-nums">
              {formatMoney(got, currency)} / {formatMoney(total, currency)}
            </span>
          </div>
          <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
          </div>
          {left > 0 && (
            <p className="mt-2 text-xs text-slate-500">
              {t.contractCard.left}: <b className="text-ink">{formatMoney(left, currency)}</b>
            </p>
          )}
        </div>
      )}

      {invoices.length === 0 ? (
        <p className="text-sm text-slate-500">{t.contractCard.none}</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-xl ring-1 ring-slate-100">
          {invoices.map((i) => {
            const s = invoiceState(i, today);
            return (
              <li key={i.id}>
                <Link href={`/invoices/${i.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-paper/70">
                  <span className="min-w-0">
                    <span className="block font-mono font-semibold text-brand-800">{invoiceRef(i.number)}</span>
                    <span className="block truncate text-xs text-slate-500">{i.title}</span>
                  </span>
                  <span className="shrink-0 text-right">
                    <span className="block font-semibold tabular-nums">{formatMoney(i.total, i.currency)}</span>
                    <InvoiceBadge state={s} label={t.state[s]} />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}

      <Link href={`/invoices/new?contract=${contractId}`} className="btn-secondary w-full">
        <IconPlus size={17} />
        {t.contractCard.create}
      </Link>
    </div>
  );
}
