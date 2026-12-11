import Link from "next/link";
import type { ReactNode } from "react";
import type { ActivityKind, ClientStatus, DealStage } from "@/lib/types";

export function PageHeader({
  title,
  subtitle,
  eyebrow,
  action,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b border-line pb-6">
      <div className="min-w-0">
        {eyebrow && <p className="mb-2 text-sm text-slate-500">{eyebrow}</p>}
        <h1 className="display text-[1.75rem] leading-tight sm:text-[2rem]">{title}</h1>
        {subtitle && <p className="mt-2 max-w-xl text-[15px] leading-relaxed text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

/**
 * A row of figures set like a ledger: one surface split by hairlines,
 * quiet labels above, numbers in the display serif.
 */
export type StatAccent = "brand" | "amber" | "rose" | "sky" | "violet";
/** Soft tinted tiles for figure icons: one hue each, never loud. */
const ACCENTS: Record<StatAccent, string> = {
  brand: "bg-brand-50 text-brand-700 ring-1 ring-brand-100 ring-inset",
  amber: "bg-amber-50 text-amber-700 ring-1 ring-amber-100 ring-inset",
  rose: "bg-seal-50 text-seal-600 ring-1 ring-seal-100 ring-inset",
  sky: "bg-sky-50 text-sky-700 ring-1 ring-sky-100 ring-inset",
  violet: "bg-violet-50 text-violet-700 ring-1 ring-violet-100 ring-inset",
};

export function StatStrip({
  items,
}: {
  items: { label: ReactNode; value: ReactNode; hint?: ReactNode; href?: string; tone?: "alert"; icon?: ReactNode; accent?: StatAccent }[];
}) {
  const cols = { 2: "sm:grid-cols-2", 3: "sm:grid-cols-3", 4: "sm:grid-cols-2 xl:grid-cols-4" }[items.length] ?? "sm:grid-cols-3";
  return (
    <dl className={`grid overflow-hidden rounded-xl border border-line bg-line gap-px shadow-paper ${cols}`}>
      {items.map((s, i) => {
        const body = (
          <>
            <dt className="flex items-center gap-2 text-[13px] font-medium text-slate-500">
              {s.icon && (
                <span className={`grid size-7 shrink-0 place-items-center rounded-lg ${ACCENTS[s.accent ?? "brand"]}`}>{s.icon}</span>
              )}
              {s.label}
            </dt>
            <dd
              className={`mt-2.5 truncate font-display text-[1.65rem] leading-none font-bold tabular-nums ${
                s.tone === "alert" ? "text-seal-700" : "text-ink"
              }`}
            >
              {s.value}
            </dd>
            {s.hint && <dd className="mt-2 truncate text-xs text-slate-500">{s.hint}</dd>}
          </>
        );
        return s.href ? (
          <Link key={i} href={s.href} className="block bg-white px-5 py-4 transition-colors hover:bg-paper/70">
            {body}
          </Link>
        ) : (
          <div key={i} className="bg-white px-5 py-4">
            {body}
          </div>
        );
      })}
    </dl>
  );
}

/** Pill-free filter: a recessed track with the chosen option raised onto it. */
export function FilterTabs({
  options,
}: {
  options: { key: string; href: string; label: ReactNode; count?: ReactNode; active: boolean }[];
}) {
  return (
    <div className="inline-flex max-w-full flex-wrap gap-0.5 rounded-lg bg-paper-dark/80 p-0.5 ring-1 ring-line ring-inset">
      {options.map((o) => (
        <Link
          key={o.key}
          href={o.href}
          aria-current={o.active ? "page" : undefined}
          className={`rounded-md px-3 py-1.5 text-[13px] transition-colors ${
            o.active
              ? "bg-white font-semibold text-ink shadow-[0_0_0_1px_rgb(23_33_29/0.06),0_1px_2px_rgb(23_33_29/0.08)]"
              : "font-medium text-slate-600 hover:text-ink"
          }`}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-xs text-slate-400 tabular-nums">{o.count}</span>}
        </Link>
      ))}
    </div>
  );
}

const avatarTones = [
  "bg-brand-100 text-brand-800",
  "bg-amber-100 text-amber-800",
  "bg-sky-100 text-sky-800",
  "bg-rose-100 text-rose-800",
  "bg-violet-100 text-violet-800",
  "bg-teal-100 text-teal-800",
];

export function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join("")
      .toUpperCase() || "?"
  );
}

export function Avatar({ name, size = "md" }: { name: string; size?: "sm" | "md" | "lg" }) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const tone = avatarTones[h % avatarTones.length];
  const dim = size === "lg" ? "size-14 text-lg" : size === "sm" ? "size-8 text-xs" : "size-10 text-sm";
  return (
    <span className={`grid shrink-0 place-items-center rounded-full font-bold ${dim} ${tone}`}>
      {initials(name)}
    </span>
  );
}

