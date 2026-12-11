"use client";

import { startTransition, useActionState, useState } from "react";
import { createContract, type FormState } from "@/app/actions/contracts";
import type { Dict } from "@/lib/i18n";

type Row = { title: string; amount: string; due_date: string };
const emptyRow: Row = { title: "", amount: "", due_date: "" };

export interface PickClient {
  id: string;
  name: string;
  email: string;
}

export function ContractForm({
  t,
  clients = [],
  initialClientId = "",
}: {
  t: Dict["form"];
  clients?: PickClient[];
  initialClientId?: string;
}) {
  const [state, formAction, pending] = useActionState<FormState, FormData>(createContract, {});
  const initial = clients.find((c) => c.id === initialClientId);
  const [clientId, setClientId] = useState(initial?.id ?? "");
  const [clientName, setClientName] = useState(initial?.name ?? "");
  const [clientEmail, setClientEmail] = useState(initial?.email ?? "");
  const pick = (id: string) => {
    setClientId(id);
    const c = clients.find((x) => x.id === id);
    setClientName(c?.name ?? "");
    setClientEmail(c?.email ?? "");
  };
  const [rows, setRows] = useState<Row[]>([{ ...emptyRow }]);
  const [total, setTotal] = useState("");
  const [currency, setCurrency] = useState("USD");

  const filledRows = rows.filter((r) => r.title || r.amount || r.due_date);
  const milestoneSum = filledRows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const mismatch = filledRows.length > 0 && Number(total) > 0 && milestoneSum !== Number(total);

  const err = (name: string) =>
    state.fieldErrors?.[name] ? (
      <p className="mt-1 text-xs text-red-600">{state.fieldErrors[name]}</p>
    ) : null;

  const update = (i: number, key: keyof Row, value: string) =>
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [key]: value } : r)));

  // Submit via onSubmit (not action=) so React does not clear the form
  // if the server sends back a validation error.
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  };

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <fieldset className="card space-y-4" disabled={pending}>
        <SectionTitle n={1} title={t.sections.project} />
        <Field label={t.projectName} name="project_name" error={err("project_name")} />
        {clients.length > 0 && (
          <div>
            <label className="label" htmlFor="client_pick">{t.pickClient}</label>
            <select id="client_pick" className="input" value={clientId} onChange={(e) => pick(e.target.value)}>
              <option value="">{t.pickClientNew}</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.email ? ` — ${c.email}` : ""}
                </option>
              ))}
            </select>
          </div>
        )}
        <input type="hidden" name="client_id" value={clientId} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t.clientName}
            name="client_name"
            error={err("client_name")}
            value={clientName}
            onChange={(e) => {
              setClientName(e.target.value);
              setClientId("");
            }}
          />
          <Field
            label={t.clientEmail}
            name="client_email"
            type="email"
            inputMode="email"
            error={err("client_email")}
            value={clientEmail}
            onChange={(e) => {
              setClientEmail(e.target.value);
              setClientId("");
            }}
          />
        </div>
        <div>
          <label className="label" htmlFor="scope">{t.scope}</label>
          <textarea className="input min-h-28" id="scope" name="scope" required />
          <p className="hint">{t.scopeHint}</p>
          {err("scope")}
        </div>
        <div>
          <label className="label" htmlFor="deliverables">{t.deliverables}</label>
          <textarea className="input min-h-24" id="deliverables" name="deliverables" required />
          <p className="hint">{t.deliverablesHint}</p>
          {err("deliverables")}
        </div>
      </fieldset>

      <fieldset className="card space-y-4" disabled={pending}>
        <SectionTitle n={2} title={t.sections.money} />
        <div className="grid gap-4 sm:grid-cols-3">
          <Field
            label={t.revisions}
            name="revisions"
            type="number"
            min={0}
            defaultValue="2"
            inputMode="numeric"
            error={err("revisions")}
          />
          <div>
            <label className="label" htmlFor="total_amount">{t.totalAmount}</label>
            <input
              className="input"
              id="total_amount"
              name="total_amount"
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              required
              value={total}
              onChange={(e) => setTotal(e.target.value)}
            />
            {err("total_amount")}
          </div>
          <div>
            <label className="label" htmlFor="currency">{t.currency}</label>
            <select
              className="input"
              id="currency"
              name="currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
            >
              <option value="USD">USD ($)</option>
              <option value="BDT">BDT (৳)</option>
            </select>
          </div>
        </div>

        <div>
          <p className="label">{t.milestones}</p>
          <p className="hint mb-3 mt-0">{t.milestonesHint}</p>
          <input type="hidden" name="milestones" value={JSON.stringify(filledRows)} />
          <div className="space-y-3">
            {rows.map((row, i) => (
              <div
                key={i}
                className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 p-3 sm:grid-cols-[1fr_8rem_10rem_auto] sm:border-0 sm:p-0"
              >
                <input
                  className="input col-span-2 sm:col-span-1"
                  placeholder={t.milestoneTitle}
                  aria-label={t.milestoneTitle}
                  value={row.title}
                  onChange={(e) => update(i, "title", e.target.value)}
                />
                <input
                  className="input"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  placeholder={t.milestoneAmount}
                  aria-label={t.milestoneAmount}
                  value={row.amount}
                  onChange={(e) => update(i, "amount", e.target.value)}
                />
                <input
                  className="input"
                  type="date"
                  aria-label={t.milestoneDate}
                  value={row.due_date}
                  onChange={(e) => update(i, "due_date", e.target.value)}
                />
                <button
                  type="button"
                  className="btn-danger col-span-2 sm:col-span-1"
                  onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                >
                  {t.remove}
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setRows((rs) => [...rs, { ...emptyRow }])}
            >
              {t.addMilestone}
            </button>
            {filledRows.length > 0 && (
              <p className={`text-sm ${mismatch ? "text-amber-700" : "text-slate-600"}`}>
                {t.milestoneSum}: {currency} {milestoneSum.toLocaleString("en-US")}
                {mismatch && ` — ${t.milestoneMismatch}`}
              </p>
            )}
          </div>
          {err("milestones")}
        </div>

        <Field label={t.deadline} name="deadline" type="date" error={err("deadline")} />
      </fieldset>

      <fieldset className="card space-y-4" disabled={pending}>
        <SectionTitle n={3} title={t.sections.terms} />
        <div>
          <label className="label" htmlFor="payment_terms">{t.paymentTerms}</label>
          <textarea className="input min-h-20" id="payment_terms" name="payment_terms" required />
          <p className="hint">{t.paymentTermsHint}</p>
          {err("payment_terms")}
        </div>
        <div>
          <label className="label" htmlFor="late_payment_terms">{t.lateTerms}</label>
          <textarea
            className="input min-h-20"
            id="late_payment_terms"
            name="late_payment_terms"
            required
          />
          <p className="hint">{t.lateTermsHint}</p>
          {err("late_payment_terms")}
        </div>
      </fieldset>

      {state.error && (
        <p className="rounded-xl bg-seal-50 p-3 text-sm text-seal-700" role="alert">
          {state.error}
        </p>
      )}

      <button className="btn-primary w-full py-2.5 sm:w-auto sm:px-6" disabled={pending}>
        {pending ? t.generating : t.submit}
      </button>
    </form>
  );
}

function SectionTitle({ n, title }: { n: number; title: string }) {
  return (
    <div className="mb-2 flex items-center gap-3 border-b border-slate-100 pb-4">
      <span className="grid size-8 place-items-center rounded-xl bg-brand-700 text-sm font-bold text-white">
        {n}
      </span>
      <h2 className="font-display text-lg font-bold">{title}</h2>
    </div>
  );
}

function Field({
  label,
  name,
  error,
  ...props
}: { label: string; name: string; error: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input className="input" id={name} name={name} required {...props} />
      {error}
    </div>
  );
}
