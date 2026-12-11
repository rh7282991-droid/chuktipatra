import type { Currency, Invoice, InvoiceItem, InvoiceState } from "@/lib/types";

export const MAX_ITEMS = 50;

/** Today's date in Bangladesh as YYYY-MM-DD. */
export function todayISO(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}

/** The Bangladesh calendar date of a timestamp, as YYYY-MM-DD. */
export function dhakaDate(timestamp: string): string {
  return new Date(timestamp).toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const ms = Date.parse(`${toIso}T00:00:00Z`) - Date.parse(`${fromIso}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}

export const isIsoDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(`${s}T00:00:00Z`));

/** "INV-0007" */
export function invoiceRef(n: number): string {
  return `INV-${String(n).padStart(4, "0")}`;
}

export function invoiceState(inv: Pick<Invoice, "status" | "due_date">, today = todayISO()): InvoiceState {
  if (inv.status === "paid") return "paid";
  return inv.due_date < today ? "overdue" : "unpaid";
}

/** Rounds to cents and drops lines with no description or a bad amount. */
export function cleanItems(value: unknown): InvoiceItem[] {
  if (!Array.isArray(value)) return [];
  const out: InvoiceItem[] = [];
  for (const raw of value.slice(0, MAX_ITEMS)) {
    if (!raw || typeof raw !== "object") continue;
    const description = String((raw as InvoiceItem).description ?? "").trim().slice(0, 300);
    const amount = Math.round(Number((raw as InvoiceItem).amount) * 100) / 100;
    if (!description || !Number.isFinite(amount) || amount <= 0 || amount > 1e11) continue;
    out.push({ description, amount });
  }
  return out;
}

export const itemsTotal = (items: InvoiceItem[]) => Math.round(items.reduce((s, i) => s + i.amount, 0) * 100) / 100;

type Row = Pick<Invoice, "status" | "due_date" | "total" | "currency" | "paid_at">;

/** Outstanding, overdue and this month's received totals, per currency. */
export function summarize(rows: Row[], today = todayISO()) {
  const add = (o: Partial<Record<Currency, number>>, r: Row) => {
    o[r.currency] = (o[r.currency] ?? 0) + Number(r.total);
  };
  const outstanding: Partial<Record<Currency, number>> = {};
  const overdue: Partial<Record<Currency, number>> = {};
  const paidThisMonth: Partial<Record<Currency, number>> = {};
  let overdueCount = 0;
  let unpaidCount = 0;
  const month = today.slice(0, 7);
  for (const r of rows) {
    const s = invoiceState(r, today);
    if (s === "paid") {
      if (r.paid_at?.slice(0, 7) === month) add(paidThisMonth, r);
    } else {
      add(outstanding, r);
      unpaidCount++;
      if (s === "overdue") {
        add(overdue, r);
        overdueCount++;
      }
    }
  }
  return { outstanding, overdue, paidThisMonth, overdueCount, unpaidCount };
}
