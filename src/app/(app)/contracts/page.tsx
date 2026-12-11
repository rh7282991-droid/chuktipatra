import Link from "next/link";
import { ContractTable, type ContractRow } from "@/components/contract-table";
import { EmptyState, FilterTabs, PageHeader } from "@/components/crm-ui";
import { IconFile, IconPlus } from "@/components/icons";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { ContractStatus } from "@/lib/types";

const STATUSES: ContractStatus[] = ["draft", "sent", "signed"];

export default async function ContractsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const status = STATUSES.includes(sp.status as ContractStatus) ? (sp.status as ContractStatus) : null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("contracts")
    .select("id, project_name, client_name, client_id, total_amount, currency, status, created_at")
    .order("created_at", { ascending: false });
  const all = (data ?? []) as ContractRow[];
  const contracts = status ? all.filter((c) => c.status === status) : all;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";

  return (
    <div className="space-y-6">
      <PageHeader
        title={t.crm.contracts.title}
        subtitle={t.crm.contracts.subtitle}
        action={
          <Link href="/contracts/new" className="btn-primary">
            <IconPlus size={16} />
            {t.newContract}
          </Link>
        }
      />
      <FilterTabs
        options={[null, ...STATUSES].map((s) => ({
          key: s ?? "all",
          href: s ? `/contracts?status=${s}` : "/contracts",
          label: s ? t.status[s] : t.crm.clients.all,
          count: (s ? all.filter((c) => c.status === s).length : all.length).toLocaleString(locale),
          active: s === status,
        }))}
      />
      {contracts.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconFile />} text={t.dashboard.empty} />
        </div>
      ) : (
        <ContractTable contracts={contracts} t={t} locale={locale} />
      )}
    </div>
  );
}
