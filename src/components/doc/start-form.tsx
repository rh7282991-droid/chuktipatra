"use client";

import { useActionState, useState } from "react";
import { createDesignedContract, type FormState } from "@/app/actions/contracts";
import { CurrencyToggle, DesignChoice, Step, SummaryCard } from "@/components/doc/form-kit";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { IconArrowRight } from "@/components/icons";
import { formatMoney } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import type { Currency } from "@/lib/types";

export interface PickClient {
  id: string;
  name: string;
  email: string;
}

export function DesignStartForm({
  t,
  tf,
  clients,
  initialClientId = "",
  lang,
  myTemplates = [],
}: {
  t: Dict["builder"]["start"];
  tf: Dict["form"];
  clients: PickClient[];
  initialClientId?: string;
  lang: Lang;
  myTemplates?: SavedTemplate[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(createDesignedContract, {});
  // Start on the newest saved template if the user has one.
  const [template, setTemplate] = useState(myTemplates[0] ? `u:${myTemplates[0].id}` : "emerald");
  const initial = clients.find((c) => c.id === initialClientId);
  // "" = nobody picked yet, "new" = typing a new client, otherwise a client id.
  const [pick, setPick] = useState(initial?.id ?? (clients.length ? "" : "new"));
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [project, setProject] = useState("");
  const [currency, setCurrency] = useState<Currency>("BDT");
  const [amount, setAmount] = useState("");

  const picked = clients.find((c) => c.id === pick);
  const name = picked ? picked.name : pick === "new" ? newName : "";
  const err = (k: string) => state.fieldErrors?.[k] && <p className="mt-1 text-xs text-seal-700">{state.fieldErrors[k]}</p>;

  return (
    <form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
      <input type="hidden" name="template" value={template} />
      <input type="hidden" name="client_id" value={picked?.id ?? ""} />
      <input type="hidden" name="currency" value={currency} />
      {picked && (
        <>
          <input type="hidden" name="client_name" value={picked.name} />
          <input type="hidden" name="client_email" value={picked.email ?? ""} />
        </>
      )}

      <div className="space-y-5">
        {/* 1. Who */}
        <Step n={1} title={t.c1} hint={t.c1Hint}>
          <div className="grid gap-4 sm:grid-cols-2">
            {clients.length > 0 && (
              <div className="sm:col-span-2">
                <label className="label" htmlFor="client_pick">
                  {tf.pickClient}
                </label>
                <select id="client_pick" className="input" required value={pick} onChange={(e) => setPick(e.target.value)}>
                  <option value="" disabled>
                    {tf.pickClient}
                  </option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="new">+ {t.newClient}</option>
                </select>
              </div>
            )}
            {pick === "new" && (
              <>
                <div>
                  <label className="label" htmlFor="client_name">
                    {tf.clientName}
                  </label>
                  <input
                    id="client_name"
                    name="client_name"
                    required
                    maxLength={200}
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    className="input"
                  />
                  {err("client_name")}
                </div>
                <div>
                  <label className="label" htmlFor="client_email">
                    {tf.clientEmail}
                  </label>
                  <input
                    id="client_email"
                    name="client_email"
                    type="email"
                    maxLength={320}
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    className="input"
                  />
                  {err("client_email")}
                </div>
              </>
            )}
          </div>
        </Step>

        {/* 2. What */}
        <Step n={2} title={t.c2} hint={t.c2Hint}>
          <div className="space-y-4">
            <div>
              <label className="label" htmlFor="project_name">
                {t.docTitle}
              </label>
              <input
                id="project_name"
                name="project_name"
                required
                maxLength={200}
                value={project}
                onChange={(e) => setProject(e.target.value)}
                placeholder={t.docTitleHint}
                className="input"
              />
              {err("project_name")}
            </div>
            <div>
              <div className="mb-1.5 flex items-end justify-between gap-3">
                <label className="label mb-0" htmlFor="total_amount">
                  {t.amount}
                </label>
                <CurrencyToggle value={currency} onChange={setCurrency} label={tf.currency} />
              </div>
              <input
                id="total_amount"
                name="total_amount"
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="input tabular-nums"
              />
              <p className="hint mt-1">{t.amountHint}</p>
              {err("total_amount")}
            </div>
          </div>
        </Step>

        {/* 3. Design */}
        <Step n={3} title={t.c3}>
          <DesignChoice value={template} onChange={setTemplate} kind="contract" lang={lang} t={t} mine={myTemplates} />
        </Step>
      </div>

      <SummaryCard
        title={t.summary}
        rows={[
          { label: t.sumClient, value: name.trim() || t.sumEmpty },
          { label: t.sumProject, value: project.trim() || t.sumEmpty },
          { label: t.sumAmount, value: Number(amount) > 0 ? formatMoney(Number(amount), currency) : t.sumEmpty, strong: true },
        ]}
        nextTitle={t.next}
        next={[t.cNext1, t.cNext2, t.cNext3]}
        error={state.error}
        submit={
          <>
            {t.create}
            <IconArrowRight size={16} />
          </>
        }
        disabled={pending}
      />
    </form>
  );
}
