import Link from "next/link";
import { Avatar, ClientStatusBadge, EmptyState, FilterTabs, PageHeader } from "@/components/crm-ui";
import { IconArrowRight, IconPlus, IconSearch, IconUsers } from "@/components/icons";
import { CLIENT_STATUSES } from "@/lib/crm";
import { getDict } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import type { Client, ClientStatus } from "@/lib/types";

export default async function ClientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string }>;
}) {
  const { lang, t } = await getDict();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const status = (CLIENT_STATUSES as readonly string[]).includes(sp.status ?? "")
    ? (sp.status as ClientStatus)
    : null;
  const supabase = await createClient();

  const [{ data }, { data: contractRows }] = await Promise.all([
    supabase.from("clients").select("*").order("created_at", { ascending: false }),
    supabase.from("contracts").select("client_id, status"),
  ]);
  const all = (data ?? []) as Client[];
  const needle = q.toLowerCase();
  const clients = all.filter(
    (c) =>
      (!status || c.status === status) &&
      (!needle || [c.name, c.company, c.email].some((v) => v.toLowerCase().includes(needle))),
  );
  const contractCount = new Map<string, number>();
  for (const r of (contractRows ?? []) as { client_id: string | null }[]) {
    if (r.client_id) contractCount.set(r.client_id, (contractCount.get(r.client_id) ?? 0) + 1);
  }
  const counts = { all: all.length, ...Object.fromEntries(CLIENT_STATUSES.map((s) => [s, all.filter((c) => c.status === s).length])) } as Record<string, number>;
  const l = t.crm.clients;
  const locale = lang === "bn" ? "bn-BD" : "en-GB";
  const href = (s: string | null) => {
    const p = new URLSearchParams();
    if (q) p.set("q", q);
    if (s) p.set("status", s);
    const str = p.toString();
    return str ? `/clients?${str}` : "/clients";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={l.title}
        subtitle={l.subtitle}
        action={
          <Link href="/clients/new" className="btn-primary">
            <IconPlus size={16} />
            {l.newClient}
          </Link>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterTabs
          options={[null, ...CLIENT_STATUSES].map((s) => ({
            key: s ?? "all",
            href: href(s),
            label: s ? t.crm.clientStatus[s] : l.all,
            count: (counts[s ?? "all"] ?? 0).toLocaleString(locale),
            active: s === status,
          }))}
        />
        <form className="relative sm:w-72" action="/clients">
          {status && <input type="hidden" name="status" value={status} />}
          <IconSearch size={16} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400" />
          <input name="q" defaultValue={q} placeholder={l.search} className="input py-2 pl-9 text-sm" />
        </form>
      </div>

      {clients.length === 0 ? (
        <div className="card p-0">
          <EmptyState icon={<IconUsers />} text={all.length === 0 ? l.empty : l.noMatch} />
        </div>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {clients.map((c) => (
            <li key={c.id}>
              <Link
                href={`/clients/${c.id}`}
                className="card group flex h-full items-start gap-4 p-5 transition-colors hover:border-slate-300"
              >
                <Avatar name={c.name} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate font-semibold text-ink group-hover:text-brand-700">{c.name}</p>
                    <ClientStatusBadge status={c.status} label={t.crm.clientStatus[c.status]} />
                  </div>
                  {c.company && <p className="truncate text-sm text-slate-600">{c.company}</p>}
                  {c.email && <p className="truncate text-sm text-slate-500">{c.email}</p>}
                  <p className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                    <span>
                      {l.contracts}: <b className="text-ink">{(contractCount.get(c.id) ?? 0).toLocaleString(locale)}</b>
                    </span>
                    <IconArrowRight size={15} className="text-slate-300 transition group-hover:text-brand-700" />
                  </p>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
