import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav } from "@/components/admin/nav";
import { Logo } from "@/components/logo";
import { MobileMenu } from "@/components/mobile-menu";
import { fromAll, requireAdmin } from "@/lib/admin";
import { getDict } from "@/lib/i18n";
import { NO_INDEX } from "@/lib/seo";

export const metadata: Metadata = { robots: NO_INDEX };

/** The admin's own area, beside the ordinary app. Each page checks the admin again itself. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const [{ t }, pending] = await Promise.all([getDict(), fromAll((db) => db.from("plan_requests").select("id").eq("status", "pending").limit(1000))]);
  const waiting = pending.length;
  return (
    <div data-own-frame className="min-h-screen lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-screen flex-col bg-brand-900 px-3 pt-5 pb-4 lg:flex">
        <Link href="/admin" aria-label={t.appName} className="mb-7 px-2.5">
          <Logo name={t.appName} size={26} onDark />
        </Link>
        <AdminNav waiting={waiting} />
      </aside>
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between gap-3 bg-brand-900 px-4 sm:px-6 lg:hidden">
        <Link href="/admin" aria-label={t.appName}>
          <Logo name={t.appName} size={24} onDark />
        </Link>
        <MobileMenu labels={{ menu: t.nav.menu, close: t.nav.closeMenu }} heading={<Logo name={t.appName} size={24} />} onDark alert={waiting > 0}>
          <div className="flex flex-1 flex-col rounded-2xl bg-brand-900 p-3">
            <AdminNav waiting={waiting} />
          </div>
        </MobileMenu>
      </div>
      <div className="mx-auto w-full max-w-6xl min-w-0 px-4 pt-5 pb-10 sm:px-8 lg:px-12 lg:pt-7">{children}</div>
    </div>
  );
}
