import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/crm-ui";
import { IconPlus, IconSend } from "@/components/icons";
import { ProposalBadge } from "@/components/proposal/proposal-badge";
import { formatMoney } from "@/lib/format";
import { getDict } from "@/lib/i18n";
import { todayISO } from "@/lib/invoices";
import { proposalState } from "@/lib/proposals";
import { createClient } from "@/lib/supabase/server";
import type { Proposal } from "@/lib/types";

type Row = Pick<Proposal, "id" | "title" | "client_name" | "total" | "currency" | "status" | "valid_until" | "created_at">;

export default async function ProposalsPage() {
  const { lang, t } = await getDict();
  const tp = t.proposals;
  const supabase = await createClient();
  const { data } = await supabase
    .from("proposals")
    .select("id, title, client_name, total, currency, status, valid_until, created_at")
    .order("created_at", { ascending: false });
  const rows = (data ?? []) as Row[];
  const today = todayISO();
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const date = (iso: string) =>
    new Date(`${iso}T00:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

  const newButton = (
    <Link href="/proposals/new" className="btn-primary">
      <IconPlus size={16} />
      {tp.newProposal}
    </Link>
  );

  return (
    <div className="space-y-6">
      <PageHeader title={tp.title} subtitle={tp.subtitle} action={newButton} />
      {rows.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconSend />} text={tp.empty} />
        </div>
      ) : (
        <div className="card overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-sm">
              <thead className="border-b border-line bg-paper/60 text-left text-[11px] font-semibold tracking-[0.06em] text-slate-500 uppercase">
                <tr>
                  <th className="px-5 py-3">{t.proposals.form.title}</th>
                  <th className="px-5 py-3">{tp.client}</th>
                  <th className="px-5 py-3 text-right">{tp.amount}</th>
                  <th className="px-5 py-3">{tp.validUntil}</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => {
                  const state = proposalState(r, today);
                  return (
                    <tr key={r.id} className="group hover:bg-paper/60">
                      <td className="px-5 py-3.5">
                        <Link href={`/proposals/${r.id}`} className="font-semibold text-brand-800 group-hover:underline">
                          {r.title}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5 font-medium">{r.client_name}</td>
                      <td className="px-5 py-3.5 text-right font-semibold whitespace-nowrap tabular-nums">{formatMoney(Number(r.total), r.currency)}</td>
                      <td className="px-5 py-3.5 whitespace-nowrap">{r.valid_until ? date(r.valid_until) : "—"}</td>
                      <td className="px-5 py-3.5 text-right">
                        <ProposalBadge state={state} label={tp.state[state]} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
