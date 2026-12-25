import type { Currency } from "./types";

/** "USD 1,200.00" / "BDT 50,000.00" — the contract and PDF use ASCII only. */
export function formatMoney(amount: number, currency: Currency): string {
  return `${currency} ${Number(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** "৳8,888" / "$7.39" for lists: paisa and cents only when there are any. */
export function shortMoney(amount: number, currency: Currency, cents = false): string {
  const n = Number(amount);
  const digits = Number.isInteger(n) && !cents ? 0 : 2;
  return `${currency === "USD" ? "$" : "৳"}${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/** A date or timestamp for lists, on the Bangladesh calendar: "১১ ডিসে, ২০২৬". */
export function shortDate(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

/** "2027-01-15" → "15 January 2027" (no timezone shifting). */
export function formatDate(isoDate: string): string {
  const [y, m, d] = isoDate.slice(0, 10).split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** Timestamp shown in the signature record, always UTC. */
export function formatTimestamp(iso: string): string {
  return new Date(iso).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

/** Short reference shown on the agreement, e.g. "CP-1F3A9C2E". */
export function contractRef(id: string): string {
  return `CP-${id.replace(/-/g, "").slice(0, 8).toUpperCase()}`;
}
