"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import {
  IconCheckCircle,
  IconFile,
  IconGrid,
  IconReceipt,
  IconSend,
  IconSettings,
  IconTrend,
  IconUsers,
} from "@/components/icons";

export interface NavLabels {
  dashboard: string;
  clients: string;
  pipeline: string;
  proposals: string;
  contracts: string;
  tasks: string;
  invoices: string;
  settings: string;
  groupClients: string;
  groupDocs: string;
}

type Key = Exclude<keyof NavLabels, "groupClients" | "groupDocs">;
type Item = { href: string; key: Key; icon: typeof IconGrid };

const groups: { label?: "groupClients" | "groupDocs"; items: Item[] }[] = [
  {
    items: [
      { href: "/dashboard", key: "dashboard", icon: IconGrid },
      { href: "/tasks", key: "tasks", icon: IconCheckCircle },
    ],
  },
  {
    label: "groupClients",
    items: [
      { href: "/clients", key: "clients", icon: IconUsers },
      { href: "/pipeline", key: "pipeline", icon: IconTrend },
    ],
  },
  {
    label: "groupDocs",
    items: [
      { href: "/proposals", key: "proposals", icon: IconSend },
      { href: "/contracts", key: "contracts", icon: IconFile },
      { href: "/invoices", key: "invoices", icon: IconReceipt },
    ],
  },
];
const settingsItem: Item = { href: "/settings", key: "settings", icon: IconSettings };

interface Counts {
  openTasks: number;
  overdue: number;
}

function useActive() {
  const path = usePathname();
  return (href: string) => path === href || path.startsWith(`${href}/`);
}

/** Small count next to a nav item: neutral for tasks, red only for overdue money. */
function Count({ item, counts }: { item: Item; counts: Counts }) {
  if (item.key === "tasks" && counts.openTasks > 0) {
    return (
      <span className="ml-auto min-w-5 rounded-md bg-brand-100/70 px-1.5 text-center text-[11px] leading-5 font-semibold text-brand-800 tabular-nums">
        {counts.openTasks}
      </span>
    );
  }
  if (item.key === "invoices" && counts.overdue > 0) {
    return (
      <span className="ml-auto min-w-5 rounded-md bg-seal-50 px-1.5 text-center text-[11px] leading-5 font-semibold text-seal-700 tabular-nums ring-1 ring-seal-100 ring-inset">
        {counts.overdue}
      </span>
    );
  }
  return null;
}

function SideLink({ item, label, active, counts }: { item: Item; label: string; active: boolean; counts: Counts }) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      aria-current={active ? "page" : undefined}
      className={`group relative flex items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-[14px] transition-colors ${
        active
          ? "bg-brand-100/70 font-semibold text-brand-900 ring-1 ring-brand-200/70 ring-inset"
          : "font-medium text-slate-600 hover:bg-slate-50 hover:text-ink"
      }`}
    >
      {active && <span className="absolute top-2 bottom-2 left-0 w-[3px] rounded-r-full bg-brand-600" aria-hidden />}
      <Icon
        size={17}
        strokeWidth={active ? 2 : 1.7}
        className={active ? "text-brand-600" : "text-slate-400 group-hover:text-slate-600"}
      />
      <span className="truncate">{label}</span>
      <Count item={item} counts={counts} />
    </Link>
  );
}

/** Desktop sidebar navigation: quiet groups, the current page sits on a white "sheet". */
export function SideNav({ labels, openTasks, overdue }: { labels: NavLabels } & Counts) {
  const isActive = useActive();
  const counts = { openTasks, overdue };
  return (
    <nav aria-label="App" className="flex min-h-0 flex-1 flex-col">
      {/* Scrolls on short screens, without a visible scrollbar (no arrows). */}
      <div className="flex-1 space-y-5 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {groups.map((g, i) => (
          <div key={i}>
            {g.label && (
              <p className="mb-1.5 px-2.5 text-[11px] font-semibold tracking-[0.08em] text-slate-400 uppercase">
                {labels[g.label]}
              </p>
            )}
            <ul className="space-y-0.5">
              {g.items.map((item) => (
                <li key={item.href}>
                  <SideLink item={item} label={labels[item.key]} active={isActive(item.href)} counts={counts} />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="pt-4">
        <SideLink item={settingsItem} label={labels.settings} active={isActive(settingsItem.href)} counts={counts} />
      </div>
    </nav>
  );
}

/** Small screens: one scrollable row of tabs with an ink underline. */
export function TabNav({ labels, openTasks, overdue }: { labels: NavLabels } & Counts) {
  const isActive = useActive();
  const path = usePathname();
  const listRef = useRef<HTMLUListElement>(null);
  const counts = { openTasks, overdue };
  const all = [...groups.flatMap((g) => g.items), settingsItem];

  // Keep the current tab in view when it sits past the right edge.
  useEffect(() => {
    const list = listRef.current;
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]');
    if (list && current) list.scrollLeft = current.offsetLeft - (list.clientWidth - current.offsetWidth) / 2;
  }, [path]);

  return (
    <nav aria-label="App" className="border-b border-line">
      <ul
        ref={listRef}
        className="relative flex gap-5 overflow-x-auto px-4 [scrollbar-width:none] sm:px-6 [&::-webkit-scrollbar]:hidden"
      >
        {all.map((item) => {
          const active = isActive(item.href);
          return (
            <li key={item.href} className="shrink-0">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`-mb-px flex items-center gap-1.5 border-b-2 py-3 text-sm transition-colors ${
                  active ? "border-brand-600 font-semibold text-brand-800" : "border-transparent font-medium text-slate-500 hover:text-ink"
                }`}
              >
                {labels[item.key]}
                <Count item={item} counts={counts} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
