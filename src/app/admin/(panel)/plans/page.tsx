import type { Metadata } from "next";
import { bn } from "@/components/admin/bits";
import { PlanForm } from "@/components/admin/plan-form";
import { PageHeader } from "@/components/crm-ui";
import { IconPlus } from "@/components/icons";
import { getCustomers, requireAdmin } from "@/lib/admin";
import { shortMoney } from "@/lib/format";
import { getPlans } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";
import { planText, put } from "@/lib/plan-text";

export const metadata: Metadata = { title: adminText.plans.title };

const t = adminText.plans;

export default async function PlansPage() {
  await requireAdmin();
  const [plans, customers] = await Promise.all([getPlans(), getCustomers()]);
  // The box for it only once the database has a place for it (migration 0018).
  const clientLimit = plans.some((p) => p.client_limit !== undefined);
  const box = "rounded-2xl border border-line bg-white shadow-paper";
  return (
    <div className="space-y-5">
      <PageHeader title={t.title} subtitle={t.help} />
      {plans.map((p) => (
        <section key={p.id} className={box}>
          <header className="flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 border-b border-line px-5 py-4 sm:px-6">
            <h2 className="font-display text-xl font-bold">
              {p.name}
              <span className="ml-3 text-base font-semibold text-slate-600">
                {shortMoney(p.price, "BDT")} {planText.buy.perMonth}
              </span>
            </h2>
            <p className="text-sm text-slate-600">
              {put(t.users, { n: bn(customers.filter((c) => c.access.plan_id === p.id && c.access.state === "active").length) })}
            </p>
          </header>
          <div className="p-5 sm:p-6">
            {p.price === 0 && <p className="mb-5 rounded-xl bg-brand-50 px-4 py-3 text-[15px] text-brand-900">{t.freeHelp}</p>}
            <PlanForm plan={p} clientLimit={clientLimit} />
          </div>
        </section>
      ))}
      <details className={`group ${box}`}>
        <summary className="flex cursor-pointer list-none items-center gap-2.5 rounded-2xl px-5 py-4 text-base font-semibold text-brand-800 hover:bg-brand-50 sm:px-6 [&::-webkit-details-marker]:hidden">
          <IconPlus size={18} className="transition-transform group-open:rotate-45" />
          {t.new}
        </summary>
        <div className="border-t border-line p-5 sm:p-6">
          <PlanForm key={plans.length} plan={null} clientLimit={clientLimit} />
        </div>
      </details>
    </div>
  );
}
