"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminSignOut } from "@/app/actions/auth";
import { IconArrowLeft, IconFile, IconGrid, IconLogout, IconPhone, IconReceipt, IconUsers, IconWallet } from "@/components/icons";
import { adminText } from "@/lib/admin-text";

const t = adminText.nav;
const items = [
  { href: "/admin", label: t.home, icon: IconGrid },
  { href: "/admin/payments", label: t.payments, icon: IconReceipt },
  { href: "/admin/customers", label: t.customers, icon: IconUsers },
  { href: "/admin/plans", label: t.plans, icon: IconWallet },
  { href: "/admin/settings", label: t.settings, icon: IconPhone },
  { href: "/admin/databases", label: t.databases, icon: IconFile },
];

/** The admin's menu, dark so it never looks like the ordinary app. */
export function AdminNav({ waiting }: { waiting: number }) {
  const path = usePathname();
  return (
    <nav aria-label={adminText.home.title} className="flex min-h-0 flex-1 flex-col">
      <ul className="flex-1 space-y-1">
        {items.map(({ href, label, icon: Icon }) => {
          const on = href === "/admin" ? path === href : path.startsWith(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={on ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors focus-visible:outline-white ${on ? "bg-white font-semibold text-brand-900" : "font-medium text-brand-100 hover:bg-white/10 hover:text-white"}`}
              >
                <Icon size={18} />
                <span className="truncate">{label}</span>
                {href === "/admin/payments" && waiting > 0 && (
                  <span className="ml-auto min-w-6 rounded-full bg-amber-300 px-1.5 text-center text-xs leading-6 font-bold text-amber-950">
                    {waiting.toLocaleString("bn-BD")}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/dashboard"
        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium text-brand-100 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-white"
      >
        <IconArrowLeft size={18} />
        {adminText.back}
      </Link>
      <form action={adminSignOut}>
        <button className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-[15px] font-medium text-brand-100 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-white">
          <IconLogout size={18} />
          {adminText.logout}
        </button>
      </form>
    </nav>
  );
}
