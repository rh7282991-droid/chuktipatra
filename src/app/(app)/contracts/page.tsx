import Link from "next/link";
import { ContractStages } from "@/components/contract-stages";
import { CONTRACT_STAGES, ContractTable, type ContractRow } from "@/components/contract-table";
import { EmptyState, PageHeader } from "@/components/crm-ui";
import { IconFile, IconPlus } from "@/components/icons";
import { formatTotals } from "@/lib/crm";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { ContractStatus, Currency } from "@/lib/types";

const DOT: Record<ContractStatus, string> = { draft: "bg-slate-400", sent: "bg-amber-500", signed: "bg-brand-500" };

function total(rows: ContractRow[]) {
  // Taka first, so the order is the same in every cell.
  const sums: Partial<Record<Currency, number>> = { BDT: 0 };
  for (const r of rows) sums[r.currency] = (sums[r.currency] ?? 0) + Number(r.total_amount);
  const text = formatTotals(sums);
  return text === "0" ? "৳0" : text;
}

export default async function ContractsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { lang, t } = await getDict();
  const l = t.crm.contracts;
  const sp = await searchParams;
  const status = CONTRACT_STAGES.includes(sp.status as ContractStatus) ? (sp.status as ContractStatus) : null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("contracts")
    .select("id, project_name, client_name, client_id, total_amount, currency, status, created_at, sent_at, signed_at")
    .order("created_at", { ascending: false });
  const all = (data ?? []) as ContractRow[];
  const contracts = status ? all.filter((c) => c.status === status) : all;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";

  const newButton = (
    <Link href="/contracts/new" className="btn-primary">
      <IconPlus size={16} />
      {t.newContract}
    </Link>
  );

  if (all.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title={l.title} subtitle={l.subtitle} />
        <div className="card p-0">
          <EmptyState icon={<IconFile />} title={t.dashboard.emptyTitle} text={t.dashboard.empty} action={newButton} />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title={l.title} subtitle={l.subtitle} action={newButton} />
      <ContractStages
        label={t.dashboard.status}
        cells={[null, ...CONTRACT_STAGES].map((s, i) => {
          const rows = s ? all.filter((c) => c.status === s) : all;
          return {
            key: s ?? "all",
            href: s ? `/contracts?status=${s}` : "/contracts",
            label: s ? t.status[s] : t.dashboard.recent,
            count: rows.length.toLocaleString(locale),
            money: total(rows),
            dot: s ? DOT[s] : undefined,
            active: s === status,
            next: i > 1,
          };
        })}
      />
      {contracts.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconFile />} text={status ? l.none[status] : t.dashboard.empty} />
        </div>
      ) : (
        <ContractTable contracts={contracts} t={t} locale={locale} />
      )}
    </div>
  );
}
