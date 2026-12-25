"use client";

import { useActionState, useMemo, useState } from "react";
import { createDesignedContract, type FormState } from "@/app/actions/contracts";
import { CurrencyToggle, DesignChoice, FORM_GRID, PaperPocket, Step } from "@/components/doc/form-kit";
import type { SavedTemplate } from "@/components/doc/template-picker";
import { IconArrowRight } from "@/components/icons";
import { emptyDoc } from "@/lib/doc/model";
import { buildTemplate } from "@/lib/doc/templates";
import { formatDate, shortMoney } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";
import type { Branding, Currency } from "@/lib/types";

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
  branding,
  today,
}: {
  t: Dict["builder"]["start"];
  tf: Dict["form"];
  clients: PickClient[];
  initialClientId?: string;
  lang: Lang;
  myTemplates?: SavedTemplate[];
  /** The sender, as the client sees them on the paper. */
  branding: Branding;
  today: string;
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
  const me = branding.business_name || branding.full_name || "Freelancer";
  const doc = useMemo(
    () =>
      myTemplates.find((m) => `u:${m.id}` === template)?.doc ??
      buildTemplate(template, {
        title: project.trim() || t.docTitle,
        clientName: name.trim() || t.sumClient,
        freelancerName: me,
        amount: Number(amount) || null,
        currency,
        date: formatDate(today),
        logo: branding.logo,
      }) ??
      emptyDoc(),
    [myTemplates, template, project, name, amount, currency, me, today, branding.logo, t],
  );
  const paper = { doc, names: { left: me, right: name.trim() } };
  const err = (k: string) => state.fieldErrors?.[k] && <p className="mt-1 text-xs text-seal-700">{state.fieldErrors[k]}</p>;

  return (
    <form onSubmit={submitWithoutReset(action)} className={FORM_GRID}>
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
        <Step n={1} title={t.c1} done={Boolean(name.trim())}>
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
        <Step n={2} title={t.c2} done={Boolean(project.trim())} aside={<CurrencyToggle value={currency} onChange={setCurrency} label={tf.currency} />}>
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
              <label className="label" htmlFor="total_amount">
                {t.amount}
              </label>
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
        <Step n={3} title={t.c3} done>
          <DesignChoice value={template} onChange={setTemplate} kind="contract" lang={lang} t={t} mine={myTemplates} paper={paper} />
        </Step>
      </div>

      <PaperPocket
        paper={paper}
        totalLabel={t.sumAmount}
        total={Number(amount) > 0 ? shortMoney(Number(amount), currency) : t.sumEmpty}
        rows={[
          { label: t.sumClient, value: name.trim() || t.sumEmpty },
          { label: t.sumProject, value: project.trim() || t.sumEmpty },
        ]}
        note={t.cNext1}
        error={state.error}
        submit={
          <>
            {t.create}
            <IconArrowRight size={17} strokeWidth={2.4} />
          </>
        }
        disabled={pending}
      />
    </form>
  );
}
