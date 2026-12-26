import type { Metadata } from "next";
import { PipelineBoard, type BoardDeal } from "@/components/pipeline-board";
import { DEAL_STAGES } from "@/lib/crm";
import { getDict } from "@/lib/i18n";
import { todayISO } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "ডিল" };

export default async function PipelinePage({ searchParams }: { searchParams: Promise<{ stage?: string }> }) {
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: dealRows }, { data: clientRows }] = await Promise.all([
    supabase
      .from("deals")
      .select("id, title, value, currency, stage, expected_close, client:clients(id, name)")
      .order("created_at", { ascending: false }),
    supabase.from("clients").select("id, name").order("name"),
  ]);

  return (
    <PipelineBoard
      deals={(dealRows ?? []) as unknown as BoardDeal[]}
      clients={(clientRows ?? []) as { id: string; name: string }[]}
      stage={DEAL_STAGES.find((s) => s === sp.stage) ?? null}
      t={t.crm}
      locale={lang === "bn" ? "bn-BD" : "en-GB"}
      today={todayISO()}
    />
  );
}
