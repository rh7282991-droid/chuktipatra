"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { deleteTemplate } from "@/app/actions/templates";
import { bleedCss, BlockView, pageCss } from "@/components/doc/doc-view";
import { IconTrash } from "@/components/icons";
import { sampleInvoiceData } from "@/lib/doc/invoice-fields";
import { buildInvoiceTemplate, INVOICE_TEMPLATES } from "@/lib/doc/invoice-templates";
import { sampleProposalData } from "@/lib/doc/proposal-fields";
import { buildProposalTemplate, PROPOSAL_TEMPLATES } from "@/lib/doc/proposal-templates";
import { PAGE_WIDTH, type Doc, type DocKind, type InvoiceData } from "@/lib/doc/model";
import { buildTemplate, sampleContext, TEMPLATES } from "@/lib/doc/templates";
import type { Dict, Lang } from "@/lib/i18n";

const THUMB_WIDTH = 240;
const SCALE = THUMB_WIDTH / PAGE_WIDTH;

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

/** The top of a document, shrunk to a card. */
function Thumb({ doc, data }: { doc: Doc | null; data?: InvoiceData | null }) {
  return (
    <div className="pointer-events-none relative h-[300px] overflow-hidden bg-slate-100" aria-hidden="true">
      <div className="absolute inset-0 flex justify-center pt-4">
        <div style={{ width: THUMB_WIDTH, height: 284, overflow: "hidden" }} className="rounded-t-md shadow-sm">
          {doc ? (
            <div style={{ width: PAGE_WIDTH, transform: `scale(${SCALE})`, transformOrigin: "top left" }}>
              <div style={{ ...pageCss(doc.page), minHeight: 1123 }} className="flex flex-col">
                {doc.blocks.map((b, i) => (
                  <div key={b.id} style={{ paddingBottom: 12, ...bleedCss(b, doc.page, i === 0) }}>
                    <BlockView block={b} names={{ left: "Your Name", right: "Nova Studio" }} data={data} />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid h-full place-items-center bg-white">
              <span className="grid size-14 place-items-center rounded-2xl border-2 border-dashed border-slate-300 text-3xl text-slate-300">+</span>
            </div>
          )}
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
  fallback = "emerald",
}: {
  value: string;
  onChange: (id: string) => void;
  lang: Lang;
  t: Dict["builder"]["start"];
  mine?: SavedTemplate[];
  kind?: DocKind;
  /** Picked when the selected saved template is deleted. */
  fallback?: string;
}) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [gone, setGone] = useState<string[]>([]);

  const data = useMemo(() => (kind === "invoice" ? sampleInvoiceData() : kind === "proposal" ? sampleProposalData() : null), [kind]);
  const metas = kind === "invoice" ? INVOICE_TEMPLATES : kind === "proposal" ? PROPOSAL_TEMPLATES : TEMPLATES;
  const docs = useMemo(() => {
    if (kind === "invoice") return Object.fromEntries(INVOICE_TEMPLATES.map((m) => [m.id, buildInvoiceTemplate(m.id, { logo: null })]));
    if (kind === "proposal") return Object.fromEntries(PROPOSAL_TEMPLATES.map((m) => [m.id, buildProposalTemplate(m.id, { logo: null })]));
    const ctx = sampleContext(lang);
    return Object.fromEntries(TEMPLATES.map((m) => [m.id, buildTemplate(m.id, ctx)]));
  }, [lang, kind]);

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
    { id: "blank", name: t.blank, desc: t.blankDesc, doc: null },
    ...metas.map((m) => ({ id: m.id, name: m.name[lang], desc: m.desc[lang], doc: docs[m.id] })),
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

  const grid = (options: Option[]) => (
    <div role="radiogroup" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {options.map((o) => {
        const on = value === o.id;
        return (
          <div key={o.id} className="relative">
            <button
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(o.id)}
              className={`group w-full overflow-hidden rounded-2xl border bg-white text-left transition ${
                on ? "border-brand-600 ring-2 ring-brand-600/30" : "border-slate-200 hover:border-brand-300 hover:shadow-md"
              }`}
            >
              <Thumb doc={o.doc} data={data} />
              <div className="flex items-start justify-between gap-2 border-t border-slate-100 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink">{o.name}</p>
                  <p className="text-xs text-slate-500">{o.desc}</p>
                </div>
                {on && (
                  <span className="shrink-0 rounded-full bg-brand-700 px-2 py-0.5 text-[11px] font-semibold text-white">{t.selected}</span>
                )}
              </div>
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
