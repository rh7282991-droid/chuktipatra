"use client";

import { useActionState, type ReactNode } from "react";
import { sendReminderNow, setAutoRemind, type ReminderState } from "@/app/actions/invoices";
import { IconMail } from "@/components/icons";
import type { Dict } from "@/lib/i18n";
import type { InvoiceReminder } from "@/lib/types";

export function InvoiceReminders({
  id,
  autoRemind,
  hasEmail,
  nextLine,
  history,
  testMode,
  t,
}: {
  id: string;
  autoRemind: boolean;
  hasEmail: boolean;
  /** Formatted date of the next automatic email, or null if none is left. */
  nextLine: string | null;
  history: (Pick<InvoiceReminder, "id" | "kind" | "status" | "sent_to"> & { when: string })[];
  testMode: boolean;
  t: Dict["invoices"]["reminders"];
}) {
  const [state, send, pending] = useActionState<ReminderState, FormData>(sendReminderNow.bind(null, id), {});

  const on = autoRemind && hasEmail;

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-paper">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold text-ink">{t.title}</h2>
          <p className="mt-1 text-[13px] text-slate-600">
            {!hasEmail ? (
              t.noEmail
            ) : !autoRemind ? (
              t.off
            ) : nextLine ? (
              <>
                {t.next}: <b className="font-semibold text-ink">{nextLine}</b>
              </>
            ) : (
              t.none
            )}
          </p>
        </div>
        {hasEmail && (
          <form action={setAutoRemind.bind(null, id, !autoRemind)} className="shrink-0">
            <button
              role="switch"
              aria-checked={on}
              aria-label={t.title}
              title={on ? t.turnOff : t.turnOn}
              className={`relative block h-7 w-12 rounded-full transition-colors ${on ? "bg-brand-700" : "bg-slate-300"}`}
            >
              <span className={`absolute top-1 left-1 size-5 rounded-full bg-white shadow-sm transition-transform ${on ? "translate-x-5" : ""}`} />
            </button>
          </form>
        )}
      </div>

      {hasEmail && (
        <>
          <form action={send} className="mt-4">
            <button disabled={pending} className="btn-secondary h-11 w-full py-0">
              <IconMail size={16} />
              {t.sendNow}
            </button>
          </form>
          {state.ok && (
            <p role="status" className="mt-2 text-[13px] font-medium text-brand-700">
              {state.ok}
            </p>
          )}
          {state.error && (
            <p role="alert" className="mt-2 text-[13px] font-medium text-seal-700">
              {state.error}
            </p>
          )}
          {testMode && !state.ok && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-pretty text-amber-800">{t.testMode}</p>}
          <Fold title={t.whenSent}>
            <p className="text-[13px] text-pretty text-slate-600">{t.help}</p>
          </Fold>
        </>
      )}

      {history.length > 0 && (
        <Fold title={`${t.history} (${history.length.toLocaleString("bn-BD")})`}>
          <ul className="divide-y divide-line text-sm">
            {history.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block font-medium">{t.kinds[r.kind]}</span>
                  <span className="block truncate text-[13px] text-slate-600">
                    {r.when}, {r.sent_to}
                  </span>
                </span>
                <span
                  className={`shrink-0 text-[13px] font-semibold ${r.status === "sent" ? "text-brand-700" : r.status === "failed" ? "text-seal-700" : "text-amber-800"}`}
                >
                  {t.status[r.status]}
                </span>
              </li>
            ))}
          </ul>
        </Fold>
      )}
    </section>
  );
}

/** Details that open under their own name. */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group mt-3 border-t border-line pt-3">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-semibold text-slate-700 hover:text-ink [&::-webkit-details-marker]:hidden">
        {title}
        <svg viewBox="0 0 12 12" className="size-3.5 transition-transform group-open:rotate-180" aria-hidden>
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>
      <div className="mt-2">{children}</div>
    </details>
  );
}
