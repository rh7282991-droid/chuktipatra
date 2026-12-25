"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useMemo, useState } from "react";
import { deleteTemplate } from "@/app/actions/templates";
import { bleedCss, BlockView, pageCss } from "@/components/doc/doc-view";
import { IconCheck, IconPlus, IconTrash } from "@/components/icons";
import { sampleInvoiceData } from "@/lib/doc/invoice-fields";
import { buildInvoiceTemplate, INVOICE_TEMPLATES } from "@/lib/doc/invoice-templates";
import { sampleProposalData } from "@/lib/doc/proposal-fields";
import { buildProposalTemplate, PROPOSAL_TEMPLATES } from "@/lib/doc/proposal-templates";
import type { Doc, DocKind, InvoiceData } from "@/lib/doc/model";
import { buildTemplate, sampleContext, TEMPLATES } from "@/lib/doc/templates";
import type { Dict, Lang } from "@/lib/i18n";

/** A template the user saved from the designer. */
export interface SavedTemplate {
  id: string;
  name: string;
  doc: Doc;
  created_at: string;
}

interface Option {
  id: string;
  name: string;
  desc: string;
  doc: Doc | null;
  /** Saved template id, for the delete button. */
  savedId?: string;
}

/** The user's own values where there are some, the made-up ones in the gaps. */
function withLive(sample: InvoiceData | null, live?: InvoiceData | null): InvoiceData | null {
  if (!sample || !live) return sample;
  const own = Object.fromEntries(Object.entries(live.fields).filter(([, v]) => v.trim()));
  if (live.total > 0) return { ...live, fields: { ...sample.fields, ...own } };
  const { total, balance, amount_due, status } = sample.fields;
  return { ...sample, fields: { ...sample.fields, ...own, total, balance, amount_due, status } };
}

