import type { Metadata } from "next";
import { bn } from "@/components/admin/bits";
import { PageHeader } from "@/components/crm-ui";
import { requireAdmin } from "@/lib/admin";
import { copyPlans, databaseStates } from "@/lib/databases";
import { adminText } from "@/lib/admin-text";
import { put } from "@/lib/plan-text";
import { missingShardSettings } from "@/lib/shards";

export const metadata: Metadata = { title: adminText.databases.title };

const t = adminText.databases;

/** How full each Supabase project is, and how to add another. */
export default async function DatabasesPage() {
  await requireAdmin();
  const [states] = await Promise.all([databaseStates(), copyPlans()]);
  const missing = missingShardSettings();
  // The next free number, for the names to copy.
  const next = Math.max(...states.map((s) => s.shard.n)) + 1;
  const box = "rounded-2xl border border-line bg-white p-5 shadow-paper sm:p-6";

  return (
    <div className="space-y-5">
      <PageHeader title={t.title} subtitle={states.length > 1 ? t.help : undefined} />
      <ul className="grid gap-4 sm:grid-cols-2">
        {states.map(({ shard, size, full }) => (
          <li key={shard.n} className={box}>
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-lg font-bold">
                {put(t.name, { n: bn(shard.n) })}
                {shard.n === 1 && states.length > 1 && <span className="ml-2 text-sm font-medium text-slate-600">{t.main}</span>}
              </h2>
              {size && (
                <p className="text-sm text-slate-600">
                  {bn(size.accounts)} {t.accounts}
                </p>
              )}
            </div>
            <p className="mt-0.5 truncate text-[13px] text-slate-600">{shard.url.replace(/^https?:\/\//, "")}</p>
            {size ? (
              <>
                <span className="mt-5 block h-3 overflow-hidden rounded-full bg-slate-200">
                  <span
                    className={`block h-full rounded-full ${full >= 0.8 ? "bg-seal-600" : "bg-brand-600"}`}
                    style={{ width: `${Math.min(100, Math.max(2, full * 100))}%` }}
                  />
                </span>
                <p className="mt-2 text-[15px] font-medium tabular-nums">
                  {put(t.used, { used: bn(Math.round(size.bytes / 1024 / 1024)), limit: bn(shard.limitMb) })}
                </p>
                {full >= 0.8 && <p className="mt-2 text-sm font-medium text-pretty text-seal-700">{t.almost}</p>}
              </>
            ) : (
              <p className="mt-4 rounded-xl bg-seal-50 px-4 py-3 text-sm font-medium text-pretty text-seal-700">{t.down}</p>
            )}
          </li>
        ))}
      </ul>

      {missing.length > 0 && (
        <div className="rounded-2xl bg-seal-50 px-5 py-4 text-seal-700 sm:px-6">
          <p className="text-[15px] font-semibold">{t.missing}</p>
          <p className="mt-1 font-mono text-sm break-words">{missing.join(", ")}</p>
        </div>
      )}

      {next <= 9 && (
        <section className={box}>
          <h2 className="font-display text-lg font-bold">{t.addTitle}</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] text-pretty text-slate-700 marker:font-semibold">
            {t.addSteps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <pre className="mt-4 overflow-x-auto rounded-xl bg-ink px-4 py-3 text-[13px] leading-relaxed text-emerald-50">
            {["URL", "ANON_KEY", "SERVICE_ROLE_KEY"].map((k) => `SUPABASE_${next}_${k}`).join("\n")}
          </pre>
          <p className="mt-4 text-sm font-medium text-pretty text-seal-700">{t.warn}</p>
        </section>
      )}
    </div>
  );
}
