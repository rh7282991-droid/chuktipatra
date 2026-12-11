"use client";

import { useActionState, useEffect, useRef } from "react";
import { createDeal, type CrmState } from "@/app/actions/crm";
import { IconPlus } from "@/components/icons";
import type { Dict } from "@/lib/i18n";
import type { DealStage } from "@/lib/types";

export function DealForm({
  t,
  clients,
  clientId,
  onDone,
}: {
  t: Dict["crm"];
  clients?: { id: string; name: string }[];
  clientId?: string;
  onDone?: () => void;
}) {
  const [state, action, pending] = useActionState<CrmState, FormData>(createDeal, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) {
      ref.current?.reset();
      onDone?.();
    }
  }, [state, onDone]);
  const p = t.pipeline;

  return (
    <form ref={ref} action={action} className="grid gap-3 sm:grid-cols-2">
      {clientId ? (
        <input type="hidden" name="client_id" value={clientId} />
      ) : (
        <div className="sm:col-span-2">
          <label className="label" htmlFor="d-client">
            {p.client} <span className="text-seal-600">*</span>
          </label>
          <select id="d-client" name="client_id" required defaultValue="" className="input">
            <option value="" disabled>
              {p.chooseClient}
            </option>
            {clients?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="sm:col-span-2">
        <label className="label" htmlFor="d-title">
          {p.dealTitle} <span className="text-seal-600">*</span>
        </label>
        <input id="d-title" name="title" required maxLength={200} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="d-value">
          {p.value}
        </label>
        <div className="flex gap-2">
          <select name="currency" defaultValue="BDT" aria-label="Currency" className="input w-24 shrink-0 px-3">
            <option value="BDT">BDT</option>
            <option value="USD">USD</option>
          </select>
          <input id="d-value" name="value" type="number" min={0} step="0.01" inputMode="decimal" className="input" />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="d-close">
          {p.expectedClose}
        </label>
        <input id="d-close" name="expected_close" type="date" className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="d-stage">
          {p.moveTo}
        </label>
        <select id="d-stage" name="stage" defaultValue="lead" className="input">
          {(["lead", "proposal", "negotiation", "won", "lost"] as DealStage[]).map((s) => (
            <option key={s} value={s}>
              {t.stages[s]}
            </option>
          ))}
        </select>
      </div>
      {state.error && <p className="text-sm text-seal-700 sm:col-span-2">{state.error}</p>}
      <div className="sm:col-span-2">
        <button disabled={pending} className="btn-primary px-5 py-2.5">
          <IconPlus size={16} />
          {p.add}
        </button>
      </div>
    </form>
  );
}
