"use client";

import { useActionState } from "react";
import { sendReminderNow, setAutoRemind, type ReminderState } from "@/app/actions/invoices";
import { IconClock, IconMail } from "@/components/icons";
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

  return (
    <div className="card space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold">
          <IconMail size={20} className="text-brand-700" />
          {t.title}
        </h2>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            autoRemind && hasEmail ? "bg-brand-100 text-brand-800" : "bg-slate-100 text-slate-600"
          }`}
        >
          {autoRemind && hasEmail ? t.on : t.off}
        </span>
      </div>

      {!hasEmail ? (
        <p className="text-sm text-slate-600">{t.noEmail}</p>
      ) : (
        <>
          <p className="text-sm text-slate-600">{t.help}</p>
          {autoRemind && (
            <p className="flex items-center gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
              <IconClock size={17} className="shrink-0 text-slate-500" />
              {nextLine ? (
                <span>
                  {t.next}: <span className="font-semibold">{nextLine}</span>
                </span>
              ) : (
                <span className="text-slate-600">{t.none}</span>
              )}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <form action={send}>
              <button disabled={pending} className="btn-secondary">
                <IconMail size={17} />
                {t.sendNow}
              </button>
            </form>
            <form action={setAutoRemind.bind(null, id, !autoRemind)}>
              <button className="text-sm font-semibold text-slate-500 hover:text-ink hover:underline">
                {autoRemind ? t.turnOff : t.turnOn}
              </button>
            </form>
          </div>
          {state.ok && <p className="text-sm font-medium text-brand-700">{state.ok}</p>}
          {state.error && <p className="text-sm font-medium text-seal-700">{state.error}</p>}
        </>
      )}

      {testMode && hasEmail && <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-800">{t.testMode}</p>}

      {history.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">{t.history}</p>
          <ul className="divide-y divide-slate-100 text-sm">
            {history.map((r) => (
              <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block font-medium">{t.kinds[r.kind]}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {r.when} · {r.sent_to}
                  </span>
                </span>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${
                    r.status === "sent"
                      ? "bg-brand-100 text-brand-800"
                      : r.status === "failed"
                        ? "bg-seal-100 text-seal-700"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {t.status[r.status]}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
