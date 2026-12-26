"use client";

import { useActionState } from "react";
import { savePlan } from "@/app/actions/admin";
import type { PlanState } from "@/app/actions/plan";
import { FeatureBoxes, SaveLine } from "@/components/admin/form-bits";
import type { Plan } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";

const t = adminText.plans;

/** One package's price, limit and words. Without a plan: a new one. */
export function PlanForm({ plan, clientLimit }: { plan: Plan | null; clientLimit: boolean }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(savePlan.bind(null, plan?.id ?? null), {});
  const id = (f: string) => `${plan?.id ?? "new"}-${f}`;
  return (
    // React empties a form once its action is done; this one keeps what was typed.
    <form action={action} onReset={(e) => e.preventDefault()} className="space-y-5">
      <div className={`grid gap-5 sm:grid-cols-2 ${clientLimit ? "lg:grid-cols-4" : "lg:grid-cols-3"}`}>
        <div>
          <label htmlFor={id("name")} className="label">
            {t.name}
          </label>
          <input id={id("name")} name="name" required maxLength={60} defaultValue={plan?.name} className="input" />
        </div>
        <div>
          <label htmlFor={id("price")} className="label">
            {t.price}
          </label>
          <input id={id("price")} name="price" type="number" required min={0} step={1} defaultValue={plan?.price} className="input" />
        </div>
        <div>
          <label htmlFor={id("limit")} className="label">
            {t.limit}
          </label>
          <input id={id("limit")} name="job_limit" type="number" min={1} step={1} defaultValue={plan?.job_limit ?? ""} className="input" />
          <p className="hint">{t.limitHelp}</p>
        </div>
        {clientLimit && (
          <div>
            <label htmlFor={id("clients")} className="label">
              {t.clientLimit}
            </label>
            <input id={id("clients")} name="client_limit" type="number" min={1} step={1} defaultValue={plan?.client_limit ?? ""} className="input" />
            <p className="hint">{t.limitHelp}</p>
          </div>
        )}
      </div>
      <div>
        <label htmlFor={id("tagline")} className="label">
          {t.tagline}
        </label>
        <input id={id("tagline")} name="tagline" maxLength={200} defaultValue={plan?.tagline} className="input" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={id("points")} className="label">
            {t.points}
          </label>
          <textarea id={id("points")} name="points" rows={5} defaultValue={plan?.points.join("\n")} className="input" />
          <p className="hint">{t.pointsHelp}</p>
        </div>
        <fieldset>
          <legend className="label">{t.features}</legend>
          <FeatureBoxes on={plan?.features ?? []} />
          <label className="mt-5 flex items-center gap-2.5 border-t border-line pt-4 text-[15px] font-semibold">
            <input type="checkbox" name="active" defaultChecked={plan?.active ?? true} className="size-4.5 accent-brand-700" />
            {plan?.price === 0 ? t.freeActive : t.active}
          </label>
        </fieldset>
      </div>
      <SaveLine state={state} pending={pending} label={plan ? undefined : t.add} />
    </form>
  );
}
