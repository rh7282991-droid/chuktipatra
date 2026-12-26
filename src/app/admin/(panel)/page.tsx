import type { Metadata } from "next";
import Link from "next/link";
import { AccessLine, bn } from "@/components/admin/bits";
import { PageHeader } from "@/components/crm-ui";
import { IncomeChart, StatusChart, type MonthPoint } from "@/components/dashboard-charts";
import { customerName, fromAll, getCustomers, requireAdmin } from "@/lib/admin";
import { shortDate, shortMoney } from "@/lib/format";
import { dhakaDate, todayISO } from "@/lib/invoices";
import { addMonths, daysLeft, getPaySettings, getPlans } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";
import { planText, put } from "@/lib/plan-text";

export const metadata: Metadata = { title: adminText.home.title };

const t = adminText.home;
/** A colour per package, in the order the packages stand. */
const DOTS = ["bg-sky-500", "bg-brand-700", "bg-amber-500", "bg-violet-500", "bg-rose-500", "bg-teal-500"];

export default async function AdminHome() {
  await requireAdmin();
  const months = Array.from({ length: 6 }, (_, i) => addMonths(`${todayISO().slice(0, 7)}-01`, i - 5));
  const [customers, plans, pay, paid, pending] = await Promise.all([
    getCustomers(),
    getPlans(),
    getPaySettings(),
    fromAll<{ amount: number; reviewed_at: string }>((db) =>
      db.from("plan_requests").select("amount, reviewed_at").eq("status", "approved").gte("reviewed_at", `${months[0]}T00:00:00+06:00`).limit(10_000),
    ),
    fromAll((db) => db.from("plan_requests").select("id").eq("status", "pending").limit(1000)),
  ]);
  const waiting = pending.length;
  const people = customers.filter((c) => !c.access.admin);
  const running = people.filter((c) => c.access.state === "active");
  const active = running.filter((c) => !c.access.free);
  const ending = active.filter((c) => (daysLeft(c.access.ends_at) ?? 99) <= 7).sort((a, b) => a.access.ends_at!.localeCompare(b.access.ends_at!));

  const points: MonthPoint[] = months.map((m) => ({
    label: new Date(m).toLocaleDateString("bn-BD", { month: "short", timeZone: "UTC" }),
    full: new Date(m).toLocaleDateString("bn-BD", { month: "long", year: "numeric", timeZone: "UTC" }),
    value: paid.filter((r) => dhakaDate(r.reviewed_at).startsWith(m.slice(0, 7))).reduce((s, r) => s + Number(r.amount), 0),
  }));

  const rest = people.length - running.length;
  const split = [
    ...plans
      .map((p, i) => ({ p, dot: DOTS[i % DOTS.length], n: running.filter((c) => c.access.plan_id === p.id).length }))
      .filter((x) => x.p.active || x.n)
      .map(({ p, dot, n }) => ({
        key: p.id,
        href: `/admin/customers?show=${p.price ? "active" : "free"}`,
        label: p.name,
        count: n,
        money: p.price ? `${shortMoney(p.price * n, "BDT")} ${planText.buy.perMonth}` : "",
        dot,
      })),
    { key: "none", href: "/admin/customers?show=none", label: planText.none, count: rest, money: "", dot: "bg-slate-300" },
  ];

  const stats = [
    { label: t.customers, value: bn(people.length), href: "/admin/customers" },
    { label: t.active, value: bn(active.length), href: "/admin/customers?show=active" },
    { label: t.ending, value: bn(ending.length), href: "/admin/customers?show=ending" },
    { label: t.month, value: shortMoney(points[5].value, "BDT"), href: "/admin/payments?status=approved" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader title={t.title} />

      {pay.methods.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-seal-50 px-5 py-4 sm:px-6">
          <p className="text-[15px] font-medium text-seal-700">{t.needNumbers}</p>
          <Link href="/admin/settings" className="btn-danger">
            {t.addNumbers}
          </Link>
        </div>
      )}

      <div
        className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl px-5 py-5 sm:px-6 ${waiting ? "bg-amber-300 text-amber-950" : "bg-brand-100 text-brand-900"}`}
      >
        <p className="font-display text-xl font-bold">{waiting ? put(t.waiting, { n: bn(waiting) }) : t.noWaiting}</p>
        {waiting > 0 && (
          <Link href="/admin/payments" className="btn bg-amber-950 px-6 py-3 text-base text-white hover:bg-ink">
            {t.check}
          </Link>
        )}
      </div>

      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-paper lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="bg-white px-5 py-5 transition-colors hover:bg-brand-50 focus-visible:-outline-offset-4">
            <span className="block text-sm text-slate-600">{s.label}</span>
            <span className="mt-2 block font-display text-3xl leading-tight font-bold text-ink tabular-nums">{s.value}</span>
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <IncomeChart title={t.income} hint={t.sixMonths} points={points} currency="BDT" empty={t.noIncome} />
        <div className="flex flex-col">
          <StatusChart title={t.split} rows={split} empty={t.noCustomers} locale="bn-BD" />
        </div>
      </div>

      {ending.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-bold">{t.ending}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-paper">
            {ending.slice(0, 8).map((c) => (
              <li key={c.id}>
                <Link
                  href={`/admin/customers/${c.id}`}
                  className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3.5 transition-colors hover:bg-brand-50/60 sm:grid-cols-[minmax(0,1fr)_12rem_8rem] sm:px-6"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{customerName(c)}</span>
                    <span className="block truncate text-[13px] text-slate-600">{c.phone || c.email}</span>
                  </span>
                  <AccessLine a={c.access} />
                  <span className="hidden text-right text-sm text-slate-600 sm:block">{shortDate(c.access.ends_at!, "bn-BD")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
