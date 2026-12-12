import type { ReactNode } from "react";
import type { Dict } from "@/lib/i18n";

/** What the client writes: a plain bubble on the left. */
function Says({ name, children }: { name?: string; children: ReactNode }) {
  return (
    <li className="max-w-[82%] self-start sm:max-w-[62%]">
      {name && <p className="mb-1 pl-1 text-xs text-slate-500">{name}</p>}
      <p className="rounded-2xl rounded-tl-sm bg-slate-100 px-4 py-2.5 leading-relaxed text-ink">{children}</p>
    </li>
  );
}

/** What you answer with: a small sheet of paper with a folded corner, on the right. */
function Paper({ kind, note, children }: { kind: string; note: string; children: ReactNode }) {
  return (
    <li className="w-[88%] self-end sm:w-[21rem]">
      <div className="bg-brand-200 p-px [clip-path:polygon(0_0,calc(100%-22px)_0,100%_22px,100%_100%,0_100%)]">
        <div className="relative bg-brand-50 px-4 py-3.5 [clip-path:polygon(0_0,calc(100%-22px)_0,100%_22px,100%_100%,0_100%)]">
          <span
            className="absolute top-0 right-0 size-[22px] bg-brand-200 [clip-path:polygon(0_0,100%_100%,0_100%)]"
            aria-hidden
          />
          <p className="text-sm font-bold text-brand-800">{kind}</p>
          <div className="mt-2 text-[15px] text-ink">{children}</div>
        </div>
      </div>
      <p className="mt-1.5 text-right text-xs text-slate-500">{note}</p>
    </li>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <p className={`flex justify-between gap-4 py-0.5 ${strong ? "font-bold" : ""}`}>
      <span className={strong ? "" : "text-slate-600"}>{label}</span>
      <span className="tabular-nums">{value}</span>
    </p>
  );
}

function Signed({ who, path }: { who: string; path: string }) {
  return (
    <div>
      <svg viewBox="0 0 90 32" className="h-8 w-auto" aria-hidden>
        <path d={path} fill="none" stroke="#0f205a" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="border-t border-brand-300 pt-1 text-xs text-slate-600">{who}</p>
    </div>
  );
}

/** Landing: one deal told as a chat, where every reply you send is a document. */
export function DealChat({ t }: { t: Dict["landing"]["chat"] }) {
  return (
    <ol className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-4 sm:p-7">
      <Says name={t.client}>{t.ask1}</Says>
      <Paper kind={t.proposal} note={t.proposalNote}>
        <Row label={t.work} value="৳৩৫,০০০" />
        <Row label={t.advance} value="৳১৭,৫০০" />
      </Paper>

      <Says>{t.ask2}</Says>
      <Paper kind={t.contract} note={t.contractNote}>
        <div className="grid grid-cols-2 gap-5">
          <Signed who={t.you} path="M4 24c6-14 14-20 16-14s-7 16 1 13 10-15 17-12-3 12 6 10 12-9 22-5" />
          <Signed who={t.client} path="M5 10c3 8 4 14 8 13s5-16 10-16 0 17 6 16 6-11 12-11 2 10 9 8 12-6 20-9M12 28c20-3 40-4 62-3" />
        </div>
      </Paper>

      <Says>{t.ask3}</Says>
      <Paper kind={t.invoice} note={t.invoiceNote}>
        <Row label={t.payNow} value="৳১৭,৫০০" strong />
      </Paper>

      <Says>{t.ask4}</Says>
      <Paper kind={t.account} note={t.accountNote}>
        <div className="mb-2 flex h-2 overflow-hidden rounded-full bg-amber-300" aria-hidden>
          <span className="w-1/2 bg-brand-600" />
        </div>
        <Row label={t.received} value="৳১৭,৫০০" />
        <Row label={t.left} value="৳১৭,৫০০" strong />
      </Paper>
    </ol>
  );
}