const clientTone: Record<ClientStatus, string> = {
  lead: "bg-sky-50 text-sky-800 ring-sky-200",
  active: "bg-brand-50 text-brand-800 ring-brand-200",
  past: "bg-slate-100 text-slate-600 ring-slate-200",
};

export function ClientStatusBadge({ status, label }: { status: ClientStatus; label: string }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${clientTone[status]}`}
    >
      {label}
    </span>
  );
}

export const stageTone: Record<DealStage, { dot: string; pill: string; bar: string }> = {
  lead: { dot: "bg-sky-500", pill: "bg-sky-50 text-sky-800 ring-sky-200", bar: "bg-sky-500" },
  proposal: { dot: "bg-violet-500", pill: "bg-violet-50 text-violet-800 ring-violet-200", bar: "bg-violet-500" },
  negotiation: { dot: "bg-amber-500", pill: "bg-amber-50 text-amber-800 ring-amber-200", bar: "bg-amber-500" },
  won: { dot: "bg-brand-600", pill: "bg-brand-50 text-brand-800 ring-brand-200", bar: "bg-brand-600" },
  lost: { dot: "bg-slate-400", pill: "bg-slate-100 text-slate-600 ring-slate-200", bar: "bg-slate-400" },
};

export function StageBadge({ stage, label }: { stage: DealStage; label: string }) {
  const s = stageTone[stage];
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${s.pill}`}
    >
      <span className={`size-1.5 rounded-full ${s.dot}`} />
      {label}
    </span>
  );
}

export const kindTone: Record<ActivityKind, string> = {
  note: "bg-slate-100 text-slate-600",
  call: "bg-sky-100 text-sky-700",
  email: "bg-violet-100 text-violet-700",
  meeting: "bg-amber-100 text-amber-700",
  contract: "bg-brand-100 text-brand-700",
  payment: "bg-emerald-100 text-emerald-700",
};

/**
 * Nothing here yet: a small drawing of a blank sheet on a stack, the section's
 * icon pressed into it like a seal. Drawn in ink lines, not a coloured badge.
 */
export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon: ReactNode;
  title?: ReactNode;
  text: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      <div className="relative h-[5.5rem] w-[4.75rem]" aria-hidden>
        <span className="absolute inset-0 translate-x-2 -translate-y-1 rotate-[7deg] rounded-[5px] border border-line bg-paper-dark" />
        <span className="absolute inset-0 flex flex-col gap-[7px] rounded-[5px] border border-slate-300/80 bg-white px-3 pt-4 shadow-[0_1px_2px_rgb(23_33_29/0.06)]">
          <span className="h-[3px] w-9 rounded-full bg-slate-300" />
          <span className="h-[3px] w-11 rounded-full bg-slate-200" />
          <span className="h-[3px] w-7 rounded-full bg-slate-200" />
        </span>
        <span className="absolute -right-3 -bottom-2 grid size-9 place-items-center rounded-full border border-brand-200 bg-brand-50 text-brand-700 [&>svg]:size-[17px]">
          {icon}
        </span>
      </div>
      {title && <h3 className="display mt-7 text-xl">{title}</h3>}
      <p className={`${title ? "mt-2" : "mt-7"} max-w-sm text-[15px] leading-relaxed text-slate-600`}>{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
