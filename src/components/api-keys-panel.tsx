"use client";

import { useActionState, useState, useTransition } from "react";
import { createApiKey, deleteApiKey, disconnectApp, type ApiKeyState } from "@/app/actions/api-keys";
import { IconArrowRight, IconTrash } from "@/components/icons";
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
        className="absolute top-2 right-2 rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white shadow-[-10px_0_10px_var(--color-ink)] transition-colors hover:bg-slate-600"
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

const AI_APPS = [
  { key: "claude", name: "Claude" },
  { key: "chatgpt", name: "ChatGPT" },
] as const;

export function ApiKeysPanel({ keys, apps, mcpUrl, locale, t }: { keys: ApiKeyRow[]; apps: ConnectedApp[]; mcpUrl: string; locale: string; t: Dict["mcp"] }) {
  const [state, action, pending] = useActionState<ApiKeyState, FormData>(createApiKey, {});
  const [removing, startRemove] = useTransition();
  const [failed, setFailed] = useState(false);
  const [ai, setAi] = useState<(typeof AI_APPS)[number]["key"]>("claude");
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

  const removeButton =
    "ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-semibold text-seal-700 transition-colors hover:bg-seal-50";
  const used = (at: string | null) => `${t.lastUsed} ${at ? formatDate(at) : t.never}`;

  return (
    <div className="space-y-5">
      {failed && (
        <p role="alert" className="rounded-xl bg-seal-50 px-4 py-3 text-sm font-medium text-seal-700">
          {t.failed}
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 min-[70rem]:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]">
        <Card title={t.title} sub={t.subtitle}>
          <fieldset className="border-t border-line px-5 pt-5 sm:px-6">
            <legend className="sr-only">{t.connect.pick}</legend>
            <div className="grid max-w-sm grid-cols-2 gap-1 rounded-xl bg-paper-dark p-1">
              {AI_APPS.map((a) => (
                <label
                  key={a.key}
                  className="cursor-pointer rounded-lg py-2.5 text-center text-[15px] font-semibold text-slate-600 transition-colors has-checked:bg-brand-700 has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-600"
                >
                  <input type="radio" name="ai-app" className="sr-only" checked={ai === a.key} onChange={() => setAi(a.key)} />
                  {a.name}
                </label>
              ))}
            </div>
          </fieldset>
          <ol className="px-5 pt-6 pb-1 sm:px-6">
            {t.connect[ai].steps.map((step, i) => (
              <li key={step} className="group/step relative flex gap-4 pb-6">
                {/* The line that leads on to the next step. */}
                <span aria-hidden className="absolute top-9 bottom-1 left-4 w-px -translate-x-1/2 bg-brand-200 group-last/step:hidden" />
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand-50 font-display text-sm font-bold text-brand-800 ring-1 ring-brand-200">
                  {(i + 1).toLocaleString(locale)}
                </span>
                <div className="min-w-0 flex-1 pt-1">
                  <p className="text-[15px] leading-relaxed text-ink">{step}</p>
                  {i === 1 && (
                    <div className="mt-3">
                      <CopyBox text={mcpUrl} t={t} />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ol>
          <p className="border-t border-line bg-paper px-5 py-3.5 text-[13px] text-slate-600 sm:px-6">{t.connect[ai].note}</p>
        </Card>

        <div className="space-y-5">
          <Card title={t.appsTitle}>
            {apps.length === 0 ? (
              <p className="border-t border-line px-5 py-5 text-sm text-slate-500 sm:px-6">{t.appsNone}</p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {apps.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-4 sm:px-6">
                    <div className="min-w-0">
                      <p className="truncate text-[15px] font-semibold text-ink">{a.client_name || "MCP"}</p>
                      <p className="mt-0.5 text-[13px] text-slate-500">
                        {t.appsConnected} {formatDate(a.created_at)}
                      </p>
                      <p className="text-[13px] text-slate-500">{used(a.last_used_at)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={removing}
                      onClick={() => {
                        if (window.confirm(t.confirmDisconnect)) remove(disconnectApp, a.id);
                      }}
                      className={`${removeButton} -mr-3`}
                    >
                      {t.disconnect}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <section className="rounded-2xl bg-brand-800 px-5 py-5 shadow-paper sm:px-6">
            <h2 className="text-[13px] font-medium text-brand-100">{t.tryTitle}</h2>
            <p className="mt-3 rounded-2xl rounded-br-sm bg-white px-4 py-3 text-[15px] leading-relaxed text-ink">{t.tryExample}</p>
          </section>
        </div>
      </div>

      <details className="group overflow-hidden rounded-2xl border border-line bg-white shadow-paper" open={Boolean(state.key || state.error) || undefined}>
        <summary className="flex cursor-pointer list-none items-center gap-3 px-5 py-4 text-[15px] font-semibold text-ink transition-colors hover:bg-brand-50/50 focus-visible:-outline-offset-2 sm:px-6 [&::-webkit-details-marker]:hidden">
          <IconArrowRight size={16} className="shrink-0 text-slate-500 transition-transform group-open:rotate-90" />
          {t.advancedTitle}
        </summary>

        <div className="space-y-6 border-t border-line px-5 py-6 sm:px-6">
          <form action={action} className="flex max-w-2xl flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="label" htmlFor="key_name">
                {t.name}
              </label>
              <input id="key_name" name="name" maxLength={80} placeholder={t.namePh} className="input" />
            </div>
            <button disabled={pending} className="btn-primary h-[46px] px-5">
              {t.create}
            </button>
          </form>
          {state.error && (
            <p role="alert" className="rounded-xl bg-seal-50 px-4 py-3 text-sm font-medium text-seal-700">
              {state.error}
            </p>
          )}

          {state.key && (
            <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-4 sm:p-5">
              <p className="font-semibold text-amber-900">{t.newKeyTitle}</p>
              <p className="text-sm text-amber-900">{t.newKeyNote}</p>
              <CopyBox text={state.key} t={t} />
            </div>
          )}

          <div>
            <h3 className="mb-2 text-sm font-semibold text-slate-700">{t.keys}</h3>
            {keys.length === 0 ? (
              <p className="text-sm text-slate-500">{t.none}</p>
            ) : (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {keys.map((k) => (
                  <li key={k.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] font-semibold text-ink">
                        {k.name}
                        <code className="rounded bg-paper-dark px-1.5 py-0.5 text-xs font-medium text-slate-600">{k.prefix}…</code>
                      </p>
                      <p className="mt-1 text-[13px] text-slate-500">
                        {t.created} {formatDate(k.created_at)}, {used(k.last_used_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={removing}
                      onClick={() => {
                        if (window.confirm(t.confirmDelete)) remove(deleteApiKey, k.id);
                      }}
                      className={removeButton}
                    >
                      <IconTrash size={15} />
                      {t.delete}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-700">{t.codeTitle}</h3>
            <CopyBox text={codeCmd} t={t} />
          </div>
          <div className="space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-700">{t.desktopTitle}</h3>
            <CopyBox text={desktopJson} t={t} />
          </div>
        </div>
      </details>
    </div>
  );
}
