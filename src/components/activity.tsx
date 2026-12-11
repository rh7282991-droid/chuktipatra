"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { addActivity, type CrmState } from "@/app/actions/crm";
import { kindTone } from "@/components/crm-ui";
import { IconChat, IconFile, IconMail, IconPhone, IconUsers, IconWallet } from "@/components/icons";
import type { ActivityKind } from "@/lib/types";

export interface ActivityRow {
  id: string;
  kind: ActivityKind;
  body: string;
  created_at: string;
  client?: { id: string; name: string } | null;
}

const kindIcon: Record<ActivityKind, typeof IconChat> = {
  note: IconChat,
  call: IconPhone,
  email: IconMail,
  meeting: IconUsers,
  contract: IconFile,
  payment: IconWallet,
};

export function ActivityFeed({
  items,
  kinds,
  locale,
  empty,
  showClient = false,
}: {
  items: ActivityRow[];
  kinds: Record<ActivityKind, string>;
  locale: string;
  empty: string;
  showClient?: boolean;
}) {
  if (items.length === 0) return <p className="py-6 text-center text-sm text-slate-500">{empty}</p>;
  const fmt = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  return (
    <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[15px] before:w-px before:bg-slate-200">
      {items.map((a) => {
        const Icon = kindIcon[a.kind];
        return (
          <li key={a.id} className="relative flex gap-3">
            <span className={`relative grid size-8 shrink-0 place-items-center rounded-full ring-4 ring-white ${kindTone[a.kind]}`}>
              <Icon size={15} />
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <p className="text-xs text-slate-500">
                <span className="font-semibold text-slate-700">{kinds[a.kind]}</span>
                {showClient && a.client && (
                  <>
                    {" · "}
                    <Link href={`/clients/${a.client.id}`} className="font-semibold text-brand-700 hover:underline">
                      {a.client.name}
                    </Link>
                  </>
                )}
                {" · "}
                <time dateTime={a.created_at} suppressHydrationWarning>
                  {fmt.format(new Date(a.created_at))}
                </time>
              </p>
              <p className="mt-0.5 text-sm break-words whitespace-pre-wrap text-ink">{a.body}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

export function ActivityForm({
  clientId,
  labels,
  kinds,
}: {
  clientId: string;
  labels: { placeholder: string; add: string };
  kinds: Record<ActivityKind, string>;
}) {
  const [state, action, pending] = useActionState<CrmState, FormData>(addActivity.bind(null, clientId), {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state.ok) ref.current?.reset();
  }, [state]);

  return (
    <form ref={ref} action={action} className="rounded-2xl border border-slate-200 bg-paper/60 p-3">
      <textarea
        name="body"
        required
        rows={2}
        maxLength={5000}
        placeholder={labels.placeholder}
        className="w-full resize-y bg-transparent px-1 text-sm outline-none placeholder:text-slate-400"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {(["note", "call", "email", "meeting"] as const).map((k, i) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="kind" value={k} defaultChecked={i === 0} className="peer sr-only" />
              <span className="inline-block rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200 transition peer-checked:bg-brand-700 peer-checked:text-white peer-checked:ring-brand-700 peer-focus-visible:outline-2 peer-focus-visible:outline-brand-500">
                {kinds[k]}
              </span>
            </label>
          ))}
        </div>
        <button disabled={pending} className="btn-primary px-4 py-1.5 text-sm">
          {labels.add}
        </button>
      </div>
      {state.error && <p className="mt-1 text-sm text-seal-700">{state.error}</p>}
    </form>
  );
}
