"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { connect, disconnect, sendAgain, type ConnectState } from "@/app/actions/connections";
import { DeleteButton } from "@/components/delete-button";
import { Card, Field } from "@/components/settings/parts";
import { connectText as t, problemText } from "@/lib/connect-text";
import type { ConnectionKind, ConnectionView } from "@/lib/connections";
import { shortDate } from "@/lib/format";

function Copy({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="btn-secondary shrink-0 px-4 py-2"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        } catch {
          window.prompt("", text); // clipboard blocked: copy by hand
        }
      }}
    >
      {done ? t.copied : t.copy}
    </button>
  );
}

/** A running connection: where it goes, how the last send went, and what can be done with it. */
function Connected({ c }: { c: ConnectionView }) {
  return (
    <div className="space-y-4 border-t border-line px-5 py-5 sm:px-6">
      <div>
        <p className="text-[15px] font-semibold break-all text-ink">{c.url}</p>
        <p className="mt-1 text-sm text-slate-600">
          {c.last_ok_at ? t.last.replace("{date}", shortDate(c.last_ok_at, "bn-BD")) : t.never}
          {c.waiting > 0 && `, ${t.waiting.replace("{n}", c.waiting.toLocaleString("bn-BD"))}`}
        </p>
      </div>
      {c.last_error && <p className="rounded-xl bg-seal-50 px-4 py-3 text-sm font-medium text-pretty text-seal-700">{problemText(c.last_error)}</p>}
      {c.signingKey && (
        <div>
          <p className="text-sm font-semibold text-slate-700">{t.webhook.signing}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-paper-dark px-3 py-2 text-[13px]">{c.signingKey}</code>
            <Copy text={c.signingKey} />
          </div>
          <p className="hint">{t.webhook.signingHelp}</p>
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <DeleteButton action={sendAgain.bind(null, c.kind)} label={t.again} confirmText={t.againSure} className="btn-secondary" />
        <DeleteButton action={disconnect.bind(null, c.kind)} label={t.disconnect} confirmText={t.disconnectSure} className="btn-danger" />
      </div>
    </div>
  );
}

function ConnectForm({ kind, setupSql }: { kind: ConnectionKind; setupSql: string }) {
  const [state, action, pending] = useActionState<ConnectState, FormData>(connect.bind(null, kind), {});
  const own = kind === "supabase";
  return (
    <form action={action} onReset={(e) => e.preventDefault()}>
      {own && (
        <div className="border-t border-line px-5 py-4 sm:px-6">
          <p className="text-sm font-semibold text-slate-700">{t.supabase.step1}</p>
          <div className="mt-2 flex items-start gap-2">
            <pre className="max-h-32 min-w-0 flex-1 overflow-auto rounded-xl bg-ink px-4 py-3 text-xs leading-relaxed text-emerald-50">{setupSql}</pre>
            <Copy text={setupSql} />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-700">{t.supabase.step2}</p>
        </div>
      )}
      <Field id={`${kind}-url`} label={t[kind].url} hint={own ? undefined : t.webhook.urlHelp}>
        <input
          id={`${kind}-url`}
          name="url"
          type="url"
          required
          maxLength={2000}
          autoComplete="off"
          placeholder={own ? "https://abcd1234.supabase.co" : "https://"}
          className="input"
        />
      </Field>
      {own && (
        <Field id="supabase-key" label={t.supabase.key} hint={t.supabase.keyHelp}>
          <input id="supabase-key" name="key" type="password" required maxLength={1000} autoComplete="off" className="input" />
        </Field>
      )}
      <div className="flex flex-wrap items-center justify-end gap-4 border-t border-line bg-paper px-5 py-3.5 sm:px-6">
        {state.error && !pending && (
          <p role="alert" className="mr-auto text-sm font-medium text-pretty text-seal-700">
            {state.error}
          </p>
        )}
        <button disabled={pending} className="btn-primary px-5 py-2.5">
          {pending ? t.connecting : t.connect}
        </button>
      </div>
    </form>
  );
}

export function ConnectPanel({ connections, allowed, setupSql }: { connections: ConnectionView[]; allowed: boolean; setupSql: string }) {
  return (
    <div className="space-y-5">
      {allowed ? (
        <p className="max-w-3xl text-[15px] text-pretty text-slate-600">{t.intro}</p>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-brand-900 px-5 py-5 text-white sm:px-6">
          <div>
            <p className="font-display text-lg font-bold">{t.locked}</p>
            <p className="mt-1 text-sm text-pretty text-brand-100">{connections.length ? t.lockedKept : t.lockedText}</p>
          </div>
          <Link href="/plan" className="btn bg-white text-brand-900 hover:bg-brand-50">
            {t.seePlans}
          </Link>
        </div>
      )}
      {(allowed || connections.length > 0) && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
          {(["supabase", "webhook"] as const).map((kind) => {
            const c = connections.find((x) => x.kind === kind);
            if (!c && !allowed) return null;
            return (
              <Card key={kind} title={t[kind].title} sub={t[kind].sub}>
                {c ? <Connected c={c} /> : <ConnectForm kind={kind} setupSql={setupSql} />}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
