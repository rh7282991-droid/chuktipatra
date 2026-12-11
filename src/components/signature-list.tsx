import { IconShield } from "@/components/icons";
import { formatTimestamp } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import type { Signature } from "@/lib/types";

export function SignatureList({
  signatures,
  t,
  compact = false,
}: {
  signatures: Signature[];
  t: Dict["contract"];
  /** One column (for narrow side panels). */
  compact?: boolean;
}) {
  if (!signatures.length) return null;
  return (
    <div className="card">
      <h2 className="mb-4 flex items-center gap-2 font-display text-lg font-bold">
        <IconShield size={20} className="text-brand-700" />
        {t.signatures}
      </h2>
      <ul className={`grid gap-3 ${compact ? "" : "sm:grid-cols-2"}`}>
        {signatures.map((s) => (
          <li key={s.id} className="rounded-xl border border-slate-200 bg-paper/50 p-4 text-sm">
            <p className="text-[11px] font-bold tracking-widest text-slate-500 uppercase">{t.party[s.party]}</p>
            {s.signature_image ? (
              <div className="my-2 border-b border-slate-300 pb-1.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.signature_image} alt={s.signer_name} className="h-16 w-auto max-w-full object-contain" />
                <p className="font-semibold text-ink">{s.signer_name}</p>
              </div>
            ) : (
              <p className="my-1 font-serif text-xl italic">{s.signer_name}</p>
            )}
            <dl className="space-y-0.5 text-slate-600">
              <div className="flex gap-1.5">
                <dt>{t.signedAt}:</dt>
                <dd>{formatTimestamp(s.signed_at)}</dd>
              </div>
              <div className="flex gap-1.5">
                <dt>{t.ip}:</dt>
                <dd>{s.ip_address ?? "—"}</dd>
              </div>
            </dl>
            <p className="mt-2 rounded-lg bg-white px-2 py-1.5 font-mono text-[10.5px] leading-snug break-all text-slate-500 ring-1 ring-slate-200">
              {t.hash}: {s.content_hash}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
