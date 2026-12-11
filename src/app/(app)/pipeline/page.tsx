import Link from "next/link";
import { PageHeader } from "@/components/crm-ui";
import { DealForm } from "@/components/deal-form";
import { IconPlus } from "@/components/icons";
import { PipelineBoard, type BoardDeal } from "@/components/pipeline-board";
import { formatTotals, sumByCurrency } from "@/lib/crm";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";

export default async function PipelinePage() {
  const { lang, t } = await getDict();
  const supabase = await createClient();
  const [{ data: dealRows }, { data: clientRows }] = await Promise.all([
    supabase
      .from("deals")
      .select("id, title, value, currency, stage, expected_close, client:clients(id, name)")
      .order("created_at", { ascending: false }),
    supabase.from("clients").select("id, name").order("name"),
  ]);
  const deals = (dealRows ?? []) as unknown as BoardDeal[];
  const clients = (clientRows ?? []) as { id: string; name: string }[];
  const c = t.crm;
  const open = deals.filter((d) => d.stage !== "won" && d.stage !== "lost");

  return (
    <div className="space-y-6">
      <PageHeader
        title={c.pipeline.title}
        subtitle={c.pipeline.subtitle}
        action={
          <div className="text-right">
            <p className="text-[13px] font-medium text-slate-500">{c.pipelineValue}</p>
            <p className="mt-1 font-display text-2xl font-bold text-ink tabular-nums">{formatTotals(sumByCurrency(open))}</p>
          </div>
        }
      />

      <details className="card group p-0" open={deals.length === 0 && clients.length > 0}>
        <summary className="flex cursor-pointer list-none items-center gap-2.5 px-5 py-3.5 text-sm font-semibold text-ink [&::-webkit-details-marker]:hidden">
          <span className="grid size-6 place-items-center rounded-md text-brand-700 ring-1 ring-line transition group-open:rotate-45">
            <IconPlus size={14} />
          </span>
          {c.pipeline.newDeal}
        </summary>
        <div className="border-t border-line px-5 py-5">
          {clients.length === 0 ? (
            <p className="text-sm text-slate-600">
              {c.pipeline.needClient}{" "}
              <Link href="/clients/new" className="font-semibold text-brand-700 hover:underline">
                {c.clients.newClient} →
              </Link>
            </p>
          ) : (
            <div className="max-w-2xl">
              <DealForm t={c} clients={clients} />
            </div>
          )}
        </div>
      </details>

      <PipelineBoard deals={deals} t={c} locale={lang === "bn" ? "bn-BD" : "en-GB"} />
    </div>
  );
}
