import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setPaused } from "@/app/actions/admin";
import { bn } from "@/components/admin/bits";
import { NoteForm, SubscriptionForm } from "@/components/admin/customer-forms";
import { Avatar, BackLink } from "@/components/crm-ui";
import { DeleteButton } from "@/components/delete-button";
import { RequestBadge } from "@/components/plan/request-badge";
import { customerName, getCustomers, homeOfCustomer, requireAdmin } from "@/lib/admin";
import { shortDate, shortMoney } from "@/lib/format";
import { dhakaDate, todayISO } from "@/lib/invoices";
import { daysLeft, getPlans, REQUEST_COLUMNS, type PlanRequest } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";
import { planText, put } from "@/lib/plan-text";
import { shards } from "@/lib/shards";

export const metadata: Metadata = { title: adminText.customers.title };

const t = adminText.customers;

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const home = await homeOfCustomer(id);
  if (!home) notFound();
  const { db, shard } = home;
  const [[c], plans, { data: req }, { data: ev }] = await Promise.all([
    getCustomers(id),
    getPlans(),
    db.from("plan_requests").select(REQUEST_COLUMNS).eq("owner_id", id).order("created_at", { ascending: false }).limit(100),
    db.from("plan_events").select("id, body, created_at").eq("owner_id", id).order("created_at", { ascending: false }).limit(200),
  ]);
  if (!c) notFound();
  const a = c.access;
  const left = daysLeft(a.ends_at);
  // Nobody gave them this one, so the form starts from the first package that is sold.
  const onFree = Boolean(a.free && a.state === "active");
  const requests = (req ?? []) as PlanRequest[];
  const events = (ev ?? []) as { id: string; body: string; created_at: string }[];
  const date = (d: string | null) => (d ? shortDate(d, "bn-BD") : t.never);
  const box = "rounded-2xl border border-line bg-white p-5 shadow-paper sm:p-6";

  return (
    <div className="space-y-5">
      <BackLink href="/admin/customers">{t.title}</BackLink>

      <header className="overflow-hidden rounded-2xl bg-brand-900 text-white">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4 p-6 sm:p-7">
          <Avatar name={customerName(c)} size="lg" />
          <div className="min-w-0 flex-1 basis-60">
            <h1 className="font-display text-2xl leading-tight font-bold">{customerName(c)}</h1>
            <p className="mt-1 text-[15px] break-words text-brand-100">
              {[c.business.trim() !== customerName(c) && c.business, c.email, c.phone].filter(Boolean).join(", ")}
            </p>
            {shards().length > 1 && <p className="mt-0.5 text-[13px] text-brand-100">{put(adminText.databases.name, { n: bn(shard.n) })}</p>}
          </div>
          <div className="sm:text-right">
            <p className="font-display text-xl font-bold">{a.admin ? planText.admin : (a.plan ?? planText.none)}</p>
            <p className="mt-0.5 text-sm text-brand-100">
              {a.admin || a.state === "none"
                ? ""
                : a.state !== "active"
                  ? planText.state[a.state]
                  : a.ends_at
                    ? `${left === 0 ? planText.lastDay : put(planText.daysLeft, { n: bn(left!) })}, ${put(planText.until, { date: date(a.ends_at) })}`
                    : a.ended
                      ? planText.ended.title
                      : planText.noEnd}
            </p>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-px bg-brand-700 lg:grid-cols-4">
          {[
            [t.paid, shortMoney(c.paid, "BDT")],
            [t.used, a.limit ? `${bn(a.used)} / ${bn(a.limit)}` : bn(a.used)],
            [t.joined, date(c.joined)],
            [t.seen, date(c.last_seen)],
          ].map(([k, v]) => (
            <div key={k} className="bg-brand-800 px-6 py-4">
              <dt className="text-[13px] text-brand-100">{k}</dt>
              <dd className="mt-1 text-lg font-bold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className={box}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold">{t.control}</h2>
            {!a.admin &&
              a.plan_id &&
              (a.state === "paused" ? (
                <form action={setPaused.bind(null, id, false)}>
                  <button className="btn-primary">{t.resume}</button>
                </form>
              ) : (
                <DeleteButton action={setPaused.bind(null, id, true)} label={t.pause} confirmText={t.pauseSure} className="btn-danger" />
              ))}
          </div>
          {a.admin ? (
            <p className="text-[15px] text-slate-600">{t.isAdmin}</p>
          ) : (
            <SubscriptionForm
              id={id}
              plans={(onFree ? [...plans].sort((x, y) => Number(!x.price) - Number(!y.price)) : plans).map((p) => ({
                id: p.id,
                name: p.name,
                features: p.features,
              }))}
              now={{
                plan: onFree ? null : a.plan_id,
                endsOn: a.ends_at ? dhakaDate(a.ends_at) : "",
                extraJobs: onFree ? 0 : (c.extra_jobs ?? 0),
                extraFeatures: onFree ? [] : (c.extra_features ?? []),
              }}
              today={todayISO()}
            />
          )}
        </section>

        <div className="space-y-5">
          <section className={box}>
            <h2 className="font-display text-lg font-bold">{t.made}</h2>
            <dl className="mt-4 grid grid-cols-4 gap-3">
              {(["clients", "proposals", "contracts", "invoices"] as const).map((k) => (
                <div key={k} className="min-w-0">
                  <dd className="font-display text-2xl font-bold tabular-nums">{bn(c[k])}</dd>
                  <dt className="mt-0.5 truncate text-[13px] text-slate-600">{t[k]}</dt>
                </div>
              ))}
            </dl>
          </section>

          {requests.length > 0 && (
            <section className={box}>
              <h2 className="font-display text-lg font-bold">{adminText.payments.title}</h2>
              <ul className="mt-2 divide-y divide-line">
                {requests.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 py-3">
                    <div className="min-w-0 flex-1 basis-40">
                      <p className="font-semibold">
                        {shortMoney(r.amount, "BDT")}, {r.plan_name}
                      </p>
                      <p className="text-[13px] break-all text-slate-600">{[date(r.created_at), r.method, r.trx_id].filter(Boolean).join(", ")}</p>
                    </div>
                    <RequestBadge status={r.status} />
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={box}>
            <h2 className="mb-4 font-display text-lg font-bold">{t.history}</h2>
            <NoteForm id={id} />
            {events.length === 0 ? (
              <p className="mt-4 text-sm text-slate-600">{t.noHistory}</p>
            ) : (
              <ol className="mt-4 max-h-96 divide-y divide-line overflow-y-auto">
                {events.map((x) => (
                  <li key={x.id} className="py-3">
                    <p className="text-[15px] break-words">{x.body}</p>
                    <p className="mt-0.5 text-[13px] text-slate-600">{date(x.created_at)}</p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
