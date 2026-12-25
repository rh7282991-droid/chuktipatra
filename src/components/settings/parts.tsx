"use client";

import { useEffect, type ReactNode } from "react";
import type { CrmState } from "@/app/actions/crm";
import { IconCheck } from "@/components/icons";
import type { Dict } from "@/lib/i18n";

export function Card({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="card p-0">
      <header className="border-b border-line px-5 py-4 sm:px-6">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-slate-500">{sub}</p>}
      </header>
      {children}
    </section>
  );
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
    <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2 border-t border-line bg-paper/60 px-5 py-3.5 sm:px-6">
      <p role="status" className="mr-auto text-[13px]">
        {state.error && !pending ? (
          <span className="font-medium text-seal-700">{state.error}</span>
        ) : dirty ? (
          <span className="text-amber-800">{t.unsaved}</span>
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
