"use client";

import { useActionState, useState, useTransition } from "react";
import { createApiKey, deleteApiKey, disconnectApp, type ApiKeyState } from "@/app/actions/api-keys";
import { IconTrash } from "@/components/icons";
import { Card } from "@/components/settings/parts";
import type { ApiKeyRow } from "@/lib/api-keys";
import { formatDate } from "@/lib/format";
import type { Dict } from "@/lib/i18n";

function CopyBox({ text, t }: { text: string; t: Dict["mcp"] }) {
  const [done, setDone] = useState(false);
  return (
    <div className="relative">
      <pre className="overflow-x-auto rounded-xl bg-ink px-4 py-3 pr-24 text-[13px] leading-relaxed text-emerald-50">
        <code>{text}</code>
      </pre>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setDone(true);
            setTimeout(() => setDone(false), 2000);
          } catch {
            window.prompt("", text); // clipboard blocked: copy by hand
          }
        }}
        className="absolute top-2 right-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
      >
        {done ? t.copied : t.copy}
      </button>
    </div>
  );
}

export interface ConnectedApp {
  id: string;
  client_name: string;
  created_at: string;
  last_used_at: string | null;
}

export function ApiKeysPanel({ keys, apps, mcpUrl, t }: { keys: ApiKeyRow[]; apps: ConnectedApp[]; mcpUrl: string; t: Dict["mcp"] }) {
  const [state, action, pending] = useActionState<ApiKeyState, FormData>(createApiKey, {});
  const [removing, startRemove] = useTransition();
  const [failed, setFailed] = useState(false);
  const remove = (action: (id: string) => Promise<boolean>, id: string) => startRemove(async () => setFailed(!(await action(id))));
  const key = state.key ?? t.keyHere;

  const codeCmd = `claude mcp add --transport http chuktipatra ${mcpUrl} --header "Authorization: Bearer ${key}"`;
  const desktopJson = JSON.stringify(
    {
      mcpServers: {
        chuktipatra: {
          command: "npx",
          args: ["-y", "mcp-remote", mcpUrl, "--header", "Authorization:${AUTH_HEADER}"],
          env: { AUTH_HEADER: `Bearer ${key}` },
        },
      },
    },
    null,
    2,
  );

  return (
    <div className="max-w-3xl space-y-6">
      {failed && (
        <p role="alert" className="rounded-xl bg-seal-50 px-4 py-3 text-sm font-medium text-seal-700">
          {t.failed}
        </p>
      )}
      <Card title={t.title} sub={t.subtitle}>
        <div className="px-5 py-5 sm:px-6">
          <ol className="space-y-3">
            {t.connectSteps.map((step, i) => (
              <li key={step} className="flex gap-3 text-sm text-slate-700">
                <span className="grid size-5 shrink-0 place-items-center rounded-full bg-ink text-[11px] font-semibold text-white">{i + 1}</span>
                {step}
              </li>
            ))}
          </ol>
          <div className="mt-4">
            <CopyBox text={mcpUrl} t={t} />
          </div>
          <p className="mt-3 text-[13px] text-slate-500">{t.connectText}</p>
        </div>
      </Card>

      <Card title={t.appsTitle}>
        {apps.length === 0 ? (
          <p className="px-5 py-4 text-sm text-slate-500 sm:px-6">{t.appsNone}</p>
        ) : (
          <ul className="divide-y divide-line">
            {apps.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-sm sm:px-6">
                <span className="font-semibold">{a.client_name || "MCP"}</span>
                <span className="text-slate-500">
                  {t.appsConnected} {formatDate(a.created_at)} · {t.lastUsed} {a.last_used_at ? formatDate(a.last_used_at) : t.never}
                </span>
                <button
                  type="button"
                  disabled={removing}
                  onClick={() => {
                    if (window.confirm(t.confirmDisconnect)) remove(disconnectApp, a.id);
                  }}
                  className="ml-auto rounded-lg px-2.5 py-1.5 text-xs font-semibold text-seal-700 hover:bg-seal-50"
                >
                  {t.disconnect}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <details className="group card p-0">
        <summary className="cursor-pointer list-none px-5 py-4 text-sm font-semibold text-slate-700 sm:px-6 [&::-webkit-details-marker]:hidden">
          <span className="mr-1.5 inline-block transition-transform group-open:rotate-90">›</span>
          {t.advancedTitle}
        </summary>
        <div className="space-y-6 border-t border-line px-5 py-5 sm:px-6">

      <form action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="label" htmlFor="key_name">{t.name}</label>
          <input id="key_name" name="name" maxLength={80} placeholder={t.namePh} className="input" />
        </div>
        <button disabled={pending} className="btn-primary">
          {t.create}
        </button>
      </form>
      {state.error && <p className="rounded-xl bg-seal-50 px-4 py-3 text-sm font-medium text-seal-700">{state.error}</p>}

      {state.key && (
        <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4">
          <p className="font-semibold text-amber-900">{t.newKeyTitle}</p>
          <p className="text-sm text-amber-900/80">{t.newKeyNote}</p>
          <CopyBox text={state.key} t={t} />
        </div>
      )}

      <div className="space-y-4">
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-slate-700">{t.codeTitle}</p>
          <CopyBox text={codeCmd} t={t} />
        </div>
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-slate-700">{t.desktopTitle}</p>
          <CopyBox text={desktopJson} t={t} />
        </div>
        <div className="rounded-xl bg-paper px-4 py-3 text-sm text-slate-700">
          <span className="font-semibold">{t.tryTitle}: </span>
          {t.tryExample}
        </div>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold text-slate-700">{t.keys}</p>
        {keys.length === 0 ? (
          <p className="text-sm text-slate-500">{t.none}</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {keys.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <span className="font-semibold">{k.name}</span>
                <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-600">{k.prefix}…</code>
                <span className="text-slate-500">
                  {t.created} {formatDate(k.created_at)} · {t.lastUsed} {k.last_used_at ? formatDate(k.last_used_at) : t.never}
                </span>
                <button
                  type="button"
                  disabled={removing}
                  onClick={() => {
                    if (window.confirm(t.confirmDelete)) remove(deleteApiKey, k.id);
                  }}
                  className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-seal-700 hover:bg-seal-50"
                >
                  <IconTrash size={14} />
                  {t.delete}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
        </div>
      </details>
    </div>
  );
}
