"use client";

import { useEffect, type ReactNode } from "react";
import type { CrmState } from "@/app/actions/crm";
import { IconCheck } from "@/components/icons";
import type { Dict } from "@/lib/i18n";

export function Card({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line bg-white shadow-paper">
      <header className="px-5 pt-5 pb-4 sm:px-6">
        <h2 className="font-display text-lg leading-tight font-bold text-ink">{title}</h2>
        {sub && <p className="mt-1 text-[13px] text-pretty text-slate-500">{sub}</p>}
      </header>
      {children}
    </section>
  );
}

/** One line of a form: what it is on the left, the box to fill beside it. */
export function Field({ id, label, hint, children }: { id?: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-5 gap-y-1.5 border-t border-line px-5 py-4 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:px-6">
      {id ? (
        <label htmlFor={id} className="text-sm font-semibold text-slate-700 sm:pt-2.5">
          {label}
        </label>
      ) : (
        <p className="text-sm font-semibold text-slate-700 sm:pt-2.5">{label}</p>
      )}
      <div className="min-w-0">
        {children}
        {hint && <p className="hint">{hint}</p>}
      </div>
    </div>
  );
}

/** The round tile that opens a row in a list of settings. */
export function Tile({ children }: { children: ReactNode }) {
  return <span className="grid size-10 shrink-0 place-items-center rounded-full bg-paper-dark text-slate-600">{children}</span>;
}

/** The bottom of a form: says whether there is anything to save, and how the last save went. */
export function SaveBar({ state, dirty, pending, t }: { state: CrmState; dirty: boolean; pending: boolean; t: Dict["crm"]["settings"] }) {
  // Closing the tab with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <div
      className={`flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-line px-5 py-3.5 transition-colors sm:px-6 ${dirty ? "bg-amber-50" : "bg-paper"}`}
    >
      <p role="status" className="mr-auto text-[13px]">
        {state.error && !pending ? (
          <span className="font-medium text-seal-700">{state.error}</span>
        ) : dirty ? (
          <span className="font-medium text-amber-800">{t.unsaved}</span>
        ) : state.ok ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-brand-700">
            <IconCheck size={15} strokeWidth={2.4} />
            {t.saved}
          </span>
        ) : null}
      </p>
      <button disabled={pending || !dirty} className="btn-primary px-5 py-2.5 disabled:opacity-40">
        {pending ? t.saving : t.save}
      </button>
    </div>
  );
}
