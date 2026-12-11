"use client";

import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { deleteDeal, moveDeal } from "@/app/actions/crm";
import { stageTone } from "@/components/crm-ui";
import { IconCalendar, IconTrash } from "@/components/icons";
import { formatMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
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

const STAGES: DealStage[] = ["lead", "proposal", "negotiation", "won", "lost"];

export function PipelineBoard({ deals, t, locale }: { deals: BoardDeal[]; t: Dict["crm"]; locale: string }) {
  const [, start] = useTransition();
  const [optimistic, apply] = useOptimistic(
    deals,
    (state: BoardDeal[], a: { id: string; stage?: DealStage; remove?: boolean }) =>
      a.remove ? state.filter((d) => d.id !== a.id) : state.map((d) => (d.id === a.id ? { ...d, stage: a.stage! } : d)),
  );
  const [over, setOver] = useState<DealStage | null>(null);

  const move = (id: string, stage: DealStage) =>
    start(async () => {
      apply({ id, stage });
      await moveDeal(id, stage);
    });
  const remove = (id: string) =>
    start(async () => {
      apply({ id, remove: true });
      await deleteDeal(id);
    });

  const dateFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const total = (list: BoardDeal[]) => {
    const sums: Partial<Record<Currency, number>> = {};
    for (const d of list) sums[d.currency] = (sums[d.currency] ?? 0) + Number(d.value);
    return (Object.entries(sums) as [Currency, number][])
      .map(([cur, v]) => `${cur === "USD" ? "$" : "৳"}${v.toLocaleString("en-US", { maximumFractionDigits: 0 })}`)
      .join(" + ");
  };

  return (
    <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
      <div className="grid min-w-[1100px] grid-cols-5 gap-4">
        {STAGES.map((stage) => {
          const list = optimistic.filter((d) => d.stage === stage);
          return (
            <section
              key={stage}
              onDragOver={(e) => {
                e.preventDefault();
                setOver(stage);
              }}
              onDragLeave={() => setOver((s) => (s === stage ? null : s))}
              onDrop={(e) => {
                e.preventDefault();
                setOver(null);
                const id = e.dataTransfer.getData("text/plain");
                const deal = optimistic.find((d) => d.id === id);
                if (deal && deal.stage !== stage) move(id, stage);
              }}
              className={`flex min-h-80 flex-col rounded-2xl border-2 p-3 transition ${
                over === stage ? "border-brand-400 bg-brand-50/60" : "border-transparent bg-paper-dark/70"
              }`}
            >
              <header className="mb-3 px-1">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-bold">
                    <span className={`size-2.5 rounded-full ${stageTone[stage].dot}`} />
                    {t.stages[stage]}
                  </h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-500">
                    {list.length.toLocaleString(locale)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{list.length ? total(list) : " "}</p>
              </header>

              <ul className="flex flex-1 flex-col gap-2.5">
                {list.length === 0 && (
                  <li className="grid flex-1 place-items-center rounded-xl border border-dashed border-slate-300 py-8 text-xs text-slate-400">
                    {t.pipeline.empty}
                  </li>
                )}
                {list.map((d) => (
                  <li
                    key={d.id}
                    draggable
                    onDragStart={(e) => {
                      e.dataTransfer.setData("text/plain", d.id);
                      e.dataTransfer.effectAllowed = "move";
                    }}
                    className="group cursor-grab rounded-xl border border-slate-200 bg-white p-3 shadow-sm transition hover:border-brand-300 hover:shadow-md active:cursor-grabbing"
                  >
                    <div className={`mb-2 h-1 w-8 rounded-full ${stageTone[d.stage].bar}`} />
                    <p className="text-sm leading-snug font-semibold">{d.title}</p>
                    {d.client && (
                      <Link href={`/clients/${d.client.id}`} className="mt-0.5 block truncate text-xs text-slate-500 hover:text-brand-700">
                        {d.client.name}
                      </Link>
                    )}
                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      <span className="font-display text-base font-bold">{formatMoney(d.value, d.currency)}</span>
                      {d.expected_close && (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                          <IconCalendar size={12} />
                          {dateFmt.format(new Date(d.expected_close))}
                        </span>
                      )}
                    </div>
                    <div className="mt-2.5 flex items-center gap-1.5 border-t border-slate-100 pt-2.5">
                      <select
                        value={d.stage}
                        onChange={(e) => move(d.id, e.target.value as DealStage)}
                        aria-label={t.pipeline.moveTo}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-paper px-2 py-1 text-xs font-semibold"
                      >
                        {STAGES.map((s) => (
                          <option key={s} value={s}>
                            {t.stages[s]}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => remove(d.id)}
                        className="grid size-7 place-items-center rounded-lg text-slate-300 transition hover:bg-seal-50 hover:text-seal-600"
                        aria-label={t.pipeline.deleteDeal}
                        title={t.pipeline.deleteDeal}
                      >
                        <IconTrash size={14} />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
