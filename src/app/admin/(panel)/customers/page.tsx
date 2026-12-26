import type { Metadata } from "next";
import Link from "next/link";
import { AccessLine, bn } from "@/components/admin/bits";
import { Avatar, PageHeader } from "@/components/crm-ui";
import { StagePanel } from "@/components/stage-panel";
import { customerName, getCustomers, requireAdmin, type Customer } from "@/lib/admin";
import { shortMoney } from "@/lib/format";
import { daysLeft } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";
import { planText } from "@/lib/plan-text";

export const metadata: Metadata = { title: adminText.customers.title };

const t = adminText.customers;
const SHOW: Record<string, { label: string; dot?: string; has: (c: Customer) => boolean }> = {
  all: { label: t.all, has: () => true },
  active: { label: planText.state.active, dot: "bg-brand-500", has: (c) => c.access.state === "active" && !c.access.admin && !c.access.free },
  ending: { label: t.ending, dot: "bg-amber-500", has: (c) => c.access.state === "active" && (daysLeft(c.access.ends_at) ?? 99) <= 7 },
  free: { label: planText.free, dot: "bg-sky-500", has: (c) => c.access.state === "active" && Boolean(c.access.free) },
  none: { label: planText.none, dot: "bg-slate-400", has: (c) => c.access.state !== "active" },
};

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ show?: string; q?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const all = await getCustomers();
  const show = sp.show && Object.hasOwn(SHOW, sp.show) ? sp.show : "all";
  const q = (sp.q ?? "").trim().toLowerCase();
  const rows = all.filter((c) => SHOW[show].has(c) && (!q || [c.name, c.business, c.email, c.phone].some((x) => x.toLowerCase().includes(q))));
  const cols = "lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_7rem_7rem]";

  return (
    <div className="space-y-5">
      <PageHeader
        title={t.title}
        action={
          <form className="flex w-full gap-2 sm:w-96" role="search">
            {show !== "all" && <input type="hidden" name="show" value={show} />}
            <input name="q" type="search" defaultValue={sp.q} placeholder={t.search} aria-label={t.search} className="input py-2" />
            <button className="btn-secondary">{t.find}</button>
          </form>
        }
      />
      <StagePanel
        label={t.title}
        cells={Object.entries(SHOW).map(([key, s]) => ({
          key,
          href: key === "all" ? "/admin/customers" : `/admin/customers?show=${key}`,
          label: s.label,
          count: bn(all.filter(s.has).length),
          dot: s.dot,
          active: key === show,
        }))}
      />
      {rows.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white px-6 py-14 text-center text-[15px] text-slate-600 shadow-paper">{t.nobody}</p>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-line bg-white shadow-paper">
          <div className={`hidden gap-5 border-b border-line bg-paper px-6 py-3 text-[13px] font-medium text-slate-600 lg:grid ${cols}`}>
            <span className="pl-14">{t.title}</span>
            <span>{t.plan}</span>
            <span className="text-right">{t.used}</span>
            <span className="text-right">{t.paid}</span>
          </div>
          <ul className="divide-y divide-line">
            {rows.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/admin/customers/${c.id}`}
                  className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-3 px-4 py-4 transition-colors hover:bg-brand-50/60 focus-visible:-outline-offset-2 sm:px-6 ${cols}`}
                >
                  <span className="flex min-w-0 items-center gap-4 max-lg:col-start-1 max-lg:row-start-1">
                    <Avatar name={customerName(c)} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{customerName(c)}</span>
                      <span className="block truncate text-[13px] text-slate-600">{c.email}</span>
                    </span>
                  </span>
                  <span className="max-lg:col-start-1 max-lg:row-start-2 max-lg:pl-14">
                    <AccessLine a={c.access} />
                  </span>
                  <span className="text-right text-sm tabular-nums max-lg:col-start-2 max-lg:row-start-2">
                    {bn(c.access.used)}
                    {c.access.limit ? <span className="text-slate-600"> / {bn(c.access.limit)}</span> : null}
                  </span>
                  <span className="text-right font-display font-bold tabular-nums max-lg:col-start-2 max-lg:row-start-1">{shortMoney(c.paid, "BDT")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
