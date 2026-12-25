import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { contractRef } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { daysBetween, dhakaDate, todayISO } from "@/lib/invoices";
import type { Contract, ContractStatus, Currency } from "@/lib/types";

export type ContractRow = Pick<
  Contract,
  "id" | "project_name" | "client_name" | "total_amount" | "currency" | "status" | "created_at" | "sent_at" | "signed_at"
> & { client_id?: string | null };

export const CONTRACT_STAGES: ContractStatus[] = ["draft", "sent", "signed"];

const TONE: Record<ContractStatus, { bar: string; text: string }> = {
  draft: { bar: "bg-slate-400", text: "text-slate-700" },
  sent: { bar: "bg-amber-500", text: "text-amber-800" },
  signed: { bar: "bg-brand-600", text: "text-brand-800" },
};

/** "৳8,888" / "$7.39": paisa and cents only when there are any. */
function money(amount: number, currency: Currency): string {
  const n = Number(amount);
  const digits = Number.isInteger(n) ? 0 : 2;
  return `${currency === "USD" ? "$" : "৳"}${n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })}`;
}

/**
 * The contract as a small sheet, the way the logo draws it: blank until it is
 * sent, an empty signature line while waiting, signed and sealed at the end.
 */
function Sheet({ status }: { status: ContractStatus }) {
  const draft = status === "draft";
  return (
    <svg width="38" height="48" viewBox="0 0 38 48" fill="none" aria-hidden className="shrink-0">
      <path
        d="M4.5 1.5h20l9 9v33a3 3 0 0 1-3 3h-26a3 3 0 0 1-3-3v-39a3 3 0 0 1 3-3Z"
        className={draft ? "fill-paper stroke-slate-300" : status === "sent" ? "fill-white stroke-amber-400" : "fill-brand-50 stroke-brand-400"}
        strokeWidth="1.25"
        strokeDasharray={draft ? "3 2.5" : undefined}
      />
      <path
        d="M24.5 1.5v6a3 3 0 0 0 3 3h6"
        className={draft ? "stroke-slate-300" : status === "sent" ? "stroke-amber-400" : "stroke-brand-400"}
        strokeWidth="1.25"
      />
      <path
        d="M8 17h17M8 22.5h13"
        className={draft ? "stroke-slate-300" : status === "sent" ? "stroke-slate-300" : "stroke-brand-300"}
        strokeWidth="2"
        strokeLinecap="round"
      />
      {status === "sent" && <path d="M8 38h13" className="stroke-amber-500" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="0.1 3.2" />}
      {status === "signed" && (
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
    </svg>
  );
}

/** Where the contract stands: three short bars, the stage, and what is left to do. */
function Stage({ c, t, locale }: { c: ContractRow; t: Dict; locale: string }) {
  const l = t.crm.contracts;
  const at = CONTRACT_STAGES.indexOf(c.status);
  let note: string = l.draftNote;
  if (c.status === "sent") {
    const days = c.sent_at ? daysBetween(dhakaDate(c.sent_at), todayISO()) : 0;
    note = days > 0 ? l.waitingDays.replace("{n}", days.toLocaleString(locale)) : l.waiting;
  } else if (c.status === "signed") {
    note = c.signed_at ? l.signedOn.replace("{date}", shortDate(c.signed_at, locale)) : l.signedNote;
  }
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 @2xl:block">
      <p className="flex items-center gap-2.5">
        <span className="flex gap-1" aria-hidden>
          {CONTRACT_STAGES.map((s, i) => (
            <span key={s} className={`h-1 w-4 rounded-full ${i <= at ? TONE[c.status].bar : "bg-slate-200"}`} />
          ))}
        </span>
        <span className={`text-[13px] font-semibold whitespace-nowrap ${TONE[c.status].text}`}>{t.status[c.status]}</span>
      </p>
      <p className="text-[13px] text-slate-500 @2xl:mt-1.5">{note}</p>
    </div>
  );
}

function shortDate(iso: string, locale: string) {
  return new Date(iso).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

/** Contract list. The columns follow the width of the list itself, so it also fits beside other panels. */
export function ContractTable({
  contracts,
  t,
  locale,
  hideClient = false,
}: {
  contracts: ContractRow[];
  t: Dict;
  locale: string;
  hideClient?: boolean;
}) {
  return (
    <div className="@container">
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-paper">
        {contracts.map((c) => (
          <li
            key={c.id}
            className="group relative grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-4 py-4 transition-colors focus-within:bg-brand-50/50 hover:bg-brand-50/50 @2xl:grid-cols-[auto_minmax(0,1fr)_13.5rem_minmax(7rem,auto)_auto] @2xl:gap-x-5 @2xl:px-6 @2xl:py-5"
          >
            <Sheet status={c.status} />

            <div className="min-w-0">
              {/* The title's link covers the whole row. */}
              <Link
                href={`/contracts/${c.id}`}
                className="line-clamp-2 text-base leading-snug font-semibold text-ink outline-none group-hover:text-brand-800 after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-brand-500"
              >
                {c.project_name}
              </Link>
              <p className="mt-1 flex min-w-0 items-center gap-2 text-[13px] text-slate-500">
                {!hideClient && (
                  <>
                    {c.client_id ? (
                      <Link href={`/clients/${c.client_id}`} className="relative z-10 truncate font-medium text-slate-700 hover:text-brand-700 hover:underline">
                        {c.client_name}
                      </Link>
                    ) : (
                      <span className="truncate font-medium text-slate-700">{c.client_name}</span>
                    )}
                    <span aria-hidden className="hidden text-slate-300 @md:inline">
                      /
                    </span>
                  </>
                )}
                <span className={`shrink-0 tabular-nums ${hideClient ? "" : "hidden @md:inline"}`}>{contractRef(c.id)}</span>
              </p>
            </div>

            <div className="col-span-2 col-start-2 row-start-2 @2xl:col-span-1 @2xl:col-start-3 @2xl:row-start-1">
              <Stage c={c} t={t} locale={locale} />
            </div>

            <div className="col-start-3 row-start-1 text-right @2xl:col-start-4">
              <p className="font-display text-base font-bold whitespace-nowrap text-ink tabular-nums @2xl:text-lg">{money(c.total_amount, c.currency)}</p>
              <p className="mt-1 text-[13px] whitespace-nowrap text-slate-500">{shortDate(c.created_at, locale)}</p>
            </div>

            <span
              aria-hidden
              className="col-start-5 row-start-1 hidden size-9 place-items-center rounded-full text-slate-400 ring-1 ring-line transition-colors ring-inset group-hover:bg-brand-700 group-hover:text-white group-hover:ring-brand-700 @2xl:grid"
            >
              <IconArrowRight size={16} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
