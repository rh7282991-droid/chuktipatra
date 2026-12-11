"use client";

import { useActionState } from "react";
import { createClientRecord, updateClientRecord, type CrmState } from "@/app/actions/crm";
import type { Dict } from "@/lib/i18n";
import type { Client } from "@/lib/types";

export function ClientForm({ t, client }: { t: Dict["crm"]; client?: Client }) {
  const act = client ? updateClientRecord.bind(null, client.id) : createClientRecord;
  const [state, action, pending] = useActionState<CrmState, FormData>(act, {});
  const l = t.clients;

  const field = (name: keyof Client, label: string, type = "text", required = false) => (
    <div>
      <label htmlFor={`c-${name}`} className="label">
        {label}
        {required && <span className="text-seal-600"> *</span>}
      </label>
      <input
        id={`c-${name}`}
        name={name}
        type={type}
        required={required}
        defaultValue={(client?.[name] as string) ?? ""}
        className="input"
      />
    </div>
  );

  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {field("name", l.name, "text", true)}
        {field("company", l.company)}
        {field("email", l.email, "email")}
        {field("phone", l.phone, "tel")}
        {field("country", l.country)}
        {field("website", l.website)}
      </div>
      <div>
        <label className="label">{l.status}</label>
        <div className="flex flex-wrap gap-2">
          {(["lead", "active", "past"] as const).map((s) => (
            <label key={s} className="cursor-pointer">
              <input
                type="radio"
                name="status"
                value={s}
                defaultChecked={(client?.status ?? "lead") === s}
                className="peer sr-only"
              />
              <span className="inline-block rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-slate-600 ring-1 ring-slate-200 transition peer-checked:bg-brand-700 peer-checked:text-white peer-checked:ring-brand-700 peer-focus-visible:outline-2 peer-focus-visible:outline-brand-500">
                {t.clientStatus[s]}
              </span>
            </label>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="c-notes" className="label">
          {l.notes}
        </label>
        <textarea id="c-notes" name="notes" rows={3} defaultValue={client?.notes ?? ""} className="input" />
      </div>
      {state.error && (
        <p className="rounded-xl bg-seal-50 px-4 py-3 text-sm font-medium text-seal-700">{state.error}</p>
      )}
      <div className="flex items-center gap-3">
        <button disabled={pending} className="btn-primary px-5 py-2.5">
          {client ? l.save : l.create}
        </button>
        {state.ok && <span className="pill">{l.saved}</span>}
      </div>
    </form>
  );
}
