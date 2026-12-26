import type { Metadata } from "next";
/* eslint-disable @next/next/no-img-element -- private picture from our own route */
import Link from "next/link";
import { AccessLine, bn } from "@/components/admin/bits";
import { Review } from "@/components/admin/review";
import { PageHeader } from "@/components/crm-ui";
import { StagePanel } from "@/components/stage-panel";
import { customerName, fromAll, getCustomers, requireAdmin } from "@/lib/admin";
import { shortDate, shortMoney } from "@/lib/format";
import { dhakaDate, todayISO } from "@/lib/invoices";
import { addMonths, REQUEST_COLUMNS, type Access, type PlanRequest } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";
import { planText, put } from "@/lib/plan-text";

export const metadata: Metadata = { title: adminText.payments.title };

const t = adminText.payments;
const STATES = ["pending", "approved", "rejected"] as const;
const DOT = { pending: "bg-amber-500", approved: "bg-brand-500", rejected: "bg-slate-400" };

/** Renewing the running package adds to its time; anything else starts today. */
function defaultEnd(a: Access | undefined, r: PlanRequest, today: string): string {
  const running = a?.state === "active" && a.plan_id === r.plan_id && a.ends_at ? dhakaDate(a.ends_at) : today;
  return addMonths(running > today ? running : today, r.months);
}

export default async function PaymentsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = STATES.find((s) => s === sp.status) ?? "pending";
  const [customers, totals, found, shots] = await Promise.all([
    getCustomers(),
    fromAll<{ status: string; amount: number }>((db) => db.from("plan_requests").select("status, amount").limit(10_000)),
    fromAll<PlanRequest>((db) =>
      db
        .from("plan_requests")
        .select(REQUEST_COLUMNS)
        .eq("status", status)
        .order("created_at", { ascending: status === "pending" })
        .limit(200),
    ),
    fromAll<{ id: string }>((db) => db.from("plan_requests").select("id").eq("status", status).not("screenshot", "is", null).limit(1000)),
  ]);
  // Oldest first while they wait, newest first afterwards, whichever database they are in.
  const rows = found.sort((a, b) => a.created_at.localeCompare(b.created_at) * (status === "pending" ? 1 : -1)).slice(0, 200);
  const who = new Map(customers.map((c) => [c.id, c]));
  const withShot = new Set(shots.map((s) => s.id));
  const today = todayISO();

  return (
    <div className="space-y-5">
      <PageHeader title={t.title} subtitle={status === "pending" && rows.length > 0 ? t.checkFirst : undefined} />
      <StagePanel
        label={t.title}
        cells={STATES.map((s) => {
          const all = totals.filter((r) => r.status === s);
          return {
            key: s,
            href: `/admin/payments?status=${s}`,
            label: planText.request[s],
            count: bn(all.length),
            money: shortMoney(
              all.reduce((sum, r) => sum + Number(r.amount), 0),
              "BDT",
            ),
            dot: DOT[s],
            active: s === status,
          };
        })}
      />

      {rows.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white px-6 py-14 text-center text-[15px] text-slate-600 shadow-paper">{t.none[status]}</p>
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => {
            const c = who.get(r.owner_id);
            const shot = withShot.has(r.id) && `/admin/payments/${r.id}/screenshot`;
            return (
              <li
                key={r.id}
                className="grid gap-x-7 gap-y-5 rounded-2xl border border-line bg-white p-5 shadow-paper sm:grid-cols-[7rem_minmax(0,1fr)] sm:p-6 lg:grid-cols-[7rem_minmax(0,1fr)_18rem]"
              >
                {shot ? (
                  <a
                    href={shot}
                    target="_blank"
                    rel="noopener"
                    title={t.screenshot}
                    className="block h-40 w-28 overflow-hidden rounded-lg border border-line bg-paper"
                  >
                    <img src={shot} alt={t.screenshot} loading="lazy" className="size-full object-cover object-top" />
                  </a>
                ) : (
                  <span className="grid h-16 place-items-center rounded-lg border border-dashed border-slate-300 px-2 text-center text-[13px] text-slate-600 sm:h-40 sm:w-28">
                    {t.noScreenshot}
                  </span>
                )}

                <div className="min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
                    <div className="min-w-0">
                      <Link href={`/admin/customers/${r.owner_id}`} className="font-display text-lg font-bold hover:text-brand-700 hover:underline">
                        {c ? customerName(c) : r.owner_id.slice(0, 8)}
                      </Link>
                      <p className="text-sm break-all text-slate-600">{c?.email}</p>
                    </div>
                    <p className="font-display text-2xl font-bold tabular-nums">{shortMoney(r.amount, "BDT")}</p>
                  </div>
                  <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
                    {[
                      [t.trx, r.trx_id || "—"],
                      [`${r.method}${r.sender ? `, ${t.sender}` : ""}`, r.sender || "—"],
                      [planText.nav, r.trx_id ? `${r.plan_name}, ${put(planText.buy.month, { n: bn(r.months) })}` : r.plan_name],
                      [
                        shortDate(r.created_at, "bn-BD"),
                        new Date(r.created_at).toLocaleTimeString("bn-BD", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Dhaka" }),
                      ],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-[13px] text-slate-600">{k}</dt>
                        <dd className="font-semibold break-all select-all">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="sm:col-start-2 lg:col-start-3">
                  {status === "pending" ? (
                    <Review id={r.id} endsOn={defaultEnd(c?.access, r, today)} today={today} />
                  ) : (
                    r.review_note && <p className="text-sm text-pretty text-seal-700">{r.review_note}</p>
                  )}
                  {c && (
                    <div className={status === "pending" || r.review_note ? "mt-4 border-t border-line pt-3" : ""}>
                      <p className="mb-1 text-[13px] text-slate-600">{t.now}</p>
                      <AccessLine a={c.access} />
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
