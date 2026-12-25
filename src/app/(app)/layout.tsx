import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { SideNav, type NavLabels } from "@/components/app-nav";
import { initials } from "@/components/crm-ui";
import { IconLogout } from "@/components/icons";
import { Logo } from "@/components/logo";
import { MobileMenu } from "@/components/mobile-menu";
import { getDict } from "@/lib/i18n";
import { todayISO } from "@/lib/invoices";
import { createClient } from "@/lib/supabase/server";

type Me = { full_name: string | null; business_name: string | null; email: string | null };

/** Signed-in workspace: a fixed sidebar (logo, navigation, account) and the page beside it. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { t } = await getDict();
  const supabase = await createClient();
  const [{ count }, { count: overdue }, { data: me }, { data: pic }] = await Promise.all([
    supabase.from("tasks").select("id", { count: "exact", head: true }).eq("done", false),
    supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("status", "unpaid")
      .lt("due_date", todayISO()),
    supabase.from("profiles").select("full_name, business_name, email").maybeSingle<Me>(),
    // Separate, so a missing column (before migration 0012) never hides the name.
    supabase.from("profiles").select("avatar").maybeSingle<{ avatar: string | null }>(),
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

        {account}
      </aside>

      {/* Small screens: slim bar, with the same menu behind a button */}
      <div className="no-print sticky top-0 z-40 flex h-14 items-center justify-between gap-3 border-b border-line bg-white px-4 sm:px-6 lg:hidden">
        <Link href="/dashboard" aria-label={t.appName}>
          <Logo name={t.appName} size={24} />
        </Link>
        <MobileMenu labels={{ menu: t.nav.menu, close: t.nav.closeMenu }} heading={<Logo name={t.appName} size={24} />} alert={counts.overdue > 0}>
          <SideNav labels={labels} {...counts} />
          {account}
        </MobileMenu>
      </div>

      <div className="min-w-0">
        <div className="mx-auto w-full max-w-6xl px-4 pt-5 pb-8 sm:px-8 lg:px-12 lg:pt-7 lg:pb-12">{children}</div>
      </div>
    </div>
  );
}
