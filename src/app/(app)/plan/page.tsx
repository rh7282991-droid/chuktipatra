import { redirect } from "next/navigation";
import { cancelRequest } from "@/app/actions/plan";
import { PageHeader } from "@/components/crm-ui";
import { DeleteButton } from "@/components/delete-button";
import { BuyForm } from "@/components/plan/buy-form";
import { RequestBadge } from "@/components/plan/request-badge";
import { shortDate, shortMoney } from "@/lib/format";
import { daysLeft, getPaySettings, getPlans, myAccess, REQUEST_COLUMNS, type PlanRequest } from "@/lib/plan";
import { planText as t, put } from "@/lib/plan-text";
import { createClient, getUser } from "@/lib/supabase/server";

const bn = (n: number) => n.toLocaleString("bn-BD");

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ plan?: string }> }) {
  const user = await getUser();
  if (!user) redirect("/login");
  const sp = await searchParams;
  const supabase = await createClient();
  const [access, allPlans, pay, { data }] = await Promise.all([
    myAccess(),
    getPlans(),
    getPaySettings(),
    supabase.from("plan_requests").select(REQUEST_COLUMNS).eq("owner_id", user.id).order("created_at", { ascending: false }).limit(50),
  ]);
  const requests = (data ?? []) as PlanRequest[];
  const waiting = requests.find((r) => r.status === "pending");
  const past = requests.filter((r) => r.status !== "pending");
  const plans = allPlans.filter((p) => p.active);
  const wanted = [sp.plan, access.plan_id].find((id) => plans.some((p) => p.id === id)) ?? plans.at(-1)?.id;
  const left = daysLeft(access.ends_at);
  const running = access.state === "active";

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} />

      {/* While the first payment is being checked, that is all there is to say. */}
      {!(waiting && access.state === "none") && (
        <section className="grid gap-px overflow-hidden rounded-2xl bg-brand-700 text-white md:grid-cols-2">
          <div className="bg-brand-900 p-6 sm:p-7">
            <p className="text-sm text-brand-100">{t.state[access.state]}</p>
            <p className="mt-1 font-display text-3xl font-bold">{access.admin ? t.admin : (access.plan ?? t.blocked.none.title)}</p>
            <p className="mt-2 text-[15px] text-pretty text-brand-100">
              {access.state === "none"
                ? t.blocked.none.text
                : !running
                  ? t.blocked[access.state as "expired" | "paused"].text
                  : access.ends_at
                    ? `${left === 0 ? t.lastDay : put(t.daysLeft, { n: bn(left!) })}, ${put(t.until, { date: shortDate(access.ends_at, "bn-BD") })}`
                    : t.noEnd}
            </p>
          </div>
          <div className="flex flex-col justify-center bg-brand-900 p-6 sm:p-7">
            {access.limit !== null && access.limit > 0 ? (
              <>
                <p className="text-[15px]">{put(t.jobs, { used: bn(access.used), limit: bn(access.limit) })}</p>
                <span className="mt-3 block h-2.5 overflow-hidden rounded-full bg-white/15">
                  <span
                    className={`block h-full rounded-full ${access.used >= access.limit ? "bg-seal-500" : "bg-brand-300"}`}
                    style={{ width: `${Math.min(100, (access.used / access.limit) * 100)}%` }}
                  />
                </span>
              </>
            ) : (
              access.limit === null && <p className="text-[15px]">{access.admin ? t.noLimit : put(t.jobsFree, { used: bn(access.used) })}</p>
            )}
            <p className="mt-3 text-sm text-pretty text-brand-100">{t.jobHelp}</p>
          </div>
        </section>
      )}

      {waiting ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 sm:p-7">
          <h2 className="font-display text-xl font-bold text-amber-950">{t.waiting.title}</h2>
          <p className="mt-1.5 max-w-xl text-[15px] text-pretty text-amber-950/80">{t.waiting.text}</p>
          <dl className="mt-5 flex flex-wrap gap-x-10 gap-y-4">
            {[
              [waiting.plan_name, put(t.buy.month, { n: bn(waiting.months) })],
              [waiting.method, shortMoney(waiting.amount, "BDT")],
              [t.buy.trx, waiting.trx_id],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-sm text-amber-950/70">{k}</dt>
                <dd className="mt-0.5 font-display text-lg font-bold break-all text-ink">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-5">
            <DeleteButton action={cancelRequest.bind(null, waiting.id)} label={t.waiting.cancel} confirmText={t.waiting.cancelSure} />
          </div>
        </section>
      ) : access.admin || !wanted ? null : pay.methods.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white p-6 text-[15px] text-slate-700 shadow-paper">{t.buy.noNumbers}</p>
      ) : (
        <BuyForm key={requests.length} plans={plans} methods={pay.methods} note={pay.note} initial={wanted} current={running ? access.plan_id : null} />
      )}

      {past.length > 0 && (
        <section>
          <h2 className="mb-3 font-display text-lg font-bold">{t.history}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white shadow-paper">
            {past.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-4 sm:px-6">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="font-semibold">
                    {r.plan_name}
                    {r.trx_id && <span className="ml-2 font-normal text-slate-600">{put(t.buy.month, { n: bn(r.months) })}</span>}
                  </p>
                  <p className="mt-0.5 text-[13px] break-words text-slate-600">
                    {shortDate(r.created_at, "bn-BD")}
                    {r.trx_id && `, ${r.method}, ${r.trx_id}`}
                  </p>
                  {r.status === "rejected" && r.review_note && <p className="mt-1.5 text-sm text-seal-700">{r.review_note}</p>}
                </div>
                <span className="font-display text-lg font-bold tabular-nums">{shortMoney(r.amount, "BDT")}</span>
                <RequestBadge status={r.status} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
