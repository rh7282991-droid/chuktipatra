"use client";

import Link from "next/link";
import { useCallback, useOptimistic, useState, useTransition } from "react";
import { deleteDeal, moveDeal } from "@/app/actions/crm";
import { EmptyState, PageHeader, stageTone } from "@/components/crm-ui";
import { DealForm } from "@/components/deal-form";
import { DocList, Steps, TONE as TONES, type Tone } from "@/components/doc-list";
import { IconPlus, IconTrash, IconTrend } from "@/components/icons";
import { StagePanel } from "@/components/stage-panel";
import { DEAL_STAGES, totalLine } from "@/lib/crm";
import { shortMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { daysBetween } from "@/lib/invoices";
import type { Currency, DealStage } from "@/lib/types";

export interface BoardDeal {
  id: string;
  title: string;
  value: number;
  currency: Currency;
  stage: DealStage;
  expected_close: string | null;
  client: { id: string; name: string } | null;
}

const TONE: Record<DealStage, Tone> = { lead: "lead", proposal: "offer", negotiation: "wait", won: "done", lost: "closed" };
/** How far along the road a stage is. A lost deal went the whole way too, only without a yes. */
const REACHED: Record<DealStage, number> = { lead: 1, proposal: 2, negotiation: 3, won: 3, lost: 3 };
const isOpen = (d: BoardDeal) => d.stage !== "won" && d.stage !== "lost";

/**
 * Deals on their way from first talk to a yes. The stages on top hold the count
 * and money, filter the list, and take a deal that is dropped on them.
 */
export function PipelineBoard({
  deals,
  clients,
  stage,
  t,
  locale,
  today,
}: {
  deals: BoardDeal[];
  clients: { id: string; name: string }[];
  /** The stage being looked at; null for every deal still open. */
  stage: DealStage | null;
  t: Dict["crm"];
  locale: string;
  today: string;
}) {
  const p = t.pipeline;
  const [, start] = useTransition();
  const [optimistic, apply] = useOptimistic(
    deals,
    (state: BoardDeal[], a: { id: string; stage?: DealStage; remove?: boolean }) =>
      a.remove ? state.filter((d) => d.id !== a.id) : state.map((d) => (d.id === a.id ? { ...d, stage: a.stage! } : d)),
  );
  const [adding, setAdding] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<DealStage | null>(null);
  const closeForm = useCallback(() => setAdding(false), []);

  const move = (id: string, to: DealStage) =>
    start(async () => {
      apply({ id, stage: to });
      await moveDeal(id, to);
    });
  const remove = (id: string) => {
    if (!window.confirm(p.confirmDelete)) return;
    start(async () => {
      apply({ id, remove: true });
      await deleteDeal(id);
    });
  };
  const endDrag = () => {
    setDragId(null);
    setOver(null);
  };

  const at = (s: DealStage | null) => optimistic.filter((d) => (s ? d.stage === s : isOpen(d)));
  const rows = at(stage);

  /** Time left until the day the freelancer hopes to close it. Settled deals have none. */
  const note = (d: BoardDeal): { note?: string; noteTone?: Tone } => {
    if (!isOpen(d)) return {};
    if (!d.expected_close) return { note: p.noDate };
    const days = daysBetween(today, d.expected_close);
    if (days === 0) return { note: p.today, noteTone: "wait" };
    const text = (days > 0 ? p.left : p.late).replace("{n}", Math.abs(days).toLocaleString(locale));
    return { note: text, noteTone: days < 0 ? "late" : undefined };
  };

  const newButton = (
    <button type="button" onClick={() => setAdding((v) => !v)} aria-expanded={adding} className="btn-primary">
      <IconPlus size={16} className={`transition-transform ${adding ? "rotate-45" : ""}`} />
      {p.newDeal}
    </button>
  );
  const form = adding && (
    <div className="card p-5 sm:p-6">
      {clients.length === 0 ? (
        <p className="text-sm text-slate-600">
          {p.needClient}{" "}
          <Link href="/clients/new" className="font-semibold text-brand-700 hover:underline">
            {t.clients.newClient} →
          </Link>
        </p>
      ) : (
        <div className="max-w-2xl">
          <DealForm t={t} clients={clients} onDone={closeForm} />
        </div>
      )}
    </div>
  );

  if (optimistic.length === 0) {
    return (
      <div className="space-y-5">
        <PageHeader title={p.title} action={adding ? newButton : undefined} />
        {form || (
          <div className="card p-0">
            <EmptyState icon={<IconTrend />} text={p.emptyAll} action={newButton} />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader title={p.title} action={newButton} />
      {form}
      <StagePanel
        label={p.moveTo}
        cells={[null, ...DEAL_STAGES].map((s, i) => ({
          key: s ?? "open",
          href: s ? `/pipeline?stage=${s}` : "/pipeline",
          label: s ? t.stages[s] : p.open,
          count: at(s).length.toLocaleString(locale),
          money: totalLine(at(s)),
          dot: s ? stageTone[s].dot : undefined,
          active: s === stage,
          // A deal is won or lost, so no arrow leads from one to the other.
          next: i > 1 && s !== "lost",
          drop:
            s && dragId && optimistic.find((d) => d.id === dragId)?.stage !== s
              ? {
                  over: over === s,
                  onOver: (e) => {
                    e.preventDefault();
                    setOver(s);
                  },
                  onLeave: () => setOver((v) => (v === s ? null : v)),
                  onDrop: (e) => {
                    e.preventDefault();
                    move(dragId, s);
                    endDrag();
                  },
                }
              : undefined,
        }))}
      />
      {rows.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconTrend />} text={p.none[stage ?? "open"]} />
        </div>
      ) : (
        <DocList
          rows={rows.map((d) => ({
            id: d.id,
            title: d.title,
            client: d.client ?? undefined,
            sheet: <DayLeaf date={d.expected_close} tone={TONE[d.stage]} locale={locale} />,
            bars: <Steps at={REACHED[d.stage]} tone={TONE[d.stage]} />,
            tone: TONE[d.stage],
            status: (
              <select
                value={d.stage}
                onChange={(e) => move(d.id, e.target.value as DealStage)}
                aria-label={`${p.moveTo}: ${d.title}`}
                className="cursor-pointer rounded-lg border border-line bg-white py-1 pr-1 pl-2 text-[13px] font-semibold transition-colors hover:border-slate-300"
              >
                {DEAL_STAGES.map((s) => (
                  <option key={s} value={s} className="text-ink">
                    {t.stages[s]}
                  </option>
                ))}
              </select>
            ),
            ...note(d),
            money: shortMoney(d.value, d.currency),
            action: (
              <button
                type="button"
                onClick={() => remove(d.id)}
                aria-label={`${p.deleteDeal}: ${d.title}`}
                title={p.deleteDeal}
                className="grid size-9 place-items-center rounded-full text-slate-400 transition-colors hover:bg-seal-50 hover:text-seal-600"
              >
                <IconTrash size={16} />
              </button>
            ),
            drag: {
              active: dragId === d.id,
              onStart: (e) => {
                e.dataTransfer.setData("text/plain", d.id);
                e.dataTransfer.effectAllowed = "move";
                setDragId(d.id);
              },
              onEnd: endDrag,
            },
          }))}
        />
      )}
    </div>
  );
}

/** The day the deal should close, as a leaf from a wall calendar in the colour of its stage. */
function DayLeaf({ date, tone, locale }: { date: string | null; tone: Tone; locale: string }) {
  const part = (o: Intl.DateTimeFormatOptions) => new Date(date!).toLocaleDateString(locale, { ...o, timeZone: "UTC" });
  return (
    <span
      className={`flex h-12 w-11 shrink-0 flex-col overflow-hidden rounded-md border bg-white text-center ${date ? "border-slate-300" : "border-dashed border-slate-300"}`}
    >
      <span aria-hidden className={`h-1.5 shrink-0 ${TONES[tone].bar}`} />
      {date ? (
        <span className="flex flex-1 flex-col items-center justify-center">
          <span className="font-display text-base leading-none font-bold text-ink tabular-nums">{part({ day: "numeric" })}</span>
          <span className="mt-1 text-[11px] leading-none text-slate-500">{part({ month: "short" })}</span>
        </span>
      ) : (
        <span aria-hidden className="grid flex-1 place-items-center text-slate-300">
          –
        </span>
      )}
    </span>
  );
}
