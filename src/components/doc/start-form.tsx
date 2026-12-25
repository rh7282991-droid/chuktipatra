"use client";

import { useActionState, useState } from "react";
import { createDesignedContract, type FormState } from "@/app/actions/contracts";
import { chip, CurrencyToggle, FormEnd, Step } from "@/components/doc/form-kit";
import { TemplatePicker, type SavedTemplate } from "@/components/doc/template-picker";
import { NO_LOOK, type Look } from "@/lib/doc/restyle";
import { TEMPLATES } from "@/lib/doc/templates";
import { formatDate, shortMoney } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";
import { submitWithoutReset } from "@/lib/submit";
import type { Branding, Currency } from "@/lib/types";

export interface PickClient {
  id: string;
  name: string;
  email: string;
}

const ADVANCES = [0, 30, 50, 100];

export function DesignStartForm({
  t,
  tl,
  tf,
  clients,
  initialClientId = "",
  lang,
  myTemplates = [],
  branding,
  today,
}: {
  t: Dict["builder"]["start"];
  tl: Dict["builder"]["whole"];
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
  const [look, setLook] = useState<Look>(NO_LOOK);
  const initial = clients.find((c) => c.id === initialClientId);
  // "" = nobody picked yet, "new" = typing a new client, otherwise a client id.
  const [pick, setPick] = useState(initial?.id ?? (clients.length ? "" : "new"));
  const [newName, setNewName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [project, setProject] = useState("");
  const [currency, setCurrency] = useState<Currency>("BDT");
  const [amount, setAmount] = useState("");
  const [work, setWork] = useState("");
  const [delivery, setDelivery] = useState("");
  const [advance, setAdvance] = useState(50);

  const picked = clients.find((c) => c.id === pick);
  const name = picked ? picked.name : pick === "new" ? newName : "";
  const me = branding.business_name || branding.full_name || "Freelancer";
  const meta = TEMPLATES.find((m) => m.id === template);
  const monthly = Boolean(meta?.monthly);
  /** The ready contracts write these answers into the text; a saved or blank one has its own. */
  const ready = Boolean(meta);
  /** Nothing left open in the text, so it skips the designer. */
  const complete = ready && Number(amount) > 0 && work.trim() !== "" && (monthly || delivery !== "");
  const typed = {
    title: project,
    clientName: name,
    freelancerName: me,
    amount: Number(amount) || null,
    currency,
    date: formatDate(today),
    logo: branding.logo,
    work: work
      .split("\n")
      .map((w) => w.trim())
      .filter(Boolean),
    delivery: delivery ? formatDate(delivery) : undefined,
    advance,
  };
  const err = (k: string) => state.fieldErrors?.[k] && <p className="mt-1 text-xs text-seal-700">{state.fieldErrors[k]}</p>;

  return (
    <form onSubmit={submitWithoutReset(action)} className="space-y-5">
      <input type="hidden" name="template" value={template} />
      <input type="hidden" name="client_id" value={picked?.id ?? ""} />
      <input type="hidden" name="currency" value={currency} />
      <input type="hidden" name="advance" value={advance} />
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
                {monthly ? t.monthlyFee : t.amount}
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
              {err("total_amount")}
            </div>
            {ready && (
              <>
                <div>
                  <label className="label" htmlFor="work">
                    {monthly ? t.workMonthly : t.work}
                  </label>
                  <textarea
                    id="work"
                    name="work"
                    rows={4}
                    maxLength={4000}
                    value={work}
                    onChange={(e) => setWork(e.target.value)}
                    placeholder={t.workPh}
                    className="input"
                  />
                  <p className="hint mt-1">{t.workHint}</p>
                </div>
                {!monthly && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="label" htmlFor="delivery">
                        {template === "royal" ? t.eventDate : t.delivery}
                      </label>
                      <input
                        id="delivery"
                        name="delivery"
                        type="date"
                        min={today}
                        value={delivery}
                        onChange={(e) => setDelivery(e.target.value)}
                        className="input"
                      />
                    </div>
                    <div>
                      <p className="label">{t.advance}</p>
                      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={t.advance}>
                        {ADVANCES.map((a) => (
                          <button key={a} type="button" role="radio" aria-checked={advance === a} onClick={() => setAdvance(a)} className={chip(advance === a)}>
                            {`${a.toLocaleString(lang === "bn" ? "bn-BD" : "en-US")}%`}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </Step>

        {/* 3. Design */}
        <Step n={3} title={t.c3} done>
          <TemplatePicker
            value={template}
            onChange={setTemplate}
            lang={lang}
            t={{ ...t, templateHint: t.pickKind }}
            tl={tl}
            look={look}
            onLook={setLook}
            mine={myTemplates}
            kind="contract"
            logo={branding.logo}
            typed={typed}
          />
        </Step>
      </div>

      <FormEnd
        rows={[{ label: monthly ? t.monthlyFee : t.sumAmount, value: Number(amount) > 0 ? shortMoney(Number(amount), currency) : t.sumEmpty }]}
        note={complete ? t.cNext1 : t.cNextDesign}
        error={state.error}
        submit={t.create}
        disabled={pending}
      />
    </form>
  );
}
