import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { IconCheck, IconShield } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { getDict } from "@/lib/i18n";
import { getUser } from "@/lib/supabase/server";
import { approve, deny } from "./actions";
import { checkRequest, FIELDS, readRequest } from "./request";

export const dynamic = "force-dynamic";

async function originFromHeaders() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https");
  return `${proto.split(",")[0].trim()}://${host.split(",")[0].trim()}`;
}

/** OAuth consent: "Claude wants to connect to your account — Allow / Cancel". */
export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { t } = await getDict();
  const o = t.oauth;
  const r = readRequest((k) => sp[k]);
  const origin = await originFromHeaders();
  const checked = await checkRequest(r, origin);

  if (checked.kind === "fatal") {
    return (
      <div className="mx-auto max-w-md py-10 text-center">
        <h1 className="display text-2xl">{o.errorTitle}</h1>
        <p className="mt-3 text-slate-600">{o.errorText}</p>
      </div>
    );
  }
  if (checked.kind === "redirect_error") redirect(checked.url);

  const user = await getUser();
  const query = new URLSearchParams(FIELDS.filter((k) => r[k]).map((k) => [k, r[k]])).toString();
  if (!user) redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${query}`)}`);

  const app = checked.client.name;
  const returnHost = new URL(r.redirect_uri).host;

  return (
    <div className="mx-auto w-full max-w-md py-6">
      <div className="card p-0">
        <div className="flex flex-col items-center border-b border-line px-6 pt-8 pb-6 text-center">
          <div className="flex items-center gap-3">
            <LogoMark size={40} />
            <span className="h-px w-6 bg-line" />
            <span className="grid size-10 place-items-center rounded-xl bg-paper-dark text-sm font-bold text-ink ring-1 ring-line ring-inset">
              {app.slice(0, 1).toUpperCase()}
            </span>
          </div>
          <h1 className="display mt-6 text-[1.4rem] leading-snug">{o.title.replace("{app}", app)}</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">{o.intro.replace("{app}", app)}</p>
        </div>

        <div className="space-y-5 px-6 py-5">
          <div className="flex items-center justify-between gap-3 rounded-lg bg-paper px-3.5 py-2.5 text-sm">
            <div className="min-w-0">
              <p className="text-xs text-slate-500">{o.signedInAs}</p>
              <p className="truncate font-medium text-ink">{user.email}</p>
            </div>
          </div>

          <div>
            <p className="text-[13px] font-semibold text-ink">{o.canTitle}</p>
            <ul className="mt-2 space-y-1.5">
              {o.can.map((c) => (
                <li key={c} className="flex gap-2 text-sm text-slate-600">
                  <IconCheck size={15} strokeWidth={2.4} className="mt-0.5 shrink-0 text-brand-600" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-[13px] font-semibold text-ink">{o.cannotTitle}</p>
            <ul className="mt-2 space-y-1.5">
              {o.cannot.map((c) => (
                <li key={c} className="flex gap-2 text-sm text-slate-600">
                  <IconShield size={15} className="mt-0.5 shrink-0 text-slate-400" />
                  {c}
                </li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-slate-500">
            {o.returnTo} <span className="font-medium text-slate-700">{returnHost}</span>
          </p>
        </div>

        <div className="flex gap-2 border-t border-line px-6 py-4">
          <form action={deny} className="flex-1">
            {FIELDS.map((k) => (
              <input key={k} type="hidden" name={k} value={r[k]} />
            ))}
            <button className="btn-secondary w-full">{o.deny}</button>
          </form>
          <form action={approve} className="flex-1">
            {FIELDS.map((k) => (
              <input key={k} type="hidden" name={k} value={r[k]} />
            ))}
            <button className="btn-primary w-full">{o.allow}</button>
          </form>
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-slate-500">{o.revokeNote}</p>
    </div>
  );
}
