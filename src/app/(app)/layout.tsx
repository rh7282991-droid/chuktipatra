import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { SideNav, type NavLabels } from "@/components/app-nav";
import { initials } from "@/components/crm-ui";
import { IconLogout } from "@/components/icons";
import { Logo } from "@/components/logo";
import { MobileMenu } from "@/components/mobile-menu";
import { PlanBanner, PlanCard } from "@/components/plan/gate";
import { hasPending } from "@/components/plan/gated";
import { getDict } from "@/lib/i18n";
import { todayISO } from "@/lib/invoices";
import { daysLeft, myAccess } from "@/lib/plan";
import { adminText } from "@/lib/admin-text";
import { planText, put } from "@/lib/plan-text";
import { fromAll } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import { NO_INDEX } from "@/lib/seo";

export const metadata: Metadata = { robots: NO_INDEX };

type Me = { full_name: string | null; business_name: string | null; email: string | null };

/** Signed-in workspace: a fixed sidebar (logo, navigation, account) and the page beside it. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getDict();
  const supabase = await createClient();
  const [{ count }, { count: overdue }, { data: me }, { data: pic }, access, waiting] = await Promise.all([
    supabase.from("tasks").select("id", { count: "exact", head: true }).eq("done", false),
    supabase.from("invoices").select("id", { count: "exact", head: true }).eq("status", "unpaid").lt("due_date", todayISO()),
    supabase.from("profiles").select("full_name, business_name, email").maybeSingle<Me>(),
    // Separate, so a missing column (before migration 0012) never hides the name.
    supabase.from("profiles").select("avatar").maybeSingle<{ avatar: string | null }>(),
    myAccess(),
    hasPending(),
  ]);

  const labels: NavLabels = {
    dashboard: t.nav.dashboard,
    clients: t.nav.clients,
    pipeline: t.nav.pipeline,
    proposals: t.nav.proposals,
    contracts: t.nav.contracts,
    tasks: t.nav.tasks,
    invoices: t.nav.invoices,
    settings: t.nav.settings,
    groupClients: t.nav.groupClients,
    groupDocs: t.nav.groupDocs,
  };
  const counts = { openTasks: count ?? 0, overdue: overdue ?? 0 };
  const name = me?.full_name?.trim() || me?.email || "";
  const sub = me?.business_name?.trim() || me?.email || "";

  // The package: a card in the menu, and a line above the page when something needs doing.
  const pt = planText;
  const bn = (n: number) => n.toLocaleString("bn-BD");
  const left = daysLeft(access.ends_at);
  // With no monthly limit, the bar in the menu counts clients instead.
  const byClient = access.limit === null && access.client_limit != null;
  const full = access.limit !== null && access.used >= access.limit;
  const banner = access.admin
    ? null
    : waiting
      ? { ...pt.waiting, tone: "info" as const }
      : access.state !== "active"
        ? { ...pt.blocked[access.state], tone: "warn" as const }
        : access.ended
          ? { ...pt.ended, tone: "warn" as const }
          : full
            ? { ...pt.blocked.limit, tone: "warn" as const }
            : left !== null && left <= 5
              ? { title: left === 0 ? pt.ending.today : put(pt.ending.title, { n: bn(left) }), text: pt.ending.text, tone: "warn" as const }
              : null;
  const toCheck = access.admin ? (await fromAll((db) => db.from("plan_requests").select("id").eq("status", "pending").limit(1000))).length : 0;

  const planCard = access.off ? null : access.admin ? (
    <Link
      href="/admin"
      className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-brand-900 px-3.5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-800"
    >
      {adminText.home.title}
      {toCheck > 0 && (
        <span className="min-w-6 rounded-full bg-amber-300 px-1.5 text-center text-xs leading-6 font-bold text-amber-950 tabular-nums">{bn(toCheck)}</span>
      )}
    </Link>
  ) : (
    <PlanCard
      name={access.plan ?? pt.none}
      line={
        access.state === "none"
          ? pt.see
          : access.state !== "active"
            ? pt.state[access.state]
            : left === null
              ? access.client_limit != null
                ? put(pt.clientsShort, { used: bn(access.clients ?? 0), limit: bn(access.client_limit) })
                : pt.state.active
              : left === 0
                ? pt.lastDay
                : put(pt.daysLeft, { n: bn(left) })
      }
      used={byClient ? (access.clients ?? 0) : access.used}
      limit={access.state !== "active" ? null : byClient ? access.client_limit! : access.limit}
      say={byClient ? pt.clients : pt.jobs}
    />
  );

  const account = (
    <div className="mt-3 border-t border-line pt-3">
      <div className="flex items-center gap-2.5 px-2.5 py-1.5">
        {pic?.avatar ? (
          // eslint-disable-next-line @next/next/no-img-element -- small data URL
          <img src={pic.avatar} alt="" className="size-8 shrink-0 rounded-full object-cover ring-1 ring-line" />
        ) : (
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-semibold tracking-wide text-paper">
            {initials(name)}
          </span>
        )}
        <div className="min-w-0">
          <p className="truncate text-[13px] leading-tight font-semibold text-ink">{name}</p>
          {sub && sub !== name && <p className="truncate text-xs leading-tight text-slate-500">{sub}</p>}
        </div>
      </div>
      <div className="mt-1 flex items-center">
        <form action={signOut} className="ml-auto">
          <button className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-paper-dark hover:text-ink max-lg:py-3 max-lg:text-sm">
            <IconLogout size={14} />
            {t.logout}
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="no-print sticky top-0 hidden h-screen flex-col border-r border-line bg-white px-3 pt-5 pb-3 lg:flex">
        <Link href="/dashboard" aria-label={t.appName} className="mb-7 px-2.5">
          <Logo name={t.appName} size={26} />
        </Link>

        <SideNav labels={labels} {...counts} />

        {planCard}
        {account}
      </aside>

      {/* Small screens: slim bar, with the same menu behind a button */}
      <div className="no-print sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-6 lg:hidden">
        <Link href="/dashboard" aria-label={t.appName}>
          <Logo name={t.appName} size={24} />
        </Link>
        <MobileMenu labels={{ menu: t.nav.menu, close: t.nav.closeMenu }} heading={<Logo name={t.appName} size={24} />} alert={counts.overdue > 0}>
          <SideNav labels={labels} {...counts} />
          {planCard}
          {account}
        </MobileMenu>
      </div>

      <div className="min-w-0">
        <div className="mx-auto w-full max-w-6xl px-4 pt-5 pb-8 sm:px-8 lg:px-12 lg:pt-7 lg:pb-12">
          {banner && <PlanBanner title={banner.title} text={banner.text} tone={banner.tone} />}
          {children}
        </div>
      </div>
    </div>
  );
}
