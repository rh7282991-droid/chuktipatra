"use client";

import { useActionState, useState } from "react";
import { addNote, setSubscription } from "@/app/actions/admin";
import type { PlanState } from "@/app/actions/plan";
import { FeatureBoxes, SaveLine } from "@/components/admin/form-bits";
import { addMonths, type Feature } from "@/lib/plan-features";
import { adminText } from "@/lib/admin-text";
import { put } from "@/lib/plan-text";

const t = adminText.customers;

/** Everything about one customer's package, set by hand. */
export function SubscriptionForm({
  id,
  plans,
  now,
  today,
}: {
  id: string;
  plans: { id: string; name: string; features: Feature[] }[];
  now: { plan: string | null; endsOn: string; extraJobs: number; extraFeatures: Feature[] };
  today: string;
}) {
  const [state, action, pending] = useActionState<PlanState, FormData>(setSubscription.bind(null, id), {});
  const [plan, setPlan] = useState(now.plan ?? plans[0]?.id ?? "");
  const [ends, setEnds] = useState(now.plan ? now.endsOn : addMonths(today, 1));
  const [jobs, setJobs] = useState(String(now.extraJobs || ""));
  const [amount, setAmount] = useState("");
  // Adding months goes on from the end that is there, or from today once it has passed.
  const add = (n: number) => setEnds(addMonths(ends > today ? ends : today, n));

  return (
    <form
      action={async (data) => {
        await action(data);
        setAmount("");
      }}
      onReset={(e) => e.preventDefault()}
      className="space-y-5"
    >
      <div>
        <label htmlFor="plan" className="label">
          {t.plan}
        </label>
        <select id="plan" name="plan" value={plan} onChange={(e) => setPlan(e.target.value)} className="input">
          {plans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="ends_on" className="label">
          {t.endsAt}
        </label>
        <div className="flex flex-wrap gap-2">
          <input id="ends_on" type="date" name="ends_on" min={today} value={ends} onChange={(e) => setEnds(e.target.value)} className="input" />
          {[1, 3, 12].map((n) => (
            <button key={n} type="button" onClick={() => add(n)} className="btn-secondary flex-1 px-3">
              + {put(t.add, { n: n.toLocaleString("bn-BD") })}
            </button>
          ))}
        </div>
        <p className="hint">{t.endsHelp}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="extra_jobs" className="label">
            {t.extraJobs}
          </label>
          <input
            id="extra_jobs"
            name="extra_jobs"
            type="number"
            min={0}
            max={100000}
            step={1}
            inputMode="numeric"
            value={jobs}
            onChange={(e) => setJobs(e.target.value)}
            placeholder="0"
            className="input"
          />
          <p className="hint">{t.extraJobsHelp}</p>
        </div>
        <div>
          <label htmlFor="amount" className="label">
            {t.received}
          </label>
          <input
            id="amount"
            name="amount"
            type="number"
            min={0}
            step="any"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="৳"
            className="input"
          />
          <p className="hint">{t.receivedHelp}</p>
        </div>
      </div>
      <fieldset>
        <legend className="label">{t.extraFeatures}</legend>
        <FeatureBoxes on={now.extraFeatures} included={plans.find((p) => p.id === plan)?.features} />
      </fieldset>
      <SaveLine state={state} pending={pending} label={now.plan ? undefined : t.give} />
    </form>
  );
}

export function NoteForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<PlanState, FormData>(addNote.bind(null, id), {});
  return (
    <form action={action} className="flex flex-wrap gap-2">
      <input name="note" required maxLength={900} placeholder={t.notePh} aria-label={t.note} className="input min-w-0 flex-1 basis-60" />
      <button disabled={pending} className="btn-secondary">
        {t.addNote}
      </button>
      {state.error && (
        <p role="alert" className="w-full text-sm font-medium text-seal-700">
          {state.error}
        </p>
      )}
    </form>
  );
}
