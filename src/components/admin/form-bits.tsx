"use client";

import type { PlanState } from "@/app/actions/plan";
import { IconCheck } from "@/components/icons";
import { FEATURES, type Feature } from "@/lib/plan-features";
import { adminText as t } from "@/lib/admin-text";
import { planText } from "@/lib/plan-text";

/** The save button with how the last save went beside it. */
export function SaveLine({ state, pending, label = t.save }: { state: PlanState; pending: boolean; label?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <button disabled={pending} className="btn-primary px-5 py-2.5">
        {pending ? t.saving : label}
      </button>
      {!pending && state.error && (
        <p role="alert" className="text-sm font-medium text-seal-700">
          {state.error}
        </p>
      )}
      {!pending && state.ok && (
        <p role="status" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-700">
          <IconCheck size={16} strokeWidth={2.4} />
          {t.saved}
        </p>
      )}
    </div>
  );
}

export function FeatureBoxes({ on, included = [] }: { on: readonly Feature[]; included?: readonly Feature[] }) {
  return (
    <div className="space-y-2.5">
      {FEATURES.map((f) => {
        const has = included.includes(f);
        return (
          <label key={f} className={`flex items-center gap-2.5 text-[15px] ${has ? "text-slate-500" : ""}`}>
            <input
              type="checkbox"
              name="features"
              value={f}
              defaultChecked={has || on.includes(f)}
              disabled={has}
              key={String(has)}
              className="size-4.5 shrink-0 accent-brand-700"
            />
            <span>
              {planText.features[f]}
              {has && <span className="ml-1.5 text-[13px]">({t.customers.included})</span>}
            </span>
          </label>
        );
      })}
    </div>
  );
}
