"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { IconArrowRight, IconWallet } from "@/components/icons";
import type { Blocked } from "@/lib/plan";
import { planText as t, put } from "@/lib/plan-text";

/** Stands where a form would be, when the package doesn't allow a new one. */
export function PlanGate({ why, waiting }: { why: Blocked; waiting?: boolean }) {
  const text = waiting ? t.waiting : t.blocked[why];
  return (
    <section className="flex flex-col items-center rounded-2xl bg-brand-900 px-6 py-14 text-center text-white">
      <span className="grid size-14 place-items-center rounded-full bg-white/10">
        <IconWallet size={26} />
      </span>
      <h2 className="mt-5 font-display text-2xl font-bold">{text.title}</h2>
      <p className="mt-2 max-w-md text-[15px] leading-relaxed text-pretty text-brand-100">{text.text}</p>
      {(waiting || why !== "paused") && (
        <Link href="/plan" className="btn mt-7 bg-white px-6 py-3 text-base text-brand-900 hover:bg-brand-100">
          {t.see}
        </Link>
      )}
    </section>
  );
}

/** One line above the page, where the page doesn't say it already. */
export function PlanBanner({ title, text, tone }: { title: string; text: string; tone: "warn" | "info" }) {
  const path = usePathname();
  // The "new" pages already say it in place of their form.
  if (path === "/plan" || path.endsWith("/new")) return null;
  return (
    <Link
      href="/plan"
      className={`no-print group mb-5 flex items-center gap-4 rounded-xl px-4 py-3 text-sm sm:px-5 ${
        tone === "warn" ? "bg-amber-100 text-amber-950 hover:bg-amber-200/70" : "bg-brand-100 text-brand-950 hover:bg-brand-200/70"
      }`}
    >
      <p className="min-w-0 flex-1 text-pretty">
        <b className="font-semibold">{title}</b> <span className="max-sm:hidden">{text}</span>
      </p>
      <span className="inline-flex shrink-0 items-center gap-1.5 font-semibold">
        {t.see}
        <IconArrowRight size={15} />
      </span>
    </Link>
  );
}

/** The package in the menu: its name, how long it runs, how much of it is used. */
export function PlanCard({ name, line, used, limit, say }: { name: string; line: ReactNode; used: number; limit: number | null; say: string }) {
  const on = usePathname() === "/plan";
  return (
    <Link
      href="/plan"
      aria-current={on ? "page" : undefined}
      className={`mt-3 block rounded-xl px-3 py-2.5 ring-1 transition-colors ring-inset ${on ? "bg-brand-100/70 ring-brand-200" : "bg-paper ring-line hover:bg-brand-50"}`}
    >
      <span className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[13px] font-semibold text-ink">{name}</span>
        <span className="shrink-0 text-xs text-slate-600">{line}</span>
      </span>
      {limit !== null && limit > 0 && (
        <span
          className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-200"
          role="img"
          aria-label={put(say, { used: used.toLocaleString("bn-BD"), limit: limit.toLocaleString("bn-BD") })}
        >
          <span
            className={`block h-full rounded-full ${used >= limit ? "bg-seal-500" : "bg-brand-600"}`}
            style={{ width: `${Math.min(100, (used / limit) * 100)}%` }}
          />
        </span>
      )}
    </Link>
  );
}