/** A document's whole first page, as wide as the card. */
function Thumb({ doc, data }: { doc: Doc; data?: InvoiceData | null }) {
  const last = doc.blocks.length - 1;
  return (
    <div className="pointer-events-none @container relative aspect-[794/1123] overflow-hidden bg-white" aria-hidden="true">
      <div className="sheet-fit">
        <div style={{ ...pageCss(doc.page), minHeight: 1123 }} className="flex flex-col">
          {doc.blocks.map((b, i) => (
            <div key={b.id} style={{ paddingBottom: 12, ...bleedCss(b, doc.page, i === 0, i === last) }}>
              <BlockView block={b} names={{ left: "Your Name", right: "Nova Studio" }} data={data} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TemplatePicker({
  value,
  onChange,
  lang,
  t,
  mine = [],
  kind = "contract",
  logo = null,
  live,
  fallback = "emerald",
}: {
  value: string;
  onChange: (id: string) => void;
  lang: Lang;
  t: Dict["builder"]["start"];
  mine?: SavedTemplate[];
  kind?: DocKind;
  /** The user's own logo and details on the ready designs, instead of the made-up ones. */
  logo?: string | null;
  live?: InvoiceData | null;
  /** Picked when the selected saved template is deleted. */
  fallback?: string;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [gone, setGone] = useState<string[]>([]);

  const sample = useMemo(() => (kind === "invoice" ? sampleInvoiceData() : kind === "proposal" ? sampleProposalData() : null), [kind]);
  const metas = kind === "invoice" ? INVOICE_TEMPLATES : kind === "proposal" ? PROPOSAL_TEMPLATES : TEMPLATES;
  const docs = useMemo(() => {
    if (kind === "invoice") return Object.fromEntries(INVOICE_TEMPLATES.map((m) => [m.id, buildInvoiceTemplate(m.id, { logo })]));
    if (kind === "proposal") return Object.fromEntries(PROPOSAL_TEMPLATES.map((m) => [m.id, buildProposalTemplate(m.id, { logo: null })]));
    const ctx = sampleContext(lang);
    return Object.fromEntries(TEMPLATES.map((m) => [m.id, buildTemplate(m.id, ctx)]));
  }, [lang, kind, logo]);
  const shown = useDeferredValue(live);
  const data = useMemo(() => withLive(sample, shown), [sample, shown]);

  const dateFmt = new Intl.DateTimeFormat(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  const saved: Option[] = mine
    .filter((m) => !gone.includes(m.id))
    .map((m) => ({
      id: `u:${m.id}`,
      name: m.name,
      desc: `${t.savedOn} ${dateFmt.format(new Date(m.created_at))}`,
      doc: m.doc,
      savedId: m.id,
    }));
  const ready: Option[] = [
    ...metas.map((m) => ({ id: m.id, name: m.name[lang], desc: m.desc[lang], doc: docs[m.id] })),
    { id: "blank", name: t.blank, desc: t.blankDesc, doc: null },
  ];

  const remove = async (o: Option) => {
    if (!o.savedId || !window.confirm(`${o.name}\n\n${t.confirmDeleteTemplate}`)) return;
    setDeleting(o.savedId);
    const res = await deleteTemplate(o.savedId);
    setDeleting(null);
    if (!res.ok) return;
    setGone((g) => [...g, o.savedId!]);
    if (value === o.id) onChange(fallback);
    router.refresh();
  };

  // The blank page takes the last free place in a row of three, or a row of its own.
  const slot = ready.length % 3 === 0;

  const grid = (options: Option[]) => (
    <div role="radiogroup" className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-5">
      {options.map((o) => {
        const on = value === o.id;
        return (
          <div key={o.id} className={`relative ${o.doc ? "" : slot ? "max-sm:col-span-full" : "col-span-full"}`}>
            <button
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.id)}
              className={`group w-full overflow-hidden rounded-xl bg-white text-left shadow-paper transition-shadow ${
                on ? "ring-[3px] ring-brand-600" : "ring-1 ring-slate-900/10 hover:shadow-md hover:ring-2 hover:ring-brand-400"
              } ${o.doc ? "" : `flex items-center gap-4 border-2 border-dashed border-slate-300 px-4 shadow-none ring-0 ${slot ? "sm:h-full sm:flex-col sm:justify-center sm:gap-3 sm:text-center" : ""}`}`}
            >
              {o.doc ? (
                <Thumb doc={o.doc} data={data} />
              ) : (
                <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-800">
                  <IconPlus size={17} strokeWidth={2.2} />
                </span>
              )}
              <span
                className={`flex min-w-0 items-start gap-2 ${o.doc ? "border-t border-line px-3 py-3 sm:px-4" : `py-3.5 ${slot ? "max-sm:flex-1 sm:flex-col sm:items-center sm:py-0" : "flex-1"}`}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink">{o.name}</span>
                  <span className="mt-0.5 block text-[13px] text-pretty text-slate-600">{o.desc}</span>
                </span>
                {on && (
                  <span title={t.selected} className="grid size-6 shrink-0 place-items-center rounded-full bg-brand-700 text-white">
                    <IconCheck size={14} strokeWidth={3} />
                  </span>
                )}
              </span>
            </button>
            {o.savedId && (
              <button
                type="button"
                onClick={() => remove(o)}
                disabled={deleting === o.savedId}
                title={t.deleteTemplate}
                aria-label={`${t.deleteTemplate}: ${o.name}`}
                className="absolute top-2 right-2 grid size-8 place-items-center rounded-lg bg-white/90 text-slate-500 shadow ring-1 ring-slate-200 transition hover:bg-seal-50 hover:text-seal-600 disabled:opacity-40"
              >
                <IconTrash size={15} />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <fieldset className="space-y-6">
      <legend className="label">{t.chooseTemplate}</legend>
      <p className="hint -mt-1">{t.templateHint}</p>
      {saved.length > 0 && (
        <div>
          <p className="text-sm font-bold text-ink">☆ {t.myTemplates}</p>
          <p className="hint mb-3">{t.myTemplatesHint}</p>
          {grid(saved)}
        </div>
      )}
      <div>
        {saved.length > 0 && <p className="mb-3 text-sm font-bold text-ink">{t.readyTemplates}</p>}
        {grid(ready)}
      </div>
    </fieldset>
  );
}
