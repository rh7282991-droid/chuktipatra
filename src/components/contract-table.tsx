import Link from "next/link";
import { IconArrowRight } from "@/components/icons";
import { StatusBadge } from "@/components/status-badge";
import { formatMoney } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import type { Contract } from "@/lib/types";

export type ContractRow = Pick<
  Contract,
  "id" | "project_name" | "client_name" | "total_amount" | "currency" | "status" | "created_at"
> & { client_id?: string | null };

/** Contract list: cards on phones, a table on wider screens. */
export function ContractTable({
  contracts,
  t,
  locale,
  hideClient = false,
}: {
  contracts: ContractRow[];
  t: Dict;
  locale: string;
  hideClient?: boolean;
}) {
  const d = t.dashboard;
  const dateFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" });

  const clientCell = (c: ContractRow) =>
    c.client_id ? (
      <Link href={`/clients/${c.client_id}`} className="hover:text-brand-700 hover:underline">
        {c.client_name}
      </Link>
    ) : (
      c.client_name
    );

  return (
    <>
      <ul className="space-y-3 sm:hidden">
        {contracts.map((c) => (
          <li key={c.id}>
            <Link href={`/contracts/${c.id}`} className="card block p-4 transition hover:border-brand-300">
              <div className="flex items-start justify-between gap-2">
                <p className="font-semibold">{c.project_name}</p>
                <StatusBadge status={c.status} label={t.status[c.status]} />
              </div>
              {!hideClient && <p className="mt-1 text-sm text-slate-600">{c.client_name}</p>}
              <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-sm">
                <span className="font-semibold">{formatMoney(c.total_amount, c.currency)}</span>
                <span className="text-slate-500">{dateFmt.format(new Date(c.created_at))}</span>
              </div>
            </Link>
          </li>
        ))}
      </ul>

      <div className="card hidden overflow-hidden p-0 sm:block">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-line bg-paper/60 text-[11px] tracking-[0.06em] text-slate-500 uppercase">
            <tr>
              <th className="px-5 py-3 font-semibold">{d.project}</th>
              {!hideClient && <th className="px-5 py-3 font-semibold">{d.client}</th>}
              <th className="px-5 py-3 text-right font-semibold">{d.amount}</th>
              <th className="px-5 py-3 font-semibold">{d.status}</th>
              <th className="px-5 py-3 font-semibold">{d.created}</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {contracts.map((c) => (
              <tr key={c.id} className="group transition hover:bg-brand-50/40">
                <td className="px-5 py-4">
                  <Link href={`/contracts/${c.id}`} className="font-semibold text-ink group-hover:text-brand-700">
                    {c.project_name}
                  </Link>
                </td>
                {!hideClient && <td className="px-5 py-4 text-slate-600">{clientCell(c)}</td>}
                <td className="px-5 py-4 text-right font-semibold whitespace-nowrap">
                  {formatMoney(c.total_amount, c.currency)}
                </td>
                <td className="px-5 py-4">
                  <StatusBadge status={c.status} label={t.status[c.status]} />
                </td>
                <td className="px-5 py-4 whitespace-nowrap text-slate-500">
                  {dateFmt.format(new Date(c.created_at))}
                </td>
                <td className="px-5 py-4 text-right">
                  <Link
                    href={`/contracts/${c.id}`}
                    className="inline-grid size-8 place-items-center rounded-lg text-slate-400 transition group-hover:bg-white group-hover:text-brand-700"
                    aria-label={c.project_name}
                  >
                    <IconArrowRight size={16} />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
